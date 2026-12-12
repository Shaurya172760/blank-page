// Re-blurt scheduling, per concept, saved on this device (localStorage).
//
// Each concept sits in a box (Leitner): recalling it moves it up a box, missing it sends it back
// to box 1, and each box has a longer gap before it is due again. A topic's re-blurt is due when
// its earliest concept is. A concept counts as learned (box 4+) only after successes on
// different days, the "successive relearning" rule: one good session isn't mastery.
import type { ConceptStatus, SourceMap } from "./types";

/** Days until a concept in box n (1-5) is due again. */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
export const LEARNED_BOX = 4;

export interface ConceptBox { box: number; dueAt: number; lastSuccessDay?: string }

export interface SavedSession {
  id: string;
  topic: string;
  notes: string;
  sourceMap: SourceMap;
  coverage: number;
  missedConceptIds: string[];
  playedAt: number;
  dueAt: number;
  packId?: string;
  /** Per concept id. Missing on sessions saved before per-concept scheduling. */
  boxes?: Record<string, ConceptBox>;
  /** Coverage of every game on this topic, oldest first. */
  history?: { at: number; coverage: number }[];
}

/** What happened to a concept in one game, as far as scheduling cares. */
export type Outcome = "recalled" | "partly" | "cued" | "missed" | "skip";

export function outcomeFor(status: ConceptStatus | undefined, retry?: "right" | "partly" | "wrong"): Outcome {
  if (status === "covered") return "recalled";
  if (status === "unsure") return "skip";
  if (retry === "right" || status === "partial") return retry === "right" ? "cued" : "partly";
  return "missed";
}

const KEY = "bp-sessions";
const DAY = 86_400_000;
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);

/** One concept's next box after a game. Pure, so it is unit-tested. */
export function nextBox(prev: ConceptBox | undefined, outcome: Outcome, now: number): ConceptBox {
  const box = prev?.box ?? 0;
  const today = dayOf(now);
  let next = box;
  let lastSuccessDay = prev?.lastSuccessDay;
  if (outcome === "skip") next = Math.max(1, box);
  else if (outcome === "recalled") {
    // Only one step up per day: recalling twice in an afternoon isn't spacing.
    next = lastSuccessDay === today ? Math.max(1, box) : Math.min(5, box + 1);
    lastSuccessDay = today;
  } else if (outcome === "partly" || outcome === "cued") next = Math.max(1, Math.min(box, 2)); // hard: short gap again
  else next = 1;
  return { box: next, dueAt: now + BOX_DAYS[next] * DAY, lastSuccessDay };
}

export function loadSessions(): SavedSession[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function write(list: SavedSession[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch {}
}

/**
 * Saves a finished game, merging with earlier games on the same topic: concept boxes carry over,
 * coverage is added to the history, and the session is due when its earliest concept is.
 */
export function saveSession(
  s: Omit<SavedSession, "id" | "playedAt" | "dueAt" | "boxes" | "history">,
  outcomes: Record<string, Outcome> = {},
  now = Date.now(),
): SavedSession {
  const all = loadSessions();
  const prev = all.find((x) => x.topic === s.topic);
  const boxes: Record<string, ConceptBox> = { ...(prev?.boxes ?? {}) };
  for (const [id, o] of Object.entries(outcomes)) boxes[id] = nextBox(boxes[id], o, now);
  // Keep every concept either game knew about (a "just these" game only marks a few).
  const known = new Map([...(prev?.sourceMap.concepts ?? []), ...s.sourceMap.concepts].map((c) => [c.id, c]));
  const sourceMap = { ...s.sourceMap, concepts: [...known.values()] };
  const dues = Object.values(boxes).map((b) => b.dueAt);
  const session: SavedSession = {
    ...s,
    sourceMap,
    id: prev?.id ?? now.toString(36),
    playedAt: now,
    dueAt: dues.length ? Math.max(now + 3600_000, Math.min(...dues)) : now + 48 * 3600_000,
    boxes,
    // A "just these" game covers a few ideas, so its score isn't comparable: keep it out of the history.
    history: s.sourceMap.concepts.length < (prev?.sourceMap.concepts.length ?? 0)
      ? prev?.history ?? []
      : [...(prev?.history ?? []), { at: now, coverage: s.coverage }].slice(-20),
    coverage: s.sourceMap.concepts.length < (prev?.sourceMap.concepts.length ?? 0) ? prev!.coverage : s.coverage,
  };
  write([session, ...all.filter((x) => x.topic !== s.topic)]);
  return session;
}

export function removeSession(id: string) {
  write(loadSessions().filter((s) => s.id !== id));
}

/** Concepts due now, and how many are learned. */
export function sessionProgress(s: SavedSession, now = Date.now()) {
  const boxes = s.boxes ?? {};
  const ids = s.sourceMap.concepts.map((c) => c.id);
  return {
    due: ids.filter((id) => !boxes[id] || boxes[id].dueAt <= now),
    learned: ids.filter((id) => (boxes[id]?.box ?? 0) >= LEARNED_BOX).length,
    total: ids.length,
  };
}

const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function reblurtLink(s: SavedSession, origin: string) {
  return `${origin}/?reblurt=${s.id}`;
}

export function googleCalendarUrl(s: SavedSession, origin: string) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `Re-blurt: ${s.topic}`,
    dates: `${stamp(s.dueAt)}/${stamp(s.dueAt + 15 * 60_000)}`,
    details: `Write everything you remember about ${s.topic}, then check it. Last time: ${s.coverage}% coverage.\n${reblurtLink(s, origin)}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function icsFile(s: SavedSession, origin: string): string {
  const esc = (t: string) => t.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Blank Page//Re-blurt//EN", "BEGIN:VEVENT",
    `UID:${s.id}@blank-page`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(s.dueAt)}`, `DTEND:${stamp(s.dueAt + 15 * 60_000)}`,
    `SUMMARY:${esc(`Re-blurt: ${s.topic}`)}`,
    `DESCRIPTION:${esc(`Write everything you remember, then check it. Last time: ${s.coverage}% coverage. ${reblurtLink(s, origin)}`)}`,
    `URL:${reblurtLink(s, origin)}`,
    "BEGIN:VALARM", "TRIGGER:-PT0M", "ACTION:DISPLAY", "DESCRIPTION:Time to re-blurt", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadIcs(s: SavedSession, origin: string) {
  const blob = new Blob([icsFile(s, origin)], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `re-blurt-${s.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function timeUntil(t: number): string {
  const ms = t - Date.now();
  if (ms <= 0) return "Due now";
  const h = Math.floor(ms / 3600_000);
  if (h >= 1) return `In ${h}h`;
  return `In ${Math.max(1, Math.round(ms / 60_000))}m`;
}

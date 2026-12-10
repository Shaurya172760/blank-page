// 48-hour re-blurt loop: sessions are saved on this device only (localStorage).
import type { SourceMap } from "./types";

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
}

const KEY = "bp-sessions";
export const REBLURT_HOURS = 48;

export function loadSessions(): SavedSession[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveSession(s: Omit<SavedSession, "id" | "playedAt" | "dueAt">): SavedSession {
  const now = Date.now();
  const session: SavedSession = { ...s, id: now.toString(36), playedAt: now, dueAt: now + REBLURT_HOURS * 3600_000 };
  try {
    // One entry per topic: replaying a topic replaces its reminder.
    const rest = loadSessions().filter((x) => x.topic !== s.topic).slice(0, 19);
    localStorage.setItem(KEY, JSON.stringify([session, ...rest]));
  } catch {}
  return session;
}

export function removeSession(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadSessions().filter((s) => s.id !== id)));
  } catch {}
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

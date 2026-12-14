// Server-side room logic for 2-player games.
import { randomBytes } from "node:crypto";
import { roomStore } from "./store";
import { cachedSourceMap } from "@/lib/game/sourcemap-cache";
import { judge } from "@/lib/game/verdict";
import type { Claim, PeerCheck, PlayerSubmission, SourceMap, Verdict } from "@/lib/game/types";
import { mergeNotes, type MergeResult } from "@/lib/notes/merge";
import { differentCourses } from "@/lib/notes/boards";
import { findQuote } from "@/lib/engine/verify";
import { CODE_LENGTH } from "./code";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O

export class RoomError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/** Whose notes are the answer key: the host's, the guest's, or both merged. */
export type Whose = "host" | "guest" | "both";
interface Meta {
  topic: string; notes: string; bluffLab: boolean; timer: number; createdAt: number; whose?: Whose;
  /** The course each player's notes follow, when they came from a saved note. */
  boards?: [string | null, string | null];
}
interface Seat { name: string; token: string }

export type Phase = "waiting" | "writing" | "checking" | "waiting-check" | "judging" | "verdict" | "error" | "left";

export interface RoomView {
  code: string;
  me: 1 | 2;
  topic: string;
  bluffLab: boolean;
  timer: number;
  startedAt: number | null;
  /** Server clock when this view was made, so every player counts down from the same moment. */
  serverNow: number;
  conceptCount: number;
  players: { name: string; joined: boolean; submitted: boolean; checked: boolean; left: boolean }[];
  phase: Phase;
  partnerClaims: Claim[] | null;
  verdict: Verdict | null;
  notes: string | null;
  error: string | null;
  whose: Whose;
  boards: [string | null, string | null];
  /** Only with both players' notes, after the verdict: both sets of notes and how they were merged. */
  compare: { names: [string, string]; notesA: string; notesB: string; merge: MergeResult } | null;
}

const parse = <T,>(s: string | undefined): T | null => (s ? (JSON.parse(s) as T) : null);
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);


/**
 * A display name only: anything that looks like contact details (an email address, a link,
 * a handle or a phone number) is taken out, so players can't share them through the room.
 */
export function safeName(raw: string, fallback: string): string {
  const s = clean(raw, 60)
    .replace(/\S+@\S+/g, "")
    .replace(/(https?:\/\/|www\.)\S*/gi, "")
    .replace(/\b\S+\.(com|net|org|in|io|me|co|gg|app)\b\S*/gi, "")
    .replace(/@[\w.]+/g, "")
    .replace(/\+?\d[\d\s-]{5,}\d/g, "")
    .replace(/\s+/g, " ").trim().slice(0, 30);
  return s || fallback;
}

async function newCode(): Promise<string> {
  const store = roomStore();
  for (let i = 0; i < 20; i++) {
    const code = Array.from(randomBytes(CODE_LENGTH)).map((b) => LETTERS[b % LETTERS.length]).join("");
    if (!(await store.exists(code))) return code;
  }
  throw new RoomError("Couldn't create a room. Try again.", 500);
}

export async function createRoom(input: { topic: string; notes: string; bluffLab: boolean; timer: number; name: string; whose?: Whose; board?: string | null }) {
  const whose: Whose = input.whose ?? "host";
  if (whose !== "guest" && input.notes.trim().length < 80) throw new RoomError("Add at least a paragraph of notes.");
  // With the guest's notes in the key, the key is built when they join.
  const sourceMap = whose === "host" ? await cachedSourceMap(input.notes) : null;
  const code = await newCode();
  const store = roomStore();
  const token = randomBytes(12).toString("hex");
  const meta: Meta = {
    topic: clean(input.topic || sourceMap?.topic || "", 80), notes: whose === "host" ? input.notes : "", bluffLab: input.bluffLab,
    timer: Math.min(Math.max(input.timer, 0), 1800), createdAt: Date.now(), whose,
    boards: [whose === "guest" ? null : input.board ?? null, null],
  };
  await store.set(code, "meta", JSON.stringify(meta));
  if (sourceMap) await store.set(code, "map", JSON.stringify(sourceMap));
  if (whose === "both") await store.set(code, "notesA", input.notes);
  await store.set(code, "p1", JSON.stringify({ name: safeName(input.name, "Player 1"), token } satisfies Seat));
  return { code, token, player: 1 as const };
}

/** What someone needs to know before joining: whose notes the room uses. No seat needed. */
export async function peekRoom(code: string) {
  const all = await roomStore().getAll(code);
  if (!all?.meta) throw new RoomError("No room with that code. Check the letters and try again.", 404);
  const meta = parse<Meta>(all.meta)!;
  return { topic: meta.topic, whose: meta.whose ?? "host", host: parse<Seat>(all.p1)?.name ?? "Your friend", hostBoard: meta.boards?.[0] ?? null, full: !!all.p2 };
}

export async function joinRoom(code: string, name: string, guestNotes = "", guestBoard: string | null = null) {
  const store = roomStore();
  const all = await store.getAll(code);
  if (!all?.meta) throw new RoomError("No room with that code. Check the letters and try again.", 404);
  if (all.p2) throw new RoomError("That room already has two players.", 409);
  const meta = parse<Meta>(all.meta)!;
  const whose = meta.whose ?? "host";
  let key: { notes: string; map: SourceMap; merge?: MergeResult } | null = null;
  if (whose !== "host") {
    if (guestNotes.trim().length < 80) throw new RoomError("This room uses your notes too. Pick a note with at least a paragraph in it.");
    if (whose === "guest") {
      key = { notes: guestNotes, map: await cachedSourceMap(guestNotes) };
    } else {
      const merge = await mergeNotes(all.notesA ?? "", guestNotes, meta.topic);
      if (merge.key.trim().length < 80) throw new RoomError("Your two sets of notes disagree too much to make a key. Fix the flagged sentences and try again.");
      let map = await cachedSourceMap(merge.key);
      // Different courses: each player is marked only on their own course's ideas.
      if (differentCourses(meta.boards?.[0], guestBoard)) map = tagOwners(map, merge);
      key = { notes: merge.key, map, merge };
    }
  }
  const token = randomBytes(12).toString("hex");
  const ok = await store.setIfAbsent(code, "p2", JSON.stringify({ name: safeName(name, "Player 2"), token } satisfies Seat));
  if (!ok) throw new RoomError("That room already has two players.", 409);
  if (key) {
    await store.set(code, "map", JSON.stringify(key.map));
    await store.set(code, "meta", JSON.stringify({
      ...meta, notes: key.notes, topic: meta.topic || clean(key.map.topic, 80),
      boards: [meta.boards?.[0] ?? null, whose === "host" ? null : guestBoard],
    } satisfies Meta));
    if (whose === "both") {
      await store.set(code, "notesB", guestNotes);
      await store.set(code, "merge", JSON.stringify(key.merge));
    }
  }
  await store.set(code, "startedAt", String(Date.now()));
  return { code, token, player: 2 as const };
}

/** Marks each concept that comes only from one player's notes with that player's index. */
export function tagOwners(map: SourceMap, merge: MergeResult): SourceMap {
  const inAny = (quote: string, lines: string[]) => lines.some((l) => findQuote(quote, l).found);
  return {
    ...map,
    concepts: map.concepts.map((c) => {
      const owner = inAny(c.exactQuote, merge.onlyA) ? 0 : inAny(c.exactQuote, merge.onlyB) ? 1 : undefined;
      return owner === undefined ? c : { ...c, owner };
    }),
  };
}

async function load(code: string, player: number, token: string) {
  const all = await roomStore().getAll(code);
  if (!all?.meta) throw new RoomError("This room has expired or doesn't exist.", 404);
  const seat = parse<Seat>(all[`p${player}`]);
  if (!seat || seat.token !== token) throw new RoomError("You’re not a player in this room.", 403);
  return all;
}

export async function viewRoom(code: string, player: 1 | 2, token: string): Promise<RoomView> {
  const all = await load(code, player, token);
  const meta = parse<Meta>(all.meta)!;
  const map = parse<SourceMap>(all.map);
  const seats = [parse<Seat>(all.p1), parse<Seat>(all.p2)];
  const subs = [parse<PlayerSubmission>(all.sub1), parse<PlayerSubmission>(all.sub2)];
  const chks = [parse<PeerCheck>(all.chk1), parse<PeerCheck>(all.chk2)];
  const verdict = parse<Verdict>(all.verdict);
  const me = player - 1;
  const partner = 1 - me;

  const left = [!!all.left1, !!all.left2];
  let phase: Phase;
  if (verdict) phase = "verdict";
  else if (left[partner] || left[me]) phase = "left";
  else if (all.verdictError && Date.now() - Number(all.verdictLock ?? 0) > 150_000) phase = "error";
  else if (!seats[1]) phase = "waiting";
  else if (!subs[me] || !subs[partner]) phase = "writing";
  else if (!chks[me]) phase = "checking";
  else if (!chks[partner]) phase = "waiting-check";
  else phase = "judging";

  return {
    code, me: player, topic: meta.topic, bluffLab: meta.bluffLab, timer: meta.timer,
    startedAt: all.startedAt ? Number(all.startedAt) : null,
    serverNow: Date.now(),
    conceptCount: map?.concepts.length ?? 0,
    players: seats.map((s, i) => ({ name: s?.name ?? "Waiting…", joined: !!s, submitted: !!subs[i], checked: !!chks[i], left: left[i] })),
    phase,
    // The partner's bluff tag stays secret until the verdict.
    partnerClaims: subs[me] && subs[partner] ? subs[partner]!.claims.map(({ id, text, sketch }) => ({ id, text, ...(sketch ? { sketch } : {}) })) : null,
    verdict,
    notes: verdict ? meta.notes : null,
    error: phase === "error" ? all.verdictError : null,
    whose: meta.whose ?? "host",
    boards: meta.boards ?? [null, null],
    compare: verdict && all.merge && all.notesA && all.notesB
      ? { names: [seats[0]?.name ?? "Player 1", seats[1]?.name ?? "Player 2"], notesA: all.notesA, notesB: all.notesB, merge: parse<MergeResult>(all.merge)! }
      : null,
  };
}

/** A player leaves before the results. The other player is told, and the game stops there. */
export async function leaveRoom(code: string, player: 1 | 2, token: string) {
  const all = await load(code, player, token);
  if (all.verdict) return; // the game is over; nothing to leave
  await roomStore().set(code, `left${player}`, "1");
}

const sketchOk = (s: unknown): s is string => typeof s === "string" && s.startsWith("data:image/png;base64,") && s.length <= 150_000;

export async function submitWriteup(code: string, player: 1 | 2, token: string, claims: { text: string; isBluff?: boolean; unsure?: boolean; sketch?: string }[]) {
  const all = await load(code, player, token);
  if (all.left1 || all.left2) throw new RoomError("This game has ended because a player left.", 409);
  const meta = parse<Meta>(all.meta)!;
  const seat = parse<Seat>(all[`p${player}`])!;
  const list = claims.map((c) => ({ text: clean(c.text, 600), isBluff: !!c.isBluff, unsure: !!c.unsure, sketch: sketchOk(c.sketch) ? c.sketch : undefined })).filter((c) => c.text.length > 1).slice(0, 40);
  if (list.filter((c) => c.sketch).length > 2) throw new RoomError("Two sketches at most.");
  if (list.length < 3) throw new RoomError("Write at least 3 claims.");
  if (meta.bluffLab && list.filter((c) => c.isBluff).length !== 1) throw new RoomError("Tag exactly one claim as your bluff.");
  const sub: PlayerSubmission = {
    name: seat.name,
    claims: list.map((c, i) => ({ id: `P${player}_S${i + 1}`, text: c.text, ...(meta.bluffLab && c.isBluff ? { isBluff: true } : {}), ...(c.unsure && !c.isBluff ? { unsure: true } : {}), ...(c.sketch ? { sketch: c.sketch } : {}) })),
  };
  const ok = await roomStore().setIfAbsent(code, `sub${player}`, JSON.stringify(sub));
  if (!ok) throw new RoomError("You’ve already locked in.", 409);
}

export async function submitCheck(code: string, player: 1 | 2, token: string, check: PeerCheck) {
  const all = await load(code, player, token);
  if (all.left1 || all.left2) throw new RoomError("This game has ended because a player left.", 409);
  const partnerSub = parse<PlayerSubmission>(all[`sub${3 - player}`]);
  if (!partnerSub || !all[`sub${player}`]) throw new RoomError("Both players need to lock in first.");
  const ids = new Set(partnerSub.claims.map((c) => c.id));
  const marks: PeerCheck["marks"] = {};
  let bluffs = 0;
  for (const [id, m] of Object.entries(check.marks ?? {})) {
    if (!ids.has(id) || !["true", "error", "bluff"].includes(m)) continue;
    if (m === "bluff" && ++bluffs > 1) continue;
    marks[id] = m;
  }
  const reasons: Record<string, string> = {};
  for (const [id, r] of Object.entries(check.reasons ?? {})) if (ids.has(id) && r) reasons[id] = clean(r, 300);
  const clean_: PeerCheck = { marks, reasons, missingNotes: clean(check.missingNotes ?? "", 600) };
  const ok = await roomStore().setIfAbsent(code, `chk${player}`, JSON.stringify(clean_));
  if (!ok) throw new RoomError("You’ve already submitted your marking.", 409);
  return ensureVerdict(code);
}

/** Computes the verdict once both checks are in. A lock stops both players computing it. */
export async function ensureVerdict(code: string) {
  const store = roomStore();
  const all = await store.getAll(code);
  if (!all || all.verdict || !all.chk1 || !all.chk2) return;
  const lock = Number(all.verdictLock ?? 0);
  if (lock && Date.now() - lock < 150_000) return; // someone else is computing it
  if (lock) await store.set(code, "verdictLock", String(Date.now()));
  else if (!(await store.setIfAbsent(code, "verdictLock", String(Date.now())))) return;

  try {
    const meta = parse<Meta>(all.meta)!;
    const map = parse<SourceMap>(all.map)!;
    const subs = [parse<PlayerSubmission>(all.sub1)!, parse<PlayerSubmission>(all.sub2)!];
    const checks = [parse<PeerCheck>(all.chk1), parse<PeerCheck>(all.chk2)];
    const verdict = await judge(meta.notes, map, subs, checks);
    await store.set(code, "verdict", JSON.stringify(verdict));
  } catch (err) {
    await store.set(code, "verdictError", (err as Error).message);
    await store.set(code, "verdictLock", "1"); // expired lock: a retry may take over
  }
}

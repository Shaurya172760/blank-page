// Server only. Notes in Redis:
//   bp:note:{id}        the note (JSON)
//   bp:notes:{owner}    sorted set of the owner's note ids, newest first
//   bp:shared:{owner}   sorted set of notes friends shared with this owner
//   bp:acl:{id}         set of owners who redeemed a share code for the note
//   bp:share:{code}     note id for a share code (expires after 7 days)
import { randomBytes } from "node:crypto";
import { kv } from "./kv";
import { GUEST_TTL, type Owner } from "./identity";
import { LIMITS, type Note, type NoteSave, type NoteSummary } from "./model";
import { blocksText } from "./text";

const SHARE_TTL = 60 * 60 * 24 * 7;
const noteKey = (id: string) => `bp:note:${id}`;
const listKey = (owner: string) => `bp:notes:${owner}`;
const sharedKey = (owner: string) => `bp:shared:${owner}`;
const aclKey = (id: string) => `bp:acl:${id}`;

export class NoteError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const isGuest = (owner: string) => owner.startsWith("g:");

async function touchGuest(owner: string, ...keys: string[]) {
  if (!isGuest(owner)) return;
  await Promise.all(keys.map((k) => kv.expire(k, GUEST_TTL)));
}

async function read(id: string): Promise<Note | null> {
  if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) return null;
  const raw = await kv.get(noteKey(id));
  return raw ? (JSON.parse(raw) as Note) : null;
}

async function write(note: Note) {
  const json = JSON.stringify(note);
  if (json.length > LIMITS.noteBytes) throw new NoteError("This note is too big to save. Split it into two notes, or clear some handwriting.", 413);
  if (blocksText(note.blocks).length > LIMITS.totalText) throw new NoteError("This note is over 100,000 characters. Split it into two notes.", 413);
  await kv.set(noteKey(note.id), json, isGuest(note.owner) ? GUEST_TTL : undefined);
}

export const words = (text: string) => (text.match(/\S+/g) ?? []).length;

function summary(n: Note, owner: string): NoteSummary {
  return { id: n.id, title: n.title || "Untitled", board: n.board ?? null, updatedAt: n.updatedAt, words: words(blocksText(n.blocks)), ownerName: n.ownerName, mine: n.owner === owner };
}

export async function listNotes(owner: Owner): Promise<{ mine: NoteSummary[]; shared: NoteSummary[] }> {
  const [mineIds, sharedIds] = await Promise.all([kv.zlist(listKey(owner.id), 100), kv.zlist(sharedKey(owner.id), 50)]);
  const load = async (ids: string[]) => (await Promise.all(ids.map(read))).filter((n): n is Note => !!n);
  const [mine, shared] = await Promise.all([load(mineIds), load(sharedIds)]);
  return { mine: mine.map((n) => summary(n, owner.id)), shared: shared.map((n) => summary(n, owner.id)) };
}

export async function createNote(owner: Owner, init: Partial<NoteSave> = {}): Promise<Note> {
  const now = Date.now();
  const note: Note = {
    id: randomBytes(9).toString("base64url"),
    owner: owner.id,
    ownerName: owner.name,
    title: init.title ?? "",
    board: init.board ?? null,
    blocks: init.blocks ?? [{ id: "t1", kind: "text", text: "" }],
    source: init.source ?? null,
    dismissed: [],
    openFlags: [],
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await write(note);
  await kv.zadd(listKey(owner.id), now, note.id);
  await touchGuest(owner.id, listKey(owner.id));
  return note;
}

/** A note the owner wrote, or one a friend shared with them. */
export async function getNote(owner: Owner, id: string): Promise<Note> {
  const note = await read(id);
  if (!note) throw new NoteError("That note doesn't exist, or it has expired.", 404);
  if (note.owner !== owner.id && !(await kv.sismember(aclKey(id), owner.id))) throw new NoteError("That note hasn't been shared with you.", 403);
  return note;
}

/**
 * Adds lines to the end of one of the owner's notes, as a new text block. When `id` isn't theirs
 * (or is empty), a new note is made instead, so "Add to my notes" always lands somewhere.
 */
export async function appendToNote(owner: Owner, id: string | null, title: string, text: string): Promise<{ id: string; created: boolean }> {
  const clean = text.trim().slice(0, LIMITS.textBlock);
  if (!clean) throw new NoteError("Nothing to add.", 400);
  const note = id ? await read(id) : null;
  if (note && note.owner === owner.id && note.blocks.length < LIMITS.blocks) {
    const block = { id: `t${Date.now().toString(36)}`, kind: "text" as const, text: clean };
    const next: Note = { ...note, blocks: [...note.blocks, block], version: note.version + 1, updatedAt: Date.now() };
    await write(next);
    await kv.zadd(listKey(owner.id), next.updatedAt, note.id);
    return { id: note.id, created: false };
  }
  const made = await createNote(owner, { title: title.slice(0, LIMITS.title), blocks: [{ id: "t1", kind: "text", text: clean }] });
  return { id: made.id, created: true };
}

export async function saveNote(owner: Owner, id: string, save: NoteSave): Promise<Note> {
  const note = await read(id);
  if (!note || note.owner !== owner.id) throw new NoteError("You can only edit your own notes.", 403);
  if (save.version < note.version) throw new NoteError("This note was changed in another tab. Reload to see the latest version.", 409);
  const next: Note = { ...note, ...save, version: note.version + 1, updatedAt: Date.now() };
  await write(next);
  await kv.zadd(listKey(owner.id), next.updatedAt, id);
  await touchGuest(owner.id, listKey(owner.id), aclKey(id));
  return next;
}

export async function deleteNote(owner: Owner, id: string) {
  const note = await read(id);
  if (!note) return;
  if (note.owner !== owner.id) {
    // Removing a shared note only removes it from this person's list.
    await kv.zrem(sharedKey(owner.id), id);
    await kv.srem(aclKey(id), owner.id);
    return;
  }
  await kv.del(noteKey(id), aclKey(id));
  await kv.zrem(listKey(owner.id), id);
}

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export async function shareNote(owner: Owner, id: string): Promise<{ code: string; expiresAt: number }> {
  const note = await read(id);
  if (!note || note.owner !== owner.id) throw new NoteError("You can only share your own notes.", 403);
  const bytes = randomBytes(6);
  const code = [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  await kv.set(`bp:share:${code}`, id, SHARE_TTL);
  return { code, expiresAt: Date.now() + SHARE_TTL * 1000 };
}

export async function redeemShare(owner: Owner, code: string): Promise<Note> {
  code = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const id = code.length === 6 ? await kv.get(`bp:share:${code}`) : null;
  const note = id ? await read(id) : null;
  if (!note) throw new NoteError("That code doesn't match a note. Codes last 7 days.", 404);
  if (note.owner === owner.id) return note;
  await kv.sadd(aclKey(note.id), owner.id);
  await kv.zadd(sharedKey(owner.id), Date.now(), note.id);
  await touchGuest(owner.id, sharedKey(owner.id));
  return note;
}

/** Stops sharing: every friend who redeemed a code loses access. */
export async function unshareNote(owner: Owner, id: string) {
  const note = await read(id);
  if (!note || note.owner !== owner.id) throw new NoteError("You can only change sharing on your own notes.", 403);
  for (const friend of await kv.smembers(aclKey(id))) await kv.zrem(sharedKey(friend), id);
  await kv.del(aclKey(id));
}

/** Moves a guest's notes into an account the first time they sign in on this browser. */
export async function adoptGuestNotes(guest: string, user: Owner): Promise<number> {
  const ids = await kv.zlist(listKey(guest), 200);
  let moved = 0;
  for (const id of ids) {
    const note = await read(id);
    if (!note || note.owner !== guest) continue;
    const next = { ...note, owner: user.id, ownerName: user.name };
    await kv.set(noteKey(id), JSON.stringify(next));
    await kv.zadd(listKey(user.id), note.updatedAt, id);
    moved++;
  }
  // Notes friends shared with the guest come along too.
  for (const id of await kv.zlist(sharedKey(guest), 200)) {
    await kv.sadd(aclKey(id), user.id);
    await kv.zadd(sharedKey(user.id), Date.now(), id);
  }
  await kv.del(listKey(guest), sharedKey(guest));
  return moved;
}

export async function exportAll(owner: Owner) {
  const ids = await kv.zlist(listKey(owner.id), 500);
  const notes = (await Promise.all(ids.map(read))).filter((n): n is Note => !!n && n.owner === owner.id);
  return { exportedAt: new Date().toISOString(), account: owner.kind === "user" ? owner.name : "guest", notes };
}

export async function deleteAll(owner: Owner): Promise<number> {
  const ids = await kv.zlist(listKey(owner.id), 500);
  for (const id of ids) await deleteNote(owner, id);
  for (const id of await kv.zlist(sharedKey(owner.id), 500)) await kv.srem(aclKey(id), owner.id);
  await kv.del(listKey(owner.id), sharedKey(owner.id));
  return ids.length;
}

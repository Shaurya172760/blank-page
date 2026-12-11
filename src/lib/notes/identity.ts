// Server only. Who is asking: a signed-in account (username + password, no email), or a guest.
// Guests get a signed cookie automatically, so nobody has to sign up to try anything.
import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { kv } from "./kv";

export type AgeBand = "13-17" | "18+";

export interface Owner {
  /** "u:<name>" for accounts, "g:<id>" for guests */
  id: string;
  kind: "user" | "guest";
  name: string;
  ageBand: AgeBand | null;
}

interface UserRecord { name: string; salt: string; hash: string; ageBand: AgeBand; createdAt: number }

const GUEST = "bp_guest";
const USER = "bp_user";
const AGE = "bp_age";
export const GUEST_TTL = 60 * 60 * 24 * 30; // guest notes expire after 30 days unless saved to an account

function secret(): string {
  const s = process.env.SESSION_SECRET || process.env.GATE_TOKEN || process.env.GEMINI_API_KEY;
  if (s) return createHmac("sha256", s).update("blank-page sessions v1").digest("hex");
  if (process.env.NODE_ENV === "production") throw new Error("No secret configured for sessions");
  return "local-development-only";
}

const sign = (value: string) => `${value}.${createHmac("sha256", secret()).update(value).digest("base64url").slice(0, 32)}`;

function unsign(signed: string | undefined): string | null {
  if (!signed) return null;
  const i = signed.lastIndexOf(".");
  if (i < 1) return null;
  const value = signed.slice(0, i);
  const a = Buffer.from(sign(value));
  const b = Buffer.from(signed);
  return a.length === b.length && timingSafeEqual(a, b) ? value : null;
}

const cookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge });

export const NAME_RE = /^[a-z0-9_]{3,20}$/;

async function readUser(name: string): Promise<UserRecord | null> {
  const raw = await kv.get(`bp:acct:${name}`);
  return raw ? (JSON.parse(raw) as UserRecord) : null;
}

/** The current owner, or null if this browser has no session yet. */
export async function currentOwner(): Promise<Owner | null> {
  const jar = await cookies();
  const user = unsign(jar.get(USER)?.value);
  if (user) {
    const [name] = user.split("|");
    const rec = await readUser(name);
    if (rec) return { id: `u:${name}`, kind: "user", name, ageBand: rec.ageBand };
  }
  const guest = unsign(jar.get(GUEST)?.value);
  const age = unsign(jar.get(AGE)?.value) as AgeBand | null;
  if (guest) return { id: `g:${guest}`, kind: "guest", name: "Guest", ageBand: age === "13-17" || age === "18+" ? age : null };
  return null;
}

/** The current owner, creating a guest session if there is none. Only call from route handlers. */
export async function ensureOwner(): Promise<Owner> {
  const found = await currentOwner();
  if (found) return found;
  const id = randomBytes(9).toString("base64url");
  (await cookies()).set(GUEST, sign(id), cookieOpts(GUEST_TTL));
  return { id: `g:${id}`, kind: "guest", name: "Guest", ageBand: null };
}

export async function setGuestAge(band: AgeBand) {
  (await cookies()).set(AGE, sign(band), cookieOpts(GUEST_TTL));
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 32).toString("base64");
}

export class AuthError extends Error {}

export async function register(name: string, password: string, ageBand: AgeBand): Promise<Owner> {
  name = name.trim().toLowerCase();
  if (!NAME_RE.test(name)) throw new AuthError("Usernames are 3 to 20 letters, numbers or underscores.");
  if (password.length < 8 || password.length > 200) throw new AuthError("Use a password of at least 8 characters.");
  if (await readUser(name)) throw new AuthError("That username is taken.");
  const salt = randomBytes(16).toString("base64");
  const rec: UserRecord = { name, salt, hash: hashPassword(password, salt), ageBand, createdAt: Date.now() };
  await kv.set(`bp:acct:${name}`, JSON.stringify(rec));
  (await cookies()).set(USER, sign(`${name}|${Date.now()}`), cookieOpts(60 * 60 * 24 * 60));
  return { id: `u:${name}`, kind: "user", name, ageBand };
}

export async function login(name: string, password: string): Promise<Owner> {
  name = name.trim().toLowerCase();
  const rec = NAME_RE.test(name) ? await readUser(name) : null;
  const ok = rec ? timingSafeEqual(Buffer.from(hashPassword(password, rec.salt)), Buffer.from(rec.hash)) : false;
  if (!rec || !ok) throw new AuthError("That username and password don't match.");
  (await cookies()).set(USER, sign(`${name}|${Date.now()}`), cookieOpts(60 * 60 * 24 * 60));
  return { id: `u:${name}`, kind: "user", name, ageBand: rec.ageBand };
}

export async function logout() {
  (await cookies()).delete(USER);
}

/** The guest id in this browser, if any (used to move a guest's notes into a new account). */
export async function guestId(): Promise<string | null> {
  const g = unsign((await cookies()).get(GUEST)?.value);
  return g ? `g:${g}` : null;
}

export async function deleteAccount(name: string) {
  await kv.del(`bp:acct:${name}`);
  await logout();
}

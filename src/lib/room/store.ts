// Room storage: each room is a Redis hash with write-once fields per player, so two
// players writing at the same moment never overwrite each other. Uses Upstash Redis
// (connected through Vercel) in production and an in-memory map locally.
import { Redis } from "@upstash/redis";

const TTL_SECONDS = 60 * 60 * 12; // rooms and everything in them are deleted 12 hours after the last move

export interface RoomStore {
  getAll(code: string): Promise<Record<string, string> | null>;
  set(code: string, field: string, value: string): Promise<void>;
  setIfAbsent(code: string, field: string, value: string): Promise<boolean>;
  exists(code: string): Promise<boolean>;
}

export function redisFromEnv(): Redis | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token, automaticDeserialization: false }) : null;
}

export function toRecord(v: unknown): Record<string, string> | null {
  if (!v) return null;
  if (Array.isArray(v)) {
    const o: Record<string, string> = {};
    for (let i = 0; i + 1 < v.length; i += 2) o[String(v[i])] = String(v[i + 1]);
    return Object.keys(o).length ? o : null;
  }
  if (typeof v === "object") {
    const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, typeof x === "string" ? x : JSON.stringify(x)]));
    return Object.keys(o).length ? o : null;
  }
  return null;
}

class RedisStore implements RoomStore {
  constructor(private r: Redis) {}
  private key = (c: string) => `room:${c}`;
  async getAll(code: string) {
    // With automaticDeserialization off, the client returns a hash as a flat [field, value, ...]
    // array (an object in older versions); both are read into one object here.
    const v = (await this.r.hgetall(this.key(code))) as unknown;
    return toRecord(v);
  }
  async set(code: string, field: string, value: string) {
    await this.r.hset(this.key(code), { [field]: value });
    await this.r.expire(this.key(code), TTL_SECONDS);
  }
  async setIfAbsent(code: string, field: string, value: string) {
    const ok = await this.r.hsetnx(this.key(code), field, value);
    await this.r.expire(this.key(code), TTL_SECONDS);
    return ok === 1;
  }
  async exists(code: string) {
    return (await this.r.exists(this.key(code))) === 1;
  }
}

const g = globalThis as unknown as { __rooms?: Map<string, Record<string, string>> };
class MemoryStore implements RoomStore {
  private m = (g.__rooms ??= new Map());
  async getAll(code: string) { return this.m.get(code) ?? null; }
  async set(code: string, field: string, value: string) { this.m.set(code, { ...(this.m.get(code) ?? {}), [field]: value }); }
  async setIfAbsent(code: string, field: string, value: string) {
    const cur = this.m.get(code) ?? {};
    if (field in cur) return false;
    this.m.set(code, { ...cur, [field]: value });
    return true;
  }
  async exists(code: string) { return this.m.has(code); }
}

export function roomStore(): RoomStore {
  const r = redisFromEnv();
  return r ? new RedisStore(r) : new MemoryStore();
}

/** Writes, reads and deletes a short-lived key to prove the database answers. */
export async function storeCheck(): Promise<{ kind: string; ok: boolean; ms?: number; error?: string }> {
  const r = redisFromEnv();
  if (!r) return { kind: "memory", ok: false, error: "No Redis env vars found" };
  const t = Date.now();
  try {
    const key = `health:${t}`;
    await r.set(key, "ok", { ex: 30 });
    const v = await r.get(key);
    await r.del(key);
    return { kind: "redis", ok: v === "ok", ms: Date.now() - t };
  } catch (err) {
    return { kind: "redis", ok: false, error: (err as Error).message };
  }
}

const memoryCache = new Map<string, { value: string; until: number }>();

/** A plain key-value cache (Redis when configured, otherwise this server's memory). */
export async function cacheGet(key: string): Promise<string | null> {
  const r = redisFromEnv();
  if (r) return (await r.get<string>(`cache:${key}`)) ?? null;
  const hit = memoryCache.get(key);
  return hit && hit.until > Date.now() ? hit.value : null;
}

export async function cacheSet(key: string, value: string, seconds: number): Promise<void> {
  const r = redisFromEnv();
  if (r) { await r.set(`cache:${key}`, value, { ex: seconds }); return; }
  memoryCache.set(key, { value, until: Date.now() + seconds * 1000 });
}

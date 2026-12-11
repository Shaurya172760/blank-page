// Server only. The few Redis operations the notes feature needs, with an in-memory stand-in for
// local development (one server process, data lost on restart).
import { redisFromEnv } from "@/lib/room/store";

type Entry = { v: string; until?: number };
const mem = new Map<string, Entry>();
const zsets = new Map<string, Map<string, number>>();
const sets = new Map<string, Set<string>>();
const alive = (e?: Entry) => !!e && (!e.until || e.until > Date.now());

export const kv = {
  async get(key: string): Promise<string | null> {
    const r = redisFromEnv();
    if (r) return (await r.get<string>(key)) ?? null;
    const e = mem.get(key);
    return alive(e) ? e!.v : null;
  },
  async set(key: string, value: string, seconds?: number): Promise<void> {
    const r = redisFromEnv();
    if (r) { await (seconds ? r.set(key, value, { ex: seconds }) : r.set(key, value)); return; }
    mem.set(key, { v: value, until: seconds ? Date.now() + seconds * 1000 : undefined });
  },
  async del(...keys: string[]): Promise<void> {
    if (!keys.length) return;
    const r = redisFromEnv();
    if (r) { await r.del(...keys); return; }
    for (const k of keys) { mem.delete(k); zsets.delete(k); sets.delete(k); }
  },
  /** Sets or clears the expiry on a key (seconds = 0 clears it). */
  async expire(key: string, seconds: number): Promise<void> {
    const r = redisFromEnv();
    if (r) { await (seconds ? r.expire(key, seconds) : r.persist(key)); return; }
    const e = mem.get(key);
    if (e) e.until = seconds ? Date.now() + seconds * 1000 : undefined;
  },
  async zadd(key: string, score: number, member: string): Promise<void> {
    const r = redisFromEnv();
    if (r) { await r.zadd(key, { score, member }); return; }
    if (!zsets.has(key)) zsets.set(key, new Map());
    zsets.get(key)!.set(member, score);
  },
  async zrem(key: string, member: string): Promise<void> {
    const r = redisFromEnv();
    if (r) { await r.zrem(key, member); return; }
    zsets.get(key)?.delete(member);
  },
  /** Newest first. */
  async zlist(key: string, limit = 200): Promise<string[]> {
    const r = redisFromEnv();
    if (r) return (await r.zrange<string[]>(key, 0, limit - 1, { rev: true })) ?? [];
    return [...(zsets.get(key) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([m]) => m);
  },
  async sadd(key: string, member: string): Promise<void> {
    const r = redisFromEnv();
    if (r) { await r.sadd(key, member); return; }
    if (!sets.has(key)) sets.set(key, new Set());
    sets.get(key)!.add(member);
  },
  async srem(key: string, member: string): Promise<void> {
    const r = redisFromEnv();
    if (r) { await r.srem(key, member); return; }
    sets.get(key)?.delete(member);
  },
  async sismember(key: string, member: string): Promise<boolean> {
    const r = redisFromEnv();
    if (r) return (await r.sismember(key, member)) === 1;
    return sets.get(key)?.has(member) ?? false;
  },
  async smembers(key: string): Promise<string[]> {
    const r = redisFromEnv();
    if (r) return (await r.smembers(key)) ?? [];
    return [...(sets.get(key) ?? [])];
  },
};

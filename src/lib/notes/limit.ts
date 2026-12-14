// Server only. Per-person limits on the AI routes, so nobody can drain the AI credit.
import { Ratelimit } from "@upstash/ratelimit";
import { redisFromEnv } from "@/lib/room/store";

type Bucket = "check" | "transcribe" | "merge" | "retry" | "dispute" | "roomCreate" | "roomLookup" | "classmate";
const RULES: Record<Bucket, { tokens: number; window: `${number} h` }> = {
  check: { tokens: 400, window: "1 h" }, // sentences checked per hour
  transcribe: { tokens: 40, window: "1 h" }, // handwriting conversions per hour
  merge: { tokens: 20, window: "1 h" }, // note merges per hour
  retry: { tokens: 120, window: "1 h" }, // "have another go" answers marked per hour
  dispute: { tokens: 60, window: "1 h" }, // "Disagree" reports per hour
  roomCreate: { tokens: 20, window: "1 h" }, // rooms made per hour (each indexes notes with AI)
  roomLookup: { tokens: 60, window: "1 h" }, // room codes tried per hour, so codes can't be guessed
  classmate: { tokens: 30, window: "1 h" }, // simulated classmates written per hour
};

const limiters = new Map<Bucket, Ratelimit>();
const local = new Map<string, { used: number; until: number }>();

/** Spends `cost` from the owner's bucket. Returns false when they are over the limit. */
export async function spend(bucket: Bucket, owner: string, cost = 1): Promise<boolean> {
  const rule = RULES[bucket];
  const redis = redisFromEnv();
  if (redis) {
    if (!limiters.has(bucket)) {
      limiters.set(bucket, new Ratelimit({
        redis,
        prefix: `bp:rl:${bucket}`,
        limiter: Ratelimit.slidingWindow(rule.tokens, rule.window),
        timeout: 2000,
      }));
    }
    const r = await limiters.get(bucket)!.limit(owner, { rate: cost });
    return r.success;
  }
  const key = `${bucket}:${owner}`;
  const now = Date.now();
  const e = local.get(key);
  if (!e || e.until < now) { local.set(key, { used: cost, until: now + 3_600_000 }); return cost <= rule.tokens; }
  e.used += cost;
  return e.used <= rule.tokens;
}

/** The caller's address, for limits on routes that work without an account. */
export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return `ip:${fwd || req.headers.get("x-real-ip") || "local"}`;
}

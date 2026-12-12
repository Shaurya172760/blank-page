// Server only. Per-person limits on the AI routes, so nobody can drain the AI credit.
import { Ratelimit } from "@upstash/ratelimit";
import { redisFromEnv } from "@/lib/room/store";

type Bucket = "check" | "transcribe" | "merge" | "retry" | "dispute";
const RULES: Record<Bucket, { tokens: number; window: `${number} h` }> = {
  check: { tokens: 400, window: "1 h" }, // sentences checked per hour
  transcribe: { tokens: 40, window: "1 h" }, // handwriting conversions per hour
  merge: { tokens: 20, window: "1 h" }, // note merges per hour
  retry: { tokens: 120, window: "1 h" }, // "have another go" answers marked per hour
  dispute: { tokens: 60, window: "1 h" }, // "Disagree" reports per hour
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

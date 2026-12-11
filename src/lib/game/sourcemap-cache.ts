// Server only. The same notes always get the same concept list, so scores from a re-blurt
// two days later are measured against the same C1..Cn as the first try (and cost no AI call).
import { createHash } from "node:crypto";
import { cacheGet, cacheSet } from "@/lib/room/store";
import { buildSourceMap } from "./sourcemap";
import { SourceMapSchema, type SourceMap } from "./types";

const VERSION = "sm2"; // bump when the indexing prompt changes
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export function notesKey(notes: string): string {
  const text = notes.replace(/\s+/g, " ").trim();
  return `${VERSION}:${createHash("sha256").update(text).digest("hex")}`;
}

export async function cachedSourceMap(notes: string): Promise<SourceMap & { cached?: boolean }> {
  const key = notesKey(notes);
  try {
    const hit = await cacheGet(key);
    if (hit) {
      const parsed = SourceMapSchema.safeParse(JSON.parse(hit));
      if (parsed.success) return { ...parsed.data, cached: true };
    }
  } catch (err) {
    console.warn("[sourcemap] cache read failed:", (err as Error).message);
  }
  const map = await buildSourceMap(notes);
  // Awaited: a serverless function can be frozen as soon as it responds.
  await cacheSet(key, JSON.stringify(map), THIRTY_DAYS).catch((err) => console.warn("[sourcemap] cache write failed:", err.message));
  return map;
}

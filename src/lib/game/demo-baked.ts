// Pre-computed source maps and AI verdicts for the demo packs, so the full demo runs with
// no API key and no waiting. Generated with /api/gate?bake=N and checked by tests/baked.test.ts.
import type { SourceMap, VerdictResponse } from "./types";
import data from "./demo-baked.json";

export const BAKED = data as unknown as Record<string, { sourceMap: SourceMap; raw: VerdictResponse }>;

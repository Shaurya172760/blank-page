// Per-concept marking: for every concept in the notes, did each player state it, partly state it,
// or leave it out? The first pass judges all concepts; a second pass, worded differently, looks
// again at every concept the first pass called absent. Code checks every quote against what the
// student actually wrote, and scoring (score.ts) turns the two passes into a status:
//   covered / partial: the first pass found it, with a real quote from a usable line
//   wrong:   the only line about it contradicts the notes (the audit says so)
//   unsure:  the two checks disagree, so it is neither credited nor counted as missed
//   missed:  both checks agree it isn't there
import { z } from "zod";
import { generateJSON } from "@/lib/ai/provider";
import { findQuote } from "@/lib/engine/verify";
import { SYSTEM } from "./sourcemap";
import type { PlayerSubmission, SourceMap } from "./types";

const nullStr = z.string().nullish().transform((v) => v ?? null);
const lower = (v: unknown) => (typeof v === "string" ? v.toLowerCase().trim() : v);

const FirstSchema = z.object({
  players: z.array(z.object({
    player: z.coerce.number(),
    concepts: z.array(z.object({
      conceptId: z.string(),
      status: z.preprocess(lower, z.enum(["present", "partial", "absent"])).catch("absent"),
      claimIds: z.array(z.string()).default([]),
      quote: nullStr,
      missing: nullStr,
    })).default([]),
  })).default([]),
});

const SecondSchema = z.object({
  players: z.array(z.object({
    player: z.coerce.number(),
    concepts: z.array(z.object({
      conceptId: z.string(),
      found: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase() === "true" : v), z.boolean()).catch(false),
      claimIds: z.array(z.string()).default([]),
      quote: nullStr,
    })).default([]),
  })).default([]),
});

export interface ConceptEvidence {
  first: "present" | "partial" | "absent";
  /** The first pass's quote really is in the lines it cited. */
  firstQuoteOk: boolean;
  firstClaimIds: string[];
  /** For partial: what the student left out. */
  missing: string | null;
  /** Second look at an absent concept: found, with a real quote. Undefined when not re-checked. */
  second?: boolean;
}

/** Evidence per player (1-based, like the claim ids) per concept id. */
export type Coverage = Record<number, Record<string, ConceptEvidence>>;

const conceptLines = (map: SourceMap, only?: Set<string>) =>
  map.concepts.filter((c) => !only || only.has(c.id)).map((c) => `${c.id}: ${c.title}. Key fact: ${c.keyFact}`).join("\n");

const playerLines = (subs: PlayerSubmission[], i: number) =>
  subs[i].claims.map((c) => `  ${c.id}: ${c.text}`).join("\n");

/** True when `quote` is really in the cited lines (or, with no ids, anywhere in the player's lines). */
function quoteInLines(quote: string | null, ids: string[], sub: PlayerSubmission): boolean {
  if (!quote) return false;
  const cited = ids.length ? sub.claims.filter((c) => ids.includes(c.id)) : sub.claims;
  return findQuote(quote, cited.map((c) => c.text).join(" ")).found;
}

export async function firstPass(map: SourceMap, subs: PlayerSubmission[]): Promise<Coverage> {
  const players = subs.map((s, i) => `PLAYER ${i + 1} wrote:\n${playerLines(subs, i)}`).join("\n\n");
  const res = await generateJSON({
    task: "coverage",
    system: SYSTEM,
    temperature: 0,
    schema: FirstSchema,
    prompt: `For each player and for EVERY concept below, decide how much of the concept's key fact the player wrote down.
- "present": they state the key fact (their own words are fine).
- "partial": they mention the concept but leave out part of the key fact. Put what they left out in "missing" (a few words).
- "absent": they don't state it, or they only name the topic without the fact. If the only line about it is wrong, use "absent".
For present and partial, "claimIds" lists the line ids that state it and "quote" copies a VERBATIM span from those lines (never shorten it with "...").
Judge only what is written. Don't give credit for facts that merely follow from what they wrote.

Return JSON: {"players":[{"player":1,"concepts":[{"conceptId":"C1","status":"present","claimIds":["P1_S2"],"quote":"...","missing":null}]}]}

CONCEPTS:
${conceptLines(map)}

<student_claims>
${players}
</student_claims>`,
  });
  const out: Coverage = {};
  const known = new Set(map.concepts.map((c) => c.id));
  for (const p of res.players) {
    const sub = subs[p.player - 1];
    if (!sub) continue;
    out[p.player] = {};
    for (const c of p.concepts) {
      if (!known.has(c.conceptId)) continue;
      const ids = c.claimIds.filter((id) => sub.claims.some((k) => k.id === id));
      out[p.player][c.conceptId] = {
        first: c.status,
        firstQuoteOk: c.status !== "absent" && quoteInLines(c.quote, ids, sub),
        firstClaimIds: ids,
        missing: c.status === "partial" ? c.missing : null,
      };
    }
    // A concept the model skipped counts as absent, so it still gets the second look.
    for (const id of known) out[p.player][id] ??= { first: "absent", firstQuoteOk: false, firstClaimIds: [], missing: null };
  }
  return out;
}

/** Looks again, worded differently, at every concept the first pass didn't find with a real quote. */
export async function secondPass(map: SourceMap, subs: PlayerSubmission[], cov: Coverage): Promise<Coverage> {
  const todo = subs.map((_, i) => {
    const ev = cov[i + 1] ?? {};
    return new Set(map.concepts.filter((c) => !ev[c.id] || ev[c.id].first === "absent" || !ev[c.id].firstQuoteOk).map((c) => c.id));
  });
  if (todo.every((t) => t.size === 0)) return cov;
  const blocks = subs
    .map((_, i) => todo[i].size ? `PLAYER ${i + 1}\nFacts to look for:\n${conceptLines(map, todo[i])}\nWhat they wrote:\n${playerLines(subs, i)}` : "")
    .filter(Boolean).join("\n\n");
  const res = await generateJSON({
    task: "coverage-recheck",
    system: SYSTEM,
    temperature: 0,
    schema: SecondSchema,
    prompt: `A first marker thought these facts were missing from each student's write-up. Check again, carefully.
For each fact, look through the student's lines for any line that states it, even in different words, with different examples, or split across two lines.
"found" is true only if you can copy a VERBATIM span from their lines that states the fact (into "quote", with the line ids in "claimIds"). Naming the topic without the fact is not enough.

Return JSON: {"players":[{"player":1,"concepts":[{"conceptId":"C3","found":false,"claimIds":[],"quote":null}]}]}

<student_claims>
${blocks}
</student_claims>`,
  });
  const out: Coverage = structuredClone(cov);
  for (const p of res.players) {
    const sub = subs[p.player - 1];
    if (!sub || !todo[p.player - 1]) continue;
    out[p.player] ??= {};
    for (const c of p.concepts) {
      if (!todo[p.player - 1].has(c.conceptId)) continue;
      const ids = c.claimIds.filter((id) => sub.claims.some((k) => k.id === id));
      const ev = out[p.player][c.conceptId] ?? { first: "absent", firstQuoteOk: false, firstClaimIds: [], missing: null };
      ev.second = c.found && quoteInLines(c.quote, ids, sub);
      out[p.player][c.conceptId] = ev;
    }
  }
  // Anything the second pass didn't answer stays "not found".
  subs.forEach((_, i) => { for (const id of todo[i]) if (out[i + 1]?.[id] && out[i + 1][id].second === undefined) out[i + 1][id].second = false; });
  return out;
}

/** Both passes; returns null if the first fails, so marking falls back to the line audits alone. */
export async function checkCoverage(map: SourceMap, subs: PlayerSubmission[]): Promise<Coverage | null> {
  let cov: Coverage;
  try { cov = await firstPass(map, subs); } catch (err) { console.warn("[coverage] first pass failed:", (err as Error).message); return null; }
  try { return await secondPass(map, subs, cov); } catch (err) {
    console.warn("[coverage] second pass failed:", (err as Error).message);
    return cov; // without the second look, absent concepts are scored as before
  }
}

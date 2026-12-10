import { generateJSON } from "@/lib/ai/provider";
import { findQuote } from "@/lib/engine/verify";
import { MAX_NOTES_CHARS } from "@/lib/limits";
import { SYSTEM } from "./sourcemap";
import { scorePlayers } from "./score";
import { matchMissingLocally, simulateFriendCheck } from "./friend";
import type { ClaimAudit, Drill, GroundTruth, PeerCheck, PlayerSubmission, SourceMap, Verdict, VerdictResponse } from "./types";
import { VerdictResponseSchema } from "./types";

const MARK_WORD = { true: "TRUE", error: "ERROR", bluff: "THE BLUFF" } as const;

export function buildVerdictPrompt(notes: string, map: SourceMap, subs: PlayerSubmission[], checks: (PeerCheck | null)[]) {
  const concepts = map.concepts.map((c) => `${c.id} [${c.importance}] ${c.title}: ${c.keyFact}`).join("\n");
  const players = subs
    .map((s, i) => {
      const lines = s.claims.map((c) => `  ${c.id}${c.isBluff ? " [TAGGED AS BLUFF by its author]" : ""}: ${c.text}`).join("\n");
      return `PLAYER ${i + 1} (${s.name}) wrote:\n${lines}`;
    })
    .join("\n\n");
  const checkText = checks
    .map((ch, i) => {
      if (!ch || subs.length < 2) return "";
      const partner = subs[1 - i];
      const marks = partner.claims.map((c) => `  ${c.id}: marked ${MARK_WORD[ch.marks[c.id] ?? "true"]}${ch.reasons?.[c.id] ? ` (reason: ${ch.reasons[c.id]})` : ""}`).join("\n");
      return `PLAYER ${i + 1} checked PLAYER ${2 - i}'s claims:\n${marks}\n  Said player ${2 - i} missed: "${ch.missingNotes || "(nothing)"}"`;
    })
    .filter(Boolean)
    .join("\n\n");

  return `Judge every claim against the notes and the concept list, then coach each player.

1) "audits": one entry for EVERY claim id listed below.
   - "groundTruth":
     SUPPORTED = the notes say this (paraphrase is fine).
     REAL_ERROR = it contradicts the notes and was NOT tagged as a bluff.
     VALID_BLUFF = it was tagged as a bluff AND it contradicts the notes.
     ACCIDENTAL_TRUTH = it was tagged as a bluff BUT the notes say it is true.
     UNVERIFIABLE = the notes do not cover it (never call it wrong just because it isn't in the notes).
   - "conceptId": the concept it is about (null if none).
   - "evidenceQuote": a VERBATIM span from the NOTES that shows it is right or wrong (null only for UNVERIFIABLE).
   - "explanation": one short sentence to the student.
   - "correction": for REAL_ERROR or VALID_BLUFF, the corrected statement; otherwise null.
   Spelling mistakes and informal wording are fine.
2) "missingFlags": for each player who checked a partner, map what they said their partner "missed" to concept ids (empty array if nothing matches).
3) "players": for each player, "coachLine" (one friendly sentence from a mascot about their biggest win or gap) and up to 3 "drills" aimed ONLY at their gaps:
   - type "fix": rewrite one of their own wrong sentences. "question" = their sentence, "answer" = the corrected sentence. reason OWN_ERROR.
   - type "cloze": fill in the blank for a concept they missed (prefer shared blind spots). "sourceQuote" = verbatim notes span, "clozeAnswer" = one key word or short phrase that appears exactly inside sourceQuote; "question" = sourceQuote with that phrase replaced by "_____". reason MISSED_CONCEPT or SHARED_BLIND_SPOT.
   - type "bluff_why": why their partner's bluff (or their own accidental truth / a false alarm they made) is wrong or right. reason BLUFF or CHECKER_FALSE_ALARM.
   Every drill needs "advice" (one practical sentence), "targetConceptId", and "sourceQuote" (verbatim from the notes). clozeAnswer is null unless type is cloze.

Return JSON: {"audits":[...],"missingFlags":[{"checker":1,"conceptIds":[]}],"players":[{"player":1,"coachLine":"","drills":[]}]}

CONCEPTS:
${concepts}

${players}

${checkText}

NOTES:
"""
${notes.slice(0, MAX_NOTES_CHARS)}
"""`;
}

/** Applies the rules the AI must follow; anything it can't back with a real quote is downgraded. */
export function verifyVerdict(
  notes: string,
  map: SourceMap,
  subs: PlayerSubmission[],
  raw: VerdictResponse,
): { audits: Record<string, ClaimAudit>; dropped: number; missingFlags: Record<number, string[]>; coach: Record<number, { coachLine: string; drills: Drill[] }> } {
  const clipped = notes.slice(0, MAX_NOTES_CHARS);
  const conceptIds = new Set(map.concepts.map((c) => c.id));
  const byId = new Map(raw.audits.map((a) => [a.claimId, a]));
  const audits: Record<string, ClaimAudit> = {};
  let dropped = 0;

  for (const s of subs) {
    for (const c of s.claims) {
      const a = byId.get(c.id);
      if (!a) {
        audits[c.id] = { claimId: c.id, groundTruth: "UNVERIFIABLE", conceptId: null, evidenceQuote: null, explanation: "This one wasn't checked.", correction: null };
        continue;
      }
      let truth: GroundTruth = a.groundTruth;
      // Keep bluff labels consistent with what the author actually tagged.
      if (c.isBluff && truth === "SUPPORTED") truth = "ACCIDENTAL_TRUTH";
      if (c.isBluff && truth === "REAL_ERROR") truth = "VALID_BLUFF";
      if (!c.isBluff && truth === "VALID_BLUFF") truth = "REAL_ERROR";
      if (!c.isBluff && truth === "ACCIDENTAL_TRUTH") truth = "SUPPORTED";
      // A verdict other than UNVERIFIABLE needs a real quote from the notes.
      const quoteOk = !!a.evidenceQuote && findQuote(a.evidenceQuote, clipped).found;
      if (truth !== "UNVERIFIABLE" && !quoteOk) {
        dropped++;
        audits[c.id] = { ...a, groundTruth: "UNVERIFIABLE", evidenceQuote: null, explanation: "Couldn't confirm this against your notes.", correction: null };
        continue;
      }
      audits[c.id] = {
        ...a,
        groundTruth: truth,
        conceptId: a.conceptId && conceptIds.has(a.conceptId) ? a.conceptId : null,
        correction: truth === "REAL_ERROR" || truth === "VALID_BLUFF" ? a.correction : null,
      };
      // A supported claim must map to a concept to count towards coverage.
      if (truth === "SUPPORTED" && !audits[c.id].conceptId) {
        const hit = map.concepts.find((k) => findQuote(k.exactQuote, a.evidenceQuote!, 0.6).found || findQuote(a.evidenceQuote!, k.exactQuote, 0.6).found);
        if (hit) audits[c.id].conceptId = hit.id;
      }
    }
  }

  const missingFlags: Record<number, string[]> = {};
  for (const f of raw.missingFlags) missingFlags[f.checker] = f.conceptIds.filter((id) => conceptIds.has(id));

  const coach: Record<number, { coachLine: string; drills: Drill[] }> = {};
  for (const p of raw.players) {
    const drills = p.drills
      .filter((d) => findQuote(d.sourceQuote, clipped).found)
      .filter((d) => d.type !== "cloze" || (!!d.clozeAnswer && d.sourceQuote.toLowerCase().includes(d.clozeAnswer.toLowerCase())))
      .map((d) => ({ ...d, targetConceptId: d.targetConceptId && conceptIds.has(d.targetConceptId) ? d.targetConceptId : null }))
      .slice(0, 3);
    coach[p.player] = { coachLine: p.coachLine, drills };
  }
  return { audits, dropped, missingFlags, coach };
}

/** The one AI call that judges every claim for every player. */
export async function judgeRaw(
  notes: string,
  map: SourceMap,
  subs: PlayerSubmission[],
  checks: (PeerCheck | null)[],
): Promise<VerdictResponse> {
  return generateJSON({
    task: "verdict",
    system: SYSTEM,
    prompt: buildVerdictPrompt(notes, map, subs, checks),
    schema: VerdictResponseSchema,
  });
}

export async function judge(
  notes: string,
  map: SourceMap,
  subs: PlayerSubmission[],
  checks: (PeerCheck | null)[],
  opts: { simulateFriend?: boolean } = {},
): Promise<Verdict> {
  const raw = await judgeRaw(notes, map, subs, opts.simulateFriend ? [checks[0], null] : checks);
  return assemble(notes, map, subs, checks, raw, opts);
}

/**
 * Verifies the raw AI output and computes every score in code.
 * With simulateFriend, player 2 is the simulated classmate: their check of player 1 is
 * generated here from the verified audits.
 */
export function assemble(
  notes: string, map: SourceMap, subs: PlayerSubmission[], checks: (PeerCheck | null)[], raw: VerdictResponse,
  opts: { simulateFriend?: boolean; localMissing?: boolean } = {},
): Verdict {
  const v = verifyVerdict(notes, map, subs, raw);
  const finalChecks = [...checks];
  const missingFlags = { ...v.missingFlags };

  if (opts.localMissing && checks[0]) missingFlags[1] = matchMissingLocally(checks[0].missingNotes, map.concepts);

  if (opts.simulateFriend && subs.length === 2) {
    const covered = new Set(subs[0].claims.filter((c) => v.audits[c.id]?.groundTruth === "SUPPORTED").map((c) => v.audits[c.id].conceptId));
    const missed = map.concepts.filter((c) => !covered.has(c.id)).map((c) => c.id);
    const sim = simulateFriendCheck(subs[0], v.audits, map.concepts, missed);
    finalChecks[1] = sim.check;
    missingFlags[2] = sim.flaggedConceptIds;
  }

  const { players, sharedBlindSpotIds } = scorePlayers(map, subs, finalChecks, v.audits, missingFlags, v.coach);
  return { sourceMap: map, submissions: subs, checks: finalChecks, audits: v.audits, players, sharedBlindSpotIds, droppedQuotes: v.dropped };
}

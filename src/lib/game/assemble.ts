// Pure verification and scoring of a raw AI verdict. No AI calls here, so it also runs in the
// browser (used by the no-API-key demo with pre-baked verdicts).
import { findQuote, isNoise, sharesContent } from "@/lib/engine/verify";
import { MAX_NOTES_CHARS } from "@/lib/limits";
import { scorePlayers } from "./score";
import { matchMissingLocally, simulateFriendCheck } from "./friend";
import type { Coverage } from "./coverage";
import type { ClaimAudit, Drill, GroundTruth, PeerCheck, PlayerSubmission, SourceMap, Verdict, VerdictResponse } from "./types";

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
      if (isNoise(c.text)) {
        audits[c.id] = { claimId: c.id, groundTruth: "UNVERIFIABLE", conceptId: null, evidenceQuote: null, explanation: "Too short or unclear to check. Write it as a full sentence next time.", correction: null };
        continue;
      }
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
      // ...and that quote has to be about the same thing the student wrote.
      if (truth !== "UNVERIFIABLE" && !sharesContent(c.text, a.evidenceQuote!)) {
        dropped++;
        audits[c.id] = { ...a, groundTruth: "UNVERIFIABLE", conceptId: null, evidenceQuote: null, explanation: "Couldn't match this to anything in your notes.", correction: null };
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

/** Corrections the AI judged right, by checker. Code still checks each was on a wrong, marked line. */
function fixesBy(raw: VerdictResponse): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const f of raw.fixes ?? []) if (f.right) (out[f.checker] ??= []).push(f.claimId);
  return out;
}

/**
 * Verifies the raw AI output and computes every score in code.
 * With simulateFriend, player 2 is the simulated classmate: their check of player 1 is
 * generated here from the verified audits.
 */
export function assemble(
  notes: string, map: SourceMap, subs: PlayerSubmission[], checks: (PeerCheck | null)[], raw: VerdictResponse,
  opts: { simulateFriend?: boolean; localMissing?: boolean } = {},
  evidence: Coverage | null = null,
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

  const { players, sharedBlindSpotIds } = scorePlayers(map, subs, finalChecks, v.audits, missingFlags, v.coach, evidence, fixesBy(raw));
  return { sourceMap: map, submissions: subs, checks: finalChecks, audits: v.audits, players, sharedBlindSpotIds, droppedQuotes: v.dropped, conceptsChecked: !!evidence };
}

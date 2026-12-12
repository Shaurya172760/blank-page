// Pure scoring: everything the game reports about players and checkers is computed here
// from the verified per-claim audits. The AI never decides scores.
import type { Coverage } from "./coverage";
import type {
  CheckerStats, ConceptStatus, ClaimAudit, Concept, Drill, GroundTruth, PeerCheck, PlayerResult, PlayerSubmission, SourceMap,
} from "./types";

const WRONG: GroundTruth[] = ["REAL_ERROR", "VALID_BLUFF"];
const RIGHT: GroundTruth[] = ["SUPPORTED", "ACCIDENTAL_TRUTH"];

export const POINTS = {
  concept: 1, // each concept you recalled correctly
  bluffFooled: 3, // your bluff got past your partner
  bluffCaught: 3, // you named your partner's bluff
  errorCaught: 2, // you flagged a real mistake
  missingFlagged: 1, // you named a concept your partner missed
  fixRight: 2, // your correction of a wrong line (or the bluff) was right
  falseAlarm: -1, // you flagged something that was right
};

/**
 * Weighted share of the notes recalled (core 2, detail 1). A partly stated concept earns half;
 * an "unsure" one (the two checks disagreed) is left out of the total either way.
 */
export function coverage(concepts: Concept[], covered: Set<string>, partial: Set<string> = new Set(), unsure: Set<string> = new Set()): number {
  let total = 0, got = 0;
  for (const c of concepts) {
    if (unsure.has(c.id)) continue;
    const w = c.importance === "core" ? 2 : 1;
    total += w;
    if (covered.has(c.id)) got += w;
    else if (partial.has(c.id)) got += w / 2;
  }
  return total ? Math.round((got / total) * 100) : 0;
}

/**
 * Turns the per-concept evidence and the line audits into one status per concept. Without
 * evidence for a concept (the check failed, or a pre-baked demo), it falls back to the audits:
 * a supported line about it means covered.
 */
export function conceptStatuses(
  sourceMap: SourceMap, sub: PlayerSubmission, audits: Record<string, ClaimAudit>, ev: Coverage[number] | undefined,
): Record<string, ConceptStatus> {
  const byId = new Map(sub.claims.map((c) => [c.id, c]));
  const auditCovered = new Set(sub.claims.filter((c) => audits[c.id]?.groundTruth === "SUPPORTED").map((c) => audits[c.id].conceptId).filter(Boolean));
  const auditWrong = new Set(sub.claims.filter((c) => audits[c.id]?.groundTruth === "REAL_ERROR").map((c) => audits[c.id].conceptId).filter(Boolean));
  // A line can earn credit only if it isn't the author's bluff and the audit didn't find it wrong.
  const usable = (ids: string[]) => ids.some((id) => {
    const c = byId.get(id);
    return !!c && !c.isBluff && !WRONG.includes(audits[id]?.groundTruth ?? "UNVERIFIABLE");
  });
  const out: Record<string, ConceptStatus> = {};
  for (const c of sourceMap.concepts) {
    const e = ev?.[c.id];
    if (!e) { out[c.id] = auditCovered.has(c.id) ? "covered" : auditWrong.has(c.id) ? "wrong" : "missed"; continue; }
    const credited = e.firstQuoteOk && usable(e.firstClaimIds);
    if (credited && e.first === "present") out[c.id] = "covered";
    else if (credited && e.first === "partial") out[c.id] = "partial";
    else if (auditWrong.has(c.id)) out[c.id] = "wrong";
    // The two checks (or a check and the audit) disagree: neither credit nor a miss.
    else if (e.second || auditCovered.has(c.id)) out[c.id] = "unsure";
    else out[c.id] = "missed";
  }
  return out;
}

/** How well `check` (by the checker) judged `partner`'s claims. */
export function checkerStats(
  partner: PlayerSubmission,
  check: PeerCheck,
  audits: Record<string, ClaimAudit>,
  partnerMissed: Set<string>,
  flaggedMissing: string[],
  fixes: string[] = [],
): CheckerStats {
  const stats: CheckerStats = {
    realErrorsCaught: 0, totalRealErrors: 0, bluffCaught: null, bluffMarkedAsError: false,
    falseAlarms: [], missedErrors: [], missingFlaggedCorrectly: [], auditScore: null,
  };
  let caught = 0, missed = 0;
  for (const c of partner.claims) {
    const truth = audits[c.id]?.groundTruth ?? "UNVERIFIABLE";
    const mark = check.marks[c.id] ?? "true";
    if (truth === "REAL_ERROR") {
      stats.totalRealErrors++;
      if (mark !== "true") { stats.realErrorsCaught++; caught++; }
      else { stats.missedErrors.push(c.id); missed++; }
    } else if (truth === "VALID_BLUFF") {
      stats.bluffCaught = mark === "bluff";
      stats.bluffMarkedAsError = mark === "error";
      if (mark !== "true") caught++; else missed++;
    } else if (truth === "ACCIDENTAL_TRUTH" && mark === "bluff") {
      // They found the line the author planted; it just happens to be true. Not a false alarm.
    } else if (RIGHT.includes(truth) && mark !== "true") {
      stats.falseAlarms.push(c.id);
    }
  }
  const chances = caught + missed + stats.falseAlarms.length;
  stats.auditScore = chances ? Math.round((caught / chances) * 100) : null;
  stats.missingFlaggedCorrectly = [...new Set(flaggedMissing)].filter((id) => partnerMissed.has(id));
  // A correction only counts on a line that really was wrong and that they marked.
  stats.fixesRight = fixes.filter((id) => {
    const t = audits[id]?.groundTruth;
    return (t === "REAL_ERROR" || t === "VALID_BLUFF") && (check.marks[id] ?? "true") !== "true" && !!check.reasons?.[id]?.trim();
  });
  return stats;
}

export function scorePlayers(
  sourceMap: SourceMap,
  submissions: PlayerSubmission[],
  checks: (PeerCheck | null)[],
  audits: Record<string, ClaimAudit>,
  missingFlags: Record<number, string[]>,
  coach: Record<number, { coachLine: string; drills: Drill[] }>,
  evidence: Coverage | null = null,
  fixes: Record<number, string[]> = {},
): { players: PlayerResult[]; sharedBlindSpotIds: string[] } {
  const statuses = submissions.map((s, i) => conceptStatuses(sourceMap, s, audits, evidence?.[i + 1]));
  const ids = (i: number, ...want: ConceptStatus[]) => new Set(Object.entries(statuses[i]).filter(([, st]) => want.includes(st)).map(([id]) => id));
  const covered = submissions.map((_, i) => ids(i, "covered"));
  const partial = submissions.map((_, i) => ids(i, "partial"));
  const unsure = submissions.map((_, i) => ids(i, "unsure"));
  // A concept only in the other player's course notes isn't one you can miss.
  const mine = (c: Concept, i: number) => c.owner === undefined || c.owner === i;
  // "Missed" here means not got right: left out, or stated wrongly.
  const missed = submissions.map((_, i) => new Set(sourceMap.concepts.filter((c) => mine(c, i) && ["missed", "wrong"].includes(statuses[i][c.id])).map((c) => c.id)));

  const players: PlayerResult[] = submissions.map((s, i) => {
    const partner = submissions.length === 2 ? 1 - i : null;
    const ownErrorIds = s.claims.filter((c) => audits[c.id]?.groundTruth === "REAL_ERROR").map((c) => c.id);

    const bluffClaim = s.claims.find((c) => c.isBluff);
    let bluff: PlayerResult["bluff"] = null;
    if (bluffClaim) {
      const t = audits[bluffClaim.id]?.groundTruth;
      const outcome = t === "VALID_BLUFF" ? "VALID_BLUFF" : t === "ACCIDENTAL_TRUTH" ? "ACCIDENTAL_TRUTH" : "UNVERIFIABLE";
      const partnerCheck = partner !== null ? checks[partner] : null;
      const fooled = outcome === "VALID_BLUFF" && partnerCheck ? (partnerCheck.marks[bluffClaim.id] ?? "true") === "true" : null;
      bluff = { claimId: bluffClaim.id, outcome, fooledPartner: fooled };
    }

    const myCheck = checks[i];
    const checker =
      partner !== null && myCheck
        ? checkerStats(submissions[partner], myCheck, audits, missed[partner], missingFlags[i + 1] ?? [], fixes[i + 1] ?? [])
        : null;

    let points = covered[i].size * POINTS.concept;
    if (bluff?.fooledPartner) points += POINTS.bluffFooled;
    if (checker) {
      if (checker.bluffCaught) points += POINTS.bluffCaught;
      points += checker.realErrorsCaught * POINTS.errorCaught;
      points += checker.missingFlaggedCorrectly.length * POINTS.missingFlagged;
      points += (checker.fixesRight?.length ?? 0) * POINTS.fixRight;
      points += checker.falseAlarms.length * POINTS.falseAlarm;
    }

    return {
      name: s.name,
      coveredConceptIds: [...covered[i]],
      missedConceptIds: [...missed[i]],
      partialConceptIds: [...partial[i]],
      unsureConceptIds: [...unsure[i]],
      conceptStatus: statuses[i],
      partialMissing: Object.fromEntries([...partial[i]].map((id) => [id, evidence?.[i + 1]?.[id]?.missing ?? ""]).filter(([, m]) => m)),
      bonusConceptIds: sourceMap.concepts.filter((c) => !mine(c, i) && (covered[i].has(c.id) || partial[i].has(c.id))).map((c) => c.id),
      coverage: coverage(sourceMap.concepts.filter((c) => mine(c, i)), covered[i], partial[i], unsure[i]),
      accuracy: {
        right: s.claims.filter((c) => !c.isBluff && audits[c.id]?.groundTruth === "SUPPORTED").length,
        judged: s.claims.filter((c) => !c.isBluff && ["SUPPORTED", "REAL_ERROR"].includes(audits[c.id]?.groundTruth ?? "")).length,
      },
      ownErrorIds,
      bluff,
      checker,
      points,
      coachLine: coach[i + 1]?.coachLine ?? "",
      drills: coach[i + 1]?.drills ?? [],
    };
  });

  // Shared blind spots: concepts nobody recalled and nobody flagged as missing.
  const flaggedAll = new Set(Object.values(missingFlags).flat());
  const sharedBlindSpotIds = sourceMap.concepts
    .filter((c) => c.owner === undefined && missed.every((m) => m.has(c.id)) && (submissions.length === 1 || !flaggedAll.has(c.id)))
    .map((c) => c.id);

  return { players, sharedBlindSpotIds };
}

export { WRONG, RIGHT };

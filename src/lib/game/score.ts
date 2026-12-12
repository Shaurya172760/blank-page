// Pure scoring: everything the game reports about players and checkers is computed here
// from the verified per-claim audits. The AI never decides scores.
import type {
  CheckerStats, ClaimAudit, Concept, Drill, GroundTruth, PeerCheck, PlayerResult, PlayerSubmission, SourceMap,
} from "./types";

const WRONG: GroundTruth[] = ["REAL_ERROR", "VALID_BLUFF"];
const RIGHT: GroundTruth[] = ["SUPPORTED", "ACCIDENTAL_TRUTH"];

export const POINTS = {
  concept: 1, // each concept you recalled correctly
  bluffFooled: 3, // your bluff got past your partner
  bluffCaught: 3, // you named your partner's bluff
  errorCaught: 2, // you flagged a real mistake
  missingFlagged: 1, // you named a concept your partner missed
  falseAlarm: -1, // you flagged something that was right
};

export function coverage(concepts: Concept[], covered: Set<string>): number {
  let total = 0, got = 0;
  for (const c of concepts) {
    const w = c.importance === "core" ? 2 : 1;
    total += w;
    if (covered.has(c.id)) got += w;
  }
  return total ? Math.round((got / total) * 100) : 0;
}

/** How well `check` (by the checker) judged `partner`'s claims. */
export function checkerStats(
  partner: PlayerSubmission,
  check: PeerCheck,
  audits: Record<string, ClaimAudit>,
  partnerMissed: Set<string>,
  flaggedMissing: string[],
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
  return stats;
}

export function scorePlayers(
  sourceMap: SourceMap,
  submissions: PlayerSubmission[],
  checks: (PeerCheck | null)[],
  audits: Record<string, ClaimAudit>,
  missingFlags: Record<number, string[]>,
  coach: Record<number, { coachLine: string; drills: Drill[] }>,
): { players: PlayerResult[]; sharedBlindSpotIds: string[] } {
  const covered = submissions.map(
    (s) => new Set(s.claims.filter((c) => audits[c.id]?.groundTruth === "SUPPORTED").map((c) => audits[c.id].conceptId!).filter(Boolean)),
  );
  // A concept only in the other player's course notes isn't one you can miss.
  const mine = (c: Concept, i: number) => c.owner === undefined || c.owner === i;
  const missed = covered.map((cov, i) => new Set(sourceMap.concepts.filter((c) => mine(c, i) && !cov.has(c.id)).map((c) => c.id)));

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
        ? checkerStats(submissions[partner], myCheck, audits, missed[partner], missingFlags[i + 1] ?? [])
        : null;

    let points = covered[i].size * POINTS.concept;
    if (bluff?.fooledPartner) points += POINTS.bluffFooled;
    if (checker) {
      if (checker.bluffCaught) points += POINTS.bluffCaught;
      points += checker.realErrorsCaught * POINTS.errorCaught;
      points += checker.missingFlaggedCorrectly.length * POINTS.missingFlagged;
      points += checker.falseAlarms.length * POINTS.falseAlarm;
    }

    return {
      name: s.name,
      coveredConceptIds: [...covered[i]],
      missedConceptIds: [...missed[i]],
      bonusConceptIds: sourceMap.concepts.filter((c) => !mine(c, i) && covered[i].has(c.id)).map((c) => c.id),
      coverage: coverage(sourceMap.concepts.filter((c) => mine(c, i)), covered[i]),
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

// The simulated classmate's audit of the player's claims. Generated in code from the
// verified verdict so it behaves like a decent but fallible student: usually catches real
// mistakes, sometimes spots the bluff, occasionally doubts something that was right.
import type { ClaimAudit, Concept, PeerCheck, PlayerSubmission } from "./types";

function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function simulateFriendCheck(
  player: PlayerSubmission,
  audits: Record<string, ClaimAudit>,
  concepts: Concept[],
  missedConceptIds: string[],
): { check: PeerCheck; flaggedConceptIds: string[] } {
  const rand = rng(player.claims.map((c) => c.text).join("|"));
  const marks: PeerCheck["marks"] = {};
  const reasons: Record<string, string> = {};
  let falseAlarmUsed = false;

  for (const c of player.claims) {
    const t = audits[c.id]?.groundTruth;
    if (t === "VALID_BLUFF") {
      const r = rand();
      marks[c.id] = r < 0.5 ? "bluff" : r < 0.75 ? "error" : "true";
    } else if (t === "REAL_ERROR") {
      marks[c.id] = rand() < 0.7 ? "error" : "true";
      if (marks[c.id] === "error") reasons[c.id] = "That doesn't match what I remember from the notes.";
    } else if ((t === "SUPPORTED" || t === "ACCIDENTAL_TRUTH") && !falseAlarmUsed && rand() < 0.25) {
      marks[c.id] = "error";
      reasons[c.id] = "Not sure about this one.";
      falseAlarmUsed = true;
    } else {
      marks[c.id] = "true";
    }
  }
  // If nothing was accused of being the bluff, the friend guesses one claim.
  if (!Object.values(marks).includes("bluff") && player.claims.length > 0 && rand() < 0.6) {
    const pick = player.claims[Math.floor(rand() * player.claims.length)];
    marks[pick.id] = "bluff";
  }

  const flagged = missedConceptIds.filter((id) => concepts.find((c) => c.id === id)?.importance === "core").slice(0, 1);
  const missingNotes = flagged.map((id) => concepts.find((c) => c.id === id)!.title).join(", ");
  return { check: { marks, reasons, missingNotes }, flaggedConceptIds: flagged };
}

/** Without AI: match what a checker typed in "What did they miss?" to concept titles. */
export function matchMissingLocally(text: string, concepts: Concept[]): string[] {
  const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
  const said = words(text);
  if (said.size === 0) return [];
  return concepts
    .filter((c) => {
      const w = words(`${c.title} ${c.keyFact}`);
      let hit = 0;
      for (const x of words(c.title)) if (said.has(x)) hit++;
      return hit >= 1 && [...w].some((x) => said.has(x));
    })
    .map((c) => c.id);
}

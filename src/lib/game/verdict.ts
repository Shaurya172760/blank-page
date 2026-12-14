import { generateJSON } from "@/lib/ai/provider";
import { MAX_NOTES_CHARS } from "@/lib/limits";
import { SYSTEM } from "./sourcemap";
import { assemble } from "./assemble";
import { checkCoverage, type Coverage } from "./coverage";
import type { PeerCheck, PlayerSubmission, SourceMap, Verdict, VerdictResponse } from "./types";
import { VerdictResponseSchema } from "./types";
import { FEEDBACK_VOICE } from "@/lib/ai/voice";

export { assemble, verifyVerdict } from "./assemble";

const MARK_WORD = { true: "TRUE", error: "ERROR", bluff: "THE BLUFF" } as const;

export function buildVerdictPrompt(notes: string, map: SourceMap, subs: PlayerSubmission[], checks: (PeerCheck | null)[]) {
  const concepts = map.concepts.map((c) => `${c.id} [${c.importance}] ${c.title}: ${c.keyFact}`).join("\n");
  const players = subs
    .map((s, i) => {
      const lines = s.claims.map((c) => `  ${c.id}${c.isBluff ? " [TAGGED AS BLUFF by its author]" : ""}${c.sketch ? " [caption of a drawn sketch]" : ""}: ${c.text}`).join("\n");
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
     A vague line that names a topic without stating a fact about it ("virtual memory is a thing computers have", "the TLB is important") is UNVERIFIABLE: credit needs a specific fact the notes state.
   - "conceptId": the concept it is about (null if none).
   - "evidenceQuote": a VERBATIM span from the NOTES that shows it is right or wrong (null only for UNVERIFIABLE). Copy one continuous sentence or phrase exactly; never shorten it with "...".
   - "explanation": one short sentence to the student.
   - "correction": for REAL_ERROR or VALID_BLUFF, the corrected statement; otherwise null.
   Spelling mistakes and informal wording are fine.
2b) "fixes": for every line a checker marked ERROR or THE BLUFF and gave a reason, is their reason a correct statement of what the notes say? {"checker":1,"claimId":"P2_S3","right":true}. Empty array if there are none.
2) "missingFlags": for each player who checked a partner, map what they said their partner "missed" to concept ids (empty array if nothing matches).
3) "players": for each player, "coachLine" (one short, encouraging sentence about their biggest win or gap) and up to 3 "drills" aimed ONLY at their gaps:
   - type "fix": rewrite one of their own wrong sentences. "question" = their sentence, "answer" = the corrected sentence. reason OWN_ERROR.
   - type "cloze": fill in the blank for a concept they missed (prefer shared blind spots). "sourceQuote" = verbatim notes span, "clozeAnswer" = one key word or short phrase that appears exactly inside sourceQuote; "question" = sourceQuote with that phrase replaced by "_____". reason MISSED_CONCEPT or SHARED_BLIND_SPOT.
   - type "bluff_why": why their partner's bluff (or their own accidental truth / a false alarm they made) is wrong or right. reason BLUFF or CHECKER_FALSE_ALARM.
   Every drill needs "advice" (one practical sentence), "targetConceptId", and "sourceQuote" (verbatim from the notes). clozeAnswer is null unless type is cloze.

${FEEDBACK_VOICE}

Return JSON in exactly this shape (these key names):
{"audits":[{"claimId":"P1_S1","groundTruth":"SUPPORTED","conceptId":"C1","evidenceQuote":"...","explanation":"...","correction":null}],
 "missingFlags":[{"checker":1,"conceptIds":["C3"]}],
 "fixes":[{"checker":1,"claimId":"P2_S3","right":true}],
 "players":[{"player":1,"coachLine":"...","drills":[{"type":"cloze","targetConceptId":"C3","reason":"MISSED_CONCEPT","advice":"...","question":"... _____ ...","answer":"...","sourceQuote":"...","clozeAnswer":"..."}]}]}

CONCEPTS:
${concepts}

<student_claims>
${players}
</student_claims>

<checks>
${checkText || "(no peer checks)"}
</checks>

<notes>
${notes.slice(0, MAX_NOTES_CHARS)}
</notes>`;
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

/** The line audits and the per-concept check, run side by side. */
export async function judgeParts(
  notes: string, map: SourceMap, subs: PlayerSubmission[], checks: (PeerCheck | null)[],
): Promise<{ raw: VerdictResponse; evidence: Coverage | null }> {
  const [raw, evidence] = await Promise.all([judgeRaw(notes, map, subs, checks), checkCoverage(map, subs)]);
  return { raw, evidence };
}

export async function judge(
  notes: string,
  map: SourceMap,
  subs: PlayerSubmission[],
  checks: (PeerCheck | null)[],
  opts: { simulateFriend?: boolean } = {},
): Promise<Verdict> {
  const { raw, evidence } = await judgeParts(notes, map, subs, opts.simulateFriend ? [checks[0], null] : checks);
  return assemble(notes, map, subs, checks, raw, opts, evidence);
}


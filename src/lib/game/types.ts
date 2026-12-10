import { z } from "zod";

// ---------------------------------------------------------------- source map

export const ConceptSchema = z.object({
  id: z.string(), // "C1", "C2", ...
  title: z.string(),
  keyFact: z.string(),
  exactQuote: z.string(),
  importance: z.enum(["core", "detail"]),
});
export type Concept = z.infer<typeof ConceptSchema>;

export const SourceMapSchema = z.object({
  topic: z.string(),
  concepts: z.array(ConceptSchema).min(1),
});
export type SourceMap = z.infer<typeof SourceMapSchema>;

// ---------------------------------------------------------------- what players produce

export interface Claim {
  id: string; // "P1_S1"
  text: string;
  isBluff?: boolean;
}

export interface PlayerSubmission {
  name: string;
  claims: Claim[];
}

export type Mark = "true" | "error" | "bluff";

/** One player's audit of their partner's claims. */
export interface PeerCheck {
  marks: Record<string, Mark>; // claimId -> mark
  reasons?: Record<string, string>;
  missingNotes: string; // "What did they miss?" free text
}

// ---------------------------------------------------------------- AI verdict (raw)

export const GroundTruthEnum = z.enum(["SUPPORTED", "REAL_ERROR", "VALID_BLUFF", "ACCIDENTAL_TRUTH", "UNVERIFIABLE"]);
export type GroundTruth = z.infer<typeof GroundTruthEnum>;

export const ClaimAuditSchema = z.object({
  claimId: z.string(),
  groundTruth: GroundTruthEnum,
  conceptId: z.string().nullable(),
  evidenceQuote: z.string().nullable(),
  explanation: z.string(),
  correction: z.string().nullable(),
});
export type ClaimAudit = z.infer<typeof ClaimAuditSchema>;

export const DrillSchema = z.object({
  type: z.enum(["fix", "cloze", "bluff_why"]),
  targetConceptId: z.string().nullable(),
  reason: z.enum(["OWN_ERROR", "SHARED_BLIND_SPOT", "MISSED_CONCEPT", "CHECKER_FALSE_ALARM", "CHECKER_MISSED_ERROR", "BLUFF"]),
  advice: z.string(),
  question: z.string(),
  answer: z.string(),
  sourceQuote: z.string(),
  /** for cloze: the exact word or short phrase inside sourceQuote that is blanked out */
  clozeAnswer: z.string().nullable(),
});
export type Drill = z.infer<typeof DrillSchema>;

export const VerdictResponseSchema = z.object({
  audits: z.array(ClaimAuditSchema),
  /** concept ids each checker named in their "what did they miss?" box, indexed by checker player number */
  missingFlags: z.array(z.object({ checker: z.number(), conceptIds: z.array(z.string()) })),
  players: z.array(z.object({ player: z.number(), coachLine: z.string(), drills: z.array(DrillSchema).max(3) })),
});
export type VerdictResponse = z.infer<typeof VerdictResponseSchema>;

// ---------------------------------------------------------------- final verdict (after checks in code)

export interface CheckerStats {
  realErrorsCaught: number;
  totalRealErrors: number;
  bluffCaught: boolean | null; // null = no valid bluff to catch
  bluffMarkedAsError: boolean;
  falseAlarms: string[]; // claim ids that were right but marked wrong
  missedErrors: string[]; // claim ids that were wrong but marked true
  missingFlaggedCorrectly: string[]; // concept ids correctly named as missing
}

export interface PlayerResult {
  name: string;
  coveredConceptIds: string[];
  missedConceptIds: string[];
  coverage: number; // 0-100, weighted core 2 / detail 1
  ownErrorIds: string[];
  bluff: { claimId: string; outcome: "VALID_BLUFF" | "ACCIDENTAL_TRUTH" | "UNVERIFIABLE"; fooledPartner: boolean | null } | null;
  checker: CheckerStats | null; // how well this player checked their partner
  points: number;
  coachLine: string;
  drills: Drill[];
}

export interface Verdict {
  sourceMap: SourceMap;
  submissions: PlayerSubmission[];
  checks: (PeerCheck | null)[]; // checks[i] = player i's audit of their partner
  audits: Record<string, ClaimAudit>;
  players: PlayerResult[];
  sharedBlindSpotIds: string[];
  droppedQuotes: number;
}

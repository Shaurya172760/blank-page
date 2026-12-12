import { z } from "zod";

// ---------------------------------------------------------------- source map

export const ConceptSchema = z.object({
  id: z.string(), // "C1", "C2", ...
  title: z.string(),
  keyFact: z.string(),
  exactQuote: z.string(),
  importance: z.enum(["core", "detail"]),
  /**
   * Set only when two players on different courses merge notes: the player (0 or 1) whose notes
   * alone contain this concept. The other player isn't marked down for missing it.
   */
  owner: z.union([z.literal(0), z.literal(1)]).optional(),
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
  /** The writer tagged this line as a guess. */
  unsure?: boolean;
  /** PNG data URL when the claim is the caption of a sketch. */
  sketch?: string;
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

const nullStr = z.string().nullish().transform((v) => v ?? null);

export const ClaimAuditSchema = z.object({
  claimId: z.string(),
  groundTruth: z.preprocess((v) => (typeof v === "string" ? v.toUpperCase().trim() : v), GroundTruthEnum),
  conceptId: nullStr,
  evidenceQuote: nullStr,
  explanation: z.string().default(""),
  correction: nullStr,
});
export type ClaimAudit = z.infer<typeof ClaimAuditSchema>;

export const DrillSchema = z.object({
  type: z.enum(["fix", "cloze", "bluff_why"]),
  targetConceptId: nullStr,
  reason: z.string().default("MISSED_CONCEPT"),
  advice: z.string().default(""),
  question: z.string(),
  answer: z.string(),
  sourceQuote: z.string(),
  /** for cloze: the exact word or short phrase inside sourceQuote that is blanked out */
  clozeAnswer: nullStr,
});
export type Drill = z.infer<typeof DrillSchema>;

export const VerdictResponseSchema = z.object({
  audits: z.array(ClaimAuditSchema),
  /** concept ids each checker named in their "what did they miss?" box, indexed by checker player number */
  missingFlags: z.array(z.object({ checker: z.coerce.number(), conceptIds: z.array(z.string()).default([]) })).default([]),
  /** Whether each correction a checker wrote is right, by checker player number. */
  fixes: z.array(z.object({ checker: z.coerce.number(), claimId: z.string(), right: z.preprocess((v) => v === true || v === "true", z.boolean()) })).optional().catch(undefined),
  players: z.array(z.object({
    player: z.coerce.number(),
    coachLine: z.string().default(""),
    // Drills that don't fit the format are dropped rather than failing the whole verdict.
    drills: z.array(z.unknown()).default([]).transform((ds) =>
      ds.map((d) => DrillSchema.safeParse(d)).filter((r) => r.success).map((r) => r.data!).slice(0, 3)),
  })).default([]),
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
  /** Claim ids where the checker's written correction was right. */
  fixesRight?: string[];
  /** Caught flaws / (caught + false alarms + missed), 0-100; null when there was nothing to catch and nothing flagged. */
  auditScore: number | null;
}

/** How one concept from the notes came out in one player's write-up. */
export type ConceptStatus = "covered" | "partial" | "wrong" | "missed" | "unsure";

export interface PlayerResult {
  name: string;
  coveredConceptIds: string[];
  /** Not got right: left out, or stated wrongly. Excludes partial and unsure concepts. */
  missedConceptIds: string[];
  partialConceptIds?: string[];
  /** The two checks disagreed; neither credited nor counted as missed. */
  unsureConceptIds?: string[];
  conceptStatus?: Record<string, ConceptStatus>;
  /** For partly stated concepts: what was left out. */
  partialMissing?: Record<string, string>;
  /** Concepts from only the other player's course that this player recalled anyway. */
  bonusConceptIds?: string[];
  coverage: number; // 0-100, weighted core 2 / detail 1
  /** Of the lines the notes could judge (bluff excluded), how many were right. */
  accuracy: { right: number; judged: number };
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
  /** Each concept was checked on its own (two passes); false for pre-baked or fallback marking. */
  conceptsChecked?: boolean;
}

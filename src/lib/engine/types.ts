import { z } from "zod";

// ---------- Key points extracted from the student's notes ----------

export const KeyPointSchema = z.object({
  id: z.string(),
  point: z.string(),
  sourceQuote: z.string(),
  importance: z.enum(["core", "detail"]),
});
export type KeyPoint = z.infer<typeof KeyPointSchema>;

export const KeyPointsResponseSchema = z.object({
  topic: z.string(),
  keyPoints: z.array(KeyPointSchema).min(1),
});

// ---------- Grading a write-up against the key points ----------

export const PointResultSchema = z.object({
  id: z.string(),
  status: z.enum(["covered", "partial", "missed"]),
  writeupQuote: z.string().nullable(),
  comment: z.string(),
});
export type PointResult = z.infer<typeof PointResultSchema>;

export const IssueSchema = z.object({
  writeupQuote: z.string(),
  type: z.enum(["wrong", "unsupported"]),
  explanation: z.string(),
  correction: z.string(),
  notesQuote: z.string().nullable(),
});
export type Issue = z.infer<typeof IssueSchema>;

export const GradeResponseSchema = z.object({
  points: z.array(PointResultSchema),
  issues: z.array(IssueSchema),
});

// ---------- Study pack ----------

export const StudyQuestionSchema = z.object({
  question: z.string(),
  answer: z.string(),
  kind: z.enum(["recall", "why", "apply"]),
  notesQuote: z.string(),
  targets: z.array(z.string()),
});
export type StudyQuestion = z.infer<typeof StudyQuestionSchema>;

export const StudyPackResponseSchema = z.object({
  advice: z.array(z.string()).min(1).max(4),
  questions: z.array(StudyQuestionSchema).min(1).max(6),
});

// ---------- What the app shows (after verification in code) ----------

export interface VerifiedIssue extends Issue {
  /** true when both quotes were found in the write-up and the notes */
  verified: boolean;
}

export interface CheckResult {
  topic: string;
  keyPoints: KeyPoint[];
  points: PointResult[];
  issues: VerifiedIssue[];
  /** issues the AI raised but could not back with a real quote (kept out of the verdict) */
  droppedIssues: number;
  score: number; // 0–100, weighted: core = 2, detail = 1; covered = 1, partial = 0.5
  studyPack: { advice: string[]; questions: StudyQuestion[] };
}

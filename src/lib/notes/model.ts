import { BOARD_IDS, type Board } from "./boards";
// Notes: what a student writes in the app. Browser-safe (types and limits only).
import { z } from "zod";

export const LIMITS = {
  title: 120,
  blocks: 60,
  textBlock: 20_000,
  totalText: 100_000,
  pointsPerInk: 40_000,
  sourceText: 100_000,
  noteBytes: 1_800_000,
};

export const TextBlockSchema = z.object({
  id: z.string().max(40),
  kind: z.literal("text"),
  text: z.string().max(LIMITS.textBlock),
  /** Set when this text was transcribed from a handwriting block and confirmed by the student. */
  fromInk: z.string().max(40).optional(),
});

/** One stroke as a flat list [x, y, pressure, x, y, pressure, ...] in canvas pixels. */
export const InkBlockSchema = z.object({
  id: z.string().max(40),
  kind: z.literal("ink"),
  width: z.number().int().min(100).max(2000),
  height: z.number().int().min(100).max(3000),
  strokes: z.array(z.array(z.number()).max(LIMITS.pointsPerInk * 3)).max(2000),
});

export const BlockSchema = z.discriminatedUnion("kind", [TextBlockSchema, InkBlockSchema]);
export type Block = z.infer<typeof BlockSchema>;
export type TextBlock = z.infer<typeof TextBlockSchema>;
export type InkBlock = z.infer<typeof InkBlockSchema>;

export const NoteSaveSchema = z.object({
  title: z.string().max(LIMITS.title),
  /** The course the notes follow (CBSE, IB, ...). Optional; used to play fairly across courses. */
  board: z.enum(BOARD_IDS).nullable().optional(),
  blocks: z.array(BlockSchema).max(LIMITS.blocks),
  /** Material to check the notes against (an uploaded chapter), instead of trusted websites. */
  source: z.object({ name: z.string().max(200), text: z.string().max(LIMITS.sourceText) }).nullable().optional(),
  /** Sentence hashes the student marked "I'm sure it's right". */
  dismissed: z.array(z.string().max(20)).max(500).default([]),
  /** Sentence hashes that still contradict a source; left out when the note becomes an answer key. */
  openFlags: z.array(z.string().max(20)).max(500).default([]),
  /** The one-line reason given for each "I'm sure it's right". */
  dismissReasons: z.record(z.string().max(20), z.string().max(200)).optional(),
  /** Sentences the student fixed after a flag, kept as practice: spot what was wrong, then check. */
  practice: z.array(z.object({ hash: z.string().max(20), wrong: z.string().max(600), correct: z.string().max(600) })).max(60).optional(),
  version: z.number().int().min(0),
});
export type NoteSave = z.infer<typeof NoteSaveSchema>;

export interface Note extends NoteSave {
  id: string;
  owner: string;
  ownerName: string;
  createdAt: number;
  updatedAt: number;
}

export interface NoteSummary {
  id: string;
  title: string;
  board?: Board | null;
  updatedAt: number;
  words: number;
  ownerName: string;
  mine: boolean;
}

// Browser-safe helpers shared by the notes editor and the server: sentence segments with
// their positions (so flags can be drawn under the right words) and a stable sentence hash.

import { normalize } from "@/lib/engine/verify";

const ABBREVIATIONS = ["e.g", "i.e", "etc", "vs", "fig", "dr", "mr", "mrs", "ms", "prof", "approx", "no", "st", "eq", "ch", "p", "pp", "cf"];

export interface Segment {
  text: string;
  start: number;
  end: number;
  /** Finished: ended by . ! ? and a space, a line break, or the end of the text when `finish` is set. */
  complete: boolean;
}

/** Splits text into sentence segments with character offsets, mirroring the game's splitter. */
export function segments(text: string, finish = false): Segment[] {
  const out: Segment[] = [];
  let start = -1;
  const push = (end: number, complete: boolean) => {
    if (start < 0) return;
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed.length > 1) out.push({ text: trimmed, start: start + lead, end: start + lead + trimmed.length, complete });
    start = -1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") { push(i, true); continue; }
    if (start < 0) { if (/\s/.test(c)) continue; start = i; }
    if (c === "." || c === "!" || c === "?") {
      const next = text[i + 1];
      if (next === undefined) continue;
      if (!/\s/.test(next)) continue;
      const word = text.slice(start, i + 1).trim().split(/\s+/).pop()!.replace(/[.!?]+$/, "");
      if (c === "." && (ABBREVIATIONS.includes(word.toLowerCase()) || /^[A-Z]$/.test(word))) continue;
      push(i + 1, true);
    }
  }
  if (start >= 0) {
    const tail = text.slice(start).trimEnd();
    push(text.length, finish || /[.!?]$/.test(tail));
  }
  return out;
}

/** cyrb53: a fast, stable 53-bit string hash, the same in the browser and on the server. */
export function hashText(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** The key a sentence's check result is stored under: case, punctuation and spacing don't matter. */
export const sentenceHash = (sentence: string) => hashText(normalize(sentence));

/** All text a note holds, in order: typed blocks and confirmed handwriting transcriptions. */
export function blocksText(blocks: { kind: string; text?: string }[]): string {
  return blocks.filter((b) => b.kind === "text" && b.text?.trim()).map((b) => b.text!.trim()).join("\n\n");
}

/**
 * The note as an answer key: every sentence except ones still flagged as contradicting a source.
 * A friend (or you) is never marked against a known mistake.
 */
export function keyText(text: string, openFlags: string[]): { text: string; left: string[] } {
  const skip = new Set(openFlags);
  const left: string[] = [];
  const kept = segments(text, true).filter((s) => {
    if (skip.has(sentenceHash(s.text))) { left.push(s.text); return false; }
    return true;
  });
  return { text: kept.map((s) => s.text).join("\n"), left };
}

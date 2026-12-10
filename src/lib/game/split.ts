// Splits free writing into atomic "claim cards": one sentence or line each.
// Every later step (bluff tagging, peer checking, AI verdict) works per card.

const ABBREVIATIONS = ["e.g", "i.e", "etc", "vs", "fig", "dr", "mr", "mrs", "ms", "prof", "approx", "no", "st", "eq", "ch", "p", "pp", "cf"];

/** Returns complete sentences and the unfinished remainder (still being typed). */
export function splitSentences(text: string): { complete: string[]; rest: string } {
  const complete: string[] = [];
  let buf = "";
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === "\n") {
      if (buf.trim()) complete.push(buf.trim());
      buf = "";
      continue;
    }
    buf += c;
    if (c === "." || c === "!" || c === "?") {
      const next = chars[i + 1];
      if (next === undefined) continue; // could still be typing "3.14" or "e.g."
      if (!/\s/.test(next)) continue; // "3.14", "e.g.x"
      const raw = buf.trim().split(/\s+/).pop()!.replace(/[.!?]+$/, "");
      // Skip known abbreviations and initials ("J. Smith"); a lone lowercase "a." ends a sentence.
      if (c === "." && (ABBREVIATIONS.includes(raw.toLowerCase()) || /^[A-Z]$/.test(raw))) continue;
      if (buf.trim().length > 1) complete.push(buf.trim());
      buf = "";
    }
  }
  return { complete, rest: buf.replace(/^\s+/, "") };
}

/** Splits a finished block of text (e.g. a paste or a fixture) into claims. */
export function toClaims(text: string, player: number): { id: string; text: string }[] {
  const { complete, rest } = splitSentences(text);
  const all = [...complete, ...(rest.trim() ? [rest.trim()] : [])];
  return all.map((t, i) => ({ id: `P${player}_S${i + 1}`, text: t }));
}

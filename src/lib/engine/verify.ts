// Quote verification: the AI must back every claim with a quote, and we check
// in code that the quote really exists in the text it claims to come from.
// Anything that fails this check is never shown to the student as a verdict.

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9'\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(text: string): string[] {
  const n = normalize(text);
  return n ? n.split(" ") : [];
}

export interface QuoteMatch {
  found: boolean;
  /** 1 = exact (after normalisation), otherwise share of quote tokens found in the best window */
  score: number;
}

/**
 * Checks whether `quote` appears in `text`. Exact match after normalisation passes;
 * otherwise we slide a window the size of the quote over the text and accept it if
 * at least `threshold` of the quote's words appear in that window (tolerates small
 * paraphrases, typos and dropped words, but not invented sentences).
 */
export function findQuote(quote: string, text: string, threshold = 0.8): QuoteMatch {
  // A quote shortened with "..." passes only if every real piece of it is in the text.
  const pieces = quote.split(/\.{3}|…/).map((p) => p.trim()).filter((p) => tokens(p).length > 0);
  if (pieces.length > 1) {
    const long = pieces.filter((p) => tokens(p).length >= 3);
    if (long.length === 0) return { found: false, score: 0 };
    const scores = long.map((p) => findQuote(p, text, threshold));
    const score = Math.min(...scores.map((m) => m.score));
    return { found: scores.every((m) => m.found), score };
  }
  const q = normalize(quote);
  const t = normalize(text);
  if (!q) return { found: false, score: 0 };
  if (t.includes(q)) return { found: true, score: 1 };

  const qt = q.split(" ");
  const tt = t.split(" ");
  if (qt.length < 3 || tt.length === 0) return { found: false, score: 0 };

  const win = Math.min(tt.length, Math.round(qt.length * 1.25));
  const need = new Map<string, number>();
  for (const w of qt) need.set(w, (need.get(w) ?? 0) + 1);

  let best = 0;
  for (let start = 0; start + 1 <= Math.max(1, tt.length - win + 1); start++) {
    const have = new Map<string, number>();
    for (let i = start; i < start + win && i < tt.length; i++) {
      have.set(tt[i], (have.get(tt[i]) ?? 0) + 1);
    }
    let hit = 0;
    for (const [w, c] of need) hit += Math.min(c, have.get(w) ?? 0);
    const score = hit / qt.length;
    if (score > best) best = score;
    if (best === 1) break;
  }
  return { found: best >= threshold, score: best };
}

/** Locates a quote in the original (un-normalised) text so the UI can highlight it. */
export function locate(quote: string, text: string): { start: number; end: number } | null {
  quote = quote.split(/\.{3}|…/).map((p) => p.trim()).sort((a, b) => b.length - a.length)[0] ?? quote;
  const direct = text.toLowerCase().indexOf(quote.toLowerCase().trim());
  if (direct >= 0) return { start: direct, end: direct + quote.trim().length };
  // Fall back to the first few words of the quote.
  const head = quote.trim().split(/\s+/).slice(0, 4).join(" ");
  if (head.length < 8) return null;
  const i = text.toLowerCase().indexOf(head.toLowerCase());
  return i >= 0 ? { start: i, end: Math.min(text.length, i + quote.trim().length) } : null;
}

import type { Block, TextBlock } from "./model";

const plain = (b: Block | undefined): b is TextBlock => !!b && b.kind === "text" && !b.fromInk;

/**
 * Keeps a note's sections tidy, so the editor never shows stray empty boxes:
 * - typed sections next to each other become one (their text joined by a line break);
 * - an empty typed section is dropped, except the note's first and the one at the very end
 *   after a writing pad;
 * - a note that ends with a writing pad (or the text read from one) gets an empty typed section
 *   after it, so there is always somewhere to keep writing.
 * Writing pads and the text read from them are never touched. `newId` names an added section.
 */
export function tidyBlocks(blocks: Block[], newId: () => string): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    if (plain(b) && plain(prev)) {
      const text = [prev.text, b.text].filter((t) => t.trim()).join("\n");
      out[out.length - 1] = { ...prev, text };
      continue;
    }
    out.push(b);
  }
  const firstText = out.findIndex((b) => b.kind === "text");
  const kept = out.filter((b, i) => {
    if (!plain(b) || b.text.trim()) return true;
    if (i === firstText) return true;
    const isLast = i === out.length - 1;
    const prev = out[i - 1];
    return isLast && !!prev && (prev.kind === "ink" || (prev.kind === "text" && !!prev.fromInk));
  });
  const last = kept[kept.length - 1];
  if (!last) return [{ id: newId(), kind: "text", text: "" }];
  if (last.kind === "ink" || (last.kind === "text" && last.fromInk)) kept.push({ id: newId(), kind: "text", text: "" });
  return kept;
}

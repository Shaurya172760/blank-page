import type { Block, TextBlock } from "./model";

const plain = (b: Block | undefined): b is TextBlock => !!b && b.kind === "text" && !b.fromInk;

/**
 * Keeps a note's sections tidy, so the editor never shows a section you didn't fill:
 * - typed sections next to each other become one (their text joined by a line break);
 * - an empty typed section is dropped whenever the note has anything else in it, so adding a
 *   writing pad to a new note replaces the empty typing box instead of sitting under it;
 * - a note with nothing in it gets one empty typed section to start.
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
  const kept = out.filter((b) => !plain(b) || b.text.trim());
  return kept.length ? kept : [{ id: newId(), kind: "text", text: "" }];
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { joinWrappedLines, tidyBlocks } from "../src/lib/notes/blocks";
import type { Block } from "../src/lib/notes/model";

let n = 0;
const id = () => `n${++n}`;
const t = (text: string, extra: Partial<{ id: string; fromInk: string }> = {}): Block => ({ id: extra.id ?? `t${text}`, kind: "text", text, ...(extra.fromInk ? { fromInk: extra.fromInk } : {}) });
const ink = (bid: string): Block => ({ id: bid, kind: "ink", width: 1000, height: 600, strokes: [] });
const shape = (bs: Block[]) => bs.map((b) => (b.kind === "ink" ? "ink" : b.fromInk ? `pad:${b.text}` : `text:${b.text}`));

test("stray empty sections are dropped; an empty note keeps one", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t(""), t(""), t("")], id)), ["text:A"]);
  assert.deepEqual(shape(tidyBlocks([t(""), t(""), t("")], id)), ["text:"]);
});

test("typed sections side by side become one", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t("B")], id)), ["text:A\nB"]);
});

test("a pad added to a new note replaces its empty typing box", () => {
  assert.deepEqual(shape(tidyBlocks([t(""), ink("i1")], id)), ["ink"]);
});

test("a pad after typed notes adds nothing else", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), ink("i1")], id)), ["text:A", "ink"]);
});

test("text read from a pad is kept, with nothing added after it", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), ink("i1"), t("read", { id: "r", fromInk: "i1" })], id)), ["text:A", "ink", "pad:read"]);
});

test("removing a pad joins the writing either side of it", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t("B")], id)), ["text:A\nB"]);
  assert.deepEqual(shape(tidyBlocks([t("A"), t("")], id)), ["text:A"]);
});

test("removing the only pad brings back one empty typing box", () => {
  assert.deepEqual(shape(tidyBlocks([], id)), ["text:"]);
});

test("handwriting line breaks mid sentence are joined, sentence ends and list items kept", () => {
  assert.equal(joinWrappedLines("Glycolysis happens in the\n\nmitochondria and makes 2 ATP."), "Glycolysis happens in the mitochondria and makes 2 ATP.");
  assert.equal(joinWrappedLines("First point.\nSecond point"), "First point.\nSecond point");
  assert.equal(joinWrappedLines("Stages\n- glycolysis\n- Krebs cycle"), "Stages\n- glycolysis\n- Krebs cycle");
});

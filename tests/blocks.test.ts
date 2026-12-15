import { test } from "node:test";
import assert from "node:assert/strict";
import { tidyBlocks } from "../src/lib/notes/blocks";
import type { Block } from "../src/lib/notes/model";

let n = 0;
const id = () => `n${++n}`;
const t = (text: string, extra: Partial<{ id: string; fromInk: string }> = {}): Block => ({ id: extra.id ?? `t${text}`, kind: "text", text, ...(extra.fromInk ? { fromInk: extra.fromInk } : {}) });
const ink = (bid: string): Block => ({ id: bid, kind: "ink", width: 1000, height: 600, strokes: [] });
const shape = (bs: Block[]) => bs.map((b) => (b.kind === "ink" ? "ink" : b.fromInk ? `pad:${b.text}` : `text:${b.text}`));

test("stray empty sections are dropped, the first one stays", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t(""), t(""), t("")], id)), ["text:A"]);
  assert.deepEqual(shape(tidyBlocks([t(""), t(""), t("")], id)), ["text:"]);
});

test("typed sections side by side become one", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t("B")], id)), ["text:A\nB"]);
});

test("a note ending in a pad gets a place to keep writing, and keeps it while empty", () => {
  const once = tidyBlocks([t("A"), ink("i1")], id);
  assert.deepEqual(shape(once), ["text:A", "ink", "text:"]);
  assert.deepEqual(shape(tidyBlocks(once, id)), ["text:A", "ink", "text:"]);
});

test("text read from a pad is kept, with somewhere to write after it", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), ink("i1"), t("read", { id: "r", fromInk: "i1" })], id)), ["text:A", "ink", "pad:read", "text:"]);
});

test("removing a pad joins the writing either side of it", () => {
  assert.deepEqual(shape(tidyBlocks([t("A"), t("B")], id)), ["text:A\nB"]);
  assert.deepEqual(shape(tidyBlocks([t("A"), t("")], id)), ["text:A"]);
});

test("an empty note gets one section", () => {
  assert.deepEqual(shape(tidyBlocks([], id)), ["text:"]);
});

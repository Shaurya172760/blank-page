import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_NOTES, DEMO_RESULT, DEMO_WRITEUP } from "../src/lib/demo";
import { findQuote } from "../src/lib/engine/verify";
import { score } from "../src/lib/engine/check";

// The demo must obey the same rules as the live engine: every quote is real.
test("demo key-point quotes are in the notes", () => {
  for (const k of DEMO_RESULT.keyPoints) assert.ok(findQuote(k.sourceQuote, DEMO_NOTES).found, k.id);
});
test("demo marks point at text the student wrote", () => {
  for (const p of DEMO_RESULT.points) if (p.writeupQuote) assert.ok(findQuote(p.writeupQuote, DEMO_WRITEUP).found, p.id);
  for (const i of DEMO_RESULT.issues) assert.ok(findQuote(i.writeupQuote, DEMO_WRITEUP).found);
});
test("demo answers are grounded in the notes", () => {
  for (const q of DEMO_RESULT.studyPack.questions) assert.ok(findQuote(q.notesQuote, DEMO_NOTES).found, q.question);
});
test("demo score matches the scoring rule", () => {
  assert.equal(score(DEMO_RESULT.keyPoints, DEMO_RESULT.points), DEMO_RESULT.score);
});

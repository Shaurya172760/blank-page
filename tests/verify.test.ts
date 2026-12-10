import { test } from "node:test";
import assert from "node:assert/strict";
import { findQuote, normalize, locate } from "../src/lib/engine/verify";

const notes = `Photosynthesis takes place in the chloroplasts of plant cells.
The light-dependent reactions happen on the thylakoid membranes and split water, releasing oxygen.
The Calvin cycle happens in the stroma and uses ATP and NADPH to fix carbon dioxide into glucose.`;

test("normalize strips punctuation, case and curly quotes", () => {
  assert.equal(normalize("  The “Calvin”  cycle — uses ATP! "), "the calvin cycle - uses atp");
});

test("exact quotes are found", () => {
  assert.deepEqual(findQuote("happens in the stroma", notes), { found: true, score: 1 });
});

test("quotes with a dropped word or typo still match", () => {
  const r = findQuote("The Calvin cycle happens in stroma and uses ATP and NADPH to fix carbon dioxide", notes);
  assert.equal(r.found, true);
});

test("invented sentences are rejected", () => {
  const r = findQuote("Photosynthesis mainly happens in the mitochondria at night", notes);
  assert.equal(r.found, false);
});

test("very short quotes need an exact match", () => {
  assert.equal(findQuote("oxygen", notes).found, true);
  assert.equal(findQuote("nitrogen", notes).found, false);
});

test("locate finds positions for highlighting", () => {
  const pos = locate("split water", notes);
  assert.ok(pos);
  assert.equal(notes.slice(pos!.start, pos!.end), "split water");
});

test("quotes shortened with an ellipsis pass only when every piece is in the text", () => {
  const notes = "A removable discontinuity is a hole. A jump happens when limits differ. An infinite discontinuity happens at a vertical asymptote.";
  assert.ok(findQuote("A removable discontinuity is a hole... An infinite discontinuity happens at a vertical asymptote", notes).found);
  assert.ok(!findQuote("A removable discontinuity is a hole... it happens at a vertical asymptote always forever", notes).found);
  assert.ok(!findQuote("hole ... jump", notes).found);
});

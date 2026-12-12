import { test } from "node:test";
import assert from "node:assert/strict";
import { BOX_DAYS, nextBox, outcomeFor, sessionProgress, type SavedSession } from "../src/lib/game/reblurt";

const DAY = 86_400_000;
const t0 = Date.UTC(2026, 11, 12, 9);

test("recalling moves a concept up a box, missing sends it back to box 1", () => {
  let b = nextBox(undefined, "recalled", t0);
  assert.equal(b.box, 1);
  assert.equal(b.dueAt, t0 + BOX_DAYS[1] * DAY);
  b = nextBox(b, "recalled", t0 + DAY);
  assert.equal(b.box, 2);
  b = nextBox(b, "recalled", t0 + 4 * DAY);
  assert.equal(b.box, 3);
  b = nextBox(b, "missed", t0 + 11 * DAY);
  assert.equal(b.box, 1);
});

test("two successes on the same day count once", () => {
  const a = nextBox(undefined, "recalled", t0);
  const b = nextBox(a, "recalled", t0 + 3600_000);
  assert.equal(b.box, a.box);
});

test("partly stated or recalled only after a cue keeps a short gap", () => {
  const b = nextBox({ box: 4, dueAt: 0 }, "cued", t0);
  assert.equal(b.box, 2);
  assert.equal(nextBox({ box: 1, dueAt: 0 }, "partly", t0).box, 1);
});

test("outcomes from concept statuses", () => {
  assert.equal(outcomeFor("covered"), "recalled");
  assert.equal(outcomeFor("partial"), "partly");
  assert.equal(outcomeFor("missed", "right"), "cued");
  assert.equal(outcomeFor("wrong"), "missed");
  assert.equal(outcomeFor("unsure"), "skip");
});

test("progress counts due and learned concepts", () => {
  const s = {
    sourceMap: { topic: "t", concepts: ["C1", "C2", "C3"].map((id) => ({ id, title: id, keyFact: "", exactQuote: "", importance: "core" as const })) },
    boxes: { C1: { box: 4, dueAt: t0 + 10 * DAY }, C2: { box: 1, dueAt: t0 - 1 } },
  } as unknown as SavedSession;
  const p = sessionProgress(s, t0);
  assert.deepEqual(p.due, ["C2", "C3"]);
  assert.equal(p.learned, 1);
});

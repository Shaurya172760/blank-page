import { test } from "node:test";
import assert from "node:assert/strict";
import maps from "../fixtures/gate-maps.json";
import labels from "../fixtures/gate-labels.json";
import { topics } from "../fixtures/gate-fixtures";
import { labelStats } from "../src/lib/gate";

test("every idea in every test write-up has exactly one hand label", () => {
  let n = 0;
  topics.forEach((t, i) => {
    const ids = maps.maps[i].concepts.map((c) => c.id);
    for (const w of t.writeups) {
      const l = (labels.labels as Record<string, Record<string, string>>)[w.id];
      assert.ok(l, `no labels for ${w.id}`);
      assert.deepEqual(Object.keys(l).sort(), [...ids].sort(), `labels for ${w.id} don't match its ideas`);
      for (const v of Object.values(l)) assert.ok(["covered", "partial", "wrong", "missed"].includes(v));
      n += ids.length;
    }
  });
  assert.equal(n, 75);
});

test("label stats count credit for gaps and misses of covered ideas", () => {
  const s = labelStats([
    { writeup: "w", concept: "C1", title: "a", label: "missed", status: "covered" },
    { writeup: "w", concept: "C2", title: "b", label: "covered", status: "missed" },
    { writeup: "w", concept: "C3", title: "c", label: "partial", status: "partial" },
    { writeup: "w", concept: "C4", title: "d", label: "wrong", status: "unsure" },
  ]);
  assert.equal(s.exactMatch, "1/4");
  assert.equal(s.gapsCreditedAsCovered, "1/3");
  assert.equal(s.coveredMarkedMissingOrWrong, "1/1");
  assert.equal(s.gapsTheStudentIsToldAbout, "1/3");
  assert.equal(s.gapsShownNotSure, 1);
});

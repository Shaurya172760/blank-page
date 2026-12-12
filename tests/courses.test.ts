import { test } from "node:test";
import assert from "node:assert/strict";
import { scorePlayers } from "../src/lib/game/score";
import { differentCourses } from "../src/lib/notes/boards";
import type { ClaimAudit, PlayerSubmission, SourceMap } from "../src/lib/game/types";

test("differentCourses only when both are known and differ", () => {
  assert.equal(differentCourses("cbse", "ib"), true);
  assert.equal(differentCourses("cbse", "cbse"), false);
  assert.equal(differentCourses("cbse", null), false);
  assert.equal(differentCourses("other", "other"), true);
});

test("an idea only in the other player's course is a bonus, never a miss", () => {
  const map: SourceMap = {
    topic: "t",
    concepts: [
      { id: "C1", title: "shared", keyFact: "", exactQuote: "", importance: "core" },
      { id: "C2", title: "CBSE only", keyFact: "", exactQuote: "", importance: "core", owner: 0 },
      { id: "C3", title: "IB only", keyFact: "", exactQuote: "", importance: "core", owner: 1 },
    ],
  };
  const subs: PlayerSubmission[] = [
    { name: "A", claims: [{ id: "P1_S1", text: "x" }, { id: "P1_S2", text: "y" }] },
    { name: "B", claims: [{ id: "P2_S1", text: "x" }, { id: "P2_S2", text: "z" }] },
  ];
  const audit = (conceptId: string): ClaimAudit => ({ groundTruth: "SUPPORTED", conceptId } as ClaimAudit);
  const audits = { P1_S1: audit("C1"), P1_S2: audit("C3"), P2_S1: audit("C1"), P2_S2: audit("C3") };
  const { players, sharedBlindSpotIds } = scorePlayers(map, subs, [null, null], audits, {}, {});
  // A (CBSE) missed C2 (their own) but not C3 (IB only), and gets C3 as a bonus.
  assert.deepEqual(players[0].missedConceptIds, ["C2"]);
  assert.deepEqual(players[0].bonusConceptIds, ["C3"]);
  assert.equal(players[0].coverage, 50);
  // B (IB) isn't marked down for C2, and covered everything in their own course.
  assert.deepEqual(players[1].missedConceptIds, []);
  assert.equal(players[1].coverage, 100);
  assert.deepEqual(sharedBlindSpotIds, []);
});

import { isTrusted } from "../src/lib/notes/search";

test("trusted sources are matched by site and path", () => {
  assert.equal(isTrusted("https://www.bbc.co.uk/bitesize/guides/zs3jrwx/revision/4"), true);
  assert.equal(isTrusted("https://www.bbc.co.uk/news/world-123"), false);
  assert.equal(isTrusted("https://kids.britannica.com/students/article/x"), true);
  assert.equal(isTrusted("https://en.wikipedia.org/wiki/Glycolysis"), true);
  assert.equal(isTrusted("https://notwikipedia.org/wiki/x"), false);
  assert.equal(isTrusted("https://ncert.nic.in/textbook/pdf/kebo114.pdf"), true);
  assert.equal(isTrusted("javascript:alert(1)"), false);
});

import { tagOwners } from "../src/lib/room/room";

test("concepts from one player's notes only are tagged with that player", () => {
  const map: SourceMap = {
    topic: "t",
    concepts: [
      { id: "C1", title: "", keyFact: "", exactQuote: "The Krebs cycle takes place in the mitochondrial matrix", importance: "core" },
      { id: "C2", title: "", keyFact: "", exactQuote: "Glycolysis happens in the cytoplasm", importance: "core" },
      { id: "C3", title: "", keyFact: "", exactQuote: "Yeast make ethanol and carbon dioxide without oxygen", importance: "detail" },
    ],
  };
  const merge = {
    key: "", groups: [], disputed: [], dropped: [],
    onlyA: ["Glycolysis happens in the cytoplasm."],
    onlyB: ["Yeast make ethanol and carbon dioxide without oxygen."],
  };
  const tagged = tagOwners(map, merge as never);
  assert.deepEqual(tagged.concepts.map((c) => c.owner), [undefined, 0, 1]);
});

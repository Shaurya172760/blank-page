import { test } from "node:test";
import assert from "node:assert/strict";
import { splitSentences, toClaims } from "../src/lib/game/split";
import { assemble } from "../src/lib/game/verdict";
import type { PeerCheck, PlayerSubmission, SourceMap, VerdictResponse } from "../src/lib/game/types";

test("splits sentences and keeps the unfinished remainder", () => {
  const r = splitSentences("Glycolysis happens in the cytoplasm. It makes 2 ATP! Then the Krebs");
  assert.deepEqual(r.complete, ["Glycolysis happens in the cytoplasm.", "It makes 2 ATP!"]);
  assert.equal(r.rest, "Then the Krebs");
});

test("does not split on decimals, abbreviations or a trailing full stop still being typed", () => {
  assert.deepEqual(splitSentences("Pi is 3.14 e.g. in circles. Next").complete, ["Pi is 3.14 e.g. in circles."]);
  assert.deepEqual(splitSentences("A sentence.").complete, []);
});

test("a sentence ending in a single lowercase letter still splits; initials don't", () => {
  assert.deepEqual(splitSentences("It gets closer to a. Next one").complete, ["It gets closer to a."]);
  assert.deepEqual(splitSentences("Proposed by J. Smith in 1906. Next").complete, ["Proposed by J. Smith in 1906."]);
});

test("new lines always split", () => {
  assert.deepEqual(toClaims("one\ntwo\n\nthree", 2).map((c) => c.id), ["P2_S1", "P2_S2", "P2_S3"]);
});

// ---------------------------------------------------------------- scoring

const notes = `Glycolysis happens in the cytoplasm and produces 2 ATP per glucose.
The Krebs cycle takes place in the mitochondrial matrix.
The electron transport chain is on the inner mitochondrial membrane and makes about 34 ATP.
Oxygen is the final electron acceptor and forms water.`;

const map: SourceMap = {
  topic: "Respiration",
  concepts: [
    { id: "C1", title: "Glycolysis", keyFact: "cytoplasm, 2 ATP", exactQuote: "Glycolysis happens in the cytoplasm and produces 2 ATP per glucose", importance: "core" },
    { id: "C2", title: "Krebs cycle", keyFact: "matrix", exactQuote: "The Krebs cycle takes place in the mitochondrial matrix", importance: "core" },
    { id: "C3", title: "ETC", keyFact: "inner membrane, 34 ATP", exactQuote: "The electron transport chain is on the inner mitochondrial membrane", importance: "core" },
    { id: "C4", title: "Oxygen", keyFact: "final acceptor", exactQuote: "Oxygen is the final electron acceptor and forms water", importance: "detail" },
  ],
};

const subs: PlayerSubmission[] = [
  { name: "Asha", claims: [
    { id: "P1_S1", text: "Glycolysis is in the cytoplasm." },
    { id: "P1_S2", text: "The Krebs cycle is in the cytoplasm." },
    { id: "P1_S3", text: "The ETC makes 340 ATP.", isBluff: true },
  ] },
  { name: "Ben", claims: [
    { id: "P2_S1", text: "Krebs is in the matrix." },
    { id: "P2_S2", text: "Oxygen is the final acceptor.", isBluff: true },
    { id: "P2_S3", text: "Glycolysis makes 2 ATP." },
  ] },
];

const checks: PeerCheck[] = [
  { marks: { P2_S1: "error", P2_S2: "bluff", P2_S3: "true" }, missingNotes: "electron transport chain" },
  { marks: { P1_S1: "true", P1_S2: "true", P1_S3: "true" }, missingNotes: "" },
];

const raw: VerdictResponse = {
  audits: [
    { claimId: "P1_S1", groundTruth: "SUPPORTED", conceptId: "C1", evidenceQuote: "Glycolysis happens in the cytoplasm", explanation: "", correction: null },
    { claimId: "P1_S2", groundTruth: "REAL_ERROR", conceptId: "C2", evidenceQuote: "The Krebs cycle takes place in the mitochondrial matrix", explanation: "", correction: "matrix" },
    { claimId: "P1_S3", groundTruth: "REAL_ERROR", conceptId: "C3", evidenceQuote: "makes about 34 ATP", explanation: "", correction: "34" },
    { claimId: "P2_S1", groundTruth: "SUPPORTED", conceptId: "C2", evidenceQuote: "The Krebs cycle takes place in the mitochondrial matrix", explanation: "", correction: null },
    { claimId: "P2_S2", groundTruth: "SUPPORTED", conceptId: "C4", evidenceQuote: "Oxygen is the final electron acceptor", explanation: "", correction: null },
    { claimId: "P2_S3", groundTruth: "SUPPORTED", conceptId: "C1", evidenceQuote: "Mitochondria are the powerhouse of the cell", explanation: "", correction: null },
  ],
  missingFlags: [{ checker: 1, conceptIds: ["C3"] }, { checker: 2, conceptIds: [] }],
  players: [
    { player: 1, coachLine: "Nice bluff!", drills: [
      { type: "cloze", targetConceptId: "C2", reason: "OWN_ERROR", advice: "", question: "The Krebs cycle takes place in the _____", answer: "mitochondrial matrix", sourceQuote: "The Krebs cycle takes place in the mitochondrial matrix", clozeAnswer: "mitochondrial matrix" },
      { type: "cloze", targetConceptId: "C2", reason: "OWN_ERROR", advice: "", question: "x", answer: "x", sourceQuote: "The Krebs cycle takes place in the mitochondrial matrix", clozeAnswer: "nucleus" },
    ] },
    { player: 2, coachLine: "", drills: [] },
  ],
};

test("verdict: bluff labels follow what the author tagged", () => {
  const v = assemble(notes, map, subs, checks, raw);
  assert.equal(v.audits.P1_S3.groundTruth, "VALID_BLUFF");
  assert.equal(v.audits.P2_S2.groundTruth, "ACCIDENTAL_TRUTH");
});

test("verdict: claims backed by an invented quote become unverifiable", () => {
  const v = assemble(notes, map, subs, checks, raw);
  assert.equal(v.audits.P2_S3.groundTruth, "UNVERIFIABLE");
  assert.equal(v.droppedQuotes, 1);
});

test("verdict: checker accuracy is computed in code", () => {
  const v = assemble(notes, map, subs, checks, raw);
  const [asha, ben] = v.players;
  // Asha checked Ben: false alarm on P2_S1 (correct, marked error). P2_S2 was Ben's planted bluff; it turned out
  // true, but Asha found the planted line, so that is not held against her.
  assert.deepEqual(asha.checker!.falseAlarms, ["P2_S1"]);
  assert.equal(asha.checker!.bluffCaught, null); // Ben's bluff was accidentally true
  assert.deepEqual(asha.checker!.missingFlaggedCorrectly, ["C3"]);
  // Ben checked Asha: missed her real error, fooled by her bluff
  assert.deepEqual(ben.checker!.missedErrors, ["P1_S2"]);
  assert.equal(ben.checker!.bluffCaught, false);
  assert.equal(asha.bluff!.fooledPartner, true);
  assert.equal(ben.bluff!.outcome, "ACCIDENTAL_TRUTH");
});

test("verdict: coverage, own errors and blind spots", () => {
  const v = assemble(notes, map, subs, checks, raw);
  const [asha, ben] = v.players;
  assert.deepEqual(asha.coveredConceptIds, ["C1"]);
  assert.deepEqual(asha.ownErrorIds, ["P1_S2"]);
  assert.deepEqual(ben.coveredConceptIds.sort(), ["C2"]);
  // C3 missed by both but Asha flagged it as missing, so it is not a shared blind spot; C4 was only accidentally true.
  assert.deepEqual(v.sharedBlindSpotIds, ["C4"]);
});

test("verdict: drills need grounded quotes and a cloze answer inside the quote", () => {
  const v = assemble(notes, map, subs, checks, raw);
  assert.equal(v.players[0].drills.length, 1);
});

test("verdict: points add up", () => {
  const v = assemble(notes, map, subs, checks, raw);
  // Asha: 1 concept + bluff fooled Ben (3) + 1 missing flagged (1) - 1 false alarm = 4
  assert.equal(v.players[0].points, 4);
  // Ben: 1 concept, caught nothing = 1
  assert.equal(v.players[1].points, 1);
});

test("solo verdict: every missed concept is a blind spot, no checker stats", () => {
  const v = assemble(notes, map, [subs[0]], [null], { ...raw, missingFlags: [] });
  assert.equal(v.players[0].checker, null);
  assert.deepEqual(v.sharedBlindSpotIds, ["C2", "C3", "C4"]);
});

test("verdict schema accepts snake_case keys and missing optional fields", async () => {
  const { VerdictResponseSchema } = await import("../src/lib/game/types");
  const r = VerdictResponseSchema.safeParse({
    audits: [{ claimId: "P1_S1", groundTruth: "supported", explanation: "ok" }],
    players: [{ player: "1", drills: [{ type: "cloze", question: "q", answer: "a", sourceQuote: "s" }, { type: "weird" }] }],
  });
  assert.ok(r.success);
  assert.equal(r.data!.audits[0].groundTruth, "SUPPORTED");
  assert.equal(r.data!.audits[0].evidenceQuote, null);
  assert.equal(r.data!.players[0].drills.length, 1);
});

test("noise lines are never marked, whatever the AI says", async () => {
  const { isNoise, sharesContent } = await import("../src/lib/engine/verify");
  for (const t of ["asdfgh", "idk", "...", "123", "qwrtp zxcvb hjkl", "the TLB"]) assert.ok(isNoise(t), t);
  for (const t of ["The TLB caches translations.", "Thrashing happens when frames run out."]) assert.ok(!isNoise(t), t);
  assert.ok(sharesContent("The TLB caches recent translations", "the MMU caches recent translations in the translation lookaside buffer (TLB)"));
  assert.ok(!sharesContent("Bananas are yellow and sweet", "the MMU caches recent translations in the translation lookaside buffer (TLB)"));
});

test("assemble overrides a gibberish SUPPORTED and an off-topic quote", async () => {
  const { assemble } = await import("../src/lib/game/assemble");
  const notes = "The MMU caches recent translations in the translation lookaside buffer (TLB). Thrashing happens when processes do not have enough frames.";
  const map = { topic: "VM", concepts: [{ id: "C1", title: "TLB", keyFact: "TLB caches translations", exactQuote: "The MMU caches recent translations in the translation lookaside buffer (TLB).", importance: "core" as const }] };
  const sub = { name: "You", claims: [{ id: "P1_S1", text: "asdfgh" }, { id: "P1_S2", text: "Bananas are yellow and very sweet." }, { id: "P1_S3", text: "The TLB caches recent translations." }] };
  const q = "The MMU caches recent translations in the translation lookaside buffer (TLB).";
  const raw = { audits: ["P1_S1", "P1_S2", "P1_S3"].map((id) => ({ claimId: id, groundTruth: "SUPPORTED" as const, conceptId: "C1", evidenceQuote: q, explanation: "", correction: null })), missingFlags: [], players: [] };
  const v = assemble(notes, map, [sub], [null], raw);
  assert.equal(v.audits.P1_S1.groundTruth, "UNVERIFIABLE");
  assert.equal(v.audits.P1_S2.groundTruth, "UNVERIFIABLE");
  assert.equal(v.audits.P1_S3.groundTruth, "SUPPORTED");
  assert.equal(v.players[0].accuracy.judged, 1);
});

test("repeating one fact doesn't raise coverage; marking scores have no divide-by-zero", async () => {
  const { scorePlayers } = await import("../src/lib/game/score");
  const map = { topic: "t", concepts: [{ id: "C1", title: "a", keyFact: "a", exactQuote: "a", importance: "core" as const }, { id: "C2", title: "b", keyFact: "b", exactQuote: "b", importance: "core" as const }] };
  const audit = (id: string, g: "SUPPORTED" | "REAL_ERROR" | "ACCIDENTAL_TRUTH", c: string | null = "C1") => ({ claimId: id, groundTruth: g, conceptId: c, evidenceQuote: "a", explanation: "", correction: null });
  const subs = [
    { name: "A", claims: [{ id: "P1_S1", text: "x" }, { id: "P1_S2", text: "x" }, { id: "P1_S3", text: "x" }] },
    { name: "B", claims: [{ id: "P2_S1", text: "y" }, { id: "P2_S2", text: "y", isBluff: true }] },
  ];
  const audits = { P1_S1: audit("P1_S1", "SUPPORTED"), P1_S2: audit("P1_S2", "SUPPORTED"), P1_S3: audit("P1_S3", "SUPPORTED"), P2_S1: audit("P2_S1", "SUPPORTED", "C2"), P2_S2: audit("P2_S2", "ACCIDENTAL_TRUTH") };
  const checks: import("../src/lib/game/types").PeerCheck[] = [{ marks: { P2_S2: "bluff" }, missingNotes: "" }, { marks: {}, missingNotes: "" }];
  const { players } = scorePlayers(map, subs, checks, audits, {}, {});
  assert.equal(players[0].coverage, 50); // three lines, one concept
  assert.equal(players[0].checker!.falseAlarms.length, 0); // found the planted line; it was true
  assert.equal(players[0].checker!.auditScore, null); // nothing to catch
  assert.equal(players[1].checker!.auditScore, null);
});

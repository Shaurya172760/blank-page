import { test } from "node:test";
import assert from "node:assert/strict";
import { blocksText, keyText, segments, sentenceHash } from "../src/lib/notes/text";
import { setMockHandler } from "../src/lib/ai/provider";
import { checkSentences, revealCheck } from "../src/lib/notes/checker";
import { mergeNotes } from "../src/lib/notes/merge";
import { createNote, getNote, redeemShare, saveNote, shareNote, adoptGuestNotes, listNotes, deleteAll } from "../src/lib/notes/repo";
import type { Owner } from "../src/lib/notes/identity";

process.env.AI_PROVIDER = "mock";

test("segments carry exact positions and know which sentences are finished", () => {
  const text = "Glycolysis is in the cytoplasm. It makes 2 ATP.\nThe Krebs cycle";
  const s = segments(text);
  assert.deepEqual(s.map((x) => x.text), ["Glycolysis is in the cytoplasm.", "It makes 2 ATP.", "The Krebs cycle"]);
  assert.deepEqual(s.map((x) => x.complete), [true, true, false]);
  for (const x of s) assert.equal(text.slice(x.start, x.end), x.text);
  assert.equal(segments(text, true)[2].complete, true);
  assert.equal(segments("e.g. this is fine. Next one.").length, 2);
});

test("sentence hashes ignore case and punctuation; the key leaves flagged sentences out", () => {
  assert.equal(sentenceHash("The TLB caches translations."), sentenceHash("the tlb caches translations"));
  const text = blocksText([{ kind: "text", text: "Right one here. Wrong one here." }, { kind: "ink" }, { kind: "text", text: "Another right one." }]);
  const k = keyText(text, [sentenceHash("Wrong one here.")]);
  assert.equal(k.text, "Right one here.\nAnother right one.");
  assert.deepEqual(k.left, ["Wrong one here."]);
});

const SOURCE = { name: "Textbook", text: "Glycolysis takes place in the cytoplasm and does not need oxygen. The Krebs cycle takes place in the mitochondrial matrix." };

test("a flag needs a contradiction AND a quote that is really in the source; answers stay private", async () => {
  let calls = 0;
  setMockHandler((req) => {
    calls++;
    if (req.task === "note-screen") return { items: [{ n: 1, verdict: "suspect", category: "process" }, { n: 2, verdict: "ok" }, { n: 3, verdict: "suspect" }] };
    if (req.prompt.includes("Glycolysis happens in the mitochondria")) {
      return { verdict: "CONTRADICTED", sourceQuote: "Glycolysis takes place in the cytoplasm and does not need oxygen.", span: "in the mitochondria", category: "process", hint1: "Check where in the cell this happens.", hint2: "Is it inside an organelle?", correct: "Glycolysis happens in the cytoplasm.", why: "The source says so." };
    }
    // An invented quote: must not become a flag.
    return { verdict: "CONTRADICTED", sourceQuote: "The Krebs cycle happens in the nucleus.", span: "matrix", hint1: "x", hint2: "y", correct: "z" };
  });
  const sentences = ["Glycolysis happens in the mitochondria.", "Oxygen is the final electron acceptor in the chain.", "The Krebs cycle is in the mitochondrial matrix."];
  const r = await checkSentences(sentences, { topic: "Respiration", source: SOURCE });
  assert.equal(r[0].status, "flag");
  assert.equal(r[0].span, "in the mitochondria");
  assert.equal(r[0].source?.title, "Textbook");
  assert.equal((r[0] as unknown as Record<string, unknown>).correct, undefined);
  assert.equal(r[1].status, "ok");
  assert.equal(r[2].status, "unconfirmed");
  const before = calls;
  const again = await checkSentences([sentences[0]], { topic: "Respiration", source: SOURCE });
  assert.equal(again[0].status, "flag");
  assert.equal(calls, before, "second check came from the cache");
  assert.deepEqual(await revealCheck(sentences[0], SOURCE), { correct: "Glycolysis happens in the cytoplasm.", why: "The source says so." });
  setMockHandler(null);
});

test("hints that give the answer away are replaced; junk is never sent", async () => {
  let sent = 0;
  setMockHandler((req) => {
    if (req.task === "note-screen") { sent += req.prompt.split("\n").filter((l) => /^\d+\. /.test(l)).length; return { items: [{ n: 1, verdict: "suspect" }] }; }
    return { verdict: "CONTRADICTED", sourceQuote: "The Krebs cycle takes place in the mitochondrial matrix.", span: "nucleus", category: "process", hint1: "It's in the matrix, not the nucleus.", hint2: "Think matrix.", correct: "The Krebs cycle takes place in the mitochondrial matrix." };
  });
  const r = await checkSentences(["The Krebs cycle takes place in the nucleus.", "asdfgh"], { topic: "Respiration", source: SOURCE });
  assert.equal(r[0].status, "flag");
  assert.ok(!r[0].hints!.join(" ").toLowerCase().includes("matrix"), "leaky hint replaced");
  assert.equal(r[1].status, "noise");
  assert.equal(sent, 1);
  setMockHandler(null);
});

test("merging: code turns a 'same' pair with different numbers into a conflict, and unsettled conflicts aren't marked", async () => {
  setMockHandler((req) => {
    if (req.task === "merge") return { groups: [{ a: ["A1"], b: ["B1"], relation: "same" }, { a: ["A2"], b: [], relation: "complementary" }, { a: [], b: ["B2"], relation: "complementary" }, { a: ["A9"], b: ["B1"], relation: "same" }] };
    if (req.task === "note-screen") return { items: [] };
    return { verdict: "NOT_FOUND" };
  });
  const m = await mergeNotes(
    "Glycolysis makes a net gain of 2 ATP.\nThe link reaction happens in the matrix.",
    "Glycolysis makes a net gain of 4 ATP.\nYeast makes ethanol without oxygen.",
    "Respiration",
  );
  assert.equal(m.groups[0].relation, "conflict");
  assert.equal(m.disputed.length, 1);
  assert.ok(!m.key.includes("2 ATP") && !m.key.includes("4 ATP"), "disputed facts left out of the key");
  assert.ok(m.key.includes("link reaction") && m.key.includes("Yeast"));
  assert.deepEqual(m.onlyB, ["Yeast makes ethanol without oxygen."]);
  setMockHandler(null);
});

test("notes: owners edit, friends read through a code, guests' notes move into an account", async () => {
  const ana: Owner = { id: "u:ana", kind: "user", name: "ana", ageBand: "18+" };
  const ben: Owner = { id: "g:ben", kind: "guest", name: "Guest", ageBand: "13-17" };
  const n = await createNote(ana, { title: "Cells" });
  await saveNote(ana, n.id, { title: "Cells", blocks: [{ id: "t1", kind: "text", text: "Cells have a membrane." }], dismissed: [], openFlags: [], version: 1 });
  await assert.rejects(getNote(ben, n.id), /hasn't been shared/);
  const { code } = await shareNote(ana, n.id);
  await redeemShare(ben, code);
  assert.equal((await getNote(ben, n.id)).blocks.length, 1);
  await assert.rejects(saveNote(ben, n.id, { title: "x", blocks: [], dismissed: [], openFlags: [], version: 5 }), /your own notes/);
  await assert.rejects(saveNote(ana, n.id, { title: "old", blocks: [], dismissed: [], openFlags: [], version: 1 }), /another tab/);

  const g = await createNote(ben, { title: "Guest note" });
  const benUser: Owner = { id: "u:ben", kind: "user", name: "ben", ageBand: "13-17" };
  assert.equal(await adoptGuestNotes(ben.id, benUser), 1);
  assert.equal((await getNote(benUser, g.id)).owner, "u:ben");
  assert.equal((await listNotes(benUser)).mine.length, 1);
  assert.equal(await deleteAll(ana), 1);
  await assert.rejects(getNote(ana, n.id), /doesn't exist/);
});

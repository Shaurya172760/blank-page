import { test } from "node:test";
import assert from "node:assert/strict";
import { conceptStatuses, coverage } from "../src/lib/game/score";
import type { ClaimAudit, PlayerSubmission, SourceMap } from "../src/lib/game/types";

const map: SourceMap = {
  topic: "t",
  concepts: ["C1", "C2", "C3", "C4", "C5", "C6"].map((id) => ({ id, title: id, keyFact: "", exactQuote: "", importance: "core" as const })),
};
const sub: PlayerSubmission = {
  name: "A",
  claims: [
    { id: "P1_S1", text: "Glycolysis happens in the cytoplasm." },
    { id: "P1_S2", text: "The light reactions split water." },
    { id: "P1_S3", text: "The Calvin cycle is in the mitochondria." },
    { id: "P1_S4", text: "RuBisCO fixes carbon dioxide.", isBluff: true },
  ],
};
const audit = (groundTruth: ClaimAudit["groundTruth"], conceptId: string | null): ClaimAudit =>
  ({ claimId: "", groundTruth, conceptId, evidenceQuote: null, explanation: "", correction: null });
const audits = {
  P1_S1: audit("SUPPORTED", "C1"),
  P1_S2: audit("SUPPORTED", "C2"),
  P1_S3: audit("REAL_ERROR", "C3"),
  P1_S4: audit("ACCIDENTAL_TRUTH", "C4"),
};

test("two passes and the audits combine into one status per concept", () => {
  const st = conceptStatuses(map, sub, audits, {
    C1: { first: "present", firstQuoteOk: true, firstClaimIds: ["P1_S1"], missing: null },
    C2: { first: "partial", firstQuoteOk: true, firstClaimIds: ["P1_S2"], missing: "ATP and NADPH" },
    C3: { first: "absent", firstQuoteOk: false, firstClaimIds: [], missing: null, second: false },
    // Only the author's bluff line mentions it: no credit.
    C4: { first: "present", firstQuoteOk: true, firstClaimIds: ["P1_S4"], missing: null, second: false },
    // First pass says absent, second finds it: the checks disagree.
    C5: { first: "absent", firstQuoteOk: false, firstClaimIds: [], missing: null, second: true },
    C6: { first: "absent", firstQuoteOk: false, firstClaimIds: [], missing: null, second: false },
  });
  assert.deepEqual(st, { C1: "covered", C2: "partial", C3: "wrong", C4: "missed", C5: "unsure", C6: "missed" });
});

test("a quote the student didn't write never earns credit", () => {
  const st = conceptStatuses(map, sub, {}, {
    C1: { first: "present", firstQuoteOk: false, firstClaimIds: ["P1_S1"], missing: null, second: false },
  });
  assert.equal(st.C1, "missed");
});

test("without evidence, marking falls back to the line audits", () => {
  const st = conceptStatuses(map, sub, audits, undefined);
  assert.equal(st.C1, "covered");
  assert.equal(st.C3, "wrong");
  assert.equal(st.C6, "missed");
});

test("coverage: partial earns half, unsure is left out of the total", () => {
  const cs = map.concepts.slice(0, 4);
  assert.equal(coverage(cs, new Set(["C1"]), new Set(["C2"]), new Set(["C4"])), 50); // (2 + 1) / 6
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { BAKED } from "../src/lib/game/demo-baked";
import { DEMO_PACKS, friendSubmission, sampleSubmission } from "../src/lib/game/demo-packs";
import { assemble } from "../src/lib/game/assemble";
import { SourceMapSchema, VerdictResponseSchema } from "../src/lib/game/types";
import { findQuote } from "../src/lib/engine/verify";

for (const pack of DEMO_PACKS) {
  test(`baked verdict for ${pack.id} is grounded and labels the planted claims right`, () => {
    const b = BAKED[pack.id];
    assert.ok(b, "missing baked data");
    assert.ok(SourceMapSchema.safeParse(b.sourceMap).success);
    assert.ok(VerdictResponseSchema.safeParse(b.raw).success);
    for (const c of b.sourceMap.concepts) assert.ok(findQuote(c.exactQuote, pack.notes).found, `concept quote ${c.id}`);

    const subs = [sampleSubmission(pack), friendSubmission(pack)];
    const v = assemble(pack.notes, b.sourceMap, subs, [null, null], b.raw);
    const label = (id: string) => v.audits[id]?.groundTruth;
    pack.friend.claims.forEach((_, i) => {
      const want = i === pack.friend.bluffIndex ? "VALID_BLUFF" : i === pack.friend.misconceptionIndex ? "REAL_ERROR" : "SUPPORTED";
      assert.equal(label(`P2_S${i + 1}`), want, `friend claim ${i + 1}`);
    });
    assert.equal(label(`P1_S${pack.sample.bluffIndex + 1}`), "VALID_BLUFF");
    const unverifiable = subs[0].claims.filter((c) => label(c.id) === "UNVERIFIABLE");
    assert.deepEqual(unverifiable.map((c) => c.text), [], "sample claims left unverifiable");
  });
}

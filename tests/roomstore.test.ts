import { test } from "node:test";
import assert from "node:assert/strict";
import { toRecord } from "../src/lib/room/store";

test("a Redis hash reads the same whether the client returns a flat array or an object", () => {
  assert.deepEqual(toRecord(["meta", '{"a":1}', "p1", "x"]), { meta: '{"a":1}', p1: "x" });
  assert.deepEqual(toRecord({ meta: '{"a":1}' }), { meta: '{"a":1}' });
  assert.equal(toRecord([]), null);
  assert.equal(toRecord(null), null);
  assert.equal(toRecord({}), null);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { inspectionComparison } from "../src/features/booking/inspectionComparison.ts";

test("comparison matches recorded angle despite different upload orders", () => {
  const groups = inspectionComparison([{ id: 1, imageUrl: "rear", photoCategory: "Rear" }, { id: 2, imageUrl: "front", photoCategory: "Front" }], [{ id: 3, imageUrl: "front-return", photoCategory: "Front" }]);
  assert.equal(groups[0].category, "Front");
  assert.equal(groups[0].before[0].id, 2);
  assert.equal(groups[0].after[0].id, 3);
  assert.equal(groups[1].category, "Rear");
  assert.equal(groups[1].after.length, 0);
});

test("legacy and repeated damage photos remain visible without inventing a pair", () => {
  const groups = inspectionComparison([{ id: 1, imageUrl: "old" }, { id: 2, imageUrl: "unknown", photoCategory: "Unknown" }], [{ id: 3, imageUrl: "damage1", photoCategory: "Damage" }, { id: 4, imageUrl: "damage2", photoCategory: "Damage" }]);
  assert.equal(groups[0].category, "Damage");
  assert.equal(groups[0].after.length, 2);
  assert.equal(groups[1].category, "Unclassified");
  assert.equal(groups[1].before.length, 2);
  assert.deepEqual(inspectionComparison([], []), []);
});

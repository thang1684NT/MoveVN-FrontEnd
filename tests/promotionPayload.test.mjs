import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

// Pure payload builders are covered with the same node:test + typescript
// transpile pattern used by tests/chatState.test.mjs.
const source = await readFile(new URL("../src/features/promotions/promotionPayload.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { buildCreatePromotionPayload, buildUpdatePromotionPayload, parseOptionalAmount } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const baseForm = {
  code: "SUMMER2026",
  name: "Summer Sale",
  description: "desc",
  discountType: "Fixed",
  discountValue: "50000",
  maxDiscountAmount: "",
  minOrderAmount: "",
  vehicleType: "All",
  whoBears: "System",
  ownerBearsPercent: "",
  ownerId: "",
  sendToAllOwners: false,
  startAt: "2026-12-01T00:00",
  endAt: "",
  maxUsageCount: "100",
};

const form = (overrides = {}) => ({ ...baseForm, ...overrides });

test("update payload carries the selected discount type", () => {
  const payload = buildUpdatePromotionPayload(form({ discountType: "Percentage", discountValue: "100" }));
  assert.equal(payload.discountType, "Percentage");
  assert.equal(payload.discountValue, 100);
});

test("blank endAt is sent as null with clearEndAt", () => {
  const payload = buildUpdatePromotionPayload(form());
  assert.equal(payload.endAt, null);
  assert.equal(payload.clearEndAt, true);
});

test("valid endAt is sent as ISO and not cleared", () => {
  const payload = buildUpdatePromotionPayload(form({ endAt: "2026-12-31T23:59" }));
  assert.match(payload.endAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(payload.clearEndAt, false);
});

test("clearing a previously valid endAt still sends null + clearEndAt", () => {
  const payload = buildUpdatePromotionPayload(form({ endAt: "" }));
  assert.equal(payload.endAt, null);
  assert.equal(payload.clearEndAt, true);
});

test("blank maxDiscountAmount is null, never 0", () => {
  const payload = buildUpdatePromotionPayload(form());
  assert.equal(payload.maxDiscountAmount, null);
  assert.equal(payload.clearMaxDiscountAmount, true);
});

test("explicit zero maxDiscountAmount stays zero", () => {
  const payload = buildUpdatePromotionPayload(form({ maxDiscountAmount: "0" }));
  assert.equal(payload.maxDiscountAmount, 0);
  assert.equal(payload.clearMaxDiscountAmount, false);
});

test("positive maxDiscountAmount is preserved", () => {
  const payload = buildUpdatePromotionPayload(form({ maxDiscountAmount: "50000" }));
  assert.equal(payload.maxDiscountAmount, 50000);
  assert.equal(payload.clearMaxDiscountAmount, false);
});

test("blank minOrderAmount is null, never 0", () => {
  const payload = buildUpdatePromotionPayload(form());
  assert.equal(payload.minOrderAmount, null);
  assert.equal(payload.clearMinOrderAmount, true);
});

test("create payload omits blank optional amounts instead of sending zero", () => {
  const payload = buildCreatePromotionPayload(form());
  assert.equal(payload.maxDiscountAmount, undefined);
  assert.equal(payload.minOrderAmount, undefined);
  assert.equal(payload.endAt, undefined);
});

test("create payload keeps a valid endAt", () => {
  const payload = buildCreatePromotionPayload(form({ endAt: "2026-12-31T23:59" }));
  assert.match(payload.endAt, /^\d{4}-\d{2}-\d{2}T/);
});

test("owner-scoped SYSTEM promotion keeps the ownerId", () => {
  // Regression: scope is independent from who pays. Dropping ownerId here turned
  // an Admin "owner-specific + platform pays" voucher into a global campaign.
  const payload = buildCreatePromotionPayload(
    form({ whoBears: "System", ownerId: "22", sendToAllOwners: false }),
  );
  assert.equal(payload.ownerId, 22);
  assert.equal(payload.whoBears, "System");
});

test("global campaign clears the ownerId even if a stale owner is selected", () => {
  const payload = buildCreatePromotionPayload(
    form({ whoBears: "Owner", ownerId: "22", sendToAllOwners: true }),
  );
  assert.equal(payload.ownerId, undefined);
});

test("owner-scoped OWNER and SHARED promotions keep the ownerId", () => {
  for (const whoBears of ["Owner", "Shared"]) {
    const payload = buildCreatePromotionPayload(
      form({ whoBears, ownerBearsPercent: "50", ownerId: "23", sendToAllOwners: false }),
    );
    assert.equal(payload.ownerId, 23, `whoBears=${whoBears}`);
  }
});

test("startAt is converted to UTC instead of being treated as UTC already", () => {
  const payload = buildCreatePromotionPayload(form({ startAt: "2026-12-01T09:30" }));
  // Local time 09:30 must keep the same wall clock after UTC conversion.
  assert.match(payload.startAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  const local = new Date(payload.startAt);
  const original = new Date("2026-12-01T09:30");
  assert.equal(local.getTime(), original.getTime());
});

test("parseOptionalAmount distinguishes blank, zero and positive", () => {
  assert.equal(parseOptionalAmount(""), null);
  assert.equal(parseOptionalAmount("   "), null);
  assert.equal(parseOptionalAmount("0"), 0);
  assert.equal(parseOptionalAmount(" 25000 "), 25000);
});

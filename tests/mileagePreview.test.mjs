import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/features/booking/mileagePreview.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { mileagePreview } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const term = { feeType: "ExcessMileage", calculationMethod: "PerKm", includedKm: 200, allowanceScope: "PerDay", unitPrice: 5000 };
const booking = { totalDays: 3, surchargeTerms: [term] };

test("mileage preview respects booked allowance and cap", () => {
  assert.equal(mileagePreview(booking, 1000, "1600").fee, 0);
  assert.equal(mileagePreview(booking, 1000, "1650").fee, 250000);
  assert.equal(mileagePreview({ ...booking, surchargeTerms: [{ ...term, maxAmount: 100000 }] }, 1000, "1650").fee, 100000);
});

test("invalid booked terms require reconciliation instead of charging all kilometres", () => {
  for (const invalid of [{ includedKm: null }, { includedKm: -1 }, { calculationMethod: "Fixed" }, { unitPrice: -5000 }])
    assert.deepEqual(mileagePreview({ ...booking, surchargeTerms: [{ ...term, ...invalid }] }, 1000, "1650"), { valid: false });
  assert.deepEqual(mileagePreview(booking, -1, "1650"), { valid: false });
  assert.deepEqual(mileagePreview(booking, 1000, "2147483648"), { valid: false });
  assert.equal(mileagePreview({ surchargeTerms: [] }, 1000, "1650"), null);
});

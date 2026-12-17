import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/features/contract/contractSurcharge.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const context = { exports: {}, Intl };
vm.runInNewContext(outputText, context);
const { describeContractSurcharge, isLateReturnTerm, missingLateReturnPolicy } = context.exports;

test("the rental contract spells out grace, hourly fee, daily switch and cap", () => {
  const description = describeContractSurcharge({ feeType: "LateReturn", calculationMethod: "PerHour", unitPrice: 40_000, lateGraceHours: 2, lateDayThresholdHours: 6, lateDailyRate: 150_000, maxAmount: 500_000 });
  for (const phrase of ["Miễn phí trong 2 giờ đầu", "40.000 VNĐ/giờ", "vượt 6 giờ", "150.000 VNĐ/ngày", "tổng số giờ trễ / 24, làm tròn lên", "không cộng thêm phí theo giờ", "tối đa: 500.000 VNĐ"]) assert.ok(description.includes(phrase), phrase);
});

test("non-late charges keep their configured description and a missing policy is explicit", () => {
  assert.equal(describeContractSurcharge({ feeType: "Cleaning", calculationMethod: "Fixed", unitPrice: 50_000, description: "Vệ sinh theo thực tế" }), "Vệ sinh theo thực tế");
  assert.equal(isLateReturnTerm({ feeType: "Cleaning" }), false);
  assert.equal(isLateReturnTerm({ feeType: "LateReturn" }), true);
  assert.ok(missingLateReturnPolicy.includes("chưa có căn cứ tính tự động"));
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/features/driverLicenses/driverLicenseExpiry.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { getLicenseExpiryState, formatLicenseDate } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const now = new Date("2026-12-09T05:00:00Z");

test("a license expires at midnight in Vietnam after its expiry day", () => {
  const license = { licenseExpiryDate: "2026-12-09", expiryState: "Valid" };
  assert.equal(getLicenseExpiryState(license, new Date("2026-12-09T16:59:59Z")), "ExpiringSoon");
  assert.equal(getLicenseExpiryState(license, new Date("2026-12-09T17:00:00Z")), "Expired");
});
test("the 30-day reminder includes its boundary and expiry day", () => {
  for (const [date, state] of [["2026-12-08", "Expired"], ["2026-12-09", "ExpiringSoon"], ["2027-01-08", "ExpiringSoon"], ["2027-01-09", "Valid"]])
    assert.equal(getLicenseExpiryState({ licenseExpiryDate: date }, now), state);
});
test("unknown dates do not block and unlimited survives missing OCR text", () => {
  for (const value of [null, {}, { expiryDate: "31/02/2030", expiryStatus: "FixedDate" }]) assert.equal(getLicenseExpiryState(value, now), "Unknown");
  assert.equal(getLicenseExpiryState({ expiryState: "Unlimited" }, now), "Unlimited");
  assert.equal(getLicenseExpiryState({ licenseExpiryStatus: "unlimited", licenseExpiryDate: "2020-01-01" }, now), "Unlimited");
});
test("date-only display preserves dd/MM/yyyy and rejects invalid dates", () => {
  assert.equal(formatLicenseDate("2035-07-15"), "15/07/2035");
  assert.equal(formatLicenseDate("15/07/2035"), "15/07/2035");
  assert.equal(formatLicenseDate("31/02/2030"), "-");
});

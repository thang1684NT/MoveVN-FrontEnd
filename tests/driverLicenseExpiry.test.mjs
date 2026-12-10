import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/features/driverLicenses/driverLicenseExpiry.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { getLicenseExpiryState, getLicenseBookingExpiryCheck, formatLicenseDate } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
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
test("a rental may return on the expiry date but not after it", () => {
  const license = { licenseExpiryDate: "2026-12-15", expiryStatus: "FixedDate" };
  assert.equal(getLicenseBookingExpiryCheck(license, "2026-12-15T22:00", now).blocked, false);
  assert.equal(getLicenseBookingExpiryCheck(license, "2026-12-16T09:00", now).blocked, true);
});
test("a currently valid license is blocked when the rental ends after expiry", () => {
  const license = { licenseExpiryDate: "2027-02-15", expiryStatus: "FixedDate" };
  assert.equal(getLicenseBookingExpiryCheck(license, "2027-02-16T09:00", new Date("2027-01-01T05:00Z")).blocked, true);
});
test("rental return dates with an offset use the Vietnam calendar day", () => {
  const license = { licenseExpiryDate: "2026-12-15", expiryStatus: "FixedDate" };
  // 17:30Z is already 00:30 on 16/12 in Vietnam.
  assert.equal(getLicenseBookingExpiryCheck(license, "2026-12-15T17:30:00Z", now).blocked, true);
  // An explicit +07:00 offset keeps the printed local day.
  assert.equal(getLicenseBookingExpiryCheck(license, "2026-12-15T22:00:00+07:00", now).blocked, false);
});
test("an explicit Unknown status from the API never blocks a rental", () => {
  const license = { licenseExpiryDate: "2020-01-01", licenseExpiryStatus: "Unknown" };
  assert.equal(getLicenseBookingExpiryCheck(license, "2027-12-15T09:00", now).blocked, false);
});

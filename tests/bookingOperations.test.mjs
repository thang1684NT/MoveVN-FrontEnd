import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/features/booking/bookingOperations.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const context = { exports: {}, Intl, Date, RangeError };
vm.runInNewContext(outputText, context);
const { vietnamInputToUtc, operationsListRequest, emptyOperationsFilters, formatOperationsTime, isBookingOverdue, bookingPageCsv } = context.exports;

test("booking datetime inputs use Vietnam time regardless of the host timezone", () => {
  assert.equal(vietnamInputToUtc("2026-12-07T09:00"), "2026-12-07T02:00:00.000Z");
  assert.equal(formatOperationsTime("2026-12-07T02:00:00Z"), "09:00 · 07/12");
  assert.throws(() => vietnamInputToUtc("not a date"), RangeError);
});

test("a single incident minute sends a point, while a range includes its final minute", () => {
  const point = operationsListRequest({ ...emptyOperationsFilters, dateBasis: "RecordedRental", fromAt: "2026-12-07T09:00", toAt: "2026-12-07T09:00", keyword: " 51k21846 " }, 1);
  assert.equal(point.fromAt, point.toAt);
  assert.equal(point.keyword, "51k21846");
  const day = operationsListRequest({ ...emptyOperationsFilters, fromAt: "2026-12-07T00:00", toAt: "2026-12-07T23:59" }, 2);
  assert.equal(day.toAt, "2026-12-07T16:59:59.999Z");
  assert.equal(day.fromDate, undefined);
  assert.equal(day.page, 2);
});

test("overdue display stops at the actual return, including pending workflow confirmation", () => {
  const trip = { status: "Returning", pickupConfirmedAt: "2026-12-05T00:00:00Z", endDate: "2026-12-07T00:00:00Z" };
  const now = Date.parse("2026-12-07T04:00:00Z");
  assert.equal(isBookingOverdue(trip, now), true);
  assert.equal(isBookingOverdue({ ...trip, actualReturnAt: "2026-12-07T03:00:00Z" }, now), false);
  assert.equal(isBookingOverdue({ ...trip, pickupConfirmedAt: null }, now), false);
});

test("CSV neutralizes spreadsheet formulas and exports booking value and deposit", () => {
  const csv = bookingPageCsv([{ bookingCode: "BK-1", vehicleName: "=HYPERLINK(1)", customerName: "\t+cmd", vehicleLicensePlate: "51K-218.46", status: "Completed", totalAmount: 1000, depositAmount: 300, verifiedRentalPaidAmount: 300, directRentalReceivedAmount: null }], ["Code", "Vehicle"]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("\"'=HYPERLINK(1)\""));
  assert.ok(csv.includes("\"'\t+cmd\""));
  assert.ok(csv.includes('"300","Completed"'));
});

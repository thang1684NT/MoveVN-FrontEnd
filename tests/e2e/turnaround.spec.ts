import { test, expect } from "@playwright/test";
import { isPickupUnavailable, isWholeDayUnavailable, rentalAvailabilityError, rentalTimestamp } from "../../src/features/vehicles/rentalAvailability";
import type { BusyPeriod } from "../../src/features/vehicles/types";

const busy: BusyPeriod[] = [{ type: "booking", startDate: "2030-10-03", endDate: "2030-10-03",
  startAt: "2030-10-03T01:00:00Z", endAt: "2030-10-03T03:00:00Z",
  unavailableFrom: "2030-10-03T00:00:00Z", unavailableUntil: "2030-10-03T04:00:00Z" }];

test("pickup at 10:59 blocked; exactly 11:00 allowed", () => {
  expect(isPickupUnavailable("2030-10-03T10:59", busy)).toBe(true);
  expect(isPickupUnavailable("2030-10-03T11:00", busy)).toBe(false);
  expect(rentalAvailabilityError("2030-10-03T11:00", "2030-10-03T13:00", busy)).toBe("");
});
test("return by 07:00 allowed before an 08:00 booking", () => {
  expect(rentalAvailabilityError("2030-10-03T05:00", "2030-10-03T07:00", busy)).toBe("");
  expect(rentalAvailabilityError("2030-10-03T05:00", "2030-10-03T07:01", busy)).not.toBe("");
});
test("partial booking day remains selectable and crossing its middle is blocked", () => {
  expect(isWholeDayUnavailable("2030-10-03", busy)).toBe(false);
  expect(rentalAvailabilityError("2030-10-03T06:00", "2030-10-03T12:00", busy)).not.toBe("");
});
test("owner blocked days remain full days without an extra hour", () => {
  const blocked: BusyPeriod[] = [{ type: "blocked", startDate: "2030-10-03", endDate: "2030-10-03" }];
  expect(isWholeDayUnavailable("2030-10-03", blocked)).toBe(true);
  expect(isPickupUnavailable("2030-10-04T00:00", blocked)).toBe(false);
});
test("preparation hour crosses midnight", () => {
  const overnight: BusyPeriod[] = [{ type: "preparation", startDate: "2030-10-03", endDate: "2030-10-04",
    unavailableFrom: "2030-10-03T16:30:00Z", unavailableUntil: "2030-10-03T17:30:00Z" }];
  expect(isPickupUnavailable("2030-10-04T00:00", overnight)).toBe(true);
  expect(isPickupUnavailable("2030-10-04T00:30", overnight)).toBe(false);
});
test("Vietnam wall time and UTC refer to the same instant", () => {
  expect(rentalTimestamp("2030-10-03T11:00")).toBe(rentalTimestamp("2030-10-03T04:00:00Z"));
});
test("invalid return time and combined whole-day blocks are rejected", () => {
  expect(rentalAvailabilityError("2030-10-03T11:00", "2030-10-03T11:00", [])).not.toBe("");
  const periods: BusyPeriod[] = [
    { type: "preparation", startDate: "2030-10-03", endDate: "2030-10-03", unavailableFrom: "2030-10-03T00:00:00+07:00", unavailableUntil: "2030-10-03T12:00:00+07:00" },
    { type: "booking", startDate: "2030-10-03", endDate: "2030-10-03", unavailableFrom: "2030-10-03T12:00:00+07:00", unavailableUntil: "2030-10-04T00:00:00+07:00" }
  ];
  expect(isWholeDayUnavailable("2030-10-03", periods)).toBe(true);
});

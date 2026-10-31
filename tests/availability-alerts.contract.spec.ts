import { test, expect } from "@playwright/test";
import { alertPeriodError, alertTimestamp, alertVehiclePath, availabilityTarget, localRentalDate } from "../src/features/availabilityAlerts/alertModel";

const now = Date.parse("2026-10-26T00:00:00Z");
test("Vietnam wall time, UTC and explicit offsets refer to the same instant", () => {
  const instant = Date.parse("2026-10-31T17:30:00Z");
  for (const value of ["2026-11-01T00:30", "2026-11-01T00:30:00+07:00", "2026-10-31T17:30:00Z", "2026-10-31T17:30:00.0000000Z"])
    expect(alertTimestamp(value)).toBe(instant);
  expect(localRentalDate(instant)).toBe("2026-11-01T00:30");
});

for (const value of ["", "broken", "2026-02-30T08:00", "2026-13-01T08:00", "2026-11-01T24:00", "2026-11-01T08:60", "2026-11-01T08:00:60", "2026-11-01T08:00+99:00", "2027-02-29T08:00"])
  test(`invalid calendar or clock input is rejected: ${value || "empty"}`, () => {
    expect(Number.isNaN(alertTimestamp(value))).toBe(true);
    expect(alertPeriodError(value, "2028-12-01T08:00", now)).not.toBe("");
  });

test("a real leap day and a future range are accepted", () => {
  expect(alertPeriodError("2028-02-29T08:00", "2028-03-01T08:00", now)).toBe("");
  expect(alertPeriodError("2026-10-26T07:00", "2026-10-27T08:00", now)).not.toBe("");
});

test("vehicle links preserve and encode the exact selected offset", () => {
  const selected = { vehicleId: 10, startDate: "2026-11-01T00:30:00+07:00", endDate: "2026-11-02T00:30:00+07:00" };
  const url = new URL(alertVehiclePath(selected), "https://movevn.example");
  expect(url.pathname).toBe("/vehicle/10"); expect(url.searchParams.get("startDate")).toBe(selected.startDate);
  expect(url.searchParams.get("endDate")).toBe(selected.endDate); expect(url.search).toContain("%2B07%3A00");
});

test("notification metadata resolves the same Vietnam dates used by the rental form", () => {
  expect(availabilityTarget(JSON.stringify({ availabilityAlertId: 8, vehicleId: 10, startDate: "2026-10-31T17:30:00Z", endDate: "2026-11-01T17:30:00Z" })))
    .toEqual({ vehicleId: 10, startDate: "2026-11-01T00:30", endDate: "2026-11-02T00:30" });
});

for (const data of [null, "null", "[]", "{}", "broken", JSON.stringify({ availabilityAlertId: -1, vehicleId: 10 }),
  JSON.stringify({ availabilityAlertId: 1, vehicleId: "https://example.com", startDate: "2026-11-01T08:00", endDate: "2026-11-02T08:00" }),
  JSON.stringify({ availabilityAlertId: 1, vehicleId: 10, startDate: "2026-02-30T08:00", endDate: "2026-11-02T08:00" })])
  test(`malformed notification metadata cannot become a destination: ${JSON.stringify(data)}`, () => expect(availabilityTarget(data)).toBeNull());

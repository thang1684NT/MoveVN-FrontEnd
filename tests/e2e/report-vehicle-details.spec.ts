import { expect, test } from "@playwright/test";
import fixture from "../fixtures/owner-analytics.json" with { type: "json" };
import type { OwnerAnalytics } from "../../src/features/ownerAnalytics/types";
import { setupReport } from "../fixtures/report-presentation";
import { chooseDropdown } from "./dropdownHelpers";

for (const role of ["Admin", "Staff"]) for (const width of [320, 1440]) {
  test(`${role} vehicle details preserve filters, selected vehicle and export at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    const state = await setupReport(page, { role, dark: role === "Staff" });
    const requests: URL[] = [];
    await page.route("**/api/admin/vehicle-analytics**", async route => {
      const url = new URL(route.request().url());
      const headers = { "access-control-allow-origin": route.request().headers().origin ?? "http://127.0.0.1:5298", "access-control-allow-credentials": "true" };
      if (url.pathname.endsWith("/export")) return route.fulfill({ headers, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", body: Buffer.from([0x50, 0x4b, 3, 4]) });
      requests.push(url);
      const data = structuredClone(fixture) as unknown as OwnerAnalytics;
      const extra = { platformRevenue: 120000, disputesCreated: 1, openDisputes: 1, resolvedDisputes: 0, lifetimeDisputes: 1, disputedBookings: 1 };
      data.isSystemScope = true;
      data.summary = { ...extra, ...data.summary };
      data.previousSummary = { ...extra, ...data.previousSummary };
      data.vehicles.items = data.vehicles.items.map(vehicle => ({ ...extra, ...vehicle }));
      data.bookingHistory = { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 };
      data.disputes = { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 };
      data.period.fromDate = url.searchParams.get("fromDate")!;
      data.period.toDate = url.searchParams.get("toDate")!;
      const vehicleId = Number(url.searchParams.get("vehicleId"));
      if (vehicleId) {
        const vehicle = data.vehicles.items.find(item => item.vehicleId === vehicleId)!;
        data.summary = { ...data.summary, ...vehicle };
        data.vehicles.items = [vehicle]; data.vehicles.totalCount = 1;
      }
      await route.fulfill({ headers, json: { status: true, message: "OK", data } });
    });
    await page.goto(`/${role.toLowerCase()}/reports/vehicle-details?fromDate=2026-10-01&toDate=2026-10-22&granularity=week`);
    await expect(page.locator("main h1")).toHaveText("Thống kê chi tiết từng xe");
    await expect(page.getByRole("heading", { name: "Xe được đặt nhiều nhất", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath("vehicle-details.png"), fullPage: true, animations: "disabled" });
    await chooseDropdown(page.getByLabel("Xe thống kê", { exact: true }), "43A-67890 · Honda City");
    await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-02");
    await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
    await expect.poll(() => requests.at(-1)?.searchParams.get("vehicleId")).toBe("2");
    expect(requests.at(-1)?.searchParams.get("fromDate")).toBe("2026-10-02");
    await expect(page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lịch sử đặt xe", exact: true })).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
    expect((await download).suggestedFilename()).toBe("movevn-he-thong-2026-10-02-2026-10-22.xlsx");
    await page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true }).click();
    await expect.poll(() => requests.at(-1)?.searchParams.get("vehicleId")).toBe(null);
    expect(state.errors).toEqual([]);
    expect(state.writes).toEqual([]);
  });
}

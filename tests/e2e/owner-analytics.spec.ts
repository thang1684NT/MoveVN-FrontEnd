import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { OwnerAnalytics } from "../../src/features/ownerAnalytics/types";
import { chooseDropdown } from "./dropdownHelpers";
const fixture = JSON.parse(readFileSync(new URL("../fixtures/owner-analytics.json", import.meta.url), "utf8")) as OwnerAnalytics;

const metric = (page: Page, label: string) => page.getByRole("article").filter({ has: page.getByText(label, { exact: true }) });

async function setup(page: Page, dark = false, role = "Owner") {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  const state = { fail: false, empty: false, paging: false, downloadFail: false, queries: [] as string[] };
  await page.addInitScript(({ dark, role }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-owner-analytics-test", accessTokenJti: "test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 10, fullName: "Chủ xe kiểm thử", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light"); localStorage.setItem("movevn-lang", "vi");
  }, { dark, role });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const m = JSON.parse(part); if (m.protocol) ws.send("{}\x1e"); else if (m.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: m.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ headers: { "access-control-allow-origin": route.request().headers().origin ?? "http://127.0.0.1:5298", "access-control-allow-credentials": "true", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "authorization, content-type, x-signalr-user-agent, x-requested-with" }, json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()); let data: unknown = { items: [], unreadCount: 0 }; let status = 200;
    if (url.pathname === "/api/owner/analytics/export") {
      if (state.downloadFail) return route.fulfill({ status: 500, json: { status: false, message: "Export unavailable" } });
      return route.fulfill({ status: 200, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", body: Buffer.from([0x50, 0x4b, 3, 4]) });
    }
    if (url.pathname === "/api/owner/analytics") {
      state.queries.push(url.search);
      if (state.fail) status = 503;
      const report = structuredClone(fixture);
      report.period.fromDate = url.searchParams.get("fromDate") || report.period.fromDate;
      report.period.toDate = url.searchParams.get("toDate") || report.period.toDate;
      const vehicleId = Number(url.searchParams.get("vehicleId"));
      if (vehicleId) {
        const v = report.vehicles.items.find(v => v.vehicleId === vehicleId)!;
        report.summary = { ...report.summary, ...v };
        report.vehicles.items = [v]; report.vehicles.totalCount = 1;
        report.topBookedVehicles = v.confirmedBookings ? [v] : []; report.topIncomeVehicles = v.walletIncome ? [v] : [];
      }
      if (state.paging) { report.vehicles.totalCount = 60; report.vehicles.totalPages = 6; }
      report.vehicles.page = Number(url.searchParams.get("page") || 1);
      if (state.empty) {
        report.vehicleOptions = []; report.vehicles.items = []; report.vehicles.totalCount = 0; report.vehicles.totalPages = 0;
        report.topBookedVehicles = []; report.topIncomeVehicles = [];
        report.summary = { ...report.summary, vehicles: 0, bookingsCreated: 0, confirmedBookings: 0, completedTrips: 0, walletIncome: 0, averageRating: null, reviewCount: 0, vehiclesWithoutBookings: 0 };
      }
      data = report;
    } else if (url.pathname === "/api/cms-pages/navigation") data = [];
    else if (url.pathname === "/api/wallets/my-wallet") data = { balance: 0 };
    await route.fulfill({ status, json: { status: status < 400, message: status === 503 ? "Không tải được thống kê." : "OK", data } });
  });
  return { state, errors };
}

test("owner overview distinguishes wallet income from completed value and shows both rankings", async ({ page }, testInfo) => {
  const { errors } = await setup(page); await page.goto("/owner/statistics");
  await expect(page.getByRole("heading", { name: "Thống kê hiệu quả đội xe" })).toBeVisible();
  await expect(metric(page, "Thu nhập qua ví")).toContainText("675.000");
  await expect(metric(page, "Đơn hợp lệ")).toContainText("24");
  await expect(page.getByRole("heading", { name: "Xe được đặt nhiều nhất" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Xe có thu nhập cao nhất" })).toBeVisible();
  await expect(page.getByText(/1\/3 xe chưa có đơn hợp lệ/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("owner-analytics-light.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("date, vehicle and grouping filters apply together and reset paging", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); await page.goto("/owner/statistics");
  await expect(metric(page, "Thu nhập qua ví")).toBeVisible();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-07");
  await chooseDropdown(page.getByLabel("Nhóm biểu đồ", { exact: true }), "Theo ngày");
  await chooseDropdown(page.getByLabel("Xe thống kê", { exact: true }), "43A-67890 · Honda City");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("vehicleId=2");
  expect(state.queries.at(-1)).toContain("fromDate=2026-10-01"); expect(state.queries.at(-1)).toContain("granularity=day");
  await expect(metric(page, "Thu nhập qua ví")).toContainText("175.000");
  await expect(page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Phạm vi thống kê" }).screenshot({ path: testInfo.outputPath("selected-vehicle-scope.png") });
  await page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true }).click();
  await expect(metric(page, "Thu nhập qua ví")).toContainText("675.000");
  expect(errors).toEqual([]);
});

test("sorting and pagination change the query without changing the aggregate cards", async ({ page }) => {
  const { state } = await setup(page); state.paging = true; await page.goto("/owner/statistics");
  await chooseDropdown(page.getByLabel("Sắp xếp xe", { exact: true }), "Được đặt nhiều nhất");
  await expect.poll(() => state.queries.at(-1)).toContain("sort=bookings");
  const pagination = page.getByRole("navigation", { name: "Phân trang", exact: true });
  await expect(pagination.getByRole("button", { name: "Trang trước", exact: true })).toBeDisabled();
  await expect(pagination.getByRole("button", { name: "1", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(pagination.getByText("...", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("page=2");
  await expect(pagination.getByRole("button", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
  await pagination.getByRole("button", { name: "6", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("page=6");
  await expect(pagination.getByRole("button", { name: "Trang sau", exact: true })).toBeDisabled();
  await pagination.getByRole("button", { name: "Trang trước", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("page=5");
  await expect(pagination.getByRole("button", { name: "5", exact: true })).toHaveAttribute("aria-current", "page");
  await pagination.getByRole("button", { name: "1", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("page=1");
  await expect(metric(page, "Thu nhập qua ví")).toContainText("675.000");
  await chooseDropdown(page.getByLabel("Sắp xếp xe", { exact: true }), "Tỷ lệ lịch thuê cao nhất");
  await expect.poll(() => state.queries.at(-1)).toContain("page=1");
});

test("invalid dates are explained without requesting an invalid report", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/statistics");
  await expect(metric(page, "Thu nhập qua ví")).toBeVisible(); const requests = state.queries.length;
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-07");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-01");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Ngày bắt đầu không được sau");
  expect(state.queries).toHaveLength(requests);
});

test("API failure is recoverable and dark layout fits a phone", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page, true); state.fail = true; await page.goto("/owner/statistics");
  await expect(page.getByRole("alert")).toContainText("Không tải được thống kê");
  await expect(page.getByRole("button", { name: "Xuất Excel", exact: true })).toBeDisabled();
  state.fail = false; await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(metric(page, "Thu nhập qua ví")).toContainText("675.000");
  await page.getByText("Cách tính số liệu & lưu ý", { exact: true }).click();
  await expect(page.getByText(/Không bao gồm tiền cọc đang giữ/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: testInfo.outputPath("owner-analytics-dark.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("export downloads Excel with the selected period and reports a failed export", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  await expect(metric(page, "Thu nhập qua ví")).toBeVisible();
  const downloading = page.waitForEvent("download"); await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  expect((await downloading).suggestedFilename()).toBe("movevn-chu-xe-2026-10-01-2026-10-07.xlsx");
  state.downloadFail = true; await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
});

test("empty fleet is explained and customer role cannot fetch an owner report", async ({ page }) => {
  const { state } = await setup(page); state.empty = true; await page.goto("/owner/statistics");
  await expect(metric(page, "Đánh giá xe")).toContainText("Chưa có");
  await expect(page.getByText(/Bạn chưa có xe trong kỳ/)).toBeVisible();
  const customer = await page.context().newPage();
  const restricted = await setup(customer, false, "Customer");
  await customer.goto("/owner/statistics"); await expect(customer).not.toHaveURL(/\/owner\/statistics/);
  expect(restricted.state.queries).toHaveLength(0);
  await customer.close();
});

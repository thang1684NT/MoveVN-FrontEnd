import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { OwnerAnalytics } from "../../src/features/ownerAnalytics/types";
import { chooseDropdown } from "./dropdownHelpers";
const fixture = JSON.parse(readFileSync(new URL("../fixtures/owner-analytics.json", import.meta.url), "utf8")) as OwnerAnalytics;
const revenue = (rental: number, platformFee: number, directRental: number, walletSurcharge: number, externalSurcharge: number) => ({
  rental, platformFee, directRental, walletSurcharge, externalSurcharge,
  surcharge: walletSurcharge + externalSurcharge, direct: directRental + externalSurcharge,
  beforeFee: rental + walletSurcharge + externalSurcharge, afterFee: rental + walletSurcharge + externalSurcharge - platformFee,
});
for (const row of [fixture.summary, fixture.previousSummary, ...fixture.trend, ...fixture.vehicles.items, ...fixture.topIncomeVehicles, ...fixture.topBookedVehicles]) {
  Object.assign(row, { walletSurchargeIncome: 0, directRentalIncome: 100000, directRentalPlanned: 350000, externalSurchargeIncome: 50000, totalReceived: row.walletIncome + 150000, cancellationIncome: 0 });
}
fixture.recentBookings = [{ id: 101, vehicleId: 1, bookingCode: "BK-RECENT", createdAt: "2026-10-02T01:00:00Z",
  status: "Approved", totalAmount: 500000, depositRequired: 150000, directPlanned: 350000 }];
fixture.summary.revenue = revenue(1000000, 200000, 400000, 350000, 100000);
fixture.previousSummary.revenue = revenue(0, 0, 0, 0, 0);
for (const rows of [fixture.vehicles.items, fixture.topBookedVehicles, fixture.topIncomeVehicles]) {
  for (const row of rows) row.revenue = row.vehicleId === 1 ? revenue(700000, 140000, 280000, 250000, 70000)
    : row.vehicleId === 2 ? revenue(300000, 60000, 120000, 100000, 30000) : revenue(0, 0, 0, 0, 0);
}
fixture.trend.forEach((point, index) => {
  point.directRentalPlanned = [50000, 100000, 0, 200000][index];
  point.directRentalIncome = [10000, 30000, 20000, 40000][index];
  point.externalSurchargeIncome = [10000, 0, 0, 40000][index];
  point.totalReceived = point.walletIncome + point.directRentalIncome + point.externalSurchargeIncome;
  point.revenue = index === 0 ? fixture.summary.revenue : revenue(0, 0, 0, 0, 0);
});

const metric = (page: Page, label: string) => page.getByRole("article").filter({ has: page.getByText(label, { exact: true }) });

async function setup(page: Page, dark = false, role = "Owner") {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  const state = { fail: false, empty: false, paging: false, example: false, signed: false, cancellation: 0, legacyIncome: false,
    cancellationFail: false, cancellationPaged: false, cancellationQueries: [] as string[], previousIncome: 0, sparkPattern: false,
    downloadFail: false, queries: [] as string[], detailWaits: new Map<number, Promise<void>>(), detailFailures: new Set<number>() };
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
    if (url.pathname === "/api/owner/analytics/breakdown") {
      const section = url.searchParams.get("section");
      if (section === "cancellations") {
        state.cancellationQueries.push(url.search);
        if (state.cancellationFail) return route.fulfill({ status: 503, json: { status: false, message: "Unavailable" } });
        const vehicleId = Number(url.searchParams.get("vehicleId")) || 1;
        const cancelled = (id: number, compensation: number, walletSurcharge: number, externalSurcharge: number, adjustments: number) => ({
          id, bookingCode: `BK-CANCEL-${id}`, vehicleId, vehicleName: "Toyota Vios", licensePlate: "43A-12345",
          lastRecordedAt: "2026-10-03T01:00:00Z", compensation, walletSurcharge, externalSurcharge, adjustments,
          totalIncome: compensation + walletSurcharge + externalSurcharge + adjustments,
          transactions: [
            { recordedAt: "2026-10-02T01:00:00Z", type: "BookingEarning", amount: compensation },
            { recordedAt: "2026-10-03T01:00:00Z", type: "Penalty", amount: walletSurcharge },
            { recordedAt: "2026-10-03T01:00:00Z", type: "ExternalSurcharge", amount: externalSurcharge },
            { recordedAt: "2026-10-03T01:00:00Z", type: "BookingEarningReversal", amount: adjustments },
          ].filter(entry => entry.amount !== 0),
        });
        const rows = state.cancellation === 0 ? [] : [cancelled(404, 150000, 50000, 20000, -10000), cancelled(405, 0, 0, 0, -30000)];
        if (state.cancellationPaged) for (let id = 406; id < 410; id++) rows.push(cancelled(id, 10000, 0, 0, -10000));
        const pageSize = Number(url.searchParams.get("pageSize")) || 5;
        const pageNumber = Number(url.searchParams.get("bookingPage")) || 1;
        return route.fulfill({ json: { status: true, data: { cancellations: { totalIncome: rows.reduce((sum, row) => sum + row.totalIncome, 0),
          bookings: { items: rows.slice((pageNumber - 1) * pageSize, pageNumber * pageSize), totalCount: rows.length,
            page: pageNumber, pageSize, totalPages: Math.ceil(rows.length / pageSize) } } } } });
      }
      const bookingCode = url.searchParams.get("bookingKeyword") === "BK-RECENT" ? "BK-RECENT" : "BK-101";
      const booking = { id: 101, bookingCode, vehicleId: Number(url.searchParams.get("vehicleId")) || 1, createdAt: "2026-10-02T01:00:00Z",
        startDate: "2026-10-03T01:00:00Z", endDate: "2026-10-04T01:00:00Z", status: "Completed",
        basePrice: 550000, totalAmount: 500000, depositRequired: 150000, depositPaid: 150000, depositHeld: 0,
        securityDeposit: 3000000, directPlanned: 350000, directReceived: 200000, walletIncome: 415000,
        walletSurcharge: 350000, externalSurcharge: 100000, promotionCode: "MOVE50", promotionDiscount: 50000,
        ownerShare: 20000, platformShare: 30000, sponsorIncome: 30000, totalReceived: 715000,
         revenue: revenue(500000, 50000, 350000, 350000, 100000), directTotalReceived: 300000 };
      if (state.example) Object.assign(booking, { bookingCode: "BK202611276308", basePrice: 136500, totalAmount: 136500,
        depositRequired: 27300, depositPaid: 27300, directPlanned: 109200, directReceived: null, walletIncome: 263650,
        walletSurcharge: 250000, externalSurcharge: 0, sponsorIncome: 0, totalReceived: 263650,
        revenue: revenue(136500, 13650, 109200, 250000, 0), directTotalReceived: 0 });
      const breakdown = section === "cash"
        ? { cash: { baseRental: 550000, depositPaid: 150000, depositHeld: 0,
          trend: [{ period: fixture.trend[0].period, baseRental: 550000, depositPaid: 150000 }] } }
        : section === "promotions"
          ? { promotions: [{ promotionId: 7, name: "Ưu đãi MoveVN", code: "MOVE50", trips: 1, discount: 50000, ownerShare: 20000, platformShare: 30000 }] }
          : { bookings: { items: [booking], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 } };
      return route.fulfill({ json: { status: true, data: breakdown } });
    }
    if (url.pathname === "/api/owner/analytics" || url.pathname === "/api/admin/vehicle-analytics") {
      state.queries.push(url.search);
      if (state.fail) status = 503;
      const report = structuredClone(fixture);
      if (state.example) {
        report.summary.revenue = revenue(136500, 13650, 109200, 250000, 0);
        report.summary.walletIncome = 263650;
        report.summary.directRentalIncome = 0;
        report.summary.externalSurchargeIncome = 0;
        report.summary.totalReceived = 263650;
        report.trend.forEach((point, index) => { point.revenue = index === 0 ? report.summary.revenue : revenue(0, 0, 0, 0, 0); });
        for (const rows of [report.vehicles.items, report.topBookedVehicles, report.topIncomeVehicles]) {
          rows.forEach(row => { row.revenue = row.vehicleId === 1 ? report.summary.revenue : revenue(0, 0, 0, 0, 0); });
        }
        report.topIncomeVehicles = report.topIncomeVehicles.filter(row => row.revenue!.afterFee > 0);
      }
      if (state.signed) {
        report.summary.revenue = revenue(100000, 30000, 90000, 0, 0);
        report.trend.forEach((point, index) => { point.revenue = index === 0 ? report.summary.revenue : revenue(0, 0, 0, 0, 0); });
        report.topIncomeVehicles = [{ ...report.vehicles.items[0], revenue: report.summary.revenue }];
      }
      report.vehicleOptions.push({ vehicleId: 16, name: "Xe kiểm thử 16", licensePlate: "43A-00016" });
      report.period.fromDate = url.searchParams.get("fromDate") || report.period.fromDate;
      report.period.toDate = url.searchParams.get("toDate") || report.period.toDate;
      const vehicleId = Number(url.searchParams.get("vehicleId"));
      await state.detailWaits.get(vehicleId);
      if (state.detailFailures.has(vehicleId)) status = 503;
      if (vehicleId) {
        const v = report.vehicles.items.find(v => v.vehicleId === vehicleId)!;
        report.summary = { ...report.summary, ...v };
        report.vehicles.items = [v]; report.vehicles.totalCount = 1;
        report.topBookedVehicles = v.confirmedBookings ? [v] : []; report.topIncomeVehicles = v.walletIncome ? [v] : [];
      }
      if (state.paging) { report.vehicles.totalCount = 60; report.vehicles.totalPages = 6; }
      report.vehicles.page = Number(url.searchParams.get("page") || 1);
      const bookingPage = Number(url.searchParams.get("bookingPage") || 1);
      const disputePage = Number(url.searchParams.get("disputePage") || 1);
      report.bookingHistory = { items: [{ id: 100 + vehicleId, bookingCode: `BK-${vehicleId}-${bookingPage}`, createdAt: "2026-10-02T01:00:00Z", startDate: "2026-10-03T01:00:00Z", endDate: "2026-10-04T01:00:00Z", status: "Completed", totalAmount: 500000 }], page: bookingPage, pageSize: 10, totalCount: 21, totalPages: 3 };
      report.disputes = { items: [{ id: 200 + vehicleId, bookingId: 100 + vehicleId, bookingCode: `TC-${vehicleId}-${disputePage}`, createdAt: "2026-10-02T01:00:00Z", status: "Open", resolvedAt: null, isTrafficFine: false }], page: disputePage, pageSize: 10, totalCount: 11, totalPages: 2 };
      if (state.empty) {
        report.vehicleOptions = []; report.vehicles.items = []; report.vehicles.totalCount = 0; report.vehicles.totalPages = 0;
        report.topBookedVehicles = []; report.topIncomeVehicles = [];
        report.summary = { ...report.summary, revenue: revenue(0, 0, 0, 0, 0), vehicles: 0, bookingsCreated: 0, confirmedBookings: 0, completedTrips: 0, walletIncome: 0, averageRating: null, reviewCount: 0, vehiclesWithoutBookings: 0 };
        report.trend.forEach(point => { point.revenue = revenue(0, 0, 0, 0, 0); });
      }
      report.summary.cancellationIncome = state.empty ? 0 : state.cancellation;
      report.trend.forEach((point, index) => { point.cancellationIncome = !state.empty && index === 0 ? state.cancellation : 0; });
      if (state.previousIncome) report.previousSummary.revenue = revenue(state.previousIncome, 0, 0, 0, 0);
      if (state.sparkPattern) report.trend.forEach((point, index) => {
        const weight = [0.4, 0.1, 0.35, 0.15][index];
        point.revenue = revenue(report.summary.revenue!.afterFee * weight, 0, 0, 0, 0);
        point.cancellationIncome = state.cancellation * weight;
      });
      if (state.legacyIncome) delete report.summary.cancellationIncome;
      data = report;
    } else if (url.pathname === "/api/cms-pages/navigation") data = [];
    else if (url.pathname === "/api/wallets/my-wallet") data = { balance: 0 };
    await route.fulfill({ status, json: { status: status < 400, message: status === 503 ? "Không tải được thống kê." : "OK", data } });
  });
  return { state, errors };
}

test("owner overview splits completed revenue into wallet rental, surcharges and direct payments", async ({ page }, testInfo) => {
  const { errors } = await setup(page); await page.goto("/owner/statistics");
  await expect(page.getByRole("heading", { name: "Thống kê hiệu quả đội xe" })).toBeVisible();
  const income = page.getByRole("article", { name: "Tổng thu nhập chủ xe" });
  await expect(income).toContainText("1.250.000");
  await expect(income.getByRole("region", { name: "Qua ví (sau phí)", exact: true })).toContainText("750.000");
  await expect(income.getByText("Tiền thuê qua ví sau phí", { exact: true }).locator("..")).toContainText("400.000");
  await expect(income.getByText("Phụ thu qua ví", { exact: true }).locator("..")).toContainText("350.000");
  await expect(page.getByText("Tổng thực nhận đã ghi nhận", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Từ ngày", { exact: true })).toBeHidden();
  await expect(page.getByRole("link", { name: "BK-RECENT" })).toBeVisible();
  await page.getByRole("button", { name: "Nhận trực tiếp", exact: true }).click();
  await expect(page.getByRole("group", { name: /biểu đồ.*Nhận trực tiếp/i })).toBeVisible();
  await page.getByRole("button", { name: "Doanh thu chủ xe sau phí", exact: true }).click();
  await expect(metric(page, "Đơn hợp lệ")).toContainText("24");
  await expect(page.getByRole("heading", { name: "Hiệu quả theo xe" })).toBeVisible();
  await chooseDropdown(page.getByRole("button", { name: "Xếp hạng theo" }), "Đơn hợp lệ");
  await expect(page.getByRole("button", { name: /Toyota Vios.*15 đơn/ })).toBeVisible();
  await expect(page.getByText(/1\/3 xe chưa có đơn hợp lệ/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("owner-analytics-light.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("owner income separates cancellation receipts and signed refunds without changing completed revenue", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); state.cancellation = 180000;
  await page.goto("/owner/statistics");
  const income = page.getByRole("article", { name: "Tổng thu nhập chủ xe" });
  await expect(income.locator("strong").first()).toHaveText(/1\.430\.000/);
  await expect(income.getByRole("region", { name: "Doanh thu chuyến hoàn tất", exact: true })).toContainText("1.250.000");
  await expect(income.getByRole("region", { name: "Thu từ đơn hủy", exact: true })).toContainText("180.000");
  await expect(income.getByRole("region", { name: "Qua ví (sau phí)", exact: true })).toContainText("750.000");
  await income.screenshot({ path: testInfo.outputPath("owner-income-with-cancellations.png") });
  await page.getByRole("navigation", { name: "Mục thống kê đội xe" }).getByRole("link", { name: "Dòng tiền" }).click();
  await expect(income.locator("strong").first()).toHaveText(/1\.430\.000/);
  state.cancellation = -180000; await page.reload();
  await expect(income.locator("strong").first()).toHaveText(/1\.070\.000/);
  await expect(income.getByRole("region", { name: "Thu từ đơn hủy", exact: true })).toContainText("-180.000");
  state.legacyIncome = true; await page.reload();
  await expect(income.locator("strong").first()).toHaveText("—");
  await expect(income.getByRole("region", { name: "Thu từ đơn hủy", exact: true })).toContainText("—");
  await expect(income.getByRole("status")).toContainText("Chưa đủ dữ liệu");
  await expect(income.getByRole("region", { name: "Doanh thu chuyến hoàn tất", exact: true })).toContainText("1.250.000");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect(errors).toEqual([]);
});

test("income uses a purple outline and the finance sparkline beside the percentage, red down and green up", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); state.cancellation = 180000; state.previousIncome = 2000000; state.sparkPattern = true;
  await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  const income = page.getByRole("article", { name: "Tổng thu nhập chủ xe" });
  const chart = income.getByRole("img", { name: /So sánh thu nhập/ });
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute("width", "74");
  const line = chart.locator("polyline");
  const downPoints = (await line.getAttribute("points"))!.split(" ").map(point => point.split(",").map(Number));
  expect(downPoints).toHaveLength(7);
  expect(downPoints.at(-1)![1]).toBeGreaterThan(downPoints[0][1]);
  await expect(income.locator(".owner-income__change--down")).toContainText("-28,5%");
  expect(await line.evaluate(element => getComputedStyle(element).stroke)).toBe("rgb(185, 28, 28)");
  expect(await income.locator(".owner-income__hero").evaluate(element => getComputedStyle(element).backgroundImage)).toBe("none");
  await income.screenshot({ path: testInfo.outputPath("income-outline-with-chart.png") });
  state.previousIncome = 500000; await page.reload();
  await expect(income.locator(".owner-income__change--up")).toContainText("+186%");
  expect(await line.evaluate(element => getComputedStyle(element).stroke)).toBe("rgb(21, 128, 61)");
  const upPoints = (await line.getAttribute("points"))!.split(" ").map(point => point.split(",").map(Number));
  expect(upPoints.at(-1)![1]).toBeLessThan(upPoints[0][1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect(errors).toEqual([]);
});

test("cancellation popup loads on demand with period and vehicle filters, totals and paged booking transactions", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); state.cancellation = 180000; state.cancellationPaged = true;
  await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07&vehicleId=1");
  const trigger = page.getByRole("button", { name: "Xem đơn hủy", exact: true });
  await expect(trigger).toBeVisible();
  expect(state.cancellationQueries).toHaveLength(0);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết thu từ đơn hủy" });
  await expect(dialog.getByText("6 đơn", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("180.000");
  await expect(dialog).toContainText("01/10/2026 – 07/10/2026");
  const query = new URLSearchParams(state.cancellationQueries[0]);
  expect(query.get("vehicleId")).toBe("1");
  expect(query.get("fromDate")).toBe("2026-10-01"); expect(query.get("toDate")).toBe("2026-10-07");
  const booking = dialog.getByRole("list", { name: "Các đơn phát sinh thu nhập hủy" }).locator(":scope > li").first();
  await expect(booking.getByRole("link", { name: /BK-CANCEL-404/ })).toHaveAttribute("href", "/owner/bookings/404");
  await expect(booking).toContainText("210.000");
  await expect(booking).toContainText("Bồi hoàn chủ xe");
  await expect(booking).toContainText("-10.000");
  await booking.locator("summary").click();
  await expect(booking.getByText(/0?2\/10\/20?26|0?2\/10\/26/)).toBeVisible();
  await dialog.screenshot({ path: testInfo.outputPath("cancellation-popup-transactions.png") });
  await dialog.getByRole("button", { name: "2", exact: true }).click();
  await expect(dialog.getByRole("link", { name: /BK-CANCEL-409/ })).toBeVisible();
  await expect(dialog).toContainText("180.000");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  const requestsBeforeReopen = state.cancellationQueries.length;
  await trigger.click(); await expect(dialog.getByRole("link", { name: /BK-CANCEL-404/ })).toBeVisible();
  expect(state.cancellationQueries).toHaveLength(requestsBeforeReopen);
  await page.keyboard.press("Escape");
  await page.getByRole("navigation", { name: "Mục thống kê đội xe" }).getByRole("link", { name: "Dòng tiền" }).click();
  await trigger.click(); await expect(dialog.getByRole("link", { name: /BK-CANCEL-404/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("cancellation popup supports empty periods and retries a failed request", async ({ page }) => {
  const { state, errors } = await setup(page); state.cancellationFail = true;
  await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  await page.getByRole("button", { name: "Xem đơn hủy", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết thu từ đơn hủy" });
  await expect(dialog.getByRole("alert")).toBeVisible();
  state.cancellationFail = false;
  await dialog.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(dialog.getByText("Chưa có giao dịch từ đơn hủy trong kỳ", { exact: true })).toBeVisible();
  await expect(dialog.getByText("0 đơn", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Các đơn phát sinh thu nhập hủy" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Đóng chi tiết", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the sample booking includes direct rental in revenue and labels every wallet component", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); state.example = true;
  const mutations: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/") && !["GET", "OPTIONS"].includes(request.method())) mutations.push(request.method() + " " + request.url());
  });
  await page.goto("/owner/statistics?fromDate=2026-11-24&toDate=2026-11-30");
  const income = page.getByRole("article", { name: "Tổng thu nhập chủ xe" });
  await expect(income).toContainText("372.850");
  const wallet = income.getByRole("region", { name: "Qua ví (sau phí)", exact: true });
  await expect(wallet).toContainText("263.650");
  await expect(wallet.getByText("Tiền thuê qua ví sau phí", { exact: true }).locator("..")).toContainText("13.650");
  await expect(wallet.getByText("Phụ thu qua ví", { exact: true }).locator("..")).toContainText("250.000");
  await income.getByText("Cách tính thu nhập", { exact: true }).click();
  await expect(income).toContainText("27.300");
  const direct = income.getByRole("region", { name: "Nhận trực tiếp", exact: true });
  await expect(direct.getByText("Tiền thuê nhận trực tiếp", { exact: true }).locator("..")).toContainText("109.200");
  await expect(direct.getByText("Phụ thu nhận trực tiếp", { exact: true }).locator("..")).toContainText(/0\s*₫/);
  await expect(page.getByText("Tiền thuê ngoài hệ thống", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Tổng thực nhận đã ghi nhận", { exact: true })).toHaveCount(0);
  await income.screenshot({ path: testInfo.outputPath("sample-income.png") });
  const tabs = page.getByRole("navigation", { name: "Mục thống kê đội xe" });
  await tabs.getByRole("link", { name: "Dòng tiền" }).click();
  await expect(income).toContainText("372.850");
  await expect(page.getByRole("heading", { name: "Cơ cấu doanh thu sau phí", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doanh thu theo xe", exact: true })).toBeVisible();
  const composition = page.getByRole("heading", { name: "Cơ cấu doanh thu sau phí", exact: true }).locator("xpath=ancestor::section[1]");
  await expect(composition).toContainText("109.200");
  await expect(composition).toContainText("250.000");
  const vehicleChart = page.getByRole("heading", { name: "Doanh thu theo xe", exact: true }).locator("xpath=ancestor::section[1]");
  await expect(vehicleChart).toContainText("372.850");
  await expect(vehicleChart.getByRole("img", { name: /Toyota Vios.*263.650.*109.200/ })).toBeVisible();
  await tabs.getByRole("link", { name: "Đơn thuê" }).click();
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveCount(8);
  await expect(table.getByRole("columnheader", { name: "Phí hệ thống", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /Voucher|Doanh thu/ })).toHaveCount(0);
  const row = table.getByRole("row", { name: /BK202611276308/ });
  await expect(row).toContainText("109.200");
  await expect(row).toContainText("13.650");
  await row.getByRole("button", { name: "Chi tiết đơn BK202611276308" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/372\.850/)).toBeVisible();
  await expect(dialog.getByText("Tiền thuê nhận trực tiếp", { exact: true }).locator("..")).toContainText("109.200");
  await expect(dialog.getByText("Phụ thu qua ví", { exact: true }).locator("..")).toContainText("250.000");
  await page.screenshot({ path: testInfo.outputPath("sample-booking-detail.png") });
  expect(mutations).toEqual([]);
  expect(errors).toEqual([]);
});

test("owner financial tabs preserve the period and open a voucher booking with its revenue allocation", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page);
  await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  const tabs = page.getByRole("navigation", { name: "Mục thống kê đội xe" });
  await tabs.getByRole("link", { name: "Dòng tiền" }).click();
  const deposits = page.getByText("Cọc đặt xe đã nộp", { exact: true }).locator("..");
  await deposits.locator("summary").click();
  await expect(deposits.getByText(/150\.000/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.screenshot({ path: testInfo.outputPath("owner-analytics-cash.png"), fullPage: true });
  await chooseDropdown(page.getByLabel("Chỉ số biểu đồ", { exact: true }), "Qua ví (sau phí)");
  await expect(page.getByRole("group", { name: /Qua ví \(sau phí\)/i })).toBeVisible();
  await tabs.getByRole("link", { name: "Khuyến mãi" }).click();
  const loadingBookings = page.waitForRequest(request => {
    const url = new URL(request.url());
    return url.pathname.endsWith("/analytics/breakdown") && url.searchParams.get("promotionId") === "7";
  });
  await page.getByRole("button", { name: "Xem đơn áp dụng" }).click();
  const bookingRequest = new URL((await loadingBookings).url());
  expect(bookingRequest.searchParams.get("fromDate")).toBe("2026-10-01");
  const detailsButton = page.getByRole("button", { name: "Chi tiết đơn BK-101" });
  await detailsButton.click();
  const dialog = page.getByRole("dialog", { name: "Đối soát đơn BK-101" });
  await expect(dialog.getByText(/900\.000/)).toBeVisible();
  await expect(dialog.getByText("Doanh thu trước phí", { exact: true })).toHaveCount(0);
  await expect(dialog.getByText("Phí hệ thống", { exact: true }).locator("..")).toContainText("50.000");
  await expect(dialog.getByText("Tiền thuê qua ví sau phí", { exact: true }).locator("..")).toContainText("100.000");
  await expect(dialog.getByText("Phụ thu qua ví", { exact: true }).locator("..")).toContainText("350.000");
  await expect(dialog.getByText("Tiền thuê nhận trực tiếp", { exact: true }).locator("..")).toContainText("350.000");
  await expect(dialog.getByText("Phụ thu nhận trực tiếp", { exact: true }).locator("..")).toContainText("100.000");
  await expect(dialog.getByText(/Tiền thuê đã xác nhận/)).toHaveCount(0);
  expect(await dialog.getByText("Phí hệ thống", { exact: true }).evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeLessThanOrEqual(13);
  await expect(dialog.getByText("Cọc bảo đảm theo đơn")).toHaveCount(0);
  await expect(dialog.getByText("Cọc đặt xe còn giữ")).toHaveCount(0);
  await expect(dialog.getByText("Phần chủ xe chịu")).toBeVisible();
  const viewport = page.viewportSize()!;
  const bounds = await dialog.boundingBox();
  if (viewport.width >= 640) {
    expect(viewport.width - (bounds!.x + bounds!.width)).toBeLessThanOrEqual(13);
  } else {
    expect(viewport.height - (bounds!.y + bounds!.height)).toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: testInfo.outputPath("owner-booking-detail.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(detailsButton).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect(state.queries).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("cash charts preserve negative wallet allocation and show an empty period clearly", async ({ page }) => {
  const { state, errors } = await setup(page); state.signed = true;
  await page.goto("/owner/statistics?tab=cash");
  const composition = page.getByRole("heading", { name: "Cơ cấu doanh thu sau phí", exact: true }).locator("xpath=ancestor::section[1]");
  await expect(composition.getByText("Tiền thuê qua ví sau phí", { exact: true }).locator("..")).toContainText("-20.000");
  await expect(composition.getByText(/Khoản điều chỉnh âm/)).toBeVisible();
  await expect(page.getByRole("img", { name: /Toyota Vios.*-20.000.*90.000/ })).toBeVisible();
  await expect(page.getByRole("article", { name: "Tổng thu nhập chủ xe" })).toContainText("70.000");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  state.signed = false; state.empty = true;
  await page.reload();
  await expect(page.getByText("Chưa có doanh thu từ chuyến hoàn tất trong kỳ.", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("img", { name: /Toyota Vios/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("booking report respects a vehicle detail link and opens recent orders in the report drawer", async ({ page }) => {
  await setup(page);
  const loadingBookings = page.waitForRequest(request => new URL(request.url()).pathname.endsWith("/analytics/breakdown"));
  await page.goto("/owner/statistics?fromDate=2026-11-24&toDate=2026-11-30&granularity=week&sort=income&detailVehicleId=16&tab=bookings");
  const scopedUrl = new URL((await loadingBookings).url());
  expect(scopedUrl.searchParams.get("vehicleId")).toBe("16");
  expect(scopedUrl.searchParams.get("fromDate")).toBe("2026-11-24");
  await expect(page.getByRole("region", { name: "Phạm vi thống kê" })).toContainText("Xe kiểm thử 16");
  await page.getByRole("row", { name: /BK-101/ }).getByText("Hoàn thành", { exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Đối soát đơn BK-101" })).toBeVisible();

  await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  await page.getByRole("link", { name: "BK-RECENT" }).click();
  const recent = page.getByRole("dialog", { name: "Đối soát đơn BK-RECENT" });
  await expect(recent).toBeVisible();
  await expect(page).toHaveURL(/\/owner\/statistics\?.*tab=bookings/);
  await recent.getByRole("button", { name: "Đóng chi tiết" }).click();
  await expect(recent).toBeHidden();
  await expect(page).not.toHaveURL(/financialBooking=/);
});

test("date, vehicle and grouping filters apply together and reset paging", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page); await page.goto("/owner/statistics");
  await expect(metric(page, "Qua ví (sau phí)")).toBeVisible();
  await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-07");
  await chooseDropdown(page.getByLabel("Nhóm biểu đồ", { exact: true }), "Theo ngày");
  await chooseDropdown(page.getByLabel("Xe thống kê", { exact: true }), "43A-67890 · Honda City");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect.poll(() => state.queries.at(-1)).toContain("vehicleId=2");
  expect(state.queries.at(-1)).toContain("fromDate=2026-10-01"); expect(state.queries.at(-1)).toContain("granularity=day");
  await expect(metric(page, "Qua ví (sau phí)")).toContainText("220.000");
  await expect(page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Phạm vi thống kê" }).screenshot({ path: testInfo.outputPath("selected-vehicle-scope.png") });
  await page.getByRole("button", { name: "Xem lại toàn bộ đội xe", exact: true }).click();
  await expect(metric(page, "Qua ví (sau phí)")).toContainText("750.000");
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
  await expect(metric(page, "Qua ví (sau phí)")).toContainText("750.000");
  await chooseDropdown(page.getByLabel("Sắp xếp xe", { exact: true }), "Tỷ lệ lịch thuê cao nhất");
  await expect.poll(() => state.queries.at(-1)).toContain("page=1");
});

test("invalid dates are explained without requesting an invalid report", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/statistics");
  await expect(metric(page, "Qua ví (sau phí)")).toBeVisible(); const requests = state.queries.length;
  await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-07");
  await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-01");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Ngày bắt đầu không được sau");
  expect(state.queries).toHaveLength(requests);
});

test("vehicle details load and paginate locally while the fleet cards, table page and filter draft stay mounted", async ({ page }) => {
  const { state, errors } = await setup(page); state.paging = true;
  await page.goto("/owner/statistics?page=3");
  const aggregate = page.getByRole("article", { name: "Tổng thu nhập chủ xe" });
  await expect(aggregate).toContainText("1.250.000");
  const aggregateNode = await aggregate.elementHandle();
  const fleet = page.getByRole("heading", { name: "Hiệu quả từng xe", exact: true }).locator("xpath=ancestor::section[1]");
  await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01");
  const initialRequests = state.queries.length;
  let release!: () => void;
  state.detailWaits.set(2, new Promise<void>(resolve => { release = resolve; }));
  const details = page.getByRole("region", { name: "Chi tiết xe", exact: true });
  try {
    await fleet.getByRole("button", { name: /^(Chi tiết →|Xem thống kê chi tiết →)$/ }).nth(1).click();
    await expect(details.getByRole("status")).toHaveText("Đang tải chi tiết xe…");
    await expect(aggregate).toContainText("1.250.000");
    expect(await aggregateNode!.evaluate(node => node.isConnected)).toBe(true);
    await expect(fleet.getByRole("button", { name: "3", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-10-01");
    expect(state.queries).toHaveLength(initialRequests + 1);
    expect(new URL(page.url()).searchParams.get("vehicleId")).toBeNull();
    expect(new URL(page.url()).searchParams.get("page")).toBe("3");
  } finally { release(); }
  await expect(details.getByRole("heading", { name: "Chi tiết xe · Honda City" })).toBeVisible();
  await expect(details.getByText("BK-2-1", { exact: true })).toBeVisible();
  const history = details.getByRole("heading", { name: "Lịch sử đặt xe", exact: true }).locator("xpath=ancestor::section[1]");
  await history.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(details.getByText("BK-2-2", { exact: true })).toBeVisible();
  await expect(aggregate).toContainText("1.250.000");
  expect(await aggregateNode!.evaluate(node => node.isConnected)).toBe(true);
  expect(state.queries).toHaveLength(initialRequests + 2);
  await page.goBack();
  await expect(details.getByText("BK-2-1", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(details).toHaveCount(0);
  await expect(aggregate).toContainText("1.250.000");
  expect(await aggregateNode!.evaluate(node => node.isConnected)).toBe(true);
  expect(errors).toEqual([]);
});

test("a failed vehicle detail request retries locally and switching vehicles ignores a late response", async ({ page }) => {
  const { state, errors } = await setup(page); await page.goto("/owner/statistics");
  await expect(page.getByRole("article", { name: "Tổng thu nhập chủ xe" })).toContainText("1.250.000");
  const fleet = page.getByRole("heading", { name: "Hiệu quả từng xe", exact: true }).locator("xpath=ancestor::section[1]");
  state.detailFailures.add(2);
  await fleet.getByRole("button", { name: /^Honda City/ }).click();
  const details = page.getByRole("region", { name: "Chi tiết xe", exact: true });
  await expect(details.getByRole("alert")).toContainText("Chưa thể tải thống kê.");
  await expect(page.getByRole("article", { name: "Tổng thu nhập chủ xe" })).toContainText("1.250.000");
  state.detailFailures.delete(2);
  await details.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(details.getByText("BK-2-1", { exact: true })).toBeVisible();
  let release!: () => void;
  state.detailWaits.set(1, new Promise<void>(resolve => { release = resolve; }));
  try {
    await fleet.getByRole("button", { name: /^Toyota Vios/ }).click();
    await expect(details.getByRole("status")).toBeVisible();
    await fleet.getByRole("button", { name: /^Yamaha Grande/ }).click();
    await expect(details.getByText("BK-3-1", { exact: true })).toBeVisible();
  } finally { release(); }
  await expect(details.getByRole("heading", { name: "Chi tiết xe · Yamaha Grande" })).toBeVisible();
  await expect(details.getByText("BK-1-1", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Tổng thu nhập chủ xe" })).toContainText("1.250.000");
  expect(errors).toEqual([]);
});

test("a report already filtered to a vehicle reuses its detail data without another request", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/statistics?vehicleId=2");
  const details = page.getByRole("region", { name: "Chi tiết xe", exact: true });
  await expect(details.getByText("BK-2-1", { exact: true })).toBeVisible();
  expect(state.queries).toHaveLength(1);
  const disputes = details.getByRole("heading", { name: "Tranh chấp của xe", exact: true }).locator("xpath=ancestor::section[1]");
  await disputes.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(details.getByText("TC-2-2", { exact: true })).toBeVisible();
  expect(state.queries).toHaveLength(2);
  await expect(metric(page, "Qua ví (sau phí)")).toContainText("220.000");
});

test("API failure is recoverable and dark layout fits a phone", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page, true); state.fail = true; await page.goto("/owner/statistics");
  await expect(page.getByRole("alert")).toContainText("Không tải được thống kê");
  await expect(page.getByRole("button", { name: "Xuất Excel", exact: true })).toBeDisabled();
  state.fail = false; await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(metric(page, "Qua ví (sau phí)")).toContainText("750.000");
  await page.getByText("Cách tính số liệu & lưu ý", { exact: true }).click();
  await page.getByRole("article", { name: "Tổng thu nhập chủ xe" }).getByText("Cách tính thu nhập", { exact: true }).click();
  await expect(page.getByText(/không phải số dư ví hay xác nhận đã giải ngân/).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: testInfo.outputPath("owner-analytics-dark.png"), fullPage: true });
  await page.getByRole("navigation", { name: "Mục thống kê đội xe" }).getByRole("link", { name: "Dòng tiền" }).click();
  await expect(page.getByRole("heading", { name: "Cơ cấu doanh thu sau phí", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.screenshot({ path: testInfo.outputPath("owner-analytics-cash-dark.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("export downloads Excel with the selected period and reports a failed export", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/statistics?fromDate=2026-10-01&toDate=2026-10-07");
  await expect(metric(page, "Qua ví (sau phí)")).toBeVisible();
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

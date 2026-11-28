import { test, expect, type Page } from "@playwright/test";
import type { BookingFinancialAmounts } from "../../src/features/reporting/types";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL });

const amounts: BookingFinancialAmounts = {
  bookingValue: 3000000, depositRequired: 900000, directPaymentPlanned: 2100000, securityDeposit: 5000000,
  platformFeePlanned: 300000, deliveryFee: 100000, promotionDiscount: 200000,
  onlineCollected: 1200000, onlineRefunded: 300000, onlineNet: 900000, escrowHeld: 900000,
  platformFeeRecorded: 150000, ownerWalletNet: 450000, sponsorSubsidy: 100000,
  surcharges: 120000, surchargesPaid: 70000, surchargesOutstanding: 50000,
};

async function setup(page: Page, options: { role?: string; dark?: boolean; language?: string; fail?: boolean; missing?: boolean } = {}) {
  const role = options.role ?? "Admin";
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ role, dark, language }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "ui-test-only", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 1, fullName: "Kiểm thử báo cáo", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn-lang", language ?? "vi");
  }, { role, dark: options.dark, language: options.language });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const data = JSON.parse(part);
      if (data.protocol) ws.send("{}\x1e");
      else if (data.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: data.invocationId }) + "\x1e");
    }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] }) }));
  const requests: URL[] = [];
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    let data: unknown = { items: [], unreadCount: 0, totalCount: 0 };
    if (url.pathname === "/api/reports/statistics") {
      const period = { fromDate: "2026-11-01", toDate: "2026-11-27", granularity: "day", days: 27 };
      const metrics = Object.fromEntries("bookingsCreated completedBookings cancelledBookings rejectedBookings completionEvents bookingValue recordedRevenue revenueTransactions newUsers newVehicles ticketsCreated ticketsResolved averageResolutionHours disputesCreated disputesResolved completionRate cancellationRate".split(" ").map(key => [key, 0]));
      data = { period, comparisonPeriod: period, generatedAt: "2026-11-27T10:00:00Z", timeZone: "Asia/Ho_Chi_Minh", summary: { ...metrics, bookingsCreated: 12 }, previousSummary: metrics,
        bookingFinancials: options.missing ? undefined : amounts,
        snapshot: { totalUsers: 0, activeUsers: 0, totalVehicles: 0, approvedVehicles: 0, pendingVehicles: 0, pendingBookings: 0, activeBookings: 0, openTickets: 0, unassignedTickets: 0, urgentTickets: 0, openDisputes: 0 },
        trend: [], bookingStatuses: [{ key: "Completed", count: 11 }, { key: "Cancelled", count: 1 }], vehicleTypes: [], ticketStatuses: [], ticketCategories: [], ticketPriorities: [], disputeStatuses: [], topVehicles: [], staffPerformance: [] };
    } else if (url.pathname === "/api/reports/statistics/bookings") {
      requests.push(url);
      if (options.fail) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ status: false, message: "Không thể tải dòng tiền" }) });
      const pageIndex = Number(url.searchParams.get("page"));
      const empty = url.searchParams.get("keyword") === "empty";
      data = { summary: { totalCreated: 12, statusesInPeriod: [] }, financials: options.missing ? undefined : amounts,
        history: { totalCount: empty ? 0 : 12, page: pageIndex, pageSize: 10, items: empty ? [] : [{ id: pageIndex, bookingCode: `MV-FIN-${pageIndex}`, vehicleId: 1, vehicleName: "Toyota Vios", customerName: "Nguyễn An", ownerName: "Trần Bình", status: "Completed", createdAt: "2026-11-02T00:00:00Z", startDate: "2026-11-05T03:00:00Z", endDate: "2026-11-07T03:00:00Z", totalAmount: 3000000, financials: options.missing ? undefined : amounts }] } };
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: true, message: "OK", data }) });
  });
  return { errors, requests };
}

test("financial report distinguishes planned amounts, verified money and every result page", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  await expect(page.getByText("MV-FIN-1 · Toyota Vios")).toBeVisible();
  await expect(page.getByText(/Hệ thống chưa xác nhận chủ xe đã thu/).first()).toBeVisible();
  await page.getByText("Xem đầy đủ các khoản tiền", { exact: true }).click();
  await expect(page.getByText("Cọc tài sản · theo đơn").last()).toBeVisible();
  await expect(page.getByText("Tài trợ voucher cho chủ xe").last()).toBeVisible();
  await page.getByRole("button", { name: "Trang 2", exact: true }).click();
  await expect(page.getByText("MV-FIN-2 · Toyota Vios")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("page")).toBe("2");
  await page.getByRole("textbox", { name: "Tìm booking", exact: true }).fill("empty");
  await page.getByRole("button", { name: "Áp dụng bộ lọc", exact: true }).last().click();
  await expect(page.getByText("Không có dữ liệu phù hợp bộ lọc.", { exact: true })).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("page")).toBe("1");
  expect(state.requests.at(-1)?.searchParams.get("keyword")).toBe("empty");
  expect(state.errors).toEqual([]);
});

test("mobile staff view remains readable with large amounts and dark theme", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const state = await setup(page, { role: "Staff", dark: true });
  await page.goto("/staff/reports/bookings?tab=financials");
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  await page.getByText("Xem đầy đủ các khoản tiền", { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
  await page.screenshot({ path: "test-results/report-financials-mobile.png", fullPage: true });
  expect(state.errors).toEqual([]);
});

test("overview opens the detailed money report and preserves the period", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/reports/bookings?fromDate=2026-11-01&toDate=2026-11-27&granularity=day");
  await page.getByRole("button", { name: "Xem dòng tiền và đối chiếu từng đơn" }).click();
  await expect(page).toHaveURL(/tab=financials/);
  await expect(page.getByText("MV-FIN-1 · Toyota Vios")).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("fromDate")).toBe("2026-11-01");
  expect(state.requests.at(-1)?.searchParams.get("toDate")).toBe("2026-11-27");
  await page.screenshot({ path: "test-results/report-financials-desktop.png", fullPage: true });
});

test("loading failures are shown as errors rather than zero balances", async ({ page }) => {
  await setup(page, { fail: true });
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByRole("alert").filter({ hasText: "Không thể tải dòng tiền" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toHaveCount(0);
});

test("English report explains direct collection and missing backend data", async ({ page }) => {
  const state = await setup(page, { language: "en", missing: true });
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByText("Money details are unavailable. Update the server and refresh the report.").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Money details by booking" })).toBeVisible();
  expect(state.errors).toEqual([]);
});

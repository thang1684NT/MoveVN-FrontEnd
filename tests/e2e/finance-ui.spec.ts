import { test, expect, type Page } from "@playwright/test";
import { financePeriodRange, shiftFinancePeriod, vietnamToday } from "../../src/features/finance/financePeriod";

test("calendar filters use Vietnam date, Monday weeks, quarters and leap years", () => {
  expect(vietnamToday(new Date("2026-10-06T17:00:00Z"))).toBe("2026-10-07");
  expect(financePeriodRange("week", "2026-10-07")).toEqual({ from: "2026-10-05", to: "2026-10-11" });
  expect(financePeriodRange("week", "2026-01-01")).toEqual({ from: "2025-12-29", to: "2026-01-04" });
  expect(financePeriodRange("month", "2024-02-29")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  expect(financePeriodRange("quarter", "2026-10-07")).toEqual({ from: "2026-10-01", to: "2026-12-31" });
  expect(financePeriodRange("year", "2026-10-07")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  expect(shiftFinancePeriod("month", "2026-01-31", 1)).toBe("2026-02-01");
  expect(shiftFinancePeriod("quarter", "2026-10-31", 1)).toBe("2027-01-01");
});

async function setup(page: Page, failOverview = false) {
  await page.clock.setFixedTime(new Date("2026-10-07T03:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "finance-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 3, fullName: "Quản trị", email: "test@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
  })));
  const requests: { path: string; params: Record<string, string> }[] = [];
  const writes: string[] = [];
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (route.request().method() !== "GET") writes.push(path);
    let data: unknown = [];
    if (path.startsWith("/api/admin/finance/")) requests.push({ path, params: Object.fromEntries(url.searchParams.entries()) });
    if (path.endsWith("/finance/alerts")) data = { platformWalletConfigured: true, messages: [], completedMissingCheckoutCount: 0, completedMissingCheckoutAmount: 0, inProgressOverdueCount: 0, inProgressOverdueAmount: 0, returningStuckCount: 0, returningStuckAmount: 0, pendingPlatformFeeCount: 0 };
    else if (path.endsWith("/finance/overview")) {
      if (failOverview) { await route.fulfill({ status: 500, json: { status: false, message: "Không tải được dữ liệu tài chính." } }); return; }
      data = { systemRevenue: 5000, cancellationFeeRevenue: 5000, heldAmount: 100000, heldCount: 1,
        allHeldAmount: 200000, paidOutAmount: 20000, transactionCount: 5, transactionVolume: 220000,
        ownerEarnings: 45000, refundsPaid: 50000, cancellationCount: 1 };
    } else if (path.endsWith("/finance/revenue")) data = {
      granularity: url.searchParams.get("granularity"), from: url.searchParams.get("from"), to: url.searchParams.get("to"),
      points: [{ period: "2026-10-07", label: "07/10/2026", platformFeeRevenue: 5000, withdrawalsPaid: 20000 }],
      totalPlatformFeeRevenue: 5000, totalWithdrawalsPaid: 20000,
    };
    else if (path.endsWith("/finance/details")) {
      const kind = url.searchParams.get("kind") || "fees";
      const cancelled = kind === "cancellations";
      const held = kind === "held";
      const transaction = kind === "transactions";
      const amount = cancelled || held ? 100000 : kind === "payouts" ? 20000 : kind === "owner-earnings" ? 45000 : kind === "refunds" ? 50000 : 5000;
      data = { kind, totalCount: transaction ? 45 : 1, page: Number(url.searchParams.get("page")), pageSize: 20,
        totalAmount: transaction ? 220000 : amount, totalPlatformFee: cancelled ? 5000 : 0,
        totalOwnerAmount: cancelled ? 45000 : 0, totalRefundAmount: cancelled ? 50000 : 0,
        items: [{ id: 88, occurredAt: "2026-10-07T00:00:00Z", bookingId: kind === "payouts" ? null : 88, bookingCode: "BK-88",
          withdrawalId: kind === "payouts" ? 999 : null, userId: 8, userName: "Huỳnh Tiến Duy", walletId: 17,
          ownerId: 8, ownerName: "Huỳnh Tiến Duy", customerId: 40, customerName: "Nguyễn Nam Thắng",
          amount: transaction ? -20000 : amount, platformFee: cancelled ? 5000 : 0, ownerAmount: cancelled ? 45000 : 0,
          refundAmount: cancelled ? 50000 : 0, source: cancelled ? "Customer" : null,
          transactionType: transaction ? "Withdrawal" : "PlatformFeeRevenue", status: held ? "Held" : cancelled ? "PartiallyForfeited" : "Completed" }],
      };
    } else if (path === "/api/wallets/my-wallet") data = { id: 3, userId: 3, balance: 5000, totalEarned: 5000, totalSpent: 0 };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/finance");
  return { requests, writes };
}

test("cards open their lists and cancellation shows the actual three-way allocation", async ({ page }) => {
  const { writes } = await setup(page);
  await page.getByRole("button", { name: "Xem danh sách cọc đang giữ", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cọc đang tạm giữ", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Đang giữ", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xem danh sách tiền chi ngân hàng", exact: true }).click();
  await expect(page.getByRole("link", { name: "Rút tiền #999", exact: true })).toHaveAttribute("href", "/admin/withdrawals?withdrawalId=999");
  await page.getByRole("button", { name: "Booking đã hủy: 1", exact: true }).click();
  const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: "BK-88", exact: true }) });
  await expect(row.getByRole("cell", { name: "100.000đ", exact: true })).toBeVisible();
  await expect(row.getByRole("cell", { name: "50.000đ", exact: true })).toBeVisible();
  await expect(row.getByRole("cell", { name: "5.000đ", exact: true })).toBeVisible();
  await expect(row.getByRole("cell", { name: "45.000đ", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nguyễn Nam Thắng", exact: true })).toHaveAttribute("href", "/admin/users/40");
  await expect(page.getByRole("link", { name: "BK-88", exact: true })).toHaveAttribute("href", "/admin/bookings/88");
  expect(writes).toEqual([]);
  await page.screenshot({ path: "test-results/finance-cancellation-review.png", fullPage: true });
});

test("all summaries, charts and details share date filters and support quarter/year grouping", async ({ page }) => {
  const { requests } = await setup(page);
  for (const [period, from, to] of [
    ["day", "2026-10-07", "2026-10-07"], ["week", "2026-10-05", "2026-10-11"],
    ["month", "2026-10-01", "2026-10-31"], ["quarter", "2026-10-01", "2026-12-31"],
    ["year", "2026-01-01", "2026-12-31"],
  ]) {
    await page.getByLabel("Lọc theo kỳ", { exact: true }).selectOption(period);
    for (const endpoint of ["overview", "revenue", "details"]) await expect.poll(() => {
      const last = requests.filter(r => r.path.endsWith(`/${endpoint}`)).at(-1);
      return { from: last?.params.from, to: last?.params.to };
    }).toEqual({ from, to });
  }
  await page.getByRole("button", { name: "Quý", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path.endsWith("/revenue")).at(-1)?.params.granularity).toBe("quarter");
  await page.getByRole("button", { name: "Năm", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path.endsWith("/revenue")).at(-1)?.params.granularity).toBe("year");
  await page.getByLabel("Lọc theo kỳ", { exact: true }).selectOption("custom");
  await page.getByLabel("Từ ngày báo cáo").fill("2026-10-02");
  await page.getByLabel("Đến ngày báo cáo").fill("2026-10-06");
  await expect.poll(() => requests.filter(r => r.path.endsWith("/overview")).at(-1)?.params).toEqual({ from: "2026-10-02", to: "2026-10-06" });
  const count = requests.length;
  await page.getByLabel("Từ ngày báo cáo").fill("2026-10-08");
  await expect(page.getByText("Vui lòng chọn đủ ngày; ngày bắt đầu phải trước hoặc bằng ngày kết thúc.")).toBeVisible();
  await page.waitForTimeout(200);
  expect(requests.length).toBe(count);
});

test("transaction pagination and type filtering retain the chosen reporting period", async ({ page }) => {
  const { requests } = await setup(page);
  await page.getByRole("button", { name: "Xem danh sách giao dịch ví", exact: true }).click();
  await expect(page.getByRole("cell", { name: "-20.000đ", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sau", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path.endsWith("/details")).at(-1)?.params.page).toBe("2");
  await page.getByLabel("Loại giao dịch ví").selectOption("Refund");
  await expect.poll(() => {
    const params = requests.filter(r => r.path.endsWith("/details")).at(-1)?.params;
    return { page: params?.page, type: params?.transactionType, from: params?.from, to: params?.to };
  }).toEqual({ page: "1", type: "Refund", from: "2026-10-01", to: "2026-10-31" });
});

test("failed overview is an explicit error rather than zero revenue", async ({ page }) => {
  await setup(page, true);
  await expect(page.getByText("Không thể tải báo cáo", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Xem danh sách phí nền tảng", exact: true })).toHaveCount(0);
});

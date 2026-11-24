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

async function setup(page: Page, failOverview = false, entry = "/admin/finance", role: "Admin" | "Staff" = "Admin") {
  await page.clock.setFixedTime(new Date("2026-10-07T03:00:00Z"));
  await page.addInitScript(activeRole => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_active_role", activeRole);
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "finance-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 3, fullName: `Mock ${activeRole}`, email: "test@example.invalid", roles: [activeRole], status: "Active", isEmailVerified: true, isMock: true },
    }));
  }, role);
  await page.routeWebSocket("**/*", socket => socket.close());
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === "http://127.0.0.1:5273" && !url.pathname.startsWith("/api/")
      ? route.continue()
      : route.abort();
  });
  const requests: { path: string; params: Record<string, string> }[] = [];
  const writes: string[] = [];
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (route.request().method() !== "GET") writes.push(path);
    let data: unknown = [];
    requests.push({ path, params: Object.fromEntries(url.searchParams.entries()) });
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
    } else if (path === "/api/withdrawals/all") {
      const rows = [
        { id: 101, status: "Pending", isPayoutAutomated: false },
        { id: 102, status: "Approved", isPayoutAutomated: false },
        { id: 103, status: "Pending", isPayoutAutomated: true },
        { id: 104, status: "NeedsManualReview", isPayoutAutomated: true },
        { id: 105, status: "Pending", isPayoutAutomated: false, bankName: "Unknown bank", bankBin: "" },
      ].map(row => ({ userId: 8, userFullName: "Mock Owner", userEmail: "owner@example.invalid", amount: 20000,
        bankName: "Vietcombank", bankBin: "970436", bankAccountNumber: "0000000000", bankAccountHolderName: "MOCK OWNER",
        createdAt: "2026-10-07T00:00:00Z", isMock: true, ...row }));
      const filtered = rows.filter(row => !url.searchParams.get("status") || row.status === url.searchParams.get("status"));
      data = { items: filtered, totalCount: filtered.length, page: 1, pageSize: 10 };
    } else if (path.includes("/finance/withdrawals/") && path.endsWith("/audit")) {
      data = [{ timestamp: "2026-10-07T00:00:00Z", actorName: "Mock Admin", actorRole: "Admin", action: "Approve", oldStatus: "Pending", newStatus: "Approved" }];
    } else if (path === "/api/admin/wallets") {
      const items = url.searchParams.get("keyword") === "missing" ? [] : [{ walletId: 17, userId: 8, userFullName: "Mock Owner",
        userEmail: "owner@example.invalid", balance: 100000, totalEarned: 120000, totalSpent: 20000, isMock: true }];
      data = { items, totalCount: items.length, page: 1, pageSize: 10 };
    } else if (path === "/api/admin/wallets/8") {
      data = { wallet: { id: 17, userId: 8, balance: 100000, totalEarned: 120000, totalSpent: 20000 },
        userFullName: "Mock Owner", userEmail: "owner@example.invalid", transactionTotalCount: 2,
        transactions: [
          { id: 1, walletId: 17, type: "TopUp", amount: 120000, balanceAfter: 120000, status: "Completed", createdAt: "2026-10-07T00:00:00Z" },
          { id: 2, walletId: 17, type: "Withdrawal", amount: -20000, balanceAfter: 100000, status: "Pending", createdAt: "2026-10-07T01:00:00Z" },
        ] };
    } else if (path === "/api/admin/platform-fee-rules") {
      const items = url.searchParams.get("targetType") === "Owner" || url.searchParams.get("keyword") === "missing" ? [] : [{
        id: 1, name: "Mock fee", targetType: "All", targetId: null, feeType: "Percentage", feeValue: 10,
        minFee: null, maxFee: null, priority: 100, startAt: null, endAt: null, isActive: true,
        createdAt: "2026-10-07T00:00:00Z", updatedAt: "2026-10-07T00:00:00Z", isMock: true,
      }];
      data = { items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1 };
    } else if (["/api/admin/users", "/api/staff/users"].includes(path)) {
      const items = url.searchParams.get("keyword") === "missing" ? [] : [{ userId: 8, fullName: "Mock Owner", email: "owner@example.invalid",
        roles: [url.searchParams.get("role") || "Owner"], status: "Active", isOnline: false,
        lastSeenAt: "2026-10-07T01:00:00Z", createdAt: "2026-10-01T00:00:00Z", authProvider: "Email", isMock: true }];
      data = { items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1 };
    } else if (["/api/admin/users/8", "/api/staff/users/8"].includes(path)) {
      data = { userId: 8, fullName: "Mock Owner", email: "owner@example.invalid", phone: "0000000000", roles: ["Customer", "Owner"],
        status: "Active", isEmailVerified: true, isOnline: false, lastSeenAt: "2026-10-07T01:00:00Z", createdAt: "2026-10-01T00:00:00Z",
        updatedAt: "2026-10-01T00:00:00Z", totalBookingCount: 1, bookingCountAsCustomer: 0, bookingCountAsOwner: 1,
        ratingCountReceived: 1, ratingCountWritten: 0, averageRatingReceived: 4,
        customerProfile: { nationalIdVerified: true, nationalIdMasked: "********0000", driverLicenseVerified: false, dateOfBirth: "2000-01-01", address: "Mock address" },
        ownerProfile: { tier: "Standard", commissionRate: 10, totalTrips: 1, averageRating: 4, isVerified: true, bankName: "Vietcombank", bankAccountHolderName: "MOCK OWNER" },
        staffProfile: null, verificationHistory: [], isMock: true };
    } else if (["/api/admin/users/8/sessions", "/api/staff/users/8/sessions"].includes(path)) {
      data = Array.from({ length: 6 }, (_, index) => ({ sessionId: `mock-session-${index}`, deviceType: index === 0 ? "Mozilla/5.0 Windows Chrome/120.0" : null,
        ipAddress: "192.0.2.1", signedInAt: "2026-10-07T01:00:00Z", expiresAt: "2026-10-08T01:00:00Z", isActive: index === 0 }));
    } else if (["/api/admin/users/8/logs", "/api/staff/users/8/logs"].includes(path)) {
      data = [{ id: "mock-log", action: "ChangeStatus", actorName: "Mock Admin", actorRole: "Admin", oldValue: "Suspended", newValue: "Active", timestamp: "2026-10-07T01:00:00Z" }];
    } else if (path === "/api/admin/users/8/ratings") {
      data = { userId: 8, userFullName: "Mock Owner", userEmail: "owner@example.invalid", totalReceived: 1, totalWritten: 0, averageReceivedRating: 4,
        receivedAsOwner: [{ id: 1, bookingId: 88, bookingCode: "BK-88", reviewerId: 40, reviewerName: "Mock Customer", revieweeId: 8, revieweeName: "Mock Owner",
          vehicleId: 1, vehicleName: "Mock car", rating: 4, cleanlinessScore: 4, accuracyScore: 5, supportScore: 3, comment: "Dữ liệu nhận xét giả giữ nguyên",
          isPublic: false, reviewerRole: "Customer", revieweeRole: "Owner", createdAt: "2026-10-07T00:00:00Z" }], receivedAsCustomer: [], writtenAsOwner: [], writtenAsCustomer: [] };
    } else if (path === "/api/admin/users/8/bookings") {
      const items = url.searchParams.get("keyword") === "missing" ? [] : [{ id: 88, bookingCode: "BK-88", customerId: 40, customerName: "Mock Customer",
        ownerId: 8, ownerName: "Mock Owner", vehicleId: 1, vehicleName: "Mock car", startDate: "2026-10-01T00:00:00Z", endDate: "2026-10-02T00:00:00Z",
        totalAmount: 100000, riskScore: 10, status: url.searchParams.get("status") || "Completed" }];
      data = { userId: 8, userFullName: "Mock Owner", userEmail: "owner@example.invalid", summary: { total: 11, asCustomer: 0, asOwner: 11, completed: 11, cancelled: 0, totalAmount: 1100000 },
        items, totalCount: items.length ? 11 : 0, page: Number(url.searchParams.get("page") || 1), pageSize: 10, totalPages: items.length ? 2 : 0 };
    } else if (path === "/api/admin/posts/owners") {
      const items = url.searchParams.get("keyword") === "missing" ? [] : [{ userId: 8, fullName: "Mock Owner", email: "owner@example.invalid", phone: "0000000000",
        avatarUrl: null, isVerified: true, totalVehicles: 1, carCount: 1, motorbikeCount: 0, isMock: true }];
      data = { items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1 };
    } else if (path === "/api/admin/posts/owners/8/vehicles") {
      const items = url.searchParams.get("vehicleType") === "Motorbike" ? [] : [{ id: 1, ownerFullName: "Mock Owner", vehicleType: "Car", brandName: "Mock", modelName: "Car", variantName: "",
        year: 2026, licensePlate: "MOCK-000", pricePerDay: 100000, status: "Approved", featuredImage: null, createdAt: "2026-10-01T00:00:00Z", isMock: true }];
      data = { items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1 };
    } else if (path === "/api/admin/auth-activities") {
      const event = url.searchParams.get("event") || "LoginFailed";
      data = { items: event === "OtpFailed" ? [] : [{ id: "mock-event", userId: 8, userName: "Mock Owner", event,
        ipAddress: "192.0.2.1", deviceType: "Mock browser", timestamp: "2026-10-07T01:00:00Z" }], totalCount: event === "OtpFailed" ? 0 : 1, page: 1, pageSize: 20 };
    } else if (path === "/api/admin/users/statistics") {
      data = { fromDate: url.searchParams.get("fromDate"), toDate: url.searchParams.get("toDate"), granularity: url.searchParams.get("granularity"),
        role: url.searchParams.get("role"), totalUsers: 1, newUsers: 1, onlineUsers: 0, activeUsers: 1,
        activityCoverageFrom: "2026-10-01", trend: [{ period: "2026-10-07", newUsers: 1, activeUsers: 1 }] };
    } else if (path === "/api/admin/dashboard/stats") {
      data = { isFiltered: false, totalCompletedBookings: 1, totalRevenue: 5000, totalBookingValue: 100000,
        totalDeposit: 20000, pendingWithdrawalAmount: 20000, pendingWithdrawalCount: 1,
        totalBookings: 1, pendingBookings: 0, activeBookings: 0, todayBookings: 1, monthlyRevenue: 5000, monthlyBookingValue: 100000,
        totalUsers: 1, activeUsers: 1, onlineUsers: 0, totalVehicles: 1, approvedVehicles: 1, pendingVehicles: 0,
        openDisputes: 0, totalDisputes: 0, disputeRate: 0, supportTicketsOpen: 0, unreadNotifications: 0,
        bookingStatusBreakdown: [{ status: "Completed", count: 1 }], vehicleStatusBreakdown: [{ status: "Approved", count: 1 }],
        bookingTrend: [{ date: "2026-10-07", count: 1 }], revenueTrend: [{ month: "2026-10", revenue: 5000, bookingValue: 100000 }], recentBookings: [] };
    } else if (path === "/api/bookings/all") {
      const items = url.searchParams.get("keyword") === "missing" ? [] : [{ id: 88, bookingCode: "BK-88", customerId: 40, customerName: "Mock Customer",
        ownerId: 8, ownerName: "Mock Owner", startDate: "2026-10-01T00:00:00Z", endDate: "2026-10-02T00:00:00Z", totalAmount: 100000,
        riskScore: 10, status: url.searchParams.get("status") || "Completed" }];
      data = { items, totalCount: items.length ? 11 : 0, page: Number(url.searchParams.get("page") || 1), pageSize: 10 };
    } else if (path === "/api/staff/vehicles/moderation-overview") {
      data = { totalVehicles: 0, pendingListings: 0, approvedListings: 0, rejectedListings: 0, pendingDocuments: 0, verifiedDocuments: 0,
        manualReviewDocuments: 0, needMoreInfoDocuments: 0, rejectedDocuments: 0, failedDocuments: 0, overrideCandidates: 0,
        listingStatusChart: [], documentStatusChart: [], vehicleTypeChart: [] };
    } else if (["/api/staff/vehicles", "/api/staff/driver-license-verifications", "/api/staff/national-id-verifications"].includes(path)) {
      data = { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 };
    } else if (path === "/api/support-tickets/staff" || path === "/api/support-tickets/77") {
      const ticket = { id: 77, userId: 40, customerName: "Mock Customer", ticketNumber: "TK-MOCK-77", category: "Booking",
        subject: "Nội dung hỗ trợ giả", status: "Open", assignedStaffId: 3, assignedStaffName: "Mock Staff", priority: "Normal",
        messageCount: 1, createdAt: "2026-10-07T00:00:00Z", isMock: true };
      const items = url.searchParams.get("keyword") === "missing" ? [] : [ticket];
      data = path.endsWith("/staff") ? { items, totalCount: items.length ? 11 : 0, totalPages: items.length ? 2 : 0, page: Number(url.searchParams.get("page") || 1), pageSize: 10 }
        : { ...ticket, messages: [{ id: 1, ticketId: 77, senderId: 40, senderName: "Mock Customer", senderRoles: ["Customer"],
          message: "Tin nhắn giả giữ nguyên", createdAt: "2026-10-07T00:00:00Z" }] };
    } else if (path === "/api/support-tickets/77/assistant-conversation") data = { conversationId: null };
    else if (path === "/api/support-quality/tickets/77") data = { cycles: [], feedback: [], canRate: false };
    else if (path === "/api/wallets/my-wallet") data = { id: 3, userId: 3, balance: 5000, totalEarned: 5000, totalSpent: 0 };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto(entry);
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
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByText("Unable to load report", { exact: true })).toBeVisible();
  await expect(page.getByText("Không tải được dữ liệu tài chính.", { exact: true })).toBeVisible();
});

test("finance switches language live while preserving values and selected details", async ({ page }) => {
  const { writes } = await setup(page);
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Finance management", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancelled bookings: 1", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Cancelled by customer", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "100.000đ", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Partially refunded", exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Khách hàng hủy", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "100.000đ", exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("wallet labels, filters and adjustment form switch without sending money requests", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/wallets");
  await page.getByRole("button", { name: "Chi tiết & Giao dịch", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chi tiết ví #17", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await page.getByRole("button", { name: "Details & transactions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wallet #17 details", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(page.getByText("Top-up", { exact: true })).toBeVisible();
  await expect(page.getByText("Withdrawal", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  await expect(page.getByText("Withdrawal", { exact: true })).toBeVisible();
  await expect(page.getByText("Top-up", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Adjust balance", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeDisabled();
  await page.getByPlaceholder("E.g. 100000 (add) or -50000 (deduct)").fill("1000");
  await page.getByPlaceholder("E.g. Adjustment for a failed refund...").fill("Mock preview only");
  await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByPlaceholder("Search by wallet owner's name or email...").fill("missing");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No matching wallets found.", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("withdrawal dialogs translate manual and automated paths without submitting payouts", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/withdrawals");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  const row = (id: number) => page.getByRole("row").filter({ has: page.getByText(`#${id}`, { exact: true }) });
  await row(101).getByRole("button", { name: "Approve", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Bank transfer QR code", { exact: true })).toBeVisible();
  await expect(dialog.locator("svg[aria-label='Bank transfer QR #101']")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await row(105).getByRole("button", { name: "Approve", exact: true }).click();
  await expect(dialog.getByText("Unable to generate a QR code (missing bank BIN). Transfer using the account details above.")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await row(102).getByRole("button", { name: "Transferred", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Enter the bank transaction reference.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await row(103).getByRole("button", { name: "Approve", exact: true }).click();
  await expect(dialog.getByText(/Approving sends a transfer request through PayOS/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await row(104).getByRole("button", { name: "Refund wallet if failed", exact: true }).click();
  await expect(dialog.getByText(/Funds are refunded only if this exact transfer has FAILED status/)).toBeVisible();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Enter a rejection reason.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await row(101).getByRole("button", { name: "Duyệt", exact: true }).click();
  await expect(dialog.getByText("Mã QR chuyển khoản", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Hủy bỏ", exact: true }).click();
  await page.getByRole("button", { name: "Bị từ chối", exact: true }).click();
  await expect(page.getByText("Chưa có yêu cầu rút tiền nào phù hợp bộ lọc.")).toBeVisible();
  expect(writes).toEqual([]);
});

test("platform fee forms and deletion confirmation translate without changing saved rules", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/platform-fee-rules");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Platform fees", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add fee", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Add platform fee", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Save fee", exact: true }).click();
  await expect(dialog.getByText("Enter valid information.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("tab", { name: "Owner fees" }).click();
  await page.getByRole("checkbox", { name: "Select Mock Owner", exact: true }).check();
  await page.getByRole("button", { name: "Apply to selected (1)", exact: true }).click();
  await expect(dialog.getByText("Applying to 1 selected owners.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("tab", { name: "Fee rules" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog.getByText(/Are you sure you want to delete/)).toContainText('"Mock fee"');
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Phí nền tảng", exact: true })).toBeVisible();
  await page.getByPlaceholder("Tìm tên phí...").fill("missing");
  await expect(page.getByText("Không có dữ liệu.", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("user details translate profiles, sessions and confirmation dialogs without mutations", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const { writes } = await setup(page, false, "/admin/users/8");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "User details", exact: true })).toBeVisible();
  await expect(page.getByText("Google Chrome on Windows", { exact: true })).toBeVisible();
  await expect(page.getByText("Not verified", { exact: true })).toBeVisible();
  await expect(page.getByText("Vietcombank", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog.getByText("Full name is required.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(dialog.getByText("The account will be suspended and unable to sign in.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  page.once("dialog", async confirmation => {
    expect(confirmation.message()).toBe("Sign this session out of the account?");
    await confirmation.dismiss();
  });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: /View more \(6 sessions\)/ }).click();
  await expect(dialog.getByRole("heading", { name: "All sign-in sessions", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Change history See who changed the account/ }).click();
  await expect(dialog.getByText("Change account status", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Suspended", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chi tiết người dùng", exact: true })).toBeVisible();
  await expect(page.getByText("Google Chrome trên Windows", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});

test("user booking language changes preserve filters pagination amounts and routes", async ({ page }) => {
  const { requests, writes } = await setup(page, false, "/admin/users/8/bookings");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Booking history for Mock Owner", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "100,000đ", exact: true })).toBeVisible();
  await page.getByLabel("Filter status", { exact: true }).selectOption("Returned");
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Returned, awaiting receipt", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path.endsWith("/8/bookings")).at(-1)?.params.page).toBe("2");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByLabel("Lọc trạng thái", { exact: true })).toHaveValue("Returned");
  await expect(page.getByRole("cell", { name: "Đã trả xe, chờ nhận", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "BK-88", exact: true })).toHaveAttribute("href", "/admin/bookings/88");
  await page.getByPlaceholder("Mã booking, địa chỉ...").fill("missing");
  await page.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(page.getByText("Chưa có booking nào", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("ratings translate tabs and scores while leaving review text unchanged", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/users/8/ratings");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ratings for Mock Owner", exact: true })).toBeVisible();
  await expect(page.getByText("1 rating received", { exact: true })).toBeVisible();
  await expect(page.getByText("Hidden", { exact: true })).toBeVisible();
  await expect(page.getByText("Cleanliness", { exact: false })).toBeVisible();
  await expect(page.getByText("“Dữ liệu nhận xét giả giữ nguyên”", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Ratings written/ }).click();
  await expect(page.getByText("No ratings yet", { exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByText("Chưa có đánh giá nào", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Đánh giá nhận được/ }).click();
  await expect(page.getByText("“Dữ liệu nhận xét giả giữ nguyên”", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("owner vehicle pages translate labels and keep vehicle filters and prices", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/posts/owners");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Owners' vehicles", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View vehicles", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Vehicles of Mock Owner", exact: true })).toBeVisible();
  await expect(page.getByText("100.000đ/day", { exact: true })).toBeVisible();
  await expect(page.getByText("Approved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Motorbike", exact: true }).click();
  await expect(page.getByText("This owner has no vehicles yet.", { exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByText("Chủ xe chưa có xe nào.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ô tô", exact: true }).click();
  await expect(page.getByText("100.000đ/ngày", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("authentication events translate live and preserve event codes", async ({ page }) => {
  const { writes } = await setup(page, false, "/admin/auth-activities");
  await expect(page.getByRole("cell", { name: "Đăng nhập thất bại", exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign-in log", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Sign-in failed", exact: true })).toBeVisible();
  await page.getByLabel("Event", { exact: true }).selectOption("LoginSucceeded");
  await expect(page.getByRole("cell", { name: "Sign-in successful", exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByLabel("Sự kiện", { exact: true })).toHaveValue("LoginSucceeded");
  await expect(page.getByRole("cell", { name: "Đăng nhập thành công", exact: true })).toBeVisible();
  await page.getByLabel("Sự kiện", { exact: true }).selectOption("OtpFailed");
  await expect(page.getByText("Chưa có lượt nào phù hợp bộ lọc.", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("dashboard language changes preserve dates and validation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const { writes } = await setup(page, false, "/admin");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "System dashboard", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: /Statistics period/ }).selectOption("range");
  await page.getByRole("button", { name: "Apply filters", exact: true }).click();
  await expect(page.getByText("Please select both start and end dates.", { exact: true })).toBeVisible();
  await page.getByLabel("From date", { exact: true }).fill("2026-10-02");
  await page.getByLabel("To date", { exact: true }).fill("2026-10-06");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-10-02");
  await expect(page.getByLabel("Đến ngày", { exact: true })).toHaveValue("2026-10-06");
  await page.screenshot({ path: "test-results/admin-dashboard-vi.png", fullPage: true });
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});

test("user list and statistics switch language without clearing the active search", async ({ page }) => {
  const { requests, writes } = await setup(page, false, "/admin/users");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "User management", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "User overview", exact: true })).toBeVisible();
  await expect(page.getByText("2 hours ago", { exact: true })).toBeVisible();
  await page.getByPlaceholder("Search name, email, phone...").fill("missing");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No matching users.", { exact: true })).toBeVisible();
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByText("Không có người dùng phù hợp.", { exact: true })).toBeVisible();
  expect(requests.filter(r => r.path === "/api/admin/users").at(-1)?.params.keyword).toBe("missing");
  expect(writes).toEqual([]);
});

for (const [role, title, add, submit, validation] of [
  ["customers", "Customer management", "Add customer", "Create customer", "Fill in all required information."],
  ["owners", "Owner management", "Add owner", "Continue", "Fill in all account details and check the passwords."],
  ["staffs", "Staff management", "Add staff", "Create staff member", "Full name is required."],
]) {
  test(`${role} list and creation validation translate without creating accounts`, async ({ page }) => {
    const { writes } = await setup(page, false, `/admin/users/${role}`);
    await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByText("Can sign in", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: add, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: submit, exact: true }).click();
    await expect(dialog.getByText(validation, { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Delete account", exact: true }).click();
    await expect(dialog.getByText(/Are you sure you want to delete the account/)).toContainText('"Mock Owner"');
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
    await expect(page.getByText("Có thể đăng nhập", { exact: true })).toBeVisible();
    expect(writes).toEqual([]);
  });
}

test("staff workspace translates navigation without exposing admin routes", async ({ page }) => {
  const { writes } = await setup(page, false, "/staff", "Staff");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Staff workspace", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workbench", exact: true })).toBeVisible();
  await expect(page.getByRole("complementary").locator('a[href^="/admin"]')).toHaveCount(0);
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  expect(writes).toEqual([]);
});

test("staff booking filters keep status pagination routes and amounts across languages", async ({ page }) => {
  const { requests, writes } = await setup(page, false, "/staff/bookings", "Staff");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "System-wide booking management", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Filter by status", exact: true }).selectOption("Returned");
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path === "/api/bookings/all").at(-1)?.params.page).toBe("2");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("combobox")).toHaveValue("Returned");
  await expect(page.getByRole("cell", { name: "100.000đ", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mock Owner", exact: true })).toHaveAttribute("href", "/staff/users/8");
  expect(requests.filter(r => r.path === "/api/bookings/all").at(-1)?.params.page).toBe("2");
  expect(writes).toEqual([]);
});

for (const [role, title, add, submit] of [
  ["customers", "Manage customers", "Add customer", "Create customer"],
  ["owners", "Manage owners", "Add owner", "Continue"],
]) {
  test(`staff ${role} keeps active search while translating creation forms`, async ({ page }) => {
    const { requests, writes } = await setup(page, false, `/staff/users/${role}`, "Staff");
    await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await page.getByRole("button", { name: add, exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: submit, exact: true }).click();
    await expect(page.getByRole("dialog").getByText(/Fill in all/)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByPlaceholder("Search by name, email, phone...").fill("missing");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText("No matching users.", { exact: true })).toBeVisible();
    await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
    await expect(page.getByRole("cell").filter({ hasText: /Không có người dùng/ })).toBeVisible();
    expect(requests.filter(r => r.path === "/api/staff/users").at(-1)?.params.keyword).toBe("missing");
    expect(writes).toEqual([]);
  });
}

test("staff user details translate audit history and preserve edit validation", async ({ page }) => {
  const { requests, writes } = await setup(page, false, "/staff/users/8", "Staff");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "User details", exact: true })).toBeVisible();
  await expect(page.getByText("Vietcombank", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Change history", exact: false }).click();
  const auditDialog = page.getByRole("dialog");
  await expect(auditDialog.getByText("Change account status", { exact: true })).toBeVisible();
  await auditDialog.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Full name", exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog.getByText("Full name is required.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  const count = requests.filter(r => r.path === "/api/staff/users/8").length;
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chi tiết người dùng", exact: true })).toBeVisible();
  expect(requests.filter(r => r.path === "/api/staff/users/8").length).toBe(count);
  expect(writes).toEqual([]);
});

for (const [route, english, vietnamese, empty] of [
  ["moderation", "Moderation", "Kiểm duyệt", "No data yet."],
  ["driver-license-verifications", "Driver's License Verification", "Xác minh GPLX", "No driver's license records"],
  ["national-id-verifications", "National ID Verification", "Xác minh CCCD", "No national ID records"],
  ["vehicles", "Vehicle moderation", "Duyệt xe", "No vehicles."],
]) {
  test(`staff ${route} translates the empty moderation queue`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const { writes } = await setup(page, false, `/staff/${route}`, "Staff");
    await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
    await expect(page.getByRole("heading", { name: english, exact: true })).toBeVisible();
    await expect(page.getByText(empty, { exact: true }).first()).toBeVisible();
    await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
    await expect(page.getByRole("heading", { name: vietnamese, exact: true })).toBeVisible();
    expect(errors).toEqual([]);
    expect(writes).toEqual([]);
  });
}

test("staff ticket list retains pagination and keyword when language changes", async ({ page }) => {
  const { requests, writes } = await setup(page, false, "/staff/support-tickets", "Staff");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Support tickets", exact: true })).toBeVisible();
  await expect(page.getByText("Nội dung hỗ trợ giả", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path === "/api/support-tickets/staff" && r.params.pageSize === "10").at(-1)?.params.page).toBe("2");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("button", { name: "Trang trước", exact: true })).toBeEnabled();
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await page.getByPlaceholder("Search code, subject, sender").fill("missing");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No tickets", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
});

test("staff ticket details keep draft status and reply without sending messages", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const { writes } = await setup(page, false, "/staff/support-tickets/77", "Staff");
  await page.locator("header").getByRole("button", { name: "Chuyển sang English", exact: true }).click();
  await expect(page.getByRole("heading", { name: "TK-MOCK-77 · Nội dung hỗ trợ giả", exact: true })).toBeVisible();
  await expect(page.getByText("Tin nhắn giả giữ nguyên", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("InProgress");
  await page.getByPlaceholder("Type your reply to the requester...").fill("Bản nháp chưa gửi");
  await page.locator("header").getByRole("button", { name: "Switch to Vietnamese", exact: true }).click();
  await expect(page.getByRole("combobox")).toHaveValue("InProgress");
  await expect(page.getByRole("textbox")).toHaveValue("Bản nháp chưa gửi");
  await expect(page.getByText("Tin nhắn giả giữ nguyên", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/staff-ticket-vi.png", fullPage: true });
  expect(errors).toEqual([]);
  expect(writes).toEqual([]);
});

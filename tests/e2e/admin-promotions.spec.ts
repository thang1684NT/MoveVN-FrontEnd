import { expect, test, type Page } from "@playwright/test";
import { canAdminReview, promotionCsv, promotionStatus, reportPeriod } from "../../src/features/promotions/promotionReportUtils";
import type { Promotion } from "../../src/features/promotions/types";

const campaign: Promotion = {
  id: 1, name: "Vi vu tháng 11", code: "VIVU20", discountType: "Percentage", discountValue: 20,
  maxDiscountAmount: 200000, minOrderAmount: 500000, vehicleType: "All", whoBears: "Shared",
  ownerBearsPercent: 60, startAt: "2026-11-01T00:00:00Z", endAt: "2026-11-30T16:59:59Z",
  maxUsageCount: 500, usageCount: 252, isActive: true, approvalStatus: "Approved", createdByRole: "Admin",
  createdByUserId: 5, createdAt: "2026-10-20T00:00:00Z", scope: "GlobalSharedCampaign",
};
const metrics = { total: 269, completed: 214, held: 38, released: 17, other: 0, discount: 25608000, systemShare: 10243200, ownerShare: 15364800 };
const report = {
  from: "2026-10-29", to: "2026-11-27", timeZone: "Asia/Ho_Chi_Minh", granularity: "Day", generatedAt: "2026-11-27T03:00:00Z",
  summary: metrics,
  trend: Array.from({ length: 30 }, (_, i) => ({ period: new Date(Date.UTC(2026, 9, 29 + i)).toISOString().slice(0, 10), metrics: { ...metrics, completed: i < 4 ? 8 : 7, held: i < 8 ? 2 : 1 } })),
  campaigns: [{ id: 1, name: campaign.name, code: campaign.code, funding: "Shared", scope: "GlobalSharedCampaign", discountType: "Percentage", vehicleType: "All", metrics }],
  bookingStatuses: [{ status: "Completed", count: 214 }, { status: "Confirmed", count: 38 }, { status: "Cancelled", count: 17 }],
};

async function setup(page: Page, options: { mobile?: boolean; language?: string; dark?: boolean } = {}) {
  if (options.mobile) await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-11-27T03:00:00Z"));
  await page.addInitScript(({ language, dark }) => {
    localStorage.setItem("movevn-lang", language || "vi");
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn_active_role", "Admin");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "promotion-ui-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 3, fullName: "Quản trị kiểm thử", roles: ["Admin"], status: "Active", isEmailVerified: true },
    }));
  }, options);
  const programs = [
    { ...campaign },
    { ...campaign, id: 2, code: "PENDING2", name: "Chiến dịch chờ duyệt", approvalStatus: "PendingAdmin", usageCount: 0 },
    { ...campaign, id: 3, code: "SELF3", name: "Chiến dịch do bạn tạo", approvalStatus: "PendingAdmin", createdByUserId: 3, usageCount: 0 },
  ];
  const requests: { path: string; method: string; search: string; payload: unknown }[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.route("**/api/**", async (route) => {
    const request = route.request(); const url = new URL(request.url()); const path = url.pathname;
    requests.push({ path, method: request.method(), search: url.search, payload: request.postData() ? request.postDataJSON() : null });
    let data: unknown = [];
    if (path === "/api/promotions/management") {
      let list = programs;
      const search = url.searchParams.get("keyword")?.toLowerCase();
      if (search) list = list.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(search));
      if (url.searchParams.get("status") === "pending") list = list.filter((c) => c.approvalStatus !== "Approved");
      data = { programs: { items: list, total: list.length, page: 1, pageSize: 10 }, summary: { total: programs.length, active: 1, upcoming: 0, pending: 2, nearLimit: 0 } };
    } else if (/\/api\/promotions\/\d+\/admin-approve/.test(path)) {
      programs.find((c) => c.id === Number(path.split("/")[3]))!.approvalStatus = "Approved";
    } else if (path === "/api/promotions" && request.method() === "POST") data = { ...campaign, ...request.postDataJSON(), id: 4 };
    else if (path === "/api/promotions/1" && request.method() === "PUT") data = { ...campaign, ...request.postDataJSON() };
    else if (path.endsWith("/report/usages")) data = {
      items: [{ id: 1, promotionId: 1, bookingId: 101, bookingCode: "MV101", userId: 9, userName: "Nguyễn An", ownerId: 10, ownerName: "Nhà xe An Phát", category: "Completed", bookingStatus: "Completed", discountAmount: 120000, systemPaidAmount: 48000, ownerPaidAmount: 72000, createdAt: "2026-11-26T05:00:00Z", isReleased: false }],
      total: 1, page: 1, pageSize: 20,
    };
    else if (path.endsWith("/report/owners")) data = { items: [{ ownerId: 10, ownerName: "Nhà xe An Phát", status: "Withdrawn", acceptedAt: "2026-11-01T00:00:00Z", metrics }], total: 1, page: 1, pageSize: 20 };
    else if (path.endsWith("/report")) data = report;
    else if (path === "/api/promotions/1") data = campaign;
    else if (path === "/api/promotions/owners") data = [{ id: 10, fullName: "Nhà xe An Phát", email: "test@example.invalid" }];
    else if (path === "/api/promotions/sponsor-budget") data = { featureEnabled: true, recordObligationEnabled: true, budgetTotal: 5000000, budgetCommitted: 100000, budgetSpent: 100000, budgetRemaining: 4900000, budgetPeriodDays: 30, periodStart: "2026-11-03T00:00:00Z", maxPerVoucher: 100000 };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/promotions");
  await expect(page.getByRole("heading", { name: options.language === "en" ? "Promotion management" : "Quản lý khuyến mãi", exact: true })).toBeVisible();
  return { requests, errors };
}

test("status, approval, Vietnam dates and CSV safeguards follow the real contracts", () => {
  const now = Date.parse("2026-11-27T03:00:00Z");
  expect(promotionStatus(campaign, now)).toBe("active");
  expect(promotionStatus({ ...campaign, approvalStatus: "PendingAdmin" }, now)).toBe("pending");
  expect(promotionStatus({ ...campaign, isActive: false }, now)).toBe("paused");
  expect(canAdminReview({ ...campaign, approvalStatus: "PendingAdmin" }, 3)).toBe(true);
  expect(canAdminReview({ ...campaign, approvalStatus: "PendingAdmin" }, 5)).toBe(false);
  expect(canAdminReview({ ...campaign, approvalStatus: "Pending", createdByRole: "Admin" }, 3)).toBe(false);
  expect(reportPeriod(7, new Date("2026-11-26T18:00:00Z"))).toEqual({ from: "2026-11-21", to: "2026-11-27" });
  expect(promotionCsv([["=HYPERLINK(1)", 'name,"quoted"', 123]])).toBe('\ufeff"\'=HYPERLINK(1)","name,""quoted""","123"');
});

test("management filters request the server and campaign detail keeps history and owners", async ({ page }, info) => {
  const { requests, errors } = await setup(page);
  await expect(page.getByRole("button", { name: campaign.name, exact: true }).filter({ visible: true })).toHaveCount(1);
  await page.getByRole("searchbox").fill("VIVU");
  await expect.poll(() => requests.some((r) => r.path.endsWith("/management") && r.search.includes("keyword=VIVU"))).toBe(true);
  await page.screenshot({ path: info.outputPath("programs-desktop.png"), fullPage: true });
  await page.getByRole("button", { name: campaign.name, exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: campaign.name })).toBeVisible();
  await page.getByRole("button", { name: "Lịch sử sử dụng", exact: true }).click();
  await page.getByRole("button", { name: "MV101", exact: true }).filter({ visible: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Đã hoàn tất");
  await expect(dialog).toContainText("Nhà xe An Phát");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Chủ xe tham gia", exact: true }).click();
  await expect(page.getByText("Đã rút", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText("25.608.000", { exact: false }).filter({ visible: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("report filters, group comparison and CSV work without cash claims", async ({ page }, info) => {
  const { requests, errors } = await setup(page);
  await page.getByRole("button", { name: "Báo cáo thống kê", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hiệu quả từng chương trình" })).toBeVisible();
  await page.getByRole("combobox", { name: "Loại xe", exact: true }).selectOption("Car");
  await expect.poll(() => requests.some((r) => r.path.endsWith("/report") && r.search.includes("vehicleType=Car"))).toBe(true);
  await page.getByRole("combobox", { name: "Nhóm báo cáo theo", exact: true }).selectOption("discountType");
  await expect(page.getByText("Giảm phần trăm", { exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất báo cáo CSV", exact: true }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("promotions-2026-10-29-2026-11-27.csv");
  await expect(page.getByText(/không phải tiền tài trợ đã chi trả/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("reports-desktop.png"), fullPage: true });
  await page.getByRole("button", { name: "Chi tiết", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: campaign.name })).toBeVisible();
  await page.getByRole("button", { name: "Quay lại danh sách", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Loại xe", exact: true })).toHaveValue("Car");
  expect(errors).toEqual([]);
});

test("another admin can approve after confirmation and self review is disabled", async ({ page }) => {
  const { requests } = await setup(page);
  await page.getByRole("button", { name: /^Chờ duyệt/ }).click();
  const self = page.locator("article").filter({ hasText: "Chiến dịch do bạn tạo" });
  await expect(self.getByRole("button", { name: "Phê duyệt", exact: true })).toBeDisabled();
  await expect(self.getByRole("button", { name: "Từ chối", exact: true })).toBeDisabled();
  const other = page.locator("article").filter({ hasText: "Chiến dịch chờ duyệt" });
  await other.getByRole("button", { name: "Phê duyệt", exact: true }).click();
  expect(requests.some((r) => r.method === "POST")).toBe(false);
  await page.getByRole("dialog").getByRole("button", { name: "Phê duyệt", exact: true }).click();
  await expect.poll(() => requests.filter((r) => r.method === "POST").map((r) => r.path)).toEqual(["/api/promotions/2/admin-approve"]);
});

test("used campaign editor submits only permitted fields and preserves focus", async ({ page }) => {
  const { requests, errors } = await setup(page);
  await page.getByRole("button", { name: "Chỉnh sửa VIVU20", exact: true }).filter({ visible: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(/Mức giảm|Giá trị giảm/).first()).toBeDisabled();
  const name = dialog.getByLabel(/Tên khuyến mãi|Tên chương trình/).first();
  await name.fill("Tên mới vẫn giữ chính sách");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Lưu/, exact: false }).click();
  await expect.poll(() => requests.find((r) => r.path === "/api/promotions/1" && r.method === "PUT")?.payload).toEqual({ name: "Tên mới vẫn giữ chính sách", description: "" });
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("mobile and dark layouts fit the viewport and retain campaign drilldown", async ({ page }, info) => {
  const { errors } = await setup(page, { mobile: true, dark: true });
  await expect(page.getByRole("button", { name: campaign.name, exact: true }).filter({ visible: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath("programs-mobile-dark.png"), fullPage: true });
  await page.getByRole("button", { name: "Báo cáo thống kê", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hiệu quả từng chương trình" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath("reports-mobile-dark.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("English text and report failure state stay usable", async ({ page }) => {
  await setup(page, { language: "en" });
  await page.route("**/api/promotions/report?**", (route) => route.fulfill({ status: 500, json: { status: false, message: "Report unavailable" } }));
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Promotion reports" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Export report CSV", exact: true })).toHaveCount(0);
});

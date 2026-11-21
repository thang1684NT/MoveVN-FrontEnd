import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, dark: boolean) {
  await page.clock.setFixedTime(new Date("2026-11-20T03:00:00Z"));
  const requests: { path: string; search: string; method: string }[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript((dark) => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn_active_role", "Admin");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-statistics-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 3, fullName: "Nhân sự kiểm thử", roles: ["Admin"], status: "Active", isEmailVerified: true },
    }));
  }, dark);
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url());
    requests.push({ path: url.pathname, search: url.search, method: request.method() });
    let data: unknown = [];
    if (url.pathname === "/api/admin/users/statistics") {
      const granularity = url.searchParams.get("granularity") ?? "day";
      data = {
        fromDate: url.searchParams.get("fromDate"), toDate: url.searchParams.get("toDate"), role: url.searchParams.get("role"), granularity,
        totalUsers: 1234, newUsers: 48, activeUsers: 128, onlineUsers: 12, activityCoverageFrom: "2026-11-03",
        trend: Array.from({ length: granularity === "month" ? 11 : 20 }, (_, index) => ({
          period: granularity === "month" ? `2026-${String(index + 1).padStart(2, "0")}` : `2026-11-${String(index + 1).padStart(2, "0")}`,
          newUsers: [1, 4, 2, 0, 3][index % 5], activeUsers: index < 2 ? null : [12, 24, 16, 32, 20][index % 5],
        })),
      };
    } else if (url.pathname === "/api/admin/users") data = {
      items: [{ userId: 77, fullName: "Nguyễn Minh Anh", email: "test@example.invalid", phone: "0900000077", roles: ["Customer"], status: "Active", isOnline: true, lastSeenAt: "2026-11-20T02:00:00Z", createdAt: "2026-11-01T02:00:00Z", isEmailVerified: true }],
      totalCount: 1, page: 1, totalPages: 1, pageSize: 10,
    };
    else if (url.pathname.includes("notifications")) data = { items: [], unreadCount: 0, totalCount: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/users");
  await expect(page.locator(".admin-user-stats-metric")).toHaveCount(4);
  return { requests, errors };
}

test("user statistics keep role/date contracts, missing activity and chart expansion", async ({ page }, info) => {
  const { requests, errors } = await setup(page, info.project.name.includes("dark"));
  const stats = page.getByRole("region", { name: "Thống kê người dùng", exact: true });
  await expect(stats.locator(".admin-user-stats-metric strong")).toHaveText(["1.234", "48", "128", "12"]);
  await expect(stats.getByRole("status")).toContainText("Dữ liệu hoạt động đầy đủ từ 03/11/2026");
  await stats.getByRole("combobox", { name: "Vai trò", exact: true }).selectOption("Owner");
  await expect.poll(() => requests.some(request => request.path === "/api/admin/users/statistics" && new URLSearchParams(request.search).get("role") === "Owner")).toBe(true);
  await expect.poll(() => requests.some(request => request.path === "/api/admin/users" && new URLSearchParams(request.search).get("role") === "Owner")).toBe(true);
  const usersRequests = requests.filter(request => request.path === "/api/admin/users").length;
  const statisticsRequests = requests.filter(request => request.path === "/api/admin/users/statistics").length;
  await stats.getByRole("combobox", { name: "Xem theo", exact: true }).selectOption("custom");
  await stats.getByLabel("Từ ngày", { exact: true }).fill("2026-11-03");
  await stats.getByLabel("Đến ngày", { exact: true }).fill("2026-11-19");
  expect(requests.filter(request => request.path === "/api/admin/users/statistics")).toHaveLength(statisticsRequests);
  await stats.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect.poll(() => requests.some(request => request.path === "/api/admin/users/statistics" && request.search.includes("fromDate=2026-11-03") && request.search.includes("toDate=2026-11-19"))).toBe(true);
  expect(requests.filter(request => request.path === "/api/admin/users")).toHaveLength(usersRequests);
  await expect(stats.locator(".admin-user-stats-metric")).toHaveCount(4);
  await stats.getByText("Xem bảng số liệu biểu đồ", { exact: true }).click();
  await expect(stats.locator("details tbody tr").first()).toContainText("—");
  await stats.getByText("Xem bảng số liệu biểu đồ", { exact: true }).click();
  await page.screenshot({ path: info.outputPath("user-statistics.png"), fullPage: true });
  const trigger = stats.getByRole("button", { name: "Mở rộng biểu đồ tài khoản có hoạt động" });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("img", { name: "Biểu đồ tài khoản có hoạt động" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  expect(requests.filter(request => request.method !== "GET")).toEqual([]);
  expect(errors).toEqual([]);
});

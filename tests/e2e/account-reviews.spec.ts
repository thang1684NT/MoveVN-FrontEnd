import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, options: { role?: "Owner" | "Customer"; language?: "vi" | "en"; path?: string } = {}) {
  const role = options.role ?? "Owner";
  const user = { userId: 902, fullName: "Tài khoản mẫu", email: "account@example.invalid", roles: [role], status: "Active", isEmailVerified: true };
  const calls: URLSearchParams[] = [];
  const errors: string[] = [];
  const state = { fail: false, empty: false, reply: "", writes: [] as string[], holdPageTwo: null as null | Promise<void> };
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ user, role, language }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ user, token: { accessToken: "mock-only", refreshToken: "mock-only", accessTokenExpiresAt: "2099-01-01T00:00:00Z" } }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn-lang", language);
  }, { user, role, language: options.language ?? "vi" });
  await page.routeWebSocket("**/*", socket => socket.close());
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/hubs/")) {
      // All API requests, including reply writes, stay in this test browser.
      let data: unknown = null;
      if (request.method() !== "GET" && url.pathname.startsWith("/api/")) state.writes.push(`${request.method()} ${url.pathname}`);
      if (url.pathname.endsWith("/auth/me")) data = user;
      else if (url.pathname.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
      else if (url.pathname === "/api/reviews/my") {
        calls.push(new URLSearchParams(url.searchParams));
        const direction = url.searchParams.get("direction");
        const currentPage = Number(url.searchParams.get("page"));
        const written = direction === "written";
        const bookingRole = url.searchParams.get("role") === "owner" ? "Owner" : "Customer";
        const averageRating = written ? (bookingRole === "Owner" ? 3.8 : 4.2) : (bookingRole === "Owner" ? 4.7 : 4.3);
        const ratingCounts: Record<string, number> = written
          ? { "1": 0, "2": 0, "3": 2, "4": bookingRole === "Owner" ? 3 : 1, "5": bookingRole === "Owner" ? 1 : 3 }
          : { "1": 0, "2": 0, "3": 0, "4": bookingRole === "Owner" ? 2 : 4, "5": bookingRole === "Owner" ? 4 : 2 };
        const totalCount = state.empty ? 0 : url.searchParams.has("rating") ? ratingCounts[url.searchParams.get("rating")!] : 6;
        if (currentPage === 2) await state.holdPageTwo;
        if (state.fail) return route.fulfill({ status: 503, json: { status: false, message: "Mock load failure" } });
        data = { items: state.empty ? [] : [{ id: written ? 92 : 91, bookingId: currentPage === 2 ? 702 : 701, bookingCode: currentPage === 2 ? "BK-UI-PAGE-2" : "BK-UI-REVIEW", bookingRole,
          reviewerId: written ? 902 : 880, reviewerName: written ? user.fullName : "Người đánh giá mẫu", reviewerAvatar: null,
          revieweeId: written ? 880 : 902, revieweeName: written ? "Người nhận đánh giá mẫu" : user.fullName, revieweeAvatar: null,
          vehicleId: 990, vehicleName: "Honda City 2025", rating: 5, comment: (written ? "Nhận xét tôi đã viết" : "Nhận xét tôi nhận được") + ` (${bookingRole})`,
          reviewType: written ? bookingRole : bookingRole === "Owner" ? "Customer" : "Owner", createdAt: "2026-12-01T08:00:00Z",
          reply: written ? { id: 99, replierId: 880, replierName: "Người nhận đánh giá mẫu", comment: "Phản hồi từ người nhận", version: 1, updatedAt: "2026-12-02T08:00:00Z" } : null }],
          totalCount, page: currentPage, pageSize: 5, totalPages: Math.ceil(totalCount / 5),
          totalReviews: state.empty ? 0 : 6, averageRating: state.empty ? null : averageRating,
          ratingCounts: state.empty ? { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } : ratingCounts };
      } else if (url.pathname === "/api/reviews/91/reply") {
        state.reply = request.postDataJSON().comment;
        data = { id: 91, reply: { id: 99, replierId: 902, replierName: user.fullName, comment: state.reply, version: 1, updatedAt: "2026-12-07T08:00:00Z" } };
      }
      return route.fulfill({ json: { status: true, code: "200", data } });
    }
    if (url.origin !== "http://localhost:5173") return route.abort();
    return route.continue();
  });
  await page.goto(options.path ?? "/account/reviews");
  return { calls, state, errors };
}

test("sidebar opens a dedicated reviews page with received booking context and replies", async ({ page }, info) => {
  const fixture = await setup(page, { path: "/account/profile" });
  await expect(page.getByRole("heading", { name: "Hồ sơ cá nhân", exact: true })).toBeVisible();
  expect(fixture.calls).toHaveLength(0);
  await expect(page.getByRole("button", { name: "Đánh giá", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Đánh giá", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/reviews$/);
  await expect(page.getByRole("link", { name: "Đánh giá", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Đánh giá của tôi", exact: true })).toBeVisible();
  const card = page.getByRole("article");
  await expect(card).toContainText("Nhận xét tôi nhận được");
  await expect(card.getByRole("link", { name: "BK-UI-REVIEW" })).toHaveAttribute("href", "/owner/bookings/701");
  await expect(card).toContainText("Honda City 2025");
  await card.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  await card.getByRole("textbox").fill("Cảm ơn bạn đã đánh giá");
  await card.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
  await expect(card).toContainText("Cảm ơn bạn đã đánh giá");
  expect(fixture.state.writes).toEqual(["PUT /api/reviews/91/reply"]);
  await page.screenshot({ path: info.outputPath("desktop-reviews.png"), fullPage: true });
  expect(fixture.errors).toEqual([]);
});

test("written reviews show the recipient and read-only replies; pagination and rating reach the API", async ({ page }) => {
  const fixture = await setup(page, { role: "Customer" });
  await expect(page.getByRole("article")).toBeVisible();
  await page.getByRole("button", { name: "Đánh giá đã viết", exact: true }).click();
  const card = page.getByRole("article");
  await expect(card.getByRole("link", { name: "Người nhận đánh giá mẫu", exact: true }).first()).toHaveAttribute("href", "/users/880");
  await expect(card).toContainText("Nhận xét tôi đã viết");
  await expect(card).toContainText("Phản hồi từ người nhận");
  await expect(card.getByRole("button")).toHaveCount(0);
  await expect(card.getByRole("link", { name: "BK-UI-REVIEW" })).toHaveAttribute("href", "/customer/bookings/701");
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(card).toContainText("BK-UI-PAGE-2");
  await page.getByRole("button", { name: "Lọc theo số sao", exact: true }).click();
  await page.getByRole("option", { name: "5 sao", exact: true }).click();
  await expect.poll(() => fixture.calls.at(-1)?.get("rating")).toBe("5");
  expect(fixture.calls.at(-1)?.get("page")).toBe("1");
  expect(fixture.calls.at(-1)?.get("direction")).toBe("written");
  expect(fixture.errors).toEqual([]);
});

test("a delayed received page cannot overwrite written reviews", async ({ page }) => {
  const fixture = await setup(page);
  await expect(page.getByRole("article")).toBeVisible();
  let release!: () => void;
  fixture.state.holdPageTwo = new Promise<void>(resolve => { release = resolve; });
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect.poll(() => fixture.calls.at(-1)?.get("page")).toBe("2");
  await page.getByRole("button", { name: "Đánh giá đã viết", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Nhận xét tôi đã viết");
  release();
  await expect(page.getByRole("article")).not.toContainText("Nhận xét tôi nhận được");
  expect(fixture.errors).toEqual([]);
});

test("load failure offers retry and empty reviews have a distinct state", async ({ page }) => {
  const fixture = await setup(page, { path: "/account/profile" });
  fixture.state.fail = true;
  await page.getByRole("link", { name: "Đánh giá", exact: true }).click();
  await expect(page.getByRole("alert").first()).toContainText("Mock load failure");
  fixture.state.fail = false;
  fixture.state.empty = true;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByText("Bạn chưa nhận được đánh giá nào", { exact: true })).toBeVisible();
  const summary = page.getByRole("region", { name: "Thống kê đánh giá", exact: true });
  await expect(summary).toContainText("0 đánh giá");
  await expect(summary).toContainText("—");
  await page.getByRole("button", { name: "Đánh giá đã viết", exact: true }).click();
  await expect(page.getByText("Bạn chưa viết đánh giá nào", { exact: true })).toBeVisible();
  expect(fixture.errors).toEqual([]);
});

test("mobile English reviews fit the screen and retain translated controls", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const fixture = await setup(page, { language: "en", role: "Customer" });
  await expect(page.getByRole("heading", { name: "My reviews", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toBeVisible();
  await expect(page.getByRole("button", { name: "Received reviews", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Written reviews", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("You reviewed");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("mobile-reviews.png"), fullPage: true });
  expect(fixture.errors).toEqual([]);
});

test("account overview links directly to the review section", async ({ page }) => {
  const fixture = await setup(page, { path: "/account" });
  await page.getByRole("link", { name: "Đánh giá của tôi Xem đánh giá đã viết và nhận được" }).click();
  await expect(page.getByRole("heading", { name: "Đánh giá của tôi", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toBeVisible();
  expect(fixture.errors).toEqual([]);
});

test("both review directions filter by my owner or customer role and reset pagination", async ({ page }) => {
  const fixture = await setup(page);
  await expect(page.getByRole("article")).toContainText("Nhận xét tôi nhận được (Owner)");
  expect(fixture.calls.at(-1)?.get("role")).toBe("owner");
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("BK-UI-PAGE-2");
  const roles = page.getByRole("group", { name: "Vai trò của tôi trong chuyến đi", exact: true });
  await roles.getByRole("button", { name: "Với vai trò khách hàng", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Nhận xét tôi nhận được (Customer)");
  expect(fixture.calls.at(-1)?.get("role")).toBe("customer");
  expect(fixture.calls.at(-1)?.get("page")).toBe("1");
  await page.getByRole("button", { name: "Đánh giá đã viết", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Nhận xét tôi đã viết (Customer)");
  await roles.getByRole("button", { name: "Với vai trò chủ xe", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Nhận xét tôi đã viết (Owner)");
  expect(fixture.calls.at(-1)?.get("role")).toBe("owner");
  expect(fixture.calls.at(-1)?.get("direction")).toBe("written");
  expect(fixture.errors).toEqual([]);
});

test("review summary uses all scoped reviews and updates for both directions and roles", async ({ page }, info) => {
  const fixture = await setup(page);
  const summary = page.getByRole("region", { name: "Thống kê đánh giá", exact: true });
  await expect(summary.getByText("4.7", { exact: true })).toBeVisible();
  await expect(summary.getByText("6 đánh giá", { exact: true })).toBeVisible();
  await expect(summary.getByText("5 sao", { exact: true }).locator("..")).toContainText("4");
  await expect(summary.getByText("4 sao", { exact: true }).locator("..")).toContainText("2");
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("BK-UI-PAGE-2");
  await expect(summary.getByText("4.7", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lọc theo số sao", exact: true }).click();
  await page.getByRole("option", { name: "5 sao", exact: true }).click();
  await expect.poll(() => fixture.calls.at(-1)?.get("rating")).toBe("5");
  await expect(summary.getByText("6 đánh giá", { exact: true })).toBeVisible();
  await expect(summary.getByText("4.7", { exact: true })).toBeVisible();

  const roles = page.getByRole("group", { name: "Vai trò của tôi trong chuyến đi", exact: true });
  await roles.getByRole("button", { name: "Với vai trò khách hàng", exact: true }).click();
  await expect(summary.getByText("4.3", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đánh giá đã viết", exact: true }).click();
  await expect(summary.getByText("4.2", { exact: true })).toBeVisible();
  await roles.getByRole("button", { name: "Với vai trò chủ xe", exact: true }).click();
  await expect(summary.getByText("3.8", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("desktop-review-summary.png"), fullPage: true });
  expect(fixture.errors).toEqual([]);
});

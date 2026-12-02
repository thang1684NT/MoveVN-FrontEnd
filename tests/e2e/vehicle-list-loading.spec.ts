import { expect, test, type Page } from "@playwright/test";

const vehicleUrl = "/vehicle?province=H%E1%BB%93%20Ch%C3%AD%20Minh&startDate=2026-12-15T09%3A00&endDate=2026-12-17T09%3A00";

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

async function setup(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-01T02:00:00Z"));
  await page.addInitScript(() => { localStorage.setItem("movevn-lang", "vi"); });
  const state = { fail: false, empty: false, aiFail: false, aiQueries: [] as string[], requests: [] as string[], holds: new Map<string, ReturnType<typeof deferred>>() };
  page.on("close", () => { for (const hold of state.holds.values()) hold.release(); });
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    let data: unknown = [];
    if (url.pathname === "/api/catalog/areas") data = [{ id: 1, province: "Hồ Chí Minh", district: "Quận 1" }];
    if (url.pathname === "/api/public/vehicles") {
      const sort = url.searchParams.get("sortBy") ?? "";
      state.requests.push(sort);
      await state.holds.get(sort)?.promise;
      if (state.fail) {
        await route.fulfill({ status: 503, json: { success: false, message: "Unavailable" } }).catch(() => {});
        return;
      }
      data = {
        items: state.empty ? [] : [{ id: 901, brandName: "Honda", modelName: sort === "price_asc" ? "Giá tăng" : sort === "price_desc" ? "Giá giảm" : "Ban đầu", vehicleType: "Motorbike", year: 2026, areaName: "Hồ Chí Minh - Quận 1", pricePerDay: 150000, averageRating: 0, reviewCount: 0, createdAt: "2026-11-01T00:00:00Z" }],
        totalCount: state.empty ? 0 : 1, totalPages: state.empty ? 0 : 1, page: 1, pageSize: 20,
      };
    }
    if (url.pathname === "/api/public/vehicles/ai-filter-search") {
      state.aiQueries.push(route.request().postDataJSON().query);
      if (state.aiFail) {
        await route.fulfill({ status: 503, json: { success: false } });
        return;
      }
      data = { appliedFilters: {}, aiMatched: true, semanticQuery: "xe máy", result: { items: [{ id: 902, brandName: "Honda", modelName: "AI Vision", vehicleType: "Motorbike", year: 2026, pricePerDay: 150000, averageRating: 0, reviewCount: 0, createdAt: "2026-11-01T00:00:00Z" }], totalCount: 1, totalPages: 1, page: 1, pageSize: 20 } };
    }
    await route.fulfill({ json: { success: true, data } }).catch(() => {});
  });
  return state;
}

test("initial loading uses one illustration; refreshing preserves and locks previous results", async ({ page }) => {
  const state = await setup(page);
  const initial = deferred();
  state.holds.set("", initial);
  await page.goto(vehicleUrl);
  await expect(page.getByRole("status", { name: "Hành trình sắp bắt đầu...", exact: true })).toBeVisible();
  await expect(page.getByRole("status", { name: "Đang cập nhật kết quả...", exact: true })).toHaveCount(0);
  initial.release();
  await expect(page.getByRole("article")).toContainText("Ban đầu");

  const refresh = deferred();
  state.holds.set("price_asc", refresh);
  await page.locator("main select").selectOption("price_asc");
  await expect(page.getByRole("status", { name: "Đang cập nhật kết quả...", exact: true })).toBeVisible();
  await expect(page.locator("article")).toContainText("Ban đầu");
  await expect(page.locator("article").locator("..")).toHaveAttribute("inert", "");
  await expect(page.locator(".scooter-loading")).toHaveCount(0);
  await expect(page.locator(".loading-spinner--inline svg")).toHaveCount(0);
  refresh.release();
  await expect(page.getByRole("article")).toContainText("Giá tăng");
  await expect(page.getByRole("article").locator("..")).not.toHaveAttribute("inert");
});

test("failed initial requests show an error instead of empty results and can be retried", async ({ page }) => {
  const state = await setup(page);
  state.fail = true;
  await page.goto(vehicleUrl);
  await expect(page.getByRole("alert")).toContainText("Không tải được danh sách xe");
  await expect(page.getByText("Chưa có xe phù hợp", { exact: true })).toHaveCount(0);
  state.fail = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Ban đầu");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("empty successful responses stay distinct from failed refreshes", async ({ page }) => {
  const state = await setup(page);
  state.empty = true;
  await page.goto(vehicleUrl);
  await expect(page.getByText("Chưa có xe phù hợp", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  state.fail = true;
  await page.locator("main select").selectOption("price_asc");
  await expect(page.getByRole("alert")).toContainText("Không tải được danh sách xe");
  await expect(page.getByText("Chưa có xe phù hợp", { exact: true })).toHaveCount(0);
  state.fail = false;
  state.empty = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Giá tăng");
});

test("a cancelled older request cannot overwrite newer filter results or show an error", async ({ page }) => {
  const state = await setup(page);
  await page.goto(vehicleUrl);
  await expect(page.getByRole("article")).toContainText("Ban đầu");
  const older = deferred();
  state.holds.set("price_asc", older);
  await page.locator("main select").selectOption("price_asc");
  await expect.poll(() => state.requests.includes("price_asc")).toBe(true);
  await page.locator("main select").selectOption("price_desc");
  await expect(page.getByRole("article")).toContainText("Giá giảm");
  older.release();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("article")).toContainText("Giá giảm");
});

test("retrying failed AI search repeats the failed query rather than an edited draft", async ({ page }) => {
  const state = await setup(page);
  await page.goto(vehicleUrl);
  await expect(page.getByRole("article")).toContainText("Ban đầu");
  const aiInput = page.locator('input[type="search"]:visible').first();
  state.aiFail = true;
  await aiInput.fill("xe máy Honda");
  await aiInput.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Không tải được danh sách xe");
  await expect(page.getByText("Chưa có xe phù hợp", { exact: true })).toHaveCount(0);
  await aiInput.fill("nội dung đang soạn");
  state.aiFail = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("AI Vision");
  expect(state.aiQueries).toEqual(["xe máy Honda", "xe máy Honda"]);
});

test("clearing failed AI search restores standard results without a lingering error", async ({ page }) => {
  const state = await setup(page);
  await page.goto(vehicleUrl);
  await expect(page.getByRole("article")).toContainText("Ban đầu");
  state.aiFail = true;
  const aiInput = page.locator('input[type="search"]:visible').first();
  await aiInput.fill("xe máy Honda");
  await aiInput.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Xóa tìm kiếm AI", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("Ban đầu");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(aiInput).toHaveValue("");
  expect(state.aiQueries).toHaveLength(1);
});

import { expect, test, type Page } from "@playwright/test";

const url = "/vehicle?view=map&province=H%E1%BB%93%20Ch%C3%AD%20Minh&startDate=2026-12-15T09%3A00&endDate=2026-12-17T09%3A00";
function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

async function setup(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-01T02:00:00Z"));
  await page.addInitScript(() => { localStorage.setItem("movevn-lang", "vi"); });
  const state = { fail: false, hold: null as ReturnType<typeof deferred> | null, requests: [] as string[] };
  const holds: ReturnType<typeof deferred>[] = [];
  page.on("close", () => { for (const hold of holds) hold.release(); });
  await page.route("**/*basemaps.cartocdn.com/**", route => route.abort());
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const requestUrl = new URL(route.request().url());
    let data: unknown = [];
    if (requestUrl.pathname === "/api/catalog/areas") data = [{ id: 1, province: "Hồ Chí Minh", district: "Quận 1" }];
    if (requestUrl.pathname === "/api/public/vehicles" || requestUrl.pathname === "/api/public/vehicles/map") {
      const sort = requestUrl.searchParams.get("sortBy") ?? "";
      if (requestUrl.pathname.endsWith("/map")) {
        state.requests.push(sort);
        const hold = state.hold;
        if (hold) { holds.push(hold); await hold.promise; }
        if (state.fail) { await route.fulfill({ status: 503, json: { success: false } }).catch(() => {}); return; }
      }
      data = { items: [{ id: 901, brandName: "Honda", modelName: sort === "price_asc" ? "Xe giá tăng" : sort === "price_desc" ? "Xe giá giảm" : "Xe ban đầu", vehicleType: "Motorbike", year: 2026, latitude: 16.07, longitude: 108.2, pricePerDay: 150000, averageRating: 0, reviewCount: 0, createdAt: "2026-11-01T00:00:00Z" }], totalCount: 1, page: 1, pageSize: 300, totalPages: 1 };
    }
    await route.fulfill({ json: { status: true, success: true, data } }).catch(() => {});
  });
  return state;
}

test("the vehicle rail beside the map shows the scooter on its own initial data request", async ({ page }, info) => {
  const state = await setup(page);
  state.hold = deferred();
  await page.goto(url);
  const rail = page.getByRole("complementary", { name: "Xe trên bản đồ", exact: true });
  await expect(rail.getByRole("status", { name: "Hành trình sắp bắt đầu...", exact: true })).toBeVisible();
  await expect(rail.getByText("Chưa có xe phù hợp có vị trí trên bản đồ.", { exact: true })).toHaveCount(0);
  await rail.screenshot({ path: info.outputPath("map-rail-loading.png") });
  state.hold.release();
  await expect(rail.getByText("Honda Xe ban đầu", { exact: true })).toBeVisible();
  await expect(rail.locator(".scooter-loading")).toHaveCount(0);

  state.hold = deferred();
  await page.locator("main select").selectOption("price_asc");
  await expect(rail.getByRole("status", { name: "Đang cập nhật kết quả...", exact: true })).toBeVisible();
  await expect(rail.getByText("Honda Xe ban đầu", { exact: true })).toBeVisible();
  await expect(rail.locator("[inert]")).toHaveCount(1);
  await expect(rail.locator(".scooter-loading")).toHaveCount(0);
  state.hold.release();
  await expect(rail.getByText("Honda Xe giá tăng", { exact: true })).toBeVisible();
  await expect(rail.locator("[inert]")).toHaveCount(0);
});

test("map vehicle failures have a retry action instead of a false empty state", async ({ page }) => {
  const state = await setup(page);
  state.fail = true;
  await page.goto(url);
  await expect(page.getByRole("alert")).toContainText("Không tải được xe trên bản đồ");
  const rail = page.getByRole("complementary", { name: "Xe trên bản đồ", exact: true });
  await expect(rail.getByText("Chưa có xe phù hợp có vị trí trên bản đồ.", { exact: true })).toHaveCount(0);
  state.fail = false;
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(rail.getByText("Honda Xe ban đầu", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("older map results cannot replace a newer filter result", async ({ page }) => {
  const state = await setup(page);
  await page.goto(url);
  const rail = page.getByRole("complementary", { name: "Xe trên bản đồ", exact: true });
  await expect(rail.getByText("Honda Xe ban đầu", { exact: true })).toBeVisible();
  const older = deferred();
  state.hold = older;
  await page.locator("main select").selectOption("price_asc");
  await expect.poll(() => state.requests.includes("price_asc")).toBe(true);
  state.hold = null;
  await page.locator("main select").selectOption("price_desc");
  await expect(rail.getByText("Honda Xe giá giảm", { exact: true })).toBeVisible();
  older.release();
  await expect(rail.getByText("Honda Xe giá giảm", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

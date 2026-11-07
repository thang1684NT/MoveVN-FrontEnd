import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, count: number) {
  await page.addInitScript(() => {
    localStorage.setItem("movevn-lang", "en");
    localStorage.setItem("movevn_active_role", "Customer");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-favorites-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 10, fullName: "Test customer", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
    }));
  });
  const state = { ids: Array.from({ length: count }, (_, i) => i + 1), pages: [] as number[], failDelete: false };
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    let data: unknown = { items: [], totalCount: 0, unreadCount: 0 };
    if (url.pathname === "/api/customer/favorite-vehicles/ids") data = state.ids;
    else if (url.pathname === "/api/customer/favorite-vehicles") {
      const current = Number(url.searchParams.get("page"));
      const size = Number(url.searchParams.get("pageSize"));
      state.pages.push(current);
      data = { page: current, pageSize: size, totalCount: state.ids.length,
        items: state.ids.slice((current - 1) * size, current * size).map(id => ({
          id, brandName: "Honda", modelName: `Vehicle-${id}`, variantName: null, vehicleType: "Car", year: 2026,
          licensePlate: `TEST-${id}`, status: "Approved", featuredImage: null, areaName: "Da Nang",
          pricePerDay: 100000, depositPercent: 20, securityRequiresDeposit: false, securityDepositAmount: 0,
          averageRating: 0, reviewCount: 0, totalDynamicPrice: null, rentalDays: null, averageDailyPrice: null,
          distanceKm: null, pricingMode: "Fixed", createdAt: "2026-11-07T00:00:00Z",
        })) };
    } else if (request.method() === "DELETE" && url.pathname.startsWith("/api/customer/favorite-vehicles/")) {
      if (state.failDelete) {
        await route.fulfill({ status: 503, json: { success: false, message: "Temporary failure" } });
        return;
      }
      state.ids = state.ids.filter(id => id !== Number(url.pathname.split("/").at(-1)));
    }
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto("/customer/favorites");
  return state;
}

test("favorites after the first fifty can be reached", async ({ page }) => {
  const state = await setup(page, 51);
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.getByRole("navigation").filter({ has: page.getByRole("button", { name: "5", exact: true }) })
    .getByRole("button", { name: "5", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("article").last()).toContainText("Vehicle-51");
  expect(state.pages).toContain(5);
});

test("removing the only item on the last page returns to the previous page", async ({ page }) => {
  const state = await setup(page, 13);
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("article").getByRole("button", { name: /Remove .* from favorites/ }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByRole("article").last()).toContainText("Vehicle-12");
  expect(state.ids).toHaveLength(12);
  await expect(page.locator("button[aria-current=page]")).toHaveCount(0);
});

test("failed removal preserves the vehicle and shows a recoverable error", async ({ page }) => {
  const state = await setup(page, 1);
  state.failDelete = true;
  await page.getByRole("article").getByRole("button", { name: /Remove .* from favorites/ }).click();
  await expect(page.getByRole("alert")).toContainText("Temporary failure");
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(state.ids).toEqual([1]);
});

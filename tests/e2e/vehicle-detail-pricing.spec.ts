import { test, expect, type Page, type Route } from "@playwright/test";

// Regression: the vehicle detail page used to keep its own long-rental tier
// table (3 days only) instead of the shared bookingPricing helper used by
// checkout. At 4 days the "Giảm giá (5%)" row disappeared, so the page showed
// 4.000.000đ while checkout charged 3.800.000đ and the voucher discount (which
// the backend prices on the post-tier amount) no longer added up.
//
// Network is mocked, like the rest of tests/e2e: this verifies the React UI and
// the amount the UI sends to /api/promotions/validate. It does not replace a
// live backend/DB run.
const vehicleId = 42;
const pricePerDay = 1_000_000;

const customerSession = {
  token: { accessToken: "test-only", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
  user: { userId: 7, fullName: "Test Customer", email: "customer@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
};

const vehicle = {
  id: vehicleId,
  ownerId: 3,
  ownerName: "Test Owner",
  brandId: 1,
  brandName: "Test",
  modelId: 1,
  modelName: "Pricing Car",
  variantId: null,
  variantName: null,
  vehicleType: "Car",
  year: 2024,
  licensePlate: "QA-TEST-42",
  odometerKm: 1000,
  description: null,
  address: "1 Test Street",
  areaId: null,
  latitude: 10.7769,
  longitude: 106.7009,
  deliveryFreeRadiusKm: 5,
  deliveryFeePerKm: 10000,
  deliveryMaxRadiusKm: 50,
  areaName: null,
  pricingRegionId: null,
  pricingRegionCode: null,
  pricePerDay,
  depositPercent: 20,
  securityRequiresDeposit: false,
  securityDepositAmount: 0,
  pricingMode: "Fixed",
  fixedPricePerDay: pricePerDay,
  autoMinPrice: null,
  autoMaxPrice: null,
  currentPricePerDay: null,
  suggestedBasePrice: null,
  suggestedMinPrice: null,
  suggestedMaxPrice: null,
  status: "Available",
  rejectionReason: null,
  platformFeeType: "Percent",
  platformFeeValue: 10,
  platformFeeMinFee: 0,
  platformFeeMaxFee: null,
  featuredImage: null,
  images: [],
  features: [],
  surchargePolicies: [],
  documents: [],
  busyPeriods: [],
  createdAt: "2026-01-01T00:00:00Z",
};

function json(route: Route, data: unknown) {
  return route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: true, data }) });
}

// Evidence for manual QA runs: QA_ARTIFACTS_DIR=... pnpm exec playwright test ...
async function capture(page: Page, name: string) {
  const dir = process.env.QA_ARTIFACTS_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

function rentalDays(start: string, end: string) {
  return Math.ceil((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000);
}

async function mockApi(page: Page, promoBodies: Array<{ totalAmount: number; startDate?: string; endDate?: string }>) {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (/^\/api\/public\/vehicles\/\d+$/.test(path) && request.method() === "GET") {
      return json(route, vehicle);
    }
    if (path.endsWith("/images")) return json(route, []);
    if (path.endsWith("/availability")) return json(route, { vehicleId, busyPeriods: [] });
    if (path.endsWith("/pricing-quote") && request.method() === "POST") {
      const body = request.postDataJSON() as { startDateTime: string; endDateTime: string };
      const days = rentalDays(body.startDateTime, body.endDateTime);
      return json(route, {
        quoteId: `quote-${days}`,
        vehicleId,
        startDateTime: body.startDateTime,
        endDateTime: body.endDateTime,
        dailyPrices: [],
        totalDynamicPrice: pricePerDay * days,
        rentalDays: days,
        averageDailyPrice: pricePerDay,
        expiresAt: "2099-01-01T00:00:00Z",
      });
    }
    if (path.startsWith("/api/reviews/vehicle/")) return json(route, []);
    if (path === "/api/config/public") {
      return json(route, { deliveryFreeRadiusKm: 5, deliveryFeePerKm: 10000, deliveryMaxRadiusKm: 50 });
    }
    if (path === "/api/promotions/validate" && request.method() === "POST") {
      const body = request.postDataJSON() as { totalAmount: number; startDate?: string; endDate?: string };
      promoBodies.push(body);
      // Mirrors PromotionDiscountCalculator.Calculate for a 50% SYSTEM voucher:
      // the order amount is the post-tier rental value sent by the client.
      return json(route, {
        success: true,
        code: "TEST50",
        discountAmount: Math.round(body.totalAmount * 50 / 100),
        rentalAmount: body.totalAmount,
        pricedByServer: true,
      });
    }
    return json(route, null);
  });
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-03-10T02:00:00Z") });
  await page.addInitScript((session) => localStorage.setItem("movevn_auth_session", JSON.stringify(session)), customerSession);
});

test("4-day rental keeps the 5% tier discount and the voucher adds up on the detail page", async ({ page }) => {
  const promoBodies: Array<{ totalAmount: number }> = [];
  await mockApi(page, promoBodies);

  await page.goto(`/vehicle/${vehicleId}`);
  await expect(page.getByRole("heading", { name: "Test Pricing Car" })).toBeVisible();

  // 3 days (2026-03-11 -> 2026-03-14): 3.000.000đ base, 5% = 150.000đ.
  await page.getByRole("button", { name: "11", exact: true }).click();
  await page.getByRole("button", { name: "14", exact: true }).click();
  await expect(page.getByText("3 ngày", { exact: true })).toBeVisible();
  await expect(page.getByText("Giảm giá (5%)")).toBeVisible();
  await expect(page.getByText("-150.000đ")).toBeVisible();
  await expect(page.getByText("2.850.000đ", { exact: true })).toBeVisible();
  await expect(page.getByText("570.000đ", { exact: true })).toBeVisible();

  // 4 days (2026-03-12 -> 2026-03-16): the tier must still be 5%.
  await page.getByRole("button", { name: "12", exact: true }).click();
  await page.getByRole("button", { name: "16", exact: true }).click();
  await expect(page.getByText("4 ngày", { exact: true })).toBeVisible();
  await expect(page.getByText("Giảm giá (5%)")).toBeVisible();
  await expect(page.getByText("-200.000đ")).toBeVisible();
  await expect(page.getByText("3.800.000đ", { exact: true })).toBeVisible();
  await expect(page.getByText("760.000đ", { exact: true })).toBeVisible();
  // Address/coords are mandatory: submit stays disabled until the customer picks one.
  await expect(page.getByRole("button", { name: /Hoàn tất đặt xe/ })).toBeDisabled();
  await capture(page, "detail-4-days-before-voucher");

  // Voucher is validated against the discounted rental amount, not the raw base.
  await page.getByPlaceholder("Nhập mã...").fill("TEST50");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByText("TEST50", { exact: true }).first()).toBeVisible();

  expect(promoBodies).toHaveLength(1);
  expect(promoBodies[0].totalAmount).toBe(3_800_000);

  // 3.800.000 - 1.900.000 = 1.900.000, deposit 20% = 380.000.
  await expect(page.getByText("-1.900.000đ").first()).toBeVisible();
  await expect(page.getByText("1.900.000đ", { exact: true })).toHaveCount(1); // total after voucher
  await expect(page.getByText("380.000đ", { exact: true })).toBeVisible();
  await capture(page, "detail-4-days-with-voucher");

  // Changing the window drops the stale voucher preview instead of keeping it.
  await page.getByRole("button", { name: "13", exact: true }).click();
  await page.getByRole("button", { name: "16", exact: true }).click();
  await expect(page.getByText("-1.900.000đ")).toHaveCount(0);
  await expect(page.getByText("2.850.000đ", { exact: true })).toBeVisible();
});

test("checkout shows the same 4-day total, tier discount and deposit as the detail page", async ({ page }) => {
  const promoBodies: Array<{ totalAmount: number }> = [];
  await mockApi(page, promoBodies);

  await page.goto(`/customer/bookings/new?vehicleId=${vehicleId}&startDate=2026-03-12T08:00&endDate=2026-03-16T08:00`);

  await expect(page.getByText("Dự kiến chi phí")).toBeVisible();
  await expect(page.getByText("Giảm giá (5%)")).toBeVisible();
  await expect(page.getByText("-200.000đ")).toBeVisible();
  await expect(page.getByText("4.000.000đ", { exact: true })).toBeVisible();
  await expect(page.getByText("3.800.000đ", { exact: true })).toBeVisible();
  await expect(page.getByText("760.000đ", { exact: true })).toBeVisible();
  await capture(page, "checkout-4-days");
});

test("ineligible or failing vouchers show an error and never leave a stale discount", async ({ page }) => {
  await mockApi(page, []);
  let reply: { status: number; body: unknown } = {
    status: 200,
    body: { status: true, data: { success: true, code: "TEST50", discountAmount: 1_425_000, rentalAmount: 2_850_000 } },
  };
  await page.route("**/api/promotions/validate", (route) =>
    route.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) }));

  await page.goto(`/vehicle/${vehicleId}`);
  await page.getByRole("button", { name: "11", exact: true }).click();
  await page.getByRole("button", { name: "14", exact: true }).click();
  await expect(page.getByText("2.850.000đ", { exact: true })).toBeVisible();

  // A valid voucher first, so the rejection below has something stale to clear.
  await page.getByPlaceholder("Nhập mã...").fill("TEST50");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByText("-1.425.000đ").first()).toBeVisible();

  const cases = [
    { status: 200, body: { status: false, data: { success: false, message: "Mã khuyến mãi đã hết hạn." } }, expected: "Mã khuyến mãi đã hết hạn." },
    { status: 200, body: { status: false, data: { success: false, message: "Mã chưa được duyệt." } }, expected: "Mã chưa được duyệt." },
    { status: 200, body: { status: false, data: { success: false, message: "Mã này đã hết lượt sử dụng." } }, expected: "Mã này đã hết lượt sử dụng." },
    { status: 500, body: { status: false, message: "Không thể kiểm tra mã." }, expected: "Không thể kiểm tra mã." },
  ];

  for (const c of cases) {
    reply = { status: c.status, body: c.body };
    await page.getByPlaceholder("Nhập mã...").fill("BADCODE");
    await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
    await expect(page.getByText(c.expected, { exact: true })).toBeVisible();
    // The previous 50% preview must not survive a rejected voucher.
    await expect(page.getByText("-1.425.000đ")).toHaveCount(0);
    await expect(page.getByText("2.850.000đ", { exact: true })).toBeVisible();
  }
});

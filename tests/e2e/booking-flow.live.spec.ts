import { test, expect, type Page } from "@playwright/test";

// LIVE end-to-end: real React UI -> real backend on :5171 -> real PostgreSQL QA DB.
//
// The only stubbed dependency is the third-party Goong geocoder (no real API key is
// allowed in QA), intercepted at the backend-proxy route `/api/locations/goong/*`.
// Auth, vehicle detail, availability, dynamic pricing, promotion validation, voucher
// claim, booking creation and cancellation all hit the real API.
//
// Fixture: vehicle 9001 (QA Brand QA Model, 800.000/day, area configured),
// promotion QAOWNER5 (5%, cap 50.000, owner-borne).
//
// Run:
//   $env:QA_CUSTOMER_EMAIL / $env:QA_CUSTOMER_PASSWORD
//   npx playwright test --config playwright.live.config.ts booking-flow.live

const API = process.env.QA_API_BASE ?? "http://127.0.0.1:5171";
const EMAIL = process.env.QA_CUSTOMER_EMAIL ?? "qa.customer.a@movevn.test";
const PASSWORD = process.env.QA_CUSTOMER_PASSWORD ?? "";
const VEHICLE_ID = 9001;

// Unique future window so repeated runs never collide with earlier bookings.
const START = process.env.QA_START ?? "2027-03-10T09:00";
const END = process.env.QA_END ?? "2027-03-12T09:00";

const PICKUP = "QA Pickup, Ha Noi";
const PICKUP_LAT = 21.0278;
const PICKUP_LNG = 105.8342;

async function stubGeocoder(page: Page) {
  await page.route("**/api/locations/goong/autocomplete**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: true,
        code: "200",
        message: "Success.",
        data: {
          predictions: [
            {
              description: PICKUP,
              placeId: "qa-place-9001",
              structuredFormatting: { mainText: "QA Pickup", secondaryText: "Ha Noi" },
              compound: { commune: null, province: "Ha Noi" },
            },
          ],
        },
      }),
    }),
  );

  await page.route("**/api/locations/goong/detail**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: true,
        code: "200",
        message: "Success.",
        data: {
          placeId: "qa-place-9001",
          formattedAddress: PICKUP,
          name: "QA Pickup",
          latitude: PICKUP_LAT,
          longitude: PICKUP_LNG,
        },
      }),
    }),
  );
}

async function readAccessToken(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("movevn_auth_session");
    if (!raw) return null;
    return JSON.parse(raw)?.token?.accessToken ?? null;
  });
}

test("customer books vehicle 9001 through the real UI and cancels it", async ({ page }) => {
  test.skip(!PASSWORD, "QA_CUSTOMER_PASSWORD is required");

  await stubGeocoder(page);

  // --- real login ---
  await page.goto("/login");
  await page.getByPlaceholder("Nhập email của bạn").fill(EMAIL);
  await page.getByPlaceholder("Nhập mật khẩu").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });

  // --- vehicle detail with a server-validated rental window ---
  await page.goto(`/vehicle/${VEHICLE_ID}?startDate=${START}&endDate=${END}`);
  await expect(page.getByRole("heading", { name: "QA Brand QA Model" })).toBeVisible();

  // Availability calendar loaded and the booking form is rendered.
  await expect(page.getByRole("button", { name: /Hoàn tất đặt xe/ })).toBeVisible();

  // --- pickup address through the (stubbed) geocoder, real delivery pricing ---
  const pickup = page.getByPlaceholder("Nhập địa chỉ nhận xe");
  await pickup.fill("QA Pickup");
  await page.getByRole("button", { name: /QA Pickup/ }).click();
  await expect(page.getByText(/Miễn phí giao xe/)).toBeVisible();

  // --- server-side voucher validation ---
  await page.getByPlaceholder("Nhập mã...").fill("QAOWNER5");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText("-50.000đ").first()).toBeVisible();
  await expect(page.getByText("1.550.000đ").first()).toBeVisible();
  await page.screenshot({ path: "D:/MOVE_VN3repo1/artifacts/qa-2026-10-29/e2e/01-voucher-applied.png", fullPage: true });

  // --- create booking ---
  const createResponse = page.waitForResponse(
    (res) => res.url().endsWith("/api/bookings") && res.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Hoàn tất đặt xe/ }).click();
  const created = await createResponse;
  expect(created.status(), `booking create failed: ${await created.text()}`).toBeLessThan(300);
  const createdBody = await created.json();
  const bookingId: number = createdBody.data.id;

  await page.waitForURL(new RegExp(`/booking/${bookingId}$`), { timeout: 30_000 });

  // --- backend truth (not just the UI) ---
  const token = await readAccessToken(page);
  expect(token, "missing access token in localStorage").toBeTruthy();

  const detail = await page.request.get(`${API}/api/bookings/${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(detail.ok(), `booking detail failed: ${detail.status()} ${await detail.text()}`).toBeTruthy();
  const booking = (await detail.json()).data;

  expect(booking.vehicleId).toBe(VEHICLE_ID);
  expect(booking.promotionCode).toBe("QAOWNER5");
  expect(booking.promotionDiscount).toBe(50_000);
  expect(booking.totalAmount).toBe(1_550_000);
  expect(booking.depositAmount).toBe(310_000);
  expect(booking.status).toBe("Pending");

  // The UI renders the same amounts it got from the backend.
  await expect(page.getByText("1.550.000đ").first()).toBeVisible();
  await page.screenshot({ path: "D:/MOVE_VN3repo1/artifacts/qa-2026-10-29/e2e/02-booking-created.png", fullPage: true });

  // --- cancel through the UI, verify persisted status ---
  await page.getByRole("button", { name: /Hủy booking/ }).click();
  await page.getByPlaceholder("Nhập lý do để chủ xe biết...").fill("QA automated cancellation");
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByText("Đã hủy booking").first()).toBeVisible({ timeout: 30_000 });

  const after = await page.request.get(`${API}/api/bookings/${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const cancelled = (await after.json()).data;
  expect(cancelled.status).toBe("Cancelled");
  expect(cancelled.cancelReason).toContain("QA automated cancellation");
  await page.screenshot({ path: "D:/MOVE_VN3repo1/artifacts/qa-2026-10-29/e2e/03-booking-cancelled.png", fullPage: true });
});

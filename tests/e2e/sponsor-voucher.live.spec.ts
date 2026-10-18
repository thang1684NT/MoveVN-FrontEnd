import { test, expect, request as apiRequest, type APIRequestContext, type Page } from "@playwright/test";

// LIVE end-to-end coverage for voucher sponsorship: real React UI + real backend
// (http://localhost:5171, reached through the Vite /api proxy) + real PostgreSQL
// test DB. No route mocking.
// Run with: npx playwright test --config playwright.live.config.ts sponsor-voucher.live
//
// Preconditions (see session notes):
//  - backend on :5171 with DB movevn_dev_sponsor_test (127.0.0.1:5433)
//  - frontend dev server on :5173
//  - seeded owner/customer/admin users + OWNER200 / SYS200 / SHARE200 promos

const ADMIN = { email: "Admin@movevn.com", password: "Admin@123" };
const CUSTOMER = { email: "customer@movevn.test", password: "Test@12345" };
const FLAG = "sponsor_obligation_recording_enabled";
const VEHICLE_ID = 10;
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:5173";

let admin: { ctx: APIRequestContext; token: string; session: unknown };
let customer: { ctx: APIRequestContext; token: string };

async function loginCtx(email: string, password: string) {
  const ctx = await apiRequest.newContext({ baseURL: BASE });
  const res = await ctx.post("/api/auth/login", { data: { email, password } });
  expect(res.ok(), `login failed for ${email}: ${res.status()} ${await res.text()}`).toBeTruthy();
  const session = (await res.json()).data as { token: { accessToken: string }; user: unknown };
  return { ctx, token: session.token.accessToken, session };
}

async function setFlag(value: "true" | "false") {
  const res = await admin.ctx.put("/api/admin/config", {
    headers: { Authorization: `Bearer ${admin.token}` },
    data: { items: [{ configKey: FLAG, configValue: value }] },
  });
  expect(res.ok(), `set flag failed: ${res.status()} ${await res.text()}`).toBeTruthy();
}

async function readFlag() {
  const res = await admin.ctx.get("/api/admin/config", { headers: { Authorization: `Bearer ${admin.token}` } });
  const data = (await res.json()).data as Array<{ configKey: string; configValue: string }>;
  return data.find((x) => x.configKey === FLAG)?.configValue;
}

/** Unique non-overlapping rental window so repeated runs never collide with prior bookings. */
function uniqueRange(extraDays = 0) {
  const offsetDays = (Math.floor(Date.now() / 1000) % 3000) + extraDays;
  const start = new Date(Date.UTC(2027, 0, 1) + offsetDays * 864e5);
  const end = new Date(start.getTime() + 2 * 864e5);
  const iso = (d: Date) => d.toISOString().slice(0, 10) + "T09:00:00";
  return { start: iso(start), end: iso(end) };
}

async function withSession(page: Page, session: unknown) {
  await page.addInitScript((s) => localStorage.setItem("movevn_auth_session", JSON.stringify(s)), session);
}

test.beforeAll(async () => {
  admin = await loginCtx(ADMIN.email, ADMIN.password);
  customer = await loginCtx(CUSTOMER.email, CUSTOMER.password);
});

test.afterAll(async () => {
  await admin.ctx.dispose();
  await customer.ctx.dispose();
});

test.describe("live voucher sponsorship", () => {
  test("A. admin sees the flag off by default and toggling it persists through the real backend", async ({ page }) => {
    await setFlag("false");

    await withSession(page, admin.session);
    await page.goto("/admin/system-config");
    await expect(page.getByText("Cấu hình hệ thống")).toBeVisible();

    const row = page.locator('div[id^="config-"]').filter({ hasText: FLAG });
    await expect(row).toBeVisible();
    const toggle = row.getByRole("button");
    await expect(toggle).toContainText("Đang tắt");

    await toggle.click();
    await expect(toggle).toContainText("Đang bật");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect.poll(readFlag).toBe("true");

    await toggle.click();
    await expect(toggle).toContainText("Đang tắt");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect.poll(readFlag).toBe("false");
  });

  test("B. owner voucher booking records an obligation and the admin statement shows 4 pillars with sponsor-paid not tracked", async ({ page }) => {
    await setFlag("true");
    const range = uniqueRange();

    const bookingRes = await customer.ctx.post("/api/bookings", {
      headers: { Authorization: `Bearer ${customer.token}` },
      data: {
        vehicleId: VEHICLE_ID,
        startDate: range.start,
        endDate: range.end,
        pickupAddress: "Ha Noi",
        pickupLatitude: 21.03,
        pickupLongitude: 105.85,
        promotionCode: "OWNER200",
      },
    });
    expect(bookingRes.ok(), `booking failed: ${bookingRes.status()} ${await bookingRes.text()}`).toBeTruthy();
    const booking = (await bookingRes.json()).data as { id: number; promotionCode: string; promotionDiscount: number };
    expect(booking.promotionCode).toBe("OWNER200");
    expect(booking.promotionDiscount).toBe(200000);

    const stmtRes = await admin.ctx.get(`/api/promotions/bookings/${booking.id}/sponsor-statement`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    expect(stmtRes.ok(), `statement failed: ${stmtRes.status()} ${await stmtRes.text()}`).toBeTruthy();
    const stmt = (await stmtRes.json()).data;
    expect(stmt.sponsorPaid).toBeNull();
    expect(stmt.sponsorPaidStatus).toBe("NotTracked");
    expect(stmt.attributedDiscount).toBe(200000);
    expect(stmt.obligations.length).toBeGreaterThanOrEqual(1);
    expect(stmt.obligations[0].status).toBe("Pending");

    await withSession(page, admin.session);
    await page.goto(`/admin/bookings/${booking.id}`);
    await expect(page.getByText("Đối soát tài trợ voucher")).toBeVisible();
    await expect(page.getByText("Chưa có dữ liệu thực chi (Not tracked).")).toBeVisible();
    await expect(page.getByText(/Chủ xe tài trợ/)).toBeVisible();
    await expect(page.getByText(/cam kết kế toán, không phải biên nhận tiền mặt/)).toBeVisible();
    await expect(page.getByText("Cọc đã xác minh qua cổng")).toBeVisible();
  });

  test("C. SYSTEM and SHARED vouchers are rejected at booking time", async () => {
    const range = uniqueRange(30);
    for (const code of ["SYS200", "SHARE200"]) {
      const res = await customer.ctx.post("/api/bookings", {
        headers: { Authorization: `Bearer ${customer.token}` },
        data: {
          vehicleId: VEHICLE_ID,
          startDate: range.start,
          endDate: range.end,
          pickupAddress: "Ha Noi",
          pickupLatitude: 21.03,
          pickupLongitude: 105.85,
          promotionCode: code,
        },
      });
      expect(res.status(), `${code} should be rejected`).toBe(400);
      expect(await res.text()).toContain("Owner");
    }

    const anon = await apiRequest.newContext({ baseURL: BASE });
    const noAuth = await anon.get("/api/promotions/bookings/1/sponsor-statement");
    expect(noAuth.status(), "statement requires auth").toBe(401);
    await anon.dispose();
  });
});

import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, mode: "deposit" | "extension" | "wallet", options: { expired?: boolean; noQr?: boolean; language?: string; networkError?: boolean; stalled?: boolean } = {}) {
  let status = "Pending", confirmed = false, checks = 0, reads = 0;
  const writes: string[] = [];
  await page.addInitScript(language => {
    localStorage.setItem("movevn-lang", language);
    localStorage.setItem("movevn_active_role", "Customer");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "qr-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 1, fullName: "QR Test", email: "qr@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
    }));
  }, options.language ?? "vi");
  await page.routeWebSocket("**/*", socket => socket.close());
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (route.request().method() === "POST" && path.startsWith("/api/payments/")) {
      writes.push(path);
      data = { checkoutUrl: options.noQr ? "" : "https://pay.payos.vn/web/test", qrCode: options.noQr ? "" : "000201010212-MOVEVN-TEST", orderCode: 12345, paymentLinkId: "test", amount: 100000, bin: "970422", accountNumber: "123456789", accountName: "MOVEVN TEST", expiredAt: Math.floor(Date.now() / 1000) + (options.expired ? -1 : 1800) };
    } else if (path === "/api/payments/check/12345") {
      checks++;
      if (options.stalled && !confirmed) return; // Leave the request unanswered to exercise the HTTP timeout.
      if (options.networkError && !confirmed) return route.fulfill({ status: 503, json: { status: false } });
      data = { orderCode: 12345, status, isConfirmed: confirmed, amount: 100000, amountPaid: confirmed ? 100000 : 0, message: "" };
    }
    else if (/^\/api\/bookings\/5[12]$/.test(path)) {
      reads++;
      data = { id: 51, bookingCode: "BK-QR", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City", startDate: new Date(Date.now() + 86400000).toISOString(), endDate: new Date(Date.now() + 172800000).toISOString(), paymentDueAt: new Date(Date.now() + 3600000).toISOString(), status: mode === "extension" || confirmed ? "DepositPaid" : "Approved", totalDays: 1, totalAmount: 500000, basePrice: 500000, platformFee: 50000, depositAmount: 100000, escrowAmount: confirmed ? 100000 : 0, escrowStatus: confirmed ? "Held" : "None", pickupAddress: "HCM", returnAddress: "HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] };
      if (path.endsWith("/52")) Object.assign(data!, { id: 52, bookingCode: "BK-QR-52" });
    } else if (path.endsWith("pending-topup")) data = mode === "extension" && !confirmed ? { bookingId: 51, amount: 100000, payerId: 1, dueAt: new Date(Date.now() + 3600000).toISOString() } : null;
    else if (path === "/api/wallets/my-wallet") { reads++; data = { id: 1, userId: 1, balance: confirmed ? 200000 : 100000, totalEarned: 0, totalSpent: 0 }; }
    else if (path === "/api/wallets/my-transactions") data = { items: [], totalCount: 0 };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto(mode === "wallet" ? "/account/wallet" : "/customer/bookings/51");
  if (mode === "wallet") {
    await page.getByRole("button", { name: options.language === "en" ? "Top up" : "Nạp tiền", exact: true }).click();
    await page.getByPlaceholder("VD: 500000").fill("100000");
    await page.getByRole("button", { name: "Tiếp tục thanh toán", exact: true }).click();
  } else await page.getByRole("button", { name: /PayOS/ }).click();
  return { setResult: (value: string, verified = false) => { status = value; confirmed = verified; }, checks: () => checks, reads: () => reads, writes };
}

for (const mode of ["deposit", "extension", "wallet"] as const) {
  test(`${mode}: stays in MoveVN, displays QR and refreshes only after backend confirmation`, async ({ page }) => {
    const state = await setup(page, mode);
    const dialog = page.getByRole("dialog", { name: /QR/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('svg[aria-label="Mã QR thanh toán PayOS"]')).toBeVisible();
    await expect(dialog.getByText("MOVEVN TEST", { exact: true })).toBeVisible();
    await expect.poll(state.checks).toBeGreaterThan(0);
    expect(page.url()).toContain(mode === "wallet" ? "/account/wallet" : "/customer/bookings/51");
    const reads = state.reads();
    state.setResult("Paid", false);
    await page.waitForTimeout(5200);
    await expect(dialog).toBeVisible();
    state.setResult("Paid", true);
    await expect(dialog).toHaveCount(0, { timeout: 10000 });
    await expect.poll(state.reads).toBeGreaterThan(reads);
    expect(state.writes).toEqual([mode === "wallet" ? "/api/payments/wallet/topup" : mode === "extension" ? "/api/payments/booking/51/topup-link" : "/api/payments/booking/51"]);
  });
}

test("expiry hides the QR but still reconciles a received payment", async ({ page }) => {
  const state = await setup(page, "deposit", { expired: true });
  const dialog = page.getByRole("dialog", { name: /QR/ });
  await expect(dialog.getByText(/Mã QR đã hết hạn/)).toBeVisible();
  await expect(dialog.locator('svg[aria-label="Mã QR thanh toán PayOS"]')).toHaveCount(0);
  state.setResult("Refunded");
  await expect(dialog).toHaveCount(0, { timeout: 10000 });
  await expect(page.getByText(/hoàn vào ví/)).toBeVisible();
});

test("missing QR waits for reconciliation; closing stops polling without cancelling payment", async ({ page }) => {
  const state = await setup(page, "deposit", { noQr: true });
  const dialog = page.getByRole("dialog", { name: /QR/ });
  await expect(dialog.getByText(/Chưa có mã QR mới/)).toBeVisible();
  await expect.poll(state.checks).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const before = state.checks();
  await page.waitForTimeout(5500);
  expect(state.checks()).toBe(before);
  expect(state.writes).toHaveLength(1);
});

test("QR dialog fits a small screen and terminal failure never reports success", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const state = await setup(page, "deposit");
  const dialog = page.getByRole("dialog", { name: /QR/ });
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await dialog.screenshot({ path: test.info().outputPath("payos-qr-small.png") });
  state.setResult("Cancelled");
  await expect(dialog.locator('svg[aria-label="Mã QR thanh toán PayOS"]')).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Kiểm tra trạng thái" })).toBeDisabled();
  await expect(page.getByText("Thanh toán đã được xác nhận.", { exact: true })).toHaveCount(0);
});

test("English QR payment recovers after a status request fails", async ({ page }) => {
  const state = await setup(page, "deposit", { language: "en", networkError: true });
  const dialog = page.getByRole("dialog", { name: "Pay deposit by QR", exact: true });
  await expect(dialog.locator('svg[aria-label="PayOS payment QR code"]')).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText(/Unable|Cannot|Could not/i);
  await expect(dialog.getByRole("button", { name: "Check payment status" })).toBeVisible();
  state.setResult("Paid", true);
  await expect(dialog).toHaveCount(0, { timeout: 10000 });
});

test("a stalled status request times out and polling recovers without creating a second payment", async ({ page }) => {
  test.setTimeout(45000);
  const state = await setup(page, "deposit", { stalled: true });
  const dialog = page.getByRole("dialog", { name: /QR/ });
  await expect(dialog.getByRole("status")).toContainText("Không thể kiểm tra trạng thái thanh toán.", { timeout: 20000 });
  await expect(dialog.getByRole("button", { name: "Kiểm tra trạng thái" })).toBeEnabled();
  state.setResult("Paid", true);
  await expect(dialog).toHaveCount(0, { timeout: 10000 });
  expect(state.writes).toHaveLength(1);
});

test("changing bookings dismisses the previous booking's payment dialog", async ({ page }) => {
  await setup(page, "deposit");
  await expect(page.getByRole("dialog", { name: /QR/ })).toBeVisible();
  // Simulate browser history navigation within the same React route instance.
  await page.evaluate(() => {
    window.history.pushState({}, "", "/customer/bookings/52");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page).toHaveURL(/\/bookings\/52$/);
  await expect(page.getByRole("heading").filter({ hasText: "BK-QR-52" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /QR/ })).toHaveCount(0);
});

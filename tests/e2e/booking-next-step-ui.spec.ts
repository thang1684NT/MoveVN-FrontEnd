import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, role: "Customer" | "Owner") {
  await page.addInitScript(({ role }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-booking-highlight-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: role === "Customer" ? 40 : 8, fullName: "Nguyễn Minh Anh", roles: [role], status: "Active", isEmailVerified: true },
    }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }, { role });
  const booking = { id: 88, bookingCode: "BK-0088", customerId: 40, ownerId: 8, vehicleId: 91, vehicleName: "Honda City",
    customerName: "Nguyễn Minh Anh", ownerName: "Lê Hoàng Nam", status: "DepositPaid", canCheckInNow: true, restrictionCode: null as string | null,
    startDate: "2026-12-01T02:30:00Z", endDate: "2026-12-03T11:00:00Z", createdAt: "2026-11-28T03:15:00Z", updatedAt: "2026-12-01T01:30:00Z",
    totalDays: 2, totalAmount: 1200000, basePrice: 1200000, platformFee: 100000, depositAmount: 300000, paidAmount: 300000,
    remainingAmount: 900000, escrowAmount: 300000, escrowStatus: "Held", securityDepositAmount: 0, cancellationRefundAmount: 0,
    outstandingSurchargeAmount: 0, externalPendingSurchargeAmount: 0,
    cancellationForfeitedAmount: 0, cancellationOwnerCompensation: 0, cancellationPlatformFee: 0,
    latePickupCompensationHours: 0, latePickupCompensationAmount: 0, promotionDiscount: 0, discountAmount: 0, discountPercent: 0,
    pickupAddress: "12 Nguyễn Văn Linh, Đà Nẵng", statusHistory: [], pricingDetails: [], surchargeTerms: [] };
  const contract = { id: 17, bookingId: 88, contractNumber: "HD-BK-0088", version: "1.0", status: "PendingSigning", ownerId: 8, customerId: 40,
    ownerSignStatus: "Unsigned", customerSignStatus: "Unsigned", signMethod: "OTP", createdAt: "2026-11-29T03:15:00Z", updatedAt: "2026-11-29T03:15:00Z" };
  const reports: { id: number; bookingId: number; type: string; version: number; isCustomerConfirmed: boolean; images: unknown[]; damageNoted: boolean; createdAt: string; outstandingSurchargeAmount?: number; externalPendingSurchargeAmount?: number; pendingSurchargeAmount?: number }[] = [];
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  const controls = { paymentFailure: false, walletRemainsUnpaid: false };
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== "GET") {
      const body = route.request().postDataJSON() ?? {};
      writes.push({ path, body });
      if (path.endsWith("/surcharges/payment") && controls.paymentFailure) {
        await route.fulfill({ status: 409, json: { status: false, message: "Biên bản vừa thay đổi, hãy kiểm tra lại." } });
        return;
      }
      if (path.endsWith("/surcharges/payment") && !controls.walletRemainsUnpaid) {
        const report = reports.find(item => item.type === "CheckOut")!;
        report.outstandingSurchargeAmount = 0; report.externalPendingSurchargeAmount = 0;
        booking.outstandingSurchargeAmount = 0; booking.externalPendingSurchargeAmount = 0;
      }
      if (path.endsWith("/confirm-receipt")) booking.status = "Completed";
    }
    let data: unknown = [];
    if (path === "/api/bookings/88" || path.endsWith("/surcharges/payment") || path.endsWith("/confirm-receipt")) data = booking;
    else if (path === "/api/bookings/88/inspection-reports") data = reports;
    else if (path === "/api/contracts/by-booking/88") data = [contract];
    else if (path === "/api/contracts/17/view") data = { ...contract, data: { bookingCode: booking.bookingCode } };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.endsWith("/sponsor-statement") || path.endsWith("/fee-receivable") || path.includes("top-up")) data = null;
    else if (path.includes("has-reviewed")) data = true;
    else if (path.includes("wallet")) data = { balance: 1000000 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto(`/${role.toLowerCase()}/bookings/88`);
  return { booking, contract, reports, errors, writes, controls };
}

for (const role of ["Customer", "Owner"] as const) {
  for (const count of [0, 1, 2]) test(`${role}: booking dispute button routes correctly for ${count} existing cases`, async ({ page }) => {
    const state = await setup(page, role);
    const items = Array.from({ length: count }, (_, index) => ({ id: 77 + index, bookingId: 88, bookingCode: "BK-0088", openedByName: "Nguyễn Minh Anh", customerName: "Nguyễn Minh Anh", ownerName: "Lê Hoàng Nam", description: "Đối chiếu tình trạng xe", status: "Open", reportType: "Other", createdAt: "2026-12-03T03:00:00Z", updatedAt: "2026-12-03T03:00:00Z", compensationDirection: "NoCompensation", auditLogs: [], inspectionReports: [], evidenceSubmissions: [] }));
    const queries: string[] = [];
    await page.route("**/api/disputes/my**", route => {
      queries.push(new URL(route.request().url()).searchParams.get("keyword") ?? "");
      return route.fulfill({ json: { status: true, data: { items, totalCount: count, page: 1, pageSize: 50, totalPages: count ? 1 : 0 } } });
    });
    await page.route("**/api/disputes/77", route => route.fulfill({ json: { status: true, data: items[0] } }));
    await page.getByRole("button", { name: "Tranh chấp", exact: true }).click();
    const root = `/${role.toLowerCase()}/disputes`;
    if (count === 0) {
      await expect(page).toHaveURL(`${new URL(page.url()).origin}${root}?bookingId=88&reportType=Other`);
      await expect(page.getByRole("dialog", { name: "Tạo tranh chấp mới", exact: true })).toBeVisible();
    } else if (count === 1) {
      await expect(page).toHaveURL(`${new URL(page.url()).origin}${root}?disputeId=77`);
      await expect(page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true })).toContainText("BK-0088");
    } else {
      await expect(page).toHaveURL(`${new URL(page.url()).origin}${root}?keyword=BK-0088`);
      await expect(page.getByRole("textbox", { name: "Tìm booking, khách, chủ xe" })).toHaveValue("BK-0088");
      await expect(page.locator("tbody tr")).toHaveCount(2);
    }
    expect(queries[0]).toBe("BK-0088");
    expect(state.errors).toEqual([]);
    expect(state.writes).toEqual([]);
  });
}

for (const role of ["Customer", "Owner"] as const) test(`${role}: signing OTP stays above the contract preview`, async ({ page }) => {
  const state = await setup(page, role);
  await page.getByRole("button", { name: "Xem hợp đồng", exact: true }).click();
  const preview = page.getByRole("dialog", { name: /HD-BK-0088/ });
  const sign = preview.getByRole("button", { name: "Ký hợp đồng" });
  await sign.click();
  const otp = page.getByRole("dialog", { name: "Ký hợp đồng thuê xe" });
  await otp.locator("input").first().click();
  if (page.viewportSize()!.width <= 400) {
    // Simulate the keyboard shrinking and shifting only the visual viewport.
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { configurable: true, value: 280 },
        offsetTop: { configurable: true, value: 48 },
      });
      viewport.dispatchEvent(new Event("resize"));
      viewport.dispatchEvent(new Event("scroll"));
    });
    const bounds = await otp.boundingBox();
    expect(bounds!.y).toBeGreaterThanOrEqual(48);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(328);
    const digit = await otp.locator("input").first().boundingBox();
    expect(digit!.y).toBeGreaterThanOrEqual(48);
    expect(digit!.y + digit!.height).toBeLessThanOrEqual(328);
  }
  await page.keyboard.press("Escape");
  await expect(otp).toBeHidden();
  await expect(preview).toBeVisible();
  await sign.click();
  for (const [index, digit] of [..."123456"].entries()) {
    await otp.locator("input").nth(index).fill(digit);
  }
  await otp.getByRole("button", { name: "Xác nhận ký" }).click();
  await expect(otp).toBeHidden();
  await expect(preview).toBeHidden();
  expect(state.writes.filter(w => w.path.endsWith("/request-sign-otp"))).toHaveLength(1);
  expect(state.writes).toContainEqual({ path: "/api/contracts/17/verify-sign-otp", body: { otp: "123456" } });
});

for (const role of ["Customer", "Owner"] as const) test(`${role}: highlight follows contract, check-in and check-out and clears on completion`, async ({ page }, info) => {
  const state = await setup(page, role);
  const current = page.locator('[data-booking-section][aria-current="step"]');
  await expect(current).toHaveAttribute("data-booking-section", "Contract");
  await expect(current).toContainText("Bước 1 · Ký hợp đồng");
  await expect(current).toContainText("Chờ hai bên ký hợp đồng");
  expect(await current.evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("booking-phase-glow");
  state.contract.ownerSignStatus = "Signed";
  await page.reload();
  await expect(current).toHaveAttribute("data-booking-section", "Contract");
  await expect(current).toContainText("Chờ khách thuê ký");
  state.contract.customerSignStatus = "Signed"; state.contract.status = "Active";
  await page.reload();
  await expect(current).toHaveAttribute("data-booking-section", "CheckIn");
  await expect(page.locator('[data-booking-section="Contract"]')).toHaveAttribute("data-phase-state", "done");
  if (page.viewportSize()!.width < 640) {
    await expect(page.locator(".contract-list thead")).toBeHidden();
    expect(await page.locator(".contract-list").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  }
  await current.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("booking-checkin-highlight.png") });
  expect(await current.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe("none");
  state.booking.status = "InProgress";
  state.reports.push({ id: 61, bookingId: 88, type: "CheckIn", version: 1, isCustomerConfirmed: true, images: [], damageNoted: false, createdAt: "2026-12-01T02:30:00Z" });
  await page.reload();
  await expect(current).toHaveAttribute("data-booking-section", "CheckOut");
  state.booking.status = "Returning";
  await page.reload();
  await expect(current).toHaveAttribute("data-booking-section", "CheckOut");
  state.reports.push({ id: 62, bookingId: 88, type: "CheckOut", version: 1, isCustomerConfirmed: true, images: [], damageNoted: false, createdAt: "2026-12-03T11:00:00Z" });
  state.booking.status = "Returned";
  await page.reload();
  await expect(current).toHaveAttribute("data-booking-section", "CheckOut");
  await expect(current).toContainText("Chờ chủ xe xác nhận nhận lại xe");
  for (const status of ["Completed", "Cancelled", "Rejected", "Approved"]) {
    state.booking.status = status;
    await page.reload();
    await expect(page.locator('[data-booking-section="Contract"]')).toBeVisible();
    await expect(current).toHaveCount(0);
  }
  expect(state.errors).toEqual([]);
});

for (const amount of [0, 150000]) test(`owner must complete payment before vehicle receipt, surcharge ${amount}`, async ({ page }, info) => {
  const state = await setup(page, "Owner");
  state.booking.status = "Returned";
  state.booking.outstandingSurchargeAmount = amount;
  state.booking.externalPendingSurchargeAmount = amount;
  state.reports.push({ id: 62, bookingId: 88, type: "CheckOut", version: 3, isCustomerConfirmed: true, images: [], damageNoted: false,
    createdAt: "2026-12-03T11:00:00Z", outstandingSurchargeAmount: amount, externalPendingSurchargeAmount: amount });
  await page.goto("/owner/bookings/88/check-out");
  const receipt = page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true });
  const phases = page.getByRole("region", { name: "Các phase hoàn tất check-out" });
  if (amount > 0) {
    await expect(receipt).toBeDisabled();
    await expect(phases.locator('[data-checkout-phase="payment"]')).toHaveAttribute("data-state", "current");
    const pay = page.getByRole("button", { name: "Xác nhận đã nhận đủ tiền phụ thu trực tiếp", exact: true });
    await expect(pay).toBeDisabled();
    await page.getByRole("textbox", { name: "Ghi chú nhận tiền trực tiếp" }).fill("Đã nhận đủ 150.000đ chuyển khoản.");
    await pay.click();
    await expect(pay).toHaveCount(0);
    expect(state.writes).toEqual([{ path: "/api/bookings/88/surcharges/payment", body: { action: "ConfirmExternal", expectedVersion: 3, note: "Đã nhận đủ 150.000đ chuyển khoản." } }]);
  }
  await expect(receipt).toBeEnabled();
  await expect(phases.locator('[data-checkout-phase="receipt"]')).toHaveAttribute("data-state", "current");
  await receipt.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath(`checkout-receipt-${amount}.png`) });
  await receipt.click();
  await expect(phases.locator('[data-state="done"]')).toHaveCount(4);
  expect(state.writes.at(-1)?.path).toBe("/api/bookings/88/check-out/confirm-receipt");
  expect(state.errors).toEqual([]);
});

test("owner sees pending payment outside checkout and cannot receive before customer pays", async ({ page }) => {
  const state = await setup(page, "Owner");
  state.booking.status = "Returned";
  state.booking.outstandingSurchargeAmount = 50000;
  state.reports.push({ id: 62, bookingId: 88, type: "CheckOut", version: 1, isCustomerConfirmed: true, images: [], damageNoted: false, createdAt: "2026-12-03T11:00:00Z", outstandingSurchargeAmount: 50000 });
  await page.reload();
  await expect(page.locator('[data-booking-section="CheckOut"] > header')).toContainText("Chờ thanh toán phụ phí");
  await expect(page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true })).toBeDisabled();
  expect(state.writes).toEqual([]);
});

test("reduced motion keeps the active yellow ring without animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "Customer");
  const current = page.locator('[data-booking-section="Contract"][aria-current="step"]');
  await expect(current).toBeVisible();
  expect(await current.evaluate(element => getComputedStyle(element, "::after").animationName)).toBe("none");
});

test("failed money confirmation keeps its draft and vehicle receipt locked until explicit retry", async ({ page }) => {
  const state = await setup(page, "Owner");
  state.booking.status = "Returned";
  state.booking.outstandingSurchargeAmount = state.booking.externalPendingSurchargeAmount = 150000;
  state.reports.push({ id: 62, bookingId: 88, type: "CheckOut", version: 2, isCustomerConfirmed: true, images: [], damageNoted: false,
    createdAt: "2026-12-03T11:00:00Z", outstandingSurchargeAmount: 150000, externalPendingSurchargeAmount: 150000 });
  state.controls.paymentFailure = true;
  await page.goto("/owner/bookings/88/check-out");
  const field = page.getByRole("textbox", { name: "Ghi chú nhận tiền trực tiếp" });
  const pay = page.getByRole("button", { name: "Xác nhận đã nhận đủ tiền phụ thu trực tiếp", exact: true });
  const receipt = page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true });
  await field.fill("Đã nhận đủ tiền mặt.");
  state.reports[0].version = 3;
  await pay.click();
  await expect(page.getByRole("alert").filter({ hasText: "Biên bản vừa thay đổi" })).toBeVisible();
  await expect(field).toHaveValue("Đã nhận đủ tiền mặt.");
  await expect(receipt).toBeDisabled();
  state.controls.paymentFailure = false;
  await pay.click();
  await expect(receipt).toBeEnabled();
  expect(state.writes.at(-1)?.body.expectedVersion).toBe(3);
  expect(state.writes.filter(write => write.path.endsWith("/confirm-receipt"))).toEqual([]);
});

test("customer wallet shortfall keeps payment phase open and never shows owner receipt controls", async ({ page }) => {
  const state = await setup(page, "Customer");
  state.booking.status = "Returned"; state.booking.outstandingSurchargeAmount = 150000;
  state.reports.push({ id: 62, bookingId: 88, type: "CheckOut", version: 2, isCustomerConfirmed: true, images: [], damageNoted: false,
    createdAt: "2026-12-03T11:00:00Z", outstandingSurchargeAmount: 150000 });
  state.controls.walletRemainsUnpaid = true;
  await page.goto("/customer/bookings/88/check-out");
  await page.getByRole("button", { name: "Thanh toán qua ví MoveVN", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Ví chưa đủ thanh toán" })).toBeVisible();
  await expect(page.locator('[data-checkout-phase="payment"]')).toHaveAttribute("data-state", "current");
  await expect(page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Xác nhận đã nhận đủ tiền phụ thu trực tiếp", exact: true })).toHaveCount(0);
  expect(state.writes).toEqual([{ path: "/api/bookings/88/surcharges/payment", body: { action: "Wallet", expectedVersion: 2 } }]);
});

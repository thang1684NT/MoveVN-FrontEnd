import { test, expect, type Page } from "@playwright/test";

// Spec cho card "Chấp nhận chờ" (LatePickupWaitCard) trên trang chi tiết booking khách hàng:
// 3 trạng thái hiển thị (mời chấp nhận / đã đăng ký chờ / đã bù giờ) + chỉ mời khi BE xác nhận nguy cơ trả muộn, ẩn ngoài cửa sổ 24h
// và với trạng thái booking không liên quan.

async function openCustomerBooking(page: Page, overrides: Record<string, unknown> = {}, options: { reports?: unknown[] } = {}) {
  await page.addInitScript(() => localStorage.setItem("movevn-lang", "vi"));
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "late-pickup-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Khách kiểm thử", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
  })));
  const now = Date.now();
  let booking: Record<string, unknown> = {
    id: 52, bookingCode: "BK-LATE", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City",
    startDate: new Date(now + 1800000).toISOString(), endDate: new Date(now + 90000000).toISOString(),
    status: "DepositPaid", totalDays: 2, totalAmount: 2400000, basePrice: 2400000, platformFee: 240000,
    depositAmount: 500000, escrowAmount: 500000, escrowStatus: "Held", depositPaymentMethod: "PayOS",
    pickupAddress: "TP HCM", returnAddress: "TP HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [],
    riskFactors: [], hasLatePickupRisk: true, ...overrides,
  };
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/bookings/52")) data = booking;
    else if (path.endsWith("/inspection-reports")) data = options.reports ?? [];
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    else if (path.endsWith("/accept-late-pickup")) {
      booking = { ...booking, latePickupAcceptedAt: new Date().toISOString() };
      data = booking;
    }
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto("/customer/bookings/52");
}

test("khách trong cửa sổ 24h thấy lời mời chấp nhận chờ và modal không hứa hoàn 100% trước giờ nhận", async ({ page }) => {
  await openCustomerBooking(page);
  const card = page.getByText("Chấp nhận chờ — tự bù giờ thuê", { exact: true });
  await expect(card).toBeVisible();
  await expect(page.getByText(/Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc/)).toBeVisible();
  await card.click();
  const dialog = page.getByRole("dialog", { name: "Chấp nhận chờ xe" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc/)).toBeVisible();
  await expect(dialog.getByText("Bạn vẫn có thể hủy bất cứ lúc nào với hoàn 100% tiền cọc.", { exact: true })).toHaveCount(0);
});

test("khách chấp nhận chờ: gọi API rồi chuyển sang banner đã đăng ký chờ", async ({ page }) => {
  await openCustomerBooking(page);
  let accepted = false;
  await page.route("**/api/bookings/52/accept-late-pickup", async route => {
    expect(route.request().method()).toBe("POST");
    accepted = true;
    await route.fulfill({ json: { success: true, data: { id: 52, bookingCode: "BK-LATE", customerId: 1, ownerId: 2, vehicleId: 91,
      startDate: new Date(Date.now() + 1800000).toISOString(), endDate: new Date(Date.now() + 90000000).toISOString(),
      status: "DepositPaid", totalDays: 2, totalAmount: 2400000, basePrice: 2400000, platformFee: 240000,
      depositAmount: 500000, escrowAmount: 500000, escrowStatus: "Held", pickupAddress: "TP HCM",
      latePickupAcceptedAt: new Date().toISOString(), latePickupCompensationHours: 0, latePickupCompensationAmount: 0,
      statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] } } });
  });
  await page.getByRole("button", { name: "Chấp nhận chờ — tự bù giờ thuê", exact: true }).click();
  await page.getByRole("dialog", { name: "Chấp nhận chờ xe" }).getByRole("button", { name: "Xác nhận chấp nhận chờ" }).click();
  await expect.poll(() => accepted).toBe(true);
  await expect(page.getByText("Đã đăng ký chờ xe", { exact: true })).toBeVisible();
  await expect(page.getByText(/Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Chấp nhận chờ — tự bù giờ thuê", exact: true })).toHaveCount(0);
});

test("khi đã bù giờ: hiển thị banner bù giờ với số giờ, giá trị và giờ trả mới", async ({ page }) => {
  const now = Date.now();
  await openCustomerBooking(page, {
    hasLatePickupRisk: false,
    latePickupAcceptedAt: new Date(now - 3600000).toISOString(),
    latePickupCompensatedAt: new Date(now - 600000).toISOString(),
    latePickupCompensationHours: 3,
    latePickupCompensationAmount: 150000,
    endDate: new Date(now + 90000000 + 10800000).toISOString(),
  });
  await expect(page.getByText("Đã tự động bù giờ thuê", { exact: true })).toBeVisible();
  await expect(page.getByText(/kéo dài giờ thuê của bạn thêm/)).toContainText("3 giờ");
  await expect(page.getByText(/kéo dài giờ thuê của bạn thêm/)).toContainText("150.000đ");
  await expect(page.getByText(/Giờ trả mới:/)).toBeVisible();
  await expect(page.getByText("Đã đăng ký chờ xe", { exact: true })).toHaveCount(0);
});

for (const risk of [false, undefined]) {
  test(`xe không được xác nhận có nguy cơ trả muộn (${risk}): không hiện cảnh báo hay nút chờ`, async ({ page }) => {
    await openCustomerBooking(page, { hasLatePickupRisk: risk });
    await expect(page.getByText("BK-LATE", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Chuyến trước của xe có thể trả muộn/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Chấp nhận chờ — tự bù giờ thuê", exact: true })).toHaveCount(0);
  });
}

test("ngoài cửa sổ 24h trước giờ nhận: không hiển thị card", async ({ page }) => {
  await openCustomerBooking(page, { startDate: new Date(Date.now() + 48 * 3600000).toISOString() });
  await expect(page.getByText("Chấp nhận chờ — tự bù giờ thuê", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Đã đăng ký chờ xe", { exact: true })).toHaveCount(0);
});

test("booking không ở trạng thái chờ nhận (InProgress): không hiển thị card", async ({ page }) => {
  await openCustomerBooking(page, { status: "InProgress" });
  await expect(page.getByText("Chấp nhận chờ — tự bù giờ thuê", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Đã đăng ký chờ xe", { exact: true })).toHaveCount(0);
});

import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, role: "Owner" | "Customer", overrides: Record<string, unknown> = {}) {
  const user = { userId: role === "Owner" ? 2 : 1, fullName: "Booking test", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true };
  await page.addInitScript(({ user, role }) => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn_auth_session", JSON.stringify({ user,
      token: { accessToken: "mock", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" } }));
  }, { user, role });
  const booking = {
    id: 51, bookingCode: "BK-CANCEL", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City",
    startDate: "2027-01-01T02:00:00Z", endDate: "2027-01-02T02:00:00Z", status: "Cancelled",
    createdAt: "2026-12-05T02:00:00Z", updatedAt: "2026-12-05T03:00:00Z",
    totalDays: 1, totalAmount: 92590, basePrice: 142590, platformFee: 10000,
    depositAmount: 18518, escrowAmount: 18518, paidAmount: 18518, remainingAmount: 74072,
    escrowStatus: "Refunded", cancellationRefundAmount: 18518, cancellationForfeitedAmount: 0,
    cancellationOwnerCompensation: 0, cancellationPlatformFee: 0,
    pickupAddress: "TP HCM", deliveryFee: 0, securityDepositAmount: 0, statusHistory: [], pricingDetails: [], surchargeTerms: [],
    ...overrides,
  };
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/bookings/51")) data = booking;
    else if (path.endsWith("/auth/me")) data = user;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("has-reviewed")) data = false;
    await route.fulfill({ json: { success: true, status: true, data } });
  });
  await page.goto(`/${role.toLowerCase()}/bookings/51`);
  const summary = page.getByRole("region", { name: "Thanh toán khi hủy đơn" });
  if (!["Cancelled", "Rejected"].includes(booking.status)) {
    await expect(page.getByText("Lịch thanh toán thực tế", { exact: true })).toBeVisible();
    await expect(summary).toHaveCount(0);
    return summary;
  }
  await expect(summary).toBeVisible();
  for (const text of ["Chờ thanh toán cọc", "Số tiền cần chuyển cọc", "Sàn đang giữ an toàn", "Tiền bạn sẽ nhận", "Còn lại thanh toán trực tiếp"]) {
    await expect(page.getByText(text, { exact: true })).toHaveCount(0);
  }
  return summary;
}

for (const role of ["Owner", "Customer"] as const) {
  test(`${role} sees the actual wallet refund after owner cancellation`, async ({ page }) => {
    const summary = await setup(page, role);
    await expect(summary).toContainText("Đã hoàn tiền");
    await expect(summary).toContainText("Đã hoàn vào ví khách hàng");
    await expect(summary).toContainText("18.518đ");
    await expect(summary.getByText("8.518đ", { exact: true })).toHaveCount(0);
    await expect(summary).toContainText("Không cần thanh toán phần còn lại");
  });
}

test("partial refund shows actual cancellation allocations instead of predicted trip payout", async ({ page }) => {
  const summary = await setup(page, "Owner", { escrowStatus: "PartiallyForfeited", cancellationRefundAmount: 9259,
    cancellationForfeitedAmount: 9259, cancellationOwnerCompensation: 8000, cancellationPlatformFee: 1259 });
  await expect(summary).toContainText("Đã hoàn một phần");
  await expect(summary).toContainText("9.259đ");
  await expect(summary).toContainText("8.000đ");
  await expect(summary).toContainText("1.259đ");
});

test("forfeited deposit does not claim that a refund was paid", async ({ page }) => {
  const summary = await setup(page, "Owner", { escrowStatus: "Forfeited", cancellationRefundAmount: 0,
    cancellationForfeitedAmount: 18518, cancellationOwnerCompensation: 15000, cancellationPlatformFee: 3518 });
  await expect(summary.getByText("Đã hoàn vào ví khách hàng", { exact: true })).toHaveCount(0);
  await expect(summary).toContainText("Tiền cọc bị khấu trừ");
});

for (const status of ["Cancelled", "Rejected"]) {
  test(`${status} before payment does not invent a refund or request a deposit`, async ({ page }) => {
    const summary = await setup(page, "Owner", { status, escrowStatus: "None", escrowAmount: 0, paidAmount: 0, cancellationRefundAmount: 0 });
    await expect(summary).toContainText("chưa thanh toán cọc");
    await expect(summary.getByText("Đã hoàn vào ví khách hàng", { exact: true })).toHaveCount(0);
  });
}

test("unsettled cancellation does not claim a completed refund", async ({ page }) => {
  const summary = await setup(page, "Owner", { escrowStatus: "Held", cancellationRefundAmount: 0 });
  await expect(summary).toContainText("chờ xử lý theo chính sách hủy");
  await expect(summary.getByText("Đã hoàn tiền", { exact: true })).toHaveCount(0);
});

for (const status of ["Pending", "Approved"]) {
  test(`${status} shows a deposit due without inventing held money`, async ({ page }) => {
    await setup(page, "Owner", { status, escrowStatus: "None", escrowAmount: 0, paidAmount: 0, cancellationRefundAmount: 0 });
    await expect(page.getByText("Chờ thanh toán cọc", { exact: true })).toBeVisible();
    await expect(page.getByText("Số tiền cần chuyển cọc", { exact: true })).toBeVisible();
    await expect(page.getByText("Sàn đang giữ an toàn", { exact: true })).toHaveCount(0);
  });
}

for (const status of ["DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed"]) {
  test(`${status} retains the paid deposit and held escrow`, async ({ page }) => {
    await setup(page, "Owner", { status, escrowStatus: "Held", cancellationRefundAmount: 0 });
    await expect(page.getByText("Đã đặt cọc", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Số tiền đã chuyển cọc", { exact: true })).toBeVisible();
    await expect(page.getByText("Sàn đang giữ an toàn", { exact: true })).toBeVisible();
    await expect(page.getByText("Chờ thanh toán cọc", { exact: true })).toHaveCount(0);
    const afterPickup = ["InProgress", "Returning", "Returned", "Completed"].includes(status);
    await expect(page.getByText(afterPickup ? "Phần thanh toán trực tiếp" : "Còn lại thanh toán trực tiếp", { exact: true })).toBeVisible();
  });
}

test("completed and released deposit shows past settlement with no future pickup request", async ({ page }) => {
  await setup(page, "Owner", { status: "Completed", escrowStatus: "Released", cancellationRefundAmount: 0 });
  await expect(page.getByText("Tiền cọc đã giải ngân", { exact: true })).toBeVisible();
  await expect(page.getByText("Đã ghi có vào ví từ cọc", { exact: true })).toBeVisible();
  await expect(page.getByText("8.518đ", { exact: true })).toBeVisible();
  await expect(page.getByText("Sàn đang giữ an toàn", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Tiền bạn sẽ nhận", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Còn lại thanh toán trực tiếp", { exact: true })).toHaveCount(0);
});

test("fully paid and released booking does not claim funds are still held", async ({ page }) => {
  await setup(page, "Customer", { status: "Completed", escrowStatus: "Released", escrowAmount: 92590,
    paidAmount: 92590, remainingAmount: 0, cancellationRefundAmount: 0 });
  await expect(page.getByText("Đã thanh toán đủ", { exact: true })).toBeVisible();
  await expect(page.getByText("Khách thuê đã thanh toán đủ. Khoản tiền qua MoveVN đã được giải ngân theo quyết toán chuyến đi.", { exact: true })).toBeVisible();
  await expect(page.getByText("Phần thanh toán trực tiếp", { exact: true })).toHaveCount(0);
});

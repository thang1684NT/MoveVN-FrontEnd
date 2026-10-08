import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, role: "Owner" | "Customer", completed = false) {
  await page.addInitScript(({ role }) => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "checkout-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: role === "Owner" ? 2 : 1, fullName: "Người kiểm thử", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true },
  })), { role });
  const now = Date.now();
  const booking = { id: 51, bookingCode: "BK-TEST", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City",
    startDate: new Date(now - 86400000).toISOString(), endDate: new Date(now - 3600000).toISOString(),
    status: completed ? "Completed" : "Returning", totalDays: 1, totalAmount: 500000, basePrice: 500000, platformFee: 50000,
    depositAmount: 100000, escrowAmount: 100000, escrowStatus: "Held", outstandingSurchargeAmount: completed ? 100000 : 0,
    pickupAddress: "TP HCM", returnAddress: "TP HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] };
  let report = { id: 60, bookingId: 51, type: "CheckOut", version: 1, createdByUserId: 2, odometerKm: 1200,
    fuelLevel: "Đầy", damageNoted: false, actualReturnAt: new Date(now - 1800000).toISOString(),
    lateReturnFee: 20000, isCustomerConfirmed: completed, createdAt: new Date(now).toISOString(), images: [], revisions: [] as unknown[] };
  const edits: Record<string, unknown>[] = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/check-out") && route.request().method() === "PATCH") {
      const body = route.request().postDataJSON(); edits.push(body);
      report = { ...report, version: 2, odometerKm: body.odometerKm, actualReturnAt: body.actualReturnAt, lateReturnFee: 10000,
        revisions: [{ version: 1, changedBy: 2, reason: "Bản gốc", snapshotJson: JSON.stringify({ LateReturnFee: 20000 }), createdAt: new Date(now).toISOString() },
          { version: 2, changedBy: 2, reason: body.reason, snapshotJson: JSON.stringify({ LateReturnFee: 10000, OdometerKm: body.odometerKm }), createdAt: new Date(now).toISOString() }] };
      data = report;
    } else if (path.endsWith("/inspection-reports")) data = [report];
    else if (path.endsWith("/bookings/51")) data = booking;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto(`/${role === "Owner" ? "owner" : "customer"}/bookings/51`);
  return edits;
}

test("owner edits with expected version and can inspect the new revision history", async ({ page }) => {
  const edits = await setup(page, "Owner");
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí" }).click();
  const dialog = page.getByRole("dialog", { name: "Sửa biên bản trước khi khách xác nhận" });
  await dialog.getByLabel("Kilomet trả xe sửa").fill("1250");
  await dialog.getByLabel("Lý do sửa biên bản").fill("Đối chiếu lại giờ bàn giao");
  await dialog.getByRole("button", { name: "Lưu phiên bản mới" }).click();
  await expect(page.getByText("Biên bản phiên bản 2 — lịch sử chỉnh sửa")).toBeVisible();
  expect(edits).toHaveLength(1); expect(edits[0].expectedVersion).toBe(1); expect(edits[0].odometerKm).toBe(1250);
  await page.getByText("Biên bản phiên bản 2 — lịch sử chỉnh sửa").click();
  await expect(page.getByText("Đối chiếu lại giờ bàn giao", { exact: true })).toBeVisible();
});

test("completed trip explicitly displays outstanding fees", async ({ page }) => {
  await setup(page, "Customer", true);
  await expect(page.getByText("Chuyến đi hoàn tất — còn phụ phí chưa thanh toán", { exact: true })).toBeVisible();
  await expect(page.getByText("Số tiền còn nợ: 100.000đ.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đồng ý biên bản và phụ phí" })).toHaveCount(0);
});

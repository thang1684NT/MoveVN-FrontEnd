import { test, expect } from "@playwright/test";

// UI verification for the voucher-sponsorship web surface. Network is mocked
// (same convention as the rest of tests/e2e): these tests prove the React
// integration renders correctly and calls the right endpoints with the right
// roles. They do NOT replace a live backend/DB run.
const adminSession = {
  token: { accessToken: "test-only", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
  user: { userId: 1, fullName: "Test Admin", email: "test@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
};

test("admin sees the sponsor_obligation_recording_enabled flag (default off) and can toggle+save", async ({ page }) => {
  await page.addInitScript((session) => localStorage.setItem("movevn_auth_session", JSON.stringify(session)), adminSession);
  let saved: { items: { configKey: string; configValue: string }[] } | undefined;

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/api/admin/config")) {
      if (request.method() === "PUT") saved = request.postDataJSON();
      data = [
        {
          id: 30,
          configKey: "sponsor_obligation_recording_enabled",
          configValue: saved?.items[0]?.configValue ?? "false",
          dataType: "bool",
          category: "Voucher",
          displayName: "Ghi nhan nghia vu tai tro",
          description: "Ghi nhan SponsorObligation (Pending) khi ap voucher.",
          updatedBy: null,
          updatedAt: new Date().toISOString(),
        },
      ];
    } else if (path.includes("notifications")) {
      data = { items: [], totalCount: 0, unreadCount: 0 };
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: true, data }) });
  });

  await page.goto("/admin/system-config");
  const item = page.locator("#config-30");
  await expect(item.getByText("sponsor_obligation_recording_enabled")).toBeVisible();
  const toggle = item.getByRole("button");
  await expect(toggle).toContainText("Đang tắt");

  await toggle.click();
  await expect(toggle).toContainText("Đang bật");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();

  await expect.poll(() => saved?.items[0]).toEqual({
    configKey: "sponsor_obligation_recording_enabled",
    configValue: "true",
  });
});

test("admin booking detail shows the 4-pillar sponsor statement and never shows obligation as paid cash", async ({ page }) => {
  await page.addInitScript((session) => localStorage.setItem("movevn_auth_session", JSON.stringify(session)), adminSession);

  const booking = {
    id: 123,
    bookingCode: "BK123",
    customerId: 3,
    customerName: "Khach",
    vehicleId: 10,
    vehicleName: "Xe test",
    ownerId: 4,
    ownerName: "Chu xe",
    startDate: new Date(Date.now() + 7 * 864e5).toISOString(),
    endDate: new Date(Date.now() + 9 * 864e5).toISOString(),
    totalDays: 3,
    basePrice: 1_000_000,
    discountPercent: 0,
    discountAmount: 0,
    platformFee: 95_000,
    depositAmount: 750_000,
    totalAmount: 750_000,
    escrowAmount: 750_000,
    escrowStatus: "Held",
    pickupAddress: "Ha Noi",
    deliveryFee: 0,
    status: "Confirmed",
    cancellationRefundAmount: 0,
    cancellationForfeitedAmount: 0,
    cancellationOwnerCompensation: 0,
    cancellationPlatformFee: 0,
    securityDepositAmount: 0,
    promotionId: 7,
    promotionCode: "OWNER200",
    promotionDiscount: 200_000,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    statusHistory: [],
    pricingDetails: [],
    surchargeTerms: [],
  };
  const statement = {
    bookingId: 123,
    attributedDiscount: 200_000,
    attributedOwnerShare: 200_000,
    attributedSystemShare: 0,
    verifiedCollected: 750_000,
    sponsorPaid: null,
    sponsorPaidStatus: "NotTracked",
    obligations: [
      { id: 1, promotionId: 7, sponsorType: "Owner", obligatedAmount: 0, eligibleAmount: 0, paidAmount: 0, cancelledAmount: 0, status: "Pending" },
    ],
  };

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/api/bookings/123")) data = booking;
    else if (path.includes("/sponsor-statement")) data = statement;
    else if (path.includes("pending-topup")) data = null;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: true, data }) });
  });

  await page.goto("/admin/bookings/123");

  await expect(page.getByText("Đối soát tài trợ voucher")).toBeVisible();
  await expect(page.getByText("Chưa có dữ liệu thực chi (Not tracked).")).toBeVisible();
  await expect(page.getByText("Chủ xe tài trợ · #7")).toBeVisible();
  await expect(page.getByText(/cam kết kế toán, không phải biên nhận tiền mặt/)).toBeVisible();
  // Pillar 3 headline uses verified collected, not the obligation amount.
  await expect(page.getByText("Cọc đã xác minh qua cổng")).toBeVisible();
});

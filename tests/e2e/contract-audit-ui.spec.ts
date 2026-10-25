import { test, expect } from "@playwright/test";

test.use({ timezoneId: "America/Los_Angeles" });

test("contract history reads API timestamp and handles missing or invalid times", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "contract-audit-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 3, fullName: "Quản trị", email: "test@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
  })));
  const contract = { id: 17, bookingId: 51, contractNumber: "HD-TEST", version: "1", status: "Active",
    ownerId: 8, customerId: 40, ownerSignStatus: "Signed", customerSignStatus: "Signed", signMethod: "OTP",
    createdAt: "2026-10-07T00:00:00Z", updatedAt: "2026-10-07T00:00:00Z" };
  const entries = [
    { action: "Contract.Sign", actorId: 40, actorName: "Nguyễn Nam Thắng", actorRole: "Customer", timestamp: "2026-10-07T00:29:34Z" },
    { action: "Contract.Sign", actorId: 8, actorName: "Huỳnh Tiến Duy", actorRole: "Owner", timestamp: "2026-10-07T00:28:34Z" },
    { action: "Contract.SendForSigning", actorId: 8, actorRole: "Owner", timestamp: "2026-10-07T00:27:34Z" },
    { action: "Contract.Create", actorId: 8, actorRole: "Owner", timestamp: "2026-10-07T00:27:34Z" },
    { action: "Contract.Extend", actorRole: "System", timestamp: null },
    { action: "Contract.Complete", actorRole: "System", timestamp: "invalid" },
  ].map(entry => ({ contractId: 17, ...entry }));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path === "/api/bookings/51") data = {
      id: 51, bookingCode: "BK-TEST", customerId: 40, ownerId: 8, vehicleId: 91, vehicleName: "Honda Winner X",
      customerName: "Nguyễn Nam Thắng", ownerName: "Huỳnh Tiến Duy", status: "Completed",
      startDate: "2026-10-06T00:00:00Z", endDate: "2026-10-07T00:00:00Z", totalDays: 1,
      totalAmount: 500000, basePrice: 500000, platformFee: 50000, depositAmount: 100000,
      escrowAmount: 100000, escrowStatus: "Released", securityDepositAmount: 0,
      pickupAddress: "TP HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [],
    };
    else if (path === "/api/contracts/by-booking/51") data = [contract];
    else if (path === "/api/contracts/17") data = contract;
    else if (path === "/api/contracts/17/audit") data = entries;
    else if (path.endsWith("/sponsor-statement") || path.endsWith("/fee-receivable")) data = null;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/bookings/51");
  await page.getByRole("button", { name: "Xem hợp đồng", exact: true }).click();
  await page.getByRole("button", { name: "Lịch sử hợp đồng (6)" }).click();
  await expect(page.getByText("07:29:34 07/10/2026", { exact: true })).toBeVisible();
  await expect(page.getByText("07:28:34 07/10/2026", { exact: true })).toBeVisible();
  await expect(page.getByText("07:27:34 07/10/2026", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Chưa có thời gian", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Invalid Date", { exact: true })).toHaveCount(0);
});

import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, pendingAuditCount = 0) {
  await page.addInitScript(() => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "audit-navigation-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 3, fullName: "Quản trị", email: "test@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
    }));
  });
  const contract = { id: 17, bookingId: 88, contractNumber: "HD-88", version: "1", status: "Active", ownerId: 8,
    customerId: 40, ownerSignStatus: "Signed", customerSignStatus: "Signed", signMethod: "OTP",
    createdAt: "2026-10-07T00:00:00Z", updatedAt: "2026-10-07T00:00:00Z" };
  const logs = [
    { entityType: "Vehicle", entityId: 30, action: "Vehicle.StatusChanged", oldValue: JSON.stringify({ Status: "Approved" }), newValue: JSON.stringify({ Status: "Hidden" }) },
    { entityType: "Booking", entityId: 168, action: "Sponsor.ObligationReversed", newValue: JSON.stringify({ cancelled: 1, flaggedForRecovery: 0, budgetReleased: true, requireManualApproval: false }) },
    { entityType: "Vehicle", entityId: 30, action: "Vehicle.Update", targetUrl: "/admin/vehicle-listings/30", oldValue: JSON.stringify({ Description: "Mô tả cũ", Status: "Approved" }), newValue: JSON.stringify({ Description: "Mô tả mới", Status: "Pending" }) },
    { entityType: "Booking", entityId: 88, action: "Booking.Approve", oldValue: '"Pending"', newValue: '{"Status":"Approved","Amount":100000}' },
    { entityType: "Contract", entityId: 17, action: "Contract.Create", targetUrl: "/admin/bookings/88?contractId=17" },
    { entityType: "Wallet", entityId: 17, action: "Wallet.AdminAdjust", targetUrl: "/admin/wallets?userId=8", oldValue: '{"OldBalance":100000}', newValue: '{"NewBalance":125000,"Amount":25000,"Note":"Đối soát"}', correlationId: "trace-audit-test", source: "Business", outcome: "Succeeded" },
    { entityType: "WithdrawalRequest", entityId: 999, action: "Withdrawal.Complete", targetUrl: "/admin/withdrawals?withdrawalId=999" },
    { entityType: "Contract", entityId: 999, action: "Contract.Cancel" },
    { entityType: "Contract", entityId: 18, action: "Contract.SendForSigning", source: "ContractHistory", oldValue: null, newValue: JSON.stringify({ Status: "PendingSigning", Note: "{ ContractNumber = HD-BK202610071815, Version = 1.0 }" }) },
    { entityType: "Contract", entityId: 19, action: "Contract.Sign", source: "Business", outcome: "Succeeded", oldValue: "PendingSigning", newValue: JSON.stringify({ Status: "Active", Note: JSON.stringify({ ContractNumber: "HD-19", Version: "2.0" }) }) },
  ].map((item, index) => ({ id: `audit-${index}`, actorId: 8, actorName: "Huỳnh Tiến Duy", actorRole: "Owner", createdAt: "2026-10-07T00:00:00Z", ...item }));
  const paths: string[] = [];
  const writes: string[] = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    paths.push(path);
    if (route.request().method() !== "GET") writes.push(path);
    let data: unknown = [];
    if (path === "/api/admin/audit-logs") data = { items: logs, totalCount: logs.length, page: 1, pageSize: 20, pendingAuditCount };
    else if (path === "/api/bookings/88") data = {
      id: 88, bookingCode: "BK-88", customerId: 40, ownerId: 8, vehicleId: 91, vehicleName: "Honda Winner X",
      customerName: "Nguyễn Nam Thắng", ownerName: "Huỳnh Tiến Duy", status: "Completed",
      startDate: "2026-10-06T00:00:00Z", endDate: "2026-10-07T00:00:00Z", totalDays: 1,
      totalAmount: 500000, basePrice: 500000, platformFee: 50000, depositAmount: 100000,
      escrowAmount: 100000, escrowStatus: "Released", securityDepositAmount: 0,
      pickupAddress: "TP HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [],
    };
    else if (path === "/api/contracts/by-booking/88") data = [contract];
    else if (path === "/api/contracts/17") data = contract;
    else if (path === "/api/admin/wallets") data = { items: [], totalCount: 0 };
    else if (path === "/api/admin/wallets/8") data = {
      wallet: { id: 17, userId: 8, balance: 100000, totalEarned: 100000, totalSpent: 0 },
      userFullName: "Huỳnh Tiến Duy", userEmail: "owner@example.invalid", transactions: [], totalTransactions: 0,
    };
    else if (path === "/api/withdrawals/999") data = {
      id: 999, userId: 8, userFullName: "Huỳnh Tiến Duy", userEmail: "owner@example.invalid", amount: 100000,
      status: "Completed", bankName: "Ngân hàng kiểm thử", bankAccountNumber: "123", bankAccountHolderName: "HUYNH TIEN DUY",
      createdAt: "2026-10-07T00:00:00Z",
    };
    else if (path === "/api/withdrawals/all") data = { items: [], totalCount: 0 };
    else if (path.endsWith("/sponsor-statement") || path.endsWith("/fee-receivable")) data = null;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("link", { name: "Đơn đặt xe #88", exact: true })).toBeVisible();
  const actor = page.getByRole("link", { name: "Huỳnh Tiến Duy", exact: true }).first();
  await expect(actor).toBeVisible();
  await expect(actor).toHaveAttribute("href", "/admin/users/8");
  const row = actor.locator("xpath=ancestor::tr");
  await expect(row.getByText("Chủ xe", { exact: true })).toBeVisible();
  await expect(row.getByText("#8", { exact: true })).toBeVisible();
  return { paths, writes };
}

test("vehicle status changes and sponsor reversal show readable audit labels and details", async ({ page }) => {
  await setup(page);
  const vehicle = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Thay đổi trạng thái xe", exact: true }) });
  await vehicle.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  await expect(page.getByRole("dialog").getByText("Đã duyệt", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Đã ẩn", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  const sponsor = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Xử lý nghĩa vụ tài trợ khi hủy đơn", exact: true }) });
  await sponsor.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  await expect(page.getByRole("dialog").getByText("Số nghĩa vụ đã hủy", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Đã giải phóng ngân sách", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).not.toContainText("Sponsor.ObligationReversed");
});

test("vehicle audit shows translated changes, status and the exact moderation link", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Xe", exact: true }).click();
  const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Chỉnh sửa thông tin xe", exact: true }) });
  await expect(row.getByRole("link", { name: "Xe #30", exact: true })).toHaveAttribute("href", "/admin/vehicle-listings/30");
  await row.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Mô tả cũ", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Mô tả mới", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Đã duyệt", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Chờ duyệt", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Mở đối tượng liên quan" })).toHaveAttribute("href", "/admin/vehicle-listings/30");
});

test("booking action opens booking 88 and contract opens its booking with the exact contract", async ({ page }) => {
  const { paths, writes } = await setup(page);
  await expect(page.getByRole("link", { name: "Hợp đồng #999", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Duyệt đơn đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/bookings\/88$/);
  await expect(page.getByText("Honda Winner X", { exact: true })).toBeVisible();
  await page.goto("/admin/audit-logs");
  await page.getByRole("link", { name: "Hợp đồng #17", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/bookings\/88\?contractId=17$/);
  await expect(page.getByRole("button", { name: "Đóng", exact: true })).toBeVisible();
  await expect(page.getByText("Mã hợp đồng:")).toBeVisible();
  expect(paths).toContain("/api/contracts/17");
  expect(paths).not.toContain("/api/bookings/17");
  expect(writes).toEqual([]);
});

test("audit details open in a modal with both states, wallet balances and request metadata", async ({ page }) => {
  await setup(page);
  const booking = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Duyệt đơn đặt xe", exact: true }) });
  await booking.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Chờ duyệt", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Trạng thái", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Đã duyệt", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("100.000đ");
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  const wallet = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Điều chỉnh số dư ví", exact: true }) });
  await wallet.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  await expect(page.getByRole("dialog")).toContainText("100.000đ");
  await expect(page.getByRole("dialog")).toContainText("125.000đ");
  await expect(page.getByRole("dialog").getByText("trace-audit-test", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Nghiệp vụ hệ thống", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Ghi nhận thành công", { exact: true })).toBeVisible();
});

test("pending Mongo delivery is disclosed instead of presenting the feed as complete", async ({ page }) => {
  await setup(page, 12);
  await expect(page.getByText("Nhật ký đang đồng bộ", { exact: true })).toBeVisible();
  await expect(page.getByText("Có 12 sự kiện trên toàn hệ thống", { exact: false })).toBeVisible();
});

test("legacy contract details translate structured notes and do not invent an outcome", async ({ page }) => {
  await setup(page);
  const sent = page.getByRole("row").filter({ has: page.getByText("Gửi hợp đồng để ký", { exact: true }) });
  await sent.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Chưa có dữ liệu được ghi nhận");
  await expect(dialog.getByText("Trạng thái", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Chờ ký", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Số hợp đồng", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("HD-BK202610071815");
  await expect(dialog.getByText("Phiên bản", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("1.0");
  await expect(dialog.getByText("Lịch sử hợp đồng", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Kết quả", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Log cũ chưa ghi kết quả riêng", { exact: true })).toHaveCount(0);
  await expect(dialog).not.toContainText("ContractNumber");
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  const signed = page.getByRole("row").filter({ has: page.getByText("Ký hợp đồng", { exact: true }) });
  await signed.getByRole("button", { name: /Xem chi tiết nhật ký/ }).click();
  await expect(page.getByRole("dialog")).toContainText("HD-19");
  await expect(page.getByRole("dialog").getByText("Phiên bản", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("2.0");
  await expect(page.getByRole("dialog").getByText("Ghi nhận thành công", { exact: true })).toBeVisible();
});

test("wallet link opens the actual owner wallet instead of treating wallet ID as user ID", async ({ page }) => {
  const { paths, writes } = await setup(page);
  await page.getByRole("link", { name: "Ví #17", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/wallets\?userId=8$/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: /Huỳnh Tiến Duy.*#W17/ })).toBeVisible();
  expect(paths).toContain("/api/admin/wallets/8");
  expect(paths).not.toContain("/api/admin/wallets/17");
  expect(writes).toEqual([]);
});

test("withdrawal link fetches its record independently of list pagination and opens history", async ({ page }) => {
  const { paths, writes } = await setup(page);
  await page.getByRole("link", { name: "Yêu cầu rút tiền #999", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/withdrawals\?withdrawalId=999$/);
  await expect(page.getByText("#999", { exact: true })).toBeVisible();
  await expect(page.getByText("Lịch sử xử lý (ai đã xử lý yêu cầu này)", { exact: true })).toBeVisible();
  expect(paths).toContain("/api/withdrawals/999");
  expect(paths).not.toContain("/api/withdrawals/all");
  await page.getByRole("button", { name: "Xem tất cả yêu cầu" }).click();
  await expect(page).toHaveURL(/\/admin\/withdrawals$/);
  await expect(page.getByText("Chưa có yêu cầu rút tiền nào phù hợp bộ lọc.")).toBeVisible();
  expect(writes).toEqual([]);
});

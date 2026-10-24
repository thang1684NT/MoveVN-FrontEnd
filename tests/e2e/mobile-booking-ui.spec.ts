import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, role: "Customer" | "Owner", status = "Returning", staleOnConfirm = false, options: { contracts?: boolean } = {}) {
  const user = { userId: role === "Owner" ? 2 : 1, fullName: "Kiểm thử booking", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true };
  await page.addInitScript(({ user, role }) => {
    sessionStorage.setItem("movevn.auth.session", JSON.stringify({ token: { accessToken: "mock-only", refreshToken: "mock-only", sessionId: "mock", accessTokenJti: "mock", accessTokenExpiresAt: "2099-01-01T00:00:00Z", refreshTokenExpiresAt: "2099-01-01T00:00:00Z" }, user }));
    sessionStorage.setItem("movevn.auth.activeRole", role);
  }, { user, role });
  const now = Date.now();
  const booking = { id: 51, bookingCode: "BK-MOBILE", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City", customerName: "Khách kiểm thử",
    startDate: new Date(now - 86400000).toISOString(), endDate: new Date(now - 3600000).toISOString(), status,
    totalDays: 1, totalAmount: 500000, basePrice: 500000, discountPercent: 0, discountAmount: 0, platformFee: 50000,
    depositAmount: 100000, escrowAmount: 100000, escrowStatus: "Held", outstandingSurchargeAmount: 10000,
    pickupAddress: "TP HCM", returnAddress: "TP HCM", statusHistory: [], riskFactors: [],
    surchargeTerms: [{ id: 1, feeType: "ExcessMileage", calculationMethod: "PerKm", includedKm: 200, allowanceScope: "PerBooking", unitPrice: 5000 }] };
  let report = { id: 60, bookingId: 51, type: "CheckOut", version: 2, odometerKm: 1250, fuelLevel: "Đầy", damageNoted: false,
    actualReturnAt: new Date(now - 1800000).toISOString(), lateReturnFee: 20000, excessMileageFee: 250000, travelledKm: 250, includedKm: 200, excessKm: 50, pendingSurchargeAmount: 270000, outstandingSurchargeAmount: 0, createdAt: new Date(now).toISOString(), isCustomerConfirmed: false, images: [], revisions: [] as unknown[] };
  const contracts = options.contracts ? [{ id: 70, bookingId: 51, contractNumber: "HD-TEST", version: "1.0", status: "Active", ownerId: 2, customerId: 1, ownerSignStatus: "Signed", customerSignStatus: "Signed", createdAt: new Date(now).toISOString() }] : [];
  const requests: Array<{ path: string; body: any }> = [];
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()), path = url.pathname;
    let data: unknown = [];
    if (path === "/api/bookings/51/inspection-reports/60/pdf") {
      requests.push({ path, body: null });
      await route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7\n%%EOF" }); return;
    }
    if (path.endsWith("/contracts/by-booking/51")) data = contracts;
    else if (path.endsWith("/contracts/70/extend")) {
      const body = route.request().postDataJSON(); requests.push({ path, body });
      const updated = { ...contracts[0], id: 71, version: "1.1", status: "PendingSigning", ownerSignStatus: "Unsigned", customerSignStatus: "Unsigned" };
      contracts.push(updated); data = updated;
    }
    else if (path.endsWith("/contracts/70/pdf/grant")) {
      requests.push({ path, body: null }); await route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7\n%%EOF" }); return;
    }
    else if (path.endsWith("/auth/me")) data = user;
    else if (path.endsWith("/check-out/confirm")) {
      const body = route.request().postDataJSON(); requests.push({ path, body });
      if (staleOnConfirm) { report.version = 3; report.lateReturnFee = 10000; staleOnConfirm = false; }
      if (body.expectedVersion !== report.version) { await route.fulfill({ status: 400, json: { status: false, errors: ["Biên bản đã thay đổi. Vui lòng kiểm tra lại."] } }); return; }
      booking.status = "Returned"; report.isCustomerConfirmed = true; data = booking;
    } else if (path.endsWith("/check-out") && route.request().method() === "PATCH") {
      const body = route.request().postDataJSON(); requests.push({ path, body });
      report = { ...report, version: 3, odometerKm: body.odometerKm, actualReturnAt: body.actualReturnAt, revisions: [{ version: 3, reason: body.reason, createdAt: new Date().toISOString(), snapshotJson: JSON.stringify({ OdometerKm: body.odometerKm, LateReturnFee: 20000 }) }] };
      data = report;
    } else if (path.endsWith("/inspection-reports")) data = [report];
    else if (path.endsWith("/bookings/51")) data = booking;
    else if (path.endsWith("/bookings/my-bookings") || path.endsWith("/bookings/owner")) { requests.push({ path, body: Object.fromEntries(url.searchParams) }); data = { items: [booking], totalCount: 1, page: 1, pageSize: 15 }; }
    else if (path.includes("has-reviewed")) data = true;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("public") || path.includes("vehicles")) data = { items: [], totalCount: 0, page: 1, pageSize: 15 };
    await route.fulfill({ json: { status: true, success: true, code: "OK", data } });
  });
  await page.goto("/");
  await page.getByRole("tab", { name: role === "Owner" ? "Đơn thuê" : "Chuyến đi", exact: true }).click();
  await expect(page.getByText("BK-MOBILE", { exact: true })).toBeVisible();
  return requests;
}

test("mobile web customer sees fee, handover time and version before confirmation", async ({ page }) => {
  await setup(page, "Customer");
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  await expect(page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true })).toBeVisible();
  await expect(page.getByText(/Phụ phí trả trễ:.*Phiên bản 2/)).toBeVisible();
  await expect(page.getByText("Phụ thu chờ khách xác nhận", { exact: true })).toBeVisible();
  await page.getByText(/Phụ phí trả trễ:.*Phiên bản 2/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("customer-checkout.png"), fullPage: true });
});

test("mobile web confirmation submits the viewed version and waits for owner receipt", async ({ page }) => {
  const requests = await setup(page, "Customer");
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  await page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).screenshot({ path: test.info().outputPath("checkout-confirmation-button.png"), animations: "disabled" });
  await page.screenshot({ path: test.info().outputPath("checkout-confirmation.png"), fullPage: true, animations: "disabled" });
  await expect(page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Qua ví MoveVN trên web/app", exact: true }).click();
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).click();
  await expect.poll(() => requests.find(r => r.path.endsWith("/check-out/confirm"))?.body).toEqual({ expectedVersion: 2, paymentMethod: "Wallet" });
  await expect(page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true })).toHaveCount(0);
});

test("mobile web reloads a stale report and requires a new explicit confirmation", async ({ page }) => {
  const requests = await setup(page, "Customer", "Returning", true);
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  await page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await page.getByRole("button", { name: "Qua ví MoveVN trên web/app", exact: true }).click();
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).click();
  await expect(page.getByText(/Hãy kiểm tra lại biên bản và phụ phí/)).toBeVisible();
  await expect(page.getByText(/Phụ phí trả trễ:.*Phiên bản 3/)).toBeVisible();
  expect(requests.filter(r => r.path.endsWith("/check-out/confirm"))).toHaveLength(1);
  await page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await page.getByRole("button", { name: "Qua ví MoveVN trên web/app", exact: true }).click();
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).click();
  await expect.poll(() => requests.filter(r => r.path.endsWith("/check-out/confirm")).map(r => r.body.expectedVersion)).toEqual([2, 3]);
});

test("mobile web owner edits the displayed version and sees updated history", async ({ page }) => {
  const requests = await setup(page, "Owner");
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí" }).click();
  await page.getByRole("textbox", { name: "Kilomet trả xe", exact: true }).fill("1300");
  await page.getByRole("textbox", { name: "Lý do sửa", exact: true }).fill("Đối chiếu lại bàn giao");
  await page.getByRole("button", { name: "Lưu phiên bản mới", exact: true }).click();
  await expect(page.getByText(/Phụ phí trả trễ:.*Phiên bản 3/)).toBeVisible();
  expect(requests.find(r => r.path.endsWith("/check-out"))?.body).toMatchObject({ expectedVersion: 2, odometerKm: 1300 });
  await expect(page.getByText(/Đối chiếu lại bàn giao/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("owner-checkout.png"), fullPage: true });
});

test("mobile web list submits combined search and date filters", async ({ page }) => {
  const requests = await setup(page, "Customer");
  await page.getByRole("textbox", { name: "Tìm đơn thuê", exact: true }).fill("BK-MOBILE");
  await page.getByRole("textbox", { name: "Từ ngày (YYYY-MM-DD)", exact: true }).fill("2026-10-01");
  await page.getByRole("textbox", { name: "Đến ngày (YYYY-MM-DD)", exact: true }).fill("2026-10-31");
  await page.getByRole("button", { name: "Áp dụng bộ lọc", exact: true }).click();
  await expect.poll(() => requests.at(-1)?.body).toMatchObject({ keyword: "BK-MOBILE", fromDate: "2026-10-01", toDate: "2026-10-31", page: "1" });
  await page.screenshot({ path: test.info().outputPath("booking-list.png"), fullPage: true });
});


test("mobile shows excess mileage and final balance before consent, and downloads the checkout PDF", async ({ page }) => {
  const requests = await setup(page, "Customer");
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  await page.getByText("Kiểm tra biên bản và xác nhận trả xe", { exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await expect(page.getByText("Phụ phí vượt km: 250.000 đ", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("270.000 đ", { exact: true }).last()).toBeVisible();
  await expect(page.getByText(/thu toàn bộ phụ phí đã hiển thị/).last()).toBeVisible();
  await page.getByRole("button", { name: "Xem lại biên bản", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF check-out", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("MoveVN-51-CheckOut-v2.pdf");
  expect(requests.some(r => r.path === "/api/bookings/51/inspection-reports/60/pdf")).toBe(true);
});

test("owner can extend the latest active contract and download its PDF", async ({ page }) => {
  const requests = await setup(page, "Owner", "InProgress", false, { contracts: true });
  await page.getByText("BK-MOBILE", { exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF hợp đồng v1.0", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("hop-dong-70-v1.0.pdf");
  await page.getByRole("button", { name: "Gia hạn hợp đồng", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("contract-actions.png") });
  await page.getByRole("button", { name: "Gia hạn hợp đồng", exact: true }).click();
  await page.getByRole("textbox", { name: "Số ngày gia hạn", exact: true }).fill("91");
  await page.getByRole("button", { name: "Xác nhận gia hạn", exact: true }).click();
  await expect(page.getByText("Số ngày gia hạn phải từ 1 đến 90.", { exact: true })).toBeVisible();
  expect(requests.filter(r => r.path.endsWith("/extend"))).toHaveLength(0);
  await page.getByRole("textbox", { name: "Số ngày gia hạn", exact: true }).fill("2");
  await page.getByRole("button", { name: "Xác nhận gia hạn", exact: true }).click();
  await expect(page.getByText(/v1.1.*HD-TEST/)).toBeVisible();
  expect(requests.find(r => r.path.endsWith("/extend"))?.body).toEqual({ additionalDays: 2 });
});

test("customer sees the contract but cannot initiate an owner extension", async ({ page }) => {
  await setup(page, "Customer", "InProgress", false, { contracts: true });
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await expect(page.getByText(/v1.0.*HD-TEST/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Gia hạn hợp đồng", exact: true })).toHaveCount(0);
});

test("owner editor requires a valid check-in reading before previewing mileage", async ({ page }) => {
  await setup(page, "Owner", "Returning");
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true }).click();
  // The existing checkout report prevents duplicate creation; the editor uses the same booked mileage policy.
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí", exact: true }).click();
  await page.getByRole("textbox", { name: "Kilomet trả xe", exact: true }).fill("1300");
  // This fixture has no check-in reading, so the preview must request reconciliation rather than invent a fee.
  await expect(page.getByText("Cần số km nhận và trả xe hợp lệ để tính phí vượt km.", { exact: true })).toBeVisible();
});

test("booking overview opens a participant profile and returns to the same booking", async ({ page }) => {
  await setup(page, "Customer");
  await page.route("**/api/users/2/profile", route => route.fulfill({ json: { success: true, data: {
    userId: 2, fullName: "Chủ xe kiểm thử", isOwner: true, isVerified: true, createdAt: "2026-01-01T00:00:00Z",
    totalTrips: 12, averageRating: 4.8, totalReviews: 3, totalVehicles: 0, vehicles: [], reviews: [],
  } } }));
  await page.getByText("BK-MOBILE", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Tải PDF check-out", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Chủ xe: #2", exact: true }).click();
  await expect(page.getByText("Chủ xe kiểm thử", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  await expect(page.getByRole("link", { name: "Mở Trả xe · Check-out", exact: true })).toBeVisible();
});

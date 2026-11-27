import { test, expect, type Page } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["camera"] });

async function failCameraRequests(page: Page, name: string, count: number) {
  await page.addInitScript(({ name, count }) => {
    const state = { requests: 0, failures: count, errors: [] as string[] };
    Object.assign(window, { inspectionCameraTest: state });
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async constraints => {
      state.requests++;
      if (state.failures > 0) { state.failures--; state.errors.push(name); throw new DOMException("Simulated camera failure", name); }
      try { return await original(constraints); }
      catch (cause) { state.errors.push(cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause)); throw cause; }
    };
  }, { name, count });
}

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const diagnostics = await page.evaluate(() => {
    const preview = document.querySelector("video");
    return {
      camera: (window as unknown as { inspectionCameraTest?: unknown }).inspectionCameraTest,
      dialog: document.querySelector('[role="dialog"]')?.textContent,
      video: preview ? { readyState: preview.readyState, width: preview.videoWidth, paused: preview.paused, error: preview.error?.message, tracks: (preview.srcObject as MediaStream | null)?.getTracks().map(track => ({ state: track.readyState, muted: track.muted })) } : null,
    };
  });
  await info.attach("camera-state", { body: JSON.stringify(diagnostics, null, 2), contentType: "application/json" });
});

test("camera recovers automatically when the device is temporarily busy", async ({ page }) => {
  await failCameraRequests(page, "NotReadableError", 2);
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
  await expect(page.getByLabel("Ảnh đã chọn", { exact: true }).getByRole("img")).toHaveCount(1);
});

test("camera permission denial offers a deliberate retry without repeated permission requests", async ({ page }) => {
  await failCameraRequests(page, "NotAllowedError", 1);
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBe(1);
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Thử mở lại camera", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
});

test("camera retries stop after the limit and the owner can retry manually", async ({ page }) => {
  await failCameraRequests(page, "NotReadableError", 4);
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBe(4);
  await page.getByRole("button", { name: "Thử mở lại camera", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
});

test("camera releases a stream that arrives after the modal is closed", async ({ page }) => {
  await page.addInitScript(() => {
    const state = { stream: null as MediaStream | null, release: null as (() => void) | null };
    Object.assign(window, { inspectionCameraTest: state });
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async constraints => {
      const stream = await original(constraints);
      state.stream = stream;
      return new Promise<MediaStream>(resolve => { state.release = () => resolve(stream); });
    };
  });
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { inspectionCameraTest: { release: unknown } }).inspectionCameraTest.release))).toBe(true);
  await page.getByRole("dialog").getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
  await page.evaluate(() => (window as unknown as { inspectionCameraTest: { release: () => void } }).inspectionCameraTest.release());
  await expect.poll(() => page.evaluate(() => (window as unknown as { inspectionCameraTest: { stream: MediaStream } }).inspectionCameraTest.stream.getTracks().every(track => track.readyState === "ended"))).toBe(true);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const width of [390, 1280]) {
  for (const vehicleType of ["Car", "Motorbike"]) {
    test(`photo guidance permits missing angles and previews replacements (${vehicleType}, ${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true, vehicleType }, reports: [] });
      const guide = page.getByRole("region", { name: "Hướng dẫn chụp xe", exact: true });
      await expect(guide).toBeVisible();
      await expect(guide.getByRole("heading", { name: "Tổng quan nội thất", exact: true })).toHaveCount(vehicleType === "Car" ? 1 : 0);
      const photo = { name: "front.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jLnoAAAAASUVORK5CYII=", "base64") };
      await page.getByLabel("Chọn ảnh · Mặt trước", { exact: true }).setInputFiles(photo);
      await expect(guide.getByText("Đã gắn watermark · Bấm ảnh để phóng to", { exact: true })).toBeVisible();
      await guide.getByRole("button", { name: "Phóng to ảnh đã chọn 1", exact: true }).click();
      const viewer = page.getByRole("dialog").last();
      await expect(viewer.locator("img")).toBeVisible();
      await viewer.getByRole("button", { name: /Đóng/ }).click();
      await page.getByLabel("Chọn ảnh · Mặt trước", { exact: true }).setInputFiles({ ...photo, name: "replacement.png" });
      await expect(guide.getByText("replacement.png", { exact: true })).toBeVisible();
      let submitted = "";
      await page.route("**/api/bookings/51/check-in", async route => {
        submitted = route.request().postData() ?? "";
        await route.fulfill({ json: { success: true, data: { id: 99, images: [] } } });
      });
      const send = page.getByRole("button", { name: "Xác nhận tạo biên bản Check-in", exact: true });
      await send.click();
      const prompt = page.getByRole("dialog", { name: /góc chưa chụp/ });
      await expect(prompt).toBeVisible();
      expect(submitted).toBe("");
      await prompt.getByRole("button", { name: "Chụp bổ sung", exact: true }).click();
      await expect(guide.getByText("replacement.png", { exact: true })).toBeVisible();
      await send.click();
      await prompt.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
      await expect.poll(() => submitted).toContain('name="photoCategories"');
      expect(submitted).toContain("Front");
    });
  }
}

async function setup(page: Page, role: "Owner" | "Customer" | "Staff" | "Admin", completed = false, options: { booking?: Record<string, unknown>; reports?: unknown[] } = {}) {
  await page.addInitScript(({ role }) => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "checkout-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: role === "Owner" ? 2 : 1, fullName: "Người kiểm thử", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true },
  })), { role });
  const now = Date.now();
  const booking = { id: 51, bookingCode: "BK-TEST", customerId: 1, ownerId: 2, vehicleId: 91, vehicleName: "Honda City",
    startDate: new Date(now - 86400000).toISOString(), endDate: new Date(now - 3600000).toISOString(),
    status: completed ? "Completed" : "Returning", totalDays: 1, totalAmount: 500000, basePrice: 500000, platformFee: 50000,
    depositAmount: 100000, escrowAmount: 100000, escrowStatus: "Held", outstandingSurchargeAmount: completed ? 100000 : 0,
    pickupAddress: "TP HCM", returnAddress: "TP HCM", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [], ...options.booking };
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
    } else if (path.endsWith("/inspection-reports")) data = options.reports ?? [report];
    else if (path.endsWith("/bookings/51")) data = booking;
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { success: true, data } });
  });
  const view = completed || ["Pending", "Approved", "Cancelled", "Rejected"].includes(String(booking.status)) ? "" : booking.status === "DepositPaid" ? "/check-in" : "/check-out";
  await page.goto(`/${role.toLowerCase()}/bookings/51${view}`);
  return edits;
}

for (const role of ["Staff", "Admin"] as const) {
  test(`${role} can confirm an existing check-in report with a required reason`, async ({ page }) => {
    const report = { id: 59, bookingId: 51, type: "CheckIn", version: 1, odometerKm: 1000, isCustomerConfirmed: false, requiresRevision: false, createdAt: new Date().toISOString(), images: [] };
    await setup(page, role, false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [report] });
    const requests: unknown[] = [];
    await page.route("**/bookings/51/check-in/confirm/override", async route => {
      requests.push(route.request().postDataJSON());
      await route.fulfill({ json: { success: true, data: { id: 51, status: "InProgress", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] } } });
    });
    await page.getByRole("button", { name: "Xác nhận check-in thay khách", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Nhân viên xác nhận check-in", exact: true });
    await expect(dialog.getByRole("button", { name: "Xác nhận check-in", exact: true })).toBeDisabled();
    await dialog.locator("textarea").fill("Đã kiểm tra bàn giao; khách không thể xác nhận nhận xe.");
    await dialog.getByRole("button", { name: "Xác nhận check-in", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    expect(requests).toEqual([{ reason: "Đã kiểm tra bàn giao; khách không thể xác nhận nhận xe." }]);
    await expect(page.getByRole("button", { name: "Xác nhận check-in thay khách", exact: true })).toHaveCount(0);
  });
}

test("Staff cannot confirm a check-in report awaiting revision", async ({ page }) => {
  await setup(page, "Staff", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [{ id: 59, bookingId: 51, type: "CheckIn", version: 2, requiresRevision: true, revisionReason: "Cần chụp lại đồng hồ km", isCustomerConfirmed: false, createdAt: new Date().toISOString(), images: [] }] });
  await expect(page.getByRole("button", { name: "Xác nhận check-in thay khách", exact: true })).toBeDisabled();
});

test("customer requests a check-in revision with a reason and cannot confirm the rejected report", async ({ page }) => {
  const report = { id: 59, bookingId: 51, type: "CheckIn", version: 3, odometerKm: 1000, isCustomerConfirmed: false, requiresRevision: false, createdAt: new Date().toISOString(), images: [] };
  await setup(page, "Customer", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [report] });
  const requests: unknown[] = [];
  await page.route("**/bookings/51/check-in/revision-request", async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { success: true, data: { ...report, version: 4, requiresRevision: true, revisionReason: "Sai số km, cần chụp lại đồng hồ" } } });
  });
  await page.getByRole("button", { name: "Không đồng ý biên bản / Yêu cầu lập lại" }).click();
  const dialog = page.getByRole("dialog", { name: "Không đồng ý biên bản nhận xe" });
  await expect(dialog.getByRole("button", { name: "Gửi yêu cầu lập lại" })).toBeDisabled();
  await dialog.getByLabel("Lý do không đồng ý").fill("Sai số km, cần chụp lại đồng hồ");
  await dialog.getByRole("button", { name: "Gửi yêu cầu lập lại" }).click();
  await expect(dialog).not.toBeVisible();
  expect(requests).toEqual([{ expectedVersion: 3, reason: "Sai số km, cần chụp lại đồng hồ" }]);
  await expect(page.getByText("Khách yêu cầu lập lại", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đồng ý biên bản và nhận xe" })).toHaveCount(0);
});

test("owner can create a replacement for a rejected check-in report", async ({ page }) => {
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [{ id: 59, bookingId: 51, type: "CheckIn", version: 4, requiresRevision: true, revisionReason: "Sai số km", createdAt: new Date().toISOString(), images: [] }] });
  await expect(page.getByText("Khách yêu cầu lập lại", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gửi lại biên bản đã sửa" })).toBeVisible();
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
});

test("customer confirms the displayed check-in version after the owner corrects it", async ({ page }) => {
  await setup(page, "Customer", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [{ id: 59, bookingId: 51, type: "CheckIn", version: 5, requiresRevision: false, isCustomerConfirmed: false, createdAt: new Date().toISOString(), images: [] }] });
  const request = page.waitForRequest("**/bookings/51/check-in/confirm-version");
  await page.route("**/bookings/51/check-in/confirm-version", route => route.fulfill({ json: { success: true, data: { id: 51, status: "InProgress", statusHistory: [], pricingDetails: [], riskFactors: [] } } }));
  await page.getByRole("button", { name: "Đồng ý biên bản và nhận xe" }).click();
  expect((await request).postDataJSON()).toEqual({ expectedVersion: 5 });
});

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

test("owner can start an available early check-in and sees the backend reason when blocked", async ({ page }) => {
  const startDate = new Date(Date.now() + 3600000).toISOString();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: true }, reports: [] });
  await expect(page.getByRole("button", { name: "Xác nhận tạo biên bản Check-in", exact: true })).toBeVisible();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: false, checkInUnavailableReason: "Xe chưa trống" }, reports: [] });
  await expect(page.getByRole("button", { name: "Xác nhận tạo biên bản Check-in", exact: true })).toHaveCount(0);
  await expect(page.getByText("Xe chưa trống", { exact: false })).toBeVisible();
});

test("customer can confirm early pickup only with an available unconfirmed check-in", async ({ page }) => {
  await setup(page, "Customer", false, {
    booking: { status: "DepositPaid", startDate: new Date(Date.now() + 3600000).toISOString(), canCheckInNow: true },
    reports: [{ id: 12, type: "CheckIn", createdAt: new Date().toISOString(), damageNoted: false, isCustomerConfirmed: false, images: [] }],
  });
  await expect(page.getByRole("button", { name: "Đồng ý biên bản và nhận xe", exact: true })).toBeVisible();
});

test("expired deposit does not expose payment actions", async ({ page }) => {
  await setup(page, "Customer", false, { booking: { status: "Approved", startDate: new Date(Date.now() + 3600000).toISOString(), paymentDueAt: new Date(Date.now() - 1000).toISOString() }, reports: [] });
  await expect(page.getByText("Booking không còn hiệu lực để nhận cọc", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Thanh toán qua PayOS|Thanh toán bằng ví/ })).toHaveCount(0);
});

test("customer confirmation sends the displayed checkout version", async ({ page }) => {
  const now = new Date().toISOString();
  await setup(page, "Customer", false, { reports: [{ id: 60, type: "CheckOut", version: 2, actualReturnAt: now, lateReturnFee: 10000, createdAt: now, isCustomerConfirmed: false, images: [] }] });
  let body: unknown;
  await page.route("**/api/bookings/51/check-out/confirm", async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { id: 51, status: "Returned", statusHistory: [] } } });
  });
  await page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true })).toBeDisabled();
  await expect(page.getByRole("radio", { name: "Qua ví MoveVN trên web/app", exact: true })).not.toBeChecked();
  await expect(page.getByRole("radio", { name: /Trả trực tiếp cho chủ xe/ })).not.toBeChecked();
  expect(body).toBeUndefined();
  await page.getByRole("radio", { name: "Qua ví MoveVN trên web/app", exact: true }).check();
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).click();
  await expect.poll(() => body).toEqual({ expectedVersion: 2, paymentMethod: "Wallet" });
});

test("owner can confirm receipt when the returned trip has no other sidebar actions", async ({ page }) => {
  await setup(page, "Owner", false, { booking: { status: "Returned", escrowStatus: "Held" } });
  let calls = 0;
  await page.route("**/api/bookings/51/check-out/confirm-receipt", async route => {
    expect(route.request().method()).toBe("POST"); calls++;
    await route.fulfill({ json: { success: true, data: { id: 51, ownerId: 2, customerId: 1, status: "Completed", escrowStatus: "Held", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] } } });
  });
  await expect(page.getByRole("heading", { name: "Trả xe · Check-out", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true }).click();
  await expect.poll(() => calls).toBe(1);
  await expect(page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true })).toHaveCount(0);
});

test("customer cannot confirm the owner's receipt of a returned vehicle", async ({ page }) => {
  await setup(page, "Customer", false, { booking: { status: "Returned" } });
  await expect(page.getByRole("button", { name: "Xác nhận đã nhận xe", exact: true })).toHaveCount(0);
});

test("completed trip explicitly displays outstanding fees", async ({ page }) => {
  await setup(page, "Customer", true);
  await expect(page.getByText("Còn phụ thu chưa thanh toán: 100.000đ", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thanh toán qua ví MoveVN", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đồng ý biên bản và phụ phí" })).toHaveCount(0);
});


test("owner sees mileage fee update while editing and both parties can download reports", async ({ page }) => {
  const reports = [
    { id: 59, bookingId: 51, type: "CheckIn", version: 1, odometerKm: 1000, createdAt: new Date().toISOString(), images: [] },
    { id: 60, bookingId: 51, type: "CheckOut", version: 1, odometerKm: 1250, actualReturnAt: new Date(Date.now() - 60000).toISOString(),
      createdAt: new Date().toISOString(), excessMileageFee: 250000, pendingSurchargeAmount: 250000, travelledKm: 250, includedKm: 200, excessKm: 50, images: [] },
  ];
  const booking = { surchargeTerms: [{ id: 1, feeType: "ExcessMileage", calculationMethod: "PerKm", includedKm: 200, allowanceScope: "PerBooking", unitPrice: 5000 }] };
  await setup(page, "Owner", false, { booking, reports });
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Phí vượt km dự tính: 250.000đ", { exact: false })).toBeVisible();
  await dialog.getByLabel("Kilomet trả xe sửa").fill("1300");
  await expect(dialog.getByText("Phí vượt km dự tính: 500.000đ", { exact: false })).toBeVisible();
  await dialog.getByLabel("Kilomet trả xe sửa").fill("1200");
  await expect(dialog.getByText("Phí vượt km dự tính: 0đ", { exact: false })).toBeVisible();
  await setup(page, "Customer", false, { booking, reports });
  await page.goto("/customer/bookings/51/check-in");
  await expect(page.getByRole("button", { name: "Tải PDF check-in", exact: true })).toBeVisible();
  await page.goto("/customer/bookings/51/check-out");
  await expect(page.getByRole("button", { name: "Tải PDF check-out", exact: true })).toBeVisible();
  await expect(page.getByText("Tổng phụ thu còn lại", { exact: true }).locator("..").getByText("250.000đ", { exact: true })).toBeVisible();
  await page.route("**/api/bookings/51/inspection-reports/60/pdf", route => {
    expect(new URL(route.request().url()).pathname).toBe("/api/bookings/51/inspection-reports/60/pdf");
    return route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7\n%%EOF" });
  });
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF check-out", exact: true }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("MoveVN-51-CheckOut-v1.pdf");
});


test("inspection photos fit their frames and open a full-size view", async ({ page }) => {
  await page.route("https://res.cloudinary.com/test-cloud/image/upload/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#365d70"/><rect x="25" y="470" width="350" height="100" fill="#12202a"/><text x="40" y="510" fill="white" font-size="18">MoveVN CHECK-OUT</text></svg>' }));
  const report = { id: 60, type: "CheckOut", version: 1, createdAt: new Date().toISOString(), damageNoted: false,
    images: [{ id: 52, imageUrl: "https://res.cloudinary.com/test-cloud/image/upload/v1/portrait.png" }] };
  await setup(page, "Customer", false, { reports: [report] });
  const gallery = page.getByLabel("Ảnh biên bản", { exact: true }).first();
  const img = gallery.getByRole("img").first();
  await expect(img).toHaveAttribute("src", /e_trim:10:white/);
  await expect(img).toHaveCSS("object-fit", "contain");
  const box = await img.boundingBox(); expect(box!.width).toBeGreaterThan(200); expect(box!.height).toBeGreaterThan(150);
  await gallery.screenshot({ path: test.info().outputPath("inspection-photo-gallery.png") });
  await gallery.getByRole("button", { name: "Xem ảnh biên bản 1", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Ảnh biên bản 1/1", exact: true });
  await expect(dialog.getByRole("img", { name: "Ảnh biên bản phóng to" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Mở ảnh gốc", exact: true })).toHaveAttribute("href", report.images[0].imageUrl);
  await dialog.screenshot({ path: test.info().outputPath("inspection-photo-large.png") });
});

test("legacy late checkout requires an explicit policy proposal in a new report version", async ({ page }) => {
  const report = { id: 60, type: "CheckOut", version: 1, odometerKm: 1200, actualReturnAt: new Date(Date.now() - 60000).toISOString(), createdAt: new Date().toISOString(), damageNoted: false,
    lateReturnFee: 0, lateReturnFeeStatus: "MissingPolicy", lateReturnFeeNote: "Trả trễ nhưng đơn chưa lưu điều khoản phí trả trễ. Số 0đ hiện tại chưa phải kết quả đối soát.", proposedLateReturnFee: 80000, images: [] };
  const edits = await setup(page, "Owner", false, { reports: [report] });
  await expect(page.getByRole("alert").filter({ hasText: "chưa lưu điều khoản" })).toBeVisible();
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Bổ sung chính sách phí trả trễ hiện tại")).not.toBeChecked();
  await dialog.getByLabel("Bổ sung chính sách phí trả trễ hiện tại").check();
  await dialog.getByLabel("Lý do sửa biên bản").fill("Đề xuất phụ phí trả trễ cho khách kiểm tra");
  await dialog.getByRole("button", { name: "Lưu phiên bản mới", exact: true }).click();
  await expect.poll(() => edits.length).toBe(1);
  expect(edits[0]).toMatchObject({ expectedVersion: 1, applyCurrentLateReturnPolicy: true });
});


test("owner can checkout immediately after an early confirmed pickup", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Owner", false, { booking: {
    status: "InProgress", startDate: new Date(now + 3600000).toISOString(), endDate: new Date(now + 90000000).toISOString(),
    statusHistory: [{ toStatus: "InProgress", createdAt: new Date(now - 1000).toISOString() }],
  }, reports: [{ id: 12, type: "CheckIn", createdAt: new Date(now - 2000).toISOString(), isCustomerConfirmed: true, images: [] }] });
  await expect(page.getByRole("button", { name: "Xác nhận tạo biên bản Check-out", exact: true })).toBeVisible();
  await expect(page.locator('input[type="datetime-local"]')).toBeVisible();
});

test("customer can confirm checkout before scheduled pickup after early handover", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Customer", false, { booking: {
    status: "Returning", startDate: new Date(now + 3600000).toISOString(), endDate: new Date(now + 90000000).toISOString(),
    statusHistory: [{ toStatus: "InProgress", createdAt: new Date(now - 1000).toISOString() }],
  }});
  await expect(page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true })).toBeVisible();
});


const manualTerms = [
  { id: 201, feeType: "Cleaning", name: "Vệ sinh xe", calculationMethod: "Fixed", unitPrice: 100000 },
  { id: 202, feeType: "Custom", name: "Phụ thu riêng", calculationMethod: "PerHour", unitPrice: 40000, maxAmount: 90000 },
  { id: 203, feeType: "ExcessMileage", name: "Vượt km", calculationMethod: "PerKm", unitPrice: 5000, includedKm: 100, allowanceScope: "PerBooking" },
];

test("owner selects checkout fees with reasons and capped amounts in a new report version", async ({ page }) => {
  const edits = await setup(page, "Owner", false, { booking: { surchargeTerms: manualTerms } });
  await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí" }).click();
  const dialog = page.getByRole("dialog", { name: "Sửa biên bản trước khi khách xác nhận" });
  await dialog.getByRole("checkbox", { name: /Vệ sinh xe/ }).check();
  await dialog.getByLabel("Lý do Vệ sinh xe", { exact: true }).fill("Bùn đất trong xe");
  await dialog.getByRole("checkbox", { name: /Phụ thu riêng/ }).check();
  await dialog.getByLabel("Số lượng Phụ thu riêng", { exact: true }).fill("3");
  await dialog.getByLabel("Lý do Phụ thu riêng", { exact: true }).fill("Phát sinh 3 giờ");
  await expect(dialog.getByText("Tạm tính Phụ thu riêng: 90.000đ", { exact: true })).toBeVisible();
  await dialog.getByLabel("Lý do sửa biên bản").fill("Đối chiếu các phụ thu");
  await page.screenshot({ path: "test-results/checkout-selected-surcharges.png", fullPage: true });
  await dialog.getByRole("button", { name: "Lưu phiên bản mới" }).click();
  await expect.poll(() => edits.length).toBe(1);
  expect(edits[0].additionalSurcharges).toEqual([{ termId: 201, quantity: 1, note: "Bùn đất trong xe" }, { termId: 202, quantity: 3, note: "Phát sinh 3 giờ" }]);
});

test("customer sees selected fees, reasons and odometer comparison before consent", async ({ page }) => {
  await setup(page, "Customer", false, { reports: [{ id: 60, type: "CheckOut", version: 1, createdAt: new Date().toISOString(),
    initialOdometerKm: 1000, odometerKm: 1250, travelledKm: 250, includedKm: 100, excessKm: 150, excessMileageFee: 750000,
    pendingSurchargeAmount: 850000, additionalSurcharges: [{ termId: 201, name: "Vệ sinh xe", quantity: 1, unitPrice: 100000, amount: 100000, note: "Bùn đất trong xe" }], images: [], isCustomerConfirmed: false,
  }] });
  await expect(page.getByText(/Đối chiếu công-tơ-mét: nhận 1.000 km/)).toBeVisible();
  await expect(page.getByText(/Vệ sinh xe .*Bùn đất trong xe/)).toBeVisible();
  await expect(page.getByText("Tổng phụ thu còn lại", { exact: true }).locator("..").getByText("850.000đ", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true })).toBeVisible();
});


test("owner submits selected fees alongside checkout odometer readings", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Owner", false, { booking: { status: "InProgress", surchargeTerms: manualTerms }, reports: [
    { id: 12, type: "CheckIn", createdAt: new Date(now - 86400000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] },
  ] });
  let upload = "";
  await page.route("**/api/bookings/51/check-out", async route => {
    upload = route.request().postDataBuffer()?.toString() ?? "";
    await route.fulfill({ json: { success: true, data: { id: 60, type: "CheckOut" } } });
  });
  await page.locator('input[type="datetime-local"]').fill(new Date(now - 60000).toISOString().slice(0, 16));
  await page.getByPlaceholder("Ví dụ: 15800", { exact: true }).fill("1250");
  await expect(page.getByText("Đồng hồ nhận xe: 1.000 km · Đồng hồ trả xe: 1.250 km", { exact: true })).toBeVisible();
  await expect(page.getByText("Phí vượt km dự tính: 750.000đ (5.000đ/km)", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: /Vệ sinh xe/ }).check();
  await expect(page.getByLabel("Chọn ảnh · Mặt trước", { exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
  await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();

  await page.getByRole("button", { name: "Xác nhận tạo biên bản Check-out", exact: true }).click();
  await page.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
  await expect(page.getByText("Phụ thu cần số lượng hợp lệ và lý do phát sinh (tối đa 1000 ký tự).", { exact: true })).toBeVisible();
  expect(upload).toBe("");
  await page.getByLabel("Lý do Vệ sinh xe", { exact: true }).fill("Bùn đất trong xe");
  await page.getByRole("button", { name: "Xác nhận tạo biên bản Check-out", exact: true }).click();
  await page.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
  await expect.poll(() => upload.length).toBeGreaterThan(0);
  expect(upload).toContain('name="additionalSurcharges[0].termId"');
  expect(upload).toContain('name="additionalSurcharges[0].quantity"');
  expect(upload).toContain("Bùn đất trong xe");
  expect(upload).toContain('name="odometerKm"');
  expect(upload).toContain("1250");
});


test("shared booking page allows the customer to confirm pickup inside the early window", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Customer", false, { booking: { status: "DepositPaid", canCheckInNow: true,
    startDate: new Date(now + 3600000).toISOString(), endDate: new Date(now + 90000000).toISOString(),
    checkInOpensAt: new Date(now - 3600000).toISOString(),
  }, reports: [{ id: 12, type: "CheckIn", createdAt: new Date(now).toISOString(), odometerKm: 15000, fuelLevel: "50%", isCustomerConfirmed: false, images: [] }] });
  await page.goto("/booking/51/check-in");
  await expect(page.getByRole("button", { name: "Đồng ý biên bản và nhận xe", exact: true })).toBeVisible();
  await expect(page.getByText(/Nút xác nhận sẽ mở sau thời điểm nhận xe/)).toHaveCount(0);
  let confirmed = false;
  await page.route("**/api/bookings/51/check-in/confirm-version", async route => {
    confirmed = true;
    await route.fulfill({ json: { success: true, data: { id: 51, status: "InProgress", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [], startDate: new Date(now + 3600000).toISOString(), endDate: new Date(now + 90000000).toISOString() } } });
  });
  await page.getByRole("button", { name: "Đồng ý biên bản và nhận xe", exact: true }).click();
  await expect.poll(() => confirmed).toBe(true);
});

test("shared booking page lets the owner create an early check-in and respects server rejection", async ({ page }) => {
  const startDate = new Date(Date.now() + 3600000).toISOString();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: true }, reports: [] });
  await page.goto("/booking/51/check-in");
  await expect(page.getByRole("button", { name: "Xác nhận tạo biên bản Check-in", exact: true })).toBeVisible();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: false, checkInUnavailableReason: "Xe chưa trống" }, reports: [] });
  await page.goto("/booking/51/check-in");
  await expect(page.getByRole("button", { name: "Xác nhận tạo biên bản Check-in", exact: true })).toHaveCount(0);
  await expect(page.getByText("Xe chưa trống", { exact: false })).toBeVisible();
});


test("shared checkout defaults to device time and supports multiple helmets", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Owner", false, { booking: { status: "InProgress", surchargeTerms: [
    { id: 401, feeType: "Custom", name: "Mất mũ bảo hiểm", calculationMethod: "Fixed", unitPrice: 100000 },
  ] }, reports: [{ id: 12, type: "CheckIn", createdAt: new Date(now - 86400000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] }] });
  await page.goto("/booking/51/check-out");
  const time = page.locator('input[type="datetime-local"]');
  const defaultTime = await time.inputValue();
  expect(defaultTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const difference = await time.evaluate(input => Math.abs(Date.now() - new Date((input as HTMLInputElement).value).getTime()));
  expect(difference).toBeLessThan(120000);
  await time.fill("2020-01-01T10:00");
  await page.getByRole("button", { name: "Lấy giờ hiện tại", exact: true }).click();
  expect(await time.inputValue()).not.toBe("2020-01-01T10:00");
  await page.getByRole("checkbox", { name: /Mất mũ bảo hiểm/ }).check();
  await page.getByLabel("Số lượng Mất mũ bảo hiểm", { exact: true }).fill("3");
  await page.getByLabel("Lý do Mất mũ bảo hiểm", { exact: true }).fill("Thiếu 3 mũ");
  await expect(page.getByText("Tạm tính Mất mũ bảo hiểm: 300.000đ", { exact: true })).toBeVisible();
});


test("customer can choose external checkout payment on the shared booking page", async ({ page }) => {
  await setup(page, "Customer"); await page.goto("/booking/51/check-out");
  await page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true }).click();
  await page.getByRole("button", { name: "Tôi đã bàn giao xe · Tiếp tục", exact: true }).click();
  await page.getByRole("radio", { name: /Trả trực tiếp cho chủ xe/ }).check();
  await expect(page.getByText(/Không trừ ví MoveVN/)).toBeVisible();
  let body: unknown;
  await page.route("**/api/bookings/51/check-out/confirm", async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { id: 51, status: "Returned", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] } } });
  });
  await page.getByRole("button", { name: "Đồng ý và xác nhận trả xe", exact: true }).click();
  await expect.poll(() => body).toEqual({ expectedVersion: 1, paymentMethod: "External" });
});

test("owner confirms outside payment only after recording receipt", async ({ page }) => {
  await setup(page, "Owner", true, { booking: { outstandingSurchargeAmount: 150000, externalPendingSurchargeAmount: 150000 } });
  const confirm = page.getByRole("button", { name: "Xác nhận đã nhận đủ tiền phụ thu trực tiếp", exact: true });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Ghi chú nhận tiền trực tiếp", { exact: true }).fill("Đã nhận đủ 150.000đ chuyển khoản");
  let body: unknown;
  await page.route("**/api/bookings/51/surcharges/payment", async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { id: 51, outstandingSurchargeAmount: 0 } } });
  });
  await confirm.click();
  await expect.poll(() => body).toEqual({ action: "ConfirmExternal", expectedVersion: 1, note: "Đã nhận đủ 150.000đ chuyển khoản" });
});

for (const status of ["Returned", "Completed"]) {
  test(`owner sees external payment confirmation beside checkout when trip is ${status}`, async ({ page }) => {
    await setup(page, "Owner", status === "Completed", { booking: {
      status, outstandingSurchargeAmount: undefined, externalPendingSurchargeAmount: undefined,
    }, reports: [{ id: 60, type: "CheckOut", version: 2, isCustomerConfirmed: true,
      createdAt: new Date().toISOString(), images: [], damageNoted: false,
      externalPendingSurchargeAmount: 250000, outstandingSurchargeAmount: 250000 }] });
    const payment = page.getByRole("region", { name: "Thanh toán phụ thu trả xe", exact: true });
    await expect(payment.getByRole("heading", { name: "Xác nhận nhận tiền phụ thu trực tiếp", exact: true })).toBeVisible();
    await expect(payment.getByText("Còn phụ thu chưa thanh toán: 250.000đ", { exact: true })).toBeVisible();
    const confirm = payment.getByRole("button", { name: "Xác nhận đã nhận đủ tiền phụ thu trực tiếp", exact: true });
    await expect(confirm).toBeDisabled();
    await payment.getByLabel("Ghi chú nhận tiền trực tiếp", { exact: true }).fill("Đã nhận đủ 250.000đ tiền mặt");
    let body: unknown;
    await page.route("**/api/bookings/51/surcharges/payment", async route => {
      body = route.request().postDataJSON();
      await route.fulfill({ json: { success: true, data: { id: 51, outstandingSurchargeAmount: 0 } } });
    });
    await confirm.click();
    await expect.poll(() => body).toEqual({ action: "ConfirmExternal", expectedVersion: 2, note: "Đã nhận đủ 250.000đ tiền mặt" });
  });
}

test("customer can switch unpaid outside payment back to the wallet", async ({ page }) => {
  await setup(page, "Customer", true, { booking: { outstandingSurchargeAmount: 150000, externalPendingSurchargeAmount: 150000 } });
  await expect(page.getByText(/đang chờ chủ xe xác nhận nhận tiền/)).toBeVisible();
  let body: unknown;
  await page.route("**/api/bookings/51/surcharges/payment", async route => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { id: 51, outstandingSurchargeAmount: 0 } } });
  });
  await page.getByRole("button", { name: "Thanh toán qua ví MoveVN", exact: true }).click();
  await expect.poll(() => body).toEqual({ action: "Wallet", expectedVersion: 1 });
});


test("multi-role owner sees approval controls even when Customer is the first and active role", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Owner", false, { booking: { status: "Pending", createdAt: new Date(now).toISOString() }, reports: [] });
  await page.addInitScript(() => {
    const session = JSON.parse(localStorage.getItem("movevn_auth_session")!);
    session.user.roles = ["Customer", "Owner"];
    localStorage.setItem("movevn_auth_session", JSON.stringify(session));
    localStorage.setItem("movevn_active_role", "Customer");
  });
  await page.goto("/owner/bookings/51");
  await expect(page.getByRole("button", { name: "Duyệt booking này", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Xác nhận từ chối", exact: true })).toBeVisible();
  await page.goto("/booking/51");
  await expect(page.getByRole("button", { name: "Duyệt booking này", exact: true })).toBeVisible();
  let approved = false;
  await page.route("**/api/bookings/51/approve", async route => {
    approved = route.request().method() === "PUT";
    await route.fulfill({ json: { success: true, data: { id: 51, ownerId: 2, customerId: 1, status: "Approved", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] } } });
  });
  await page.getByRole("button", { name: "Duyệt booking này", exact: true }).click();
  await expect.poll(() => approved).toBe(true);
});

test("multi-role customer sees deposit payment instead of owner controls", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Customer", false, { booking: { status: "Approved", createdAt: new Date(now).toISOString(), startDate: new Date(now + 7200000).toISOString(), paymentDueAt: new Date(now + 3600000).toISOString() }, reports: [] });
  await page.addInitScript(() => {
    const session = JSON.parse(localStorage.getItem("movevn_auth_session")!);
    session.user.roles = ["Owner", "Customer"];
    localStorage.setItem("movevn_auth_session", JSON.stringify(session));
    localStorage.setItem("movevn_active_role", "Owner");
  });
  await page.goto("/customer/bookings/51");
  await expect(page.getByRole("button", { name: "Đặt cọc bằng ví", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt booking này", exact: true })).toHaveCount(0);
  await page.goto("/booking/51");
  await expect(page.getByRole("button", { name: "Đặt cọc bằng ví", exact: true })).toBeVisible();
});


test("uploaded inspection photo contains a baked-in watermark", async ({ page }) => {
  await setup(page, "Owner");
  const result = await page.evaluate(async () => {
    const path = "/src/features/booking/inspectionPhotoStamp.ts";
    const { stampInspectionPhoto } = await import(path);
    const source = document.createElement("canvas"); source.width = 1000; source.height = 750;
    const ctx = source.getContext("2d")!; ctx.fillStyle = "#2574b8"; ctx.fillRect(0, 0, 1000, 750);
    const blob = await new Promise<Blob>(resolve => source.toBlob(blob => resolve(blob!), "image/png"));
    const { file } = await stampInspectionPhoto(new File([blob], "car.png", { type: "image/png" }), "BK-WATERMARK", "CheckOut");
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode();
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 600, 1000, 150).data;
    let textPixels = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! > 220 && pixels[i+1]! > 220 && pixels[i+2]! > 220) textPixels++;
    const data = source.toDataURL("image/jpeg");
    URL.revokeObjectURL(url);
    return { type: file.type, name: file.name, textPixels, data };
  });
  expect(result.type).toBe("image/jpeg"); expect(result.name).toBe("car-watermark.jpg"); expect(result.textPixels).toBeGreaterThan(100);
  await page.setContent(`<img alt="Ảnh có watermark" src="${result.data}" style="width:1000px;height:750px" />`);
  await page.getByRole("img").screenshot({ path: "test-results/inspection-upload-watermark.png" });
});


for (const type of ["CheckIn", "CheckOut"] as const) {
  test(`${type} shows selected photos with watermark before submitting`, async ({ page }) => {
    const now = Date.now();
    await setup(page, "Owner", false, { booking: {
      status: type === "CheckIn" ? "DepositPaid" : "InProgress", canCheckInNow: true,
      startDate: new Date(now - 3600000).toISOString(), endDate: new Date(now + 86400000).toISOString(),
    }, reports: type === "CheckIn" ? [] : [{ id: 12, type: "CheckIn", createdAt: new Date(now - 3600000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] }] });
    await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).first().click();
    await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
    const previews = page.getByLabel("Ảnh đã chọn", { exact: true });
    await expect(previews.getByText("Đã gắn watermark · Bấm ảnh để phóng to", { exact: true })).toBeVisible();
    const image = previews.getByRole("img", { name: "Ảnh đã chọn 1", exact: true });
    await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await previews.screenshot({ path: `test-results/${type}-selected-preview.png` });
    const photo = { name: "extra.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jLnoAAAAASUVORK5CYII=", "base64") };
    await page.getByLabel("Chọn ảnh · Ảnh bổ sung", { exact: true }).setInputFiles(Array.from({ length: 20 }, (_, i) => ({ ...photo, name: `extra-${i}.png` })));
    await expect(previews.getByRole("img")).toHaveCount(20);
    await expect(page.getByLabel("Chọn ảnh · Ảnh bổ sung", { exact: true })).toBeDisabled();
    for (let remaining = 20; remaining > 0; remaining--) {
      await previews.getByRole("button", { name: /X\u00f3a \u1ea3nh \u0111\u00e3 ch\u1ecdn/ }).first().click();
    }
    await expect(previews).toHaveCount(0);
    await expect(page.getByRole("button", { name: `Xác nhận tạo biên bản ${type === "CheckIn" ? "Check-in" : "Check-out"}`, exact: true })).toBeDisabled();
  });
}

for (const role of ["Owner", "Customer"] as const) {
  test(`${role} overview keeps handover compact and opens a dedicated report page`, async ({ page }) => {
    await setup(page, role);
    await page.goto(`/${role === "Owner" ? "owner" : "customer"}/bookings/51`);
    if (role === "Customer") {
      const consent = page.getByRole("dialog", { name: "Chia sẻ vị trí với chủ xe?", exact: true });
      await consent.getByRole("button", { name: "Không chia sẻ", exact: true }).click();
      await expect(consent).not.toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Biên bản trả xe (Check-out)", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tải PDF check-out", exact: true })).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("booking-overview.png"), fullPage: true });
    await page.getByRole("link").filter({ has: page.getByRole("heading", { name: "Trả xe · Check-out", exact: true }) }).click();
    await expect(page).toHaveURL(/\/check-out$/);
    await expect(page.getByRole("region", { name: "Tiền thuê và thanh toán booking", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Phụ thu trả xe", exact: true })).toBeVisible();
    await expect(page.getByText("Tổng phụ thu còn lại", { exact: true }).locator("..").getByText("20.000đ", { exact: true })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("booking-checkout.png"), fullPage: true });
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${role === "Owner" ? "owner" : "customer"}/bookings/51$`));
  });
}

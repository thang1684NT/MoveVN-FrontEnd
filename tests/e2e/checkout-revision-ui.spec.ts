import { test, expect, type Page } from "@playwright/test";

test("checkout time calendar, editable dropdowns and validation keep the draft until applied", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T03:35:45Z"));
  await setup(page, "Owner", false, { booking: { status: "InProgress", startDate: "2026-12-01T02:00:00Z", endDate: "2026-12-03T02:00:00Z" }, reports: [] });
  const field = page.getByRole("button", { name: "Chọn giờ trả xe", exact: true });
  await expect(field).toHaveText("10:35");
  await page.getByRole("button", { name: "Chọn ngày trả xe", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Thời gian trả thực tế", exact: true });
  await expect(dialog.getByRole("button", { name: "03/12/2026", exact: true })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "30/12/2026", exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "01/12/2026", exact: true }).click();
  const hour = dialog.getByRole("combobox", { name: "Giờ", exact: true });
  const minute = dialog.getByRole("combobox", { name: "Phút", exact: true });
  await hour.fill("08"); await minute.fill("59");
  await dialog.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(field).toHaveText("10:35");
  await hour.fill("25"); await minute.fill("99");
  await dialog.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await hour.fill("09"); await minute.fill("15");
  await dialog.getByRole("button", { name: "Giờ", exact: true }).click();
  await expect(dialog.getByRole("listbox", { name: "Giờ", exact: true })).toBeVisible();
  await expect(dialog.getByRole("option", { name: "08", exact: true })).toHaveCount(0);
  await dialog.getByRole("option", { name: "09", exact: true }).click();
  await dialog.getByRole("button", { name: "Phút", exact: true }).click();
  await dialog.getByRole("option", { name: "20", exact: true }).click();
  await minute.press("ArrowUp");
  await expect(minute).toHaveValue("19");
  await minute.fill("15");
  await page.screenshot({ path: test.info().outputPath("web-return-time-input.png") });
  await dialog.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
  await expect(field).toHaveText("09:15");
  await expect(page.getByRole("button", { name: "Chọn ngày trả xe", exact: true })).toHaveText("01/12/2026");
  await field.click(); await hour.fill("10");
  await dialog.getByRole("button", { name: "Giờ", exact: true }).click();
  await hour.focus(); await hour.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(field).toHaveText("09:15");
  await page.getByRole("button", { name: "Lấy giờ hiện tại", exact: true }).click();
  await expect(field).toHaveText("10:35");
  await field.click(); await hour.fill("10"); await minute.fill("36");
  await dialog.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
});

for (const timezone of ["Asia/Ho_Chi_Minh", "America/New_York"]) {
  test(`checkout time editor preserves the UTC payload from ${timezone}`, async ({ browser }) => {
    const context = await browser.newContext({ timezoneId: timezone, locale: "vi-VN" });
    const page = await context.newPage();
    try {
      await page.clock.setFixedTime(new Date("2026-12-02T03:35:45Z"));
      const edits = await setup(page, "Owner", false, { booking: { startDate: "2026-12-01T02:00:00Z", endDate: "2026-12-03T02:00:00Z" } });
      await page.getByRole("button", { name: "Sửa biên bản và tính lại phụ phí", exact: true }).click();
      const editor = page.getByRole("dialog", { name: "Sửa biên bản trước khi khách xác nhận", exact: true });
      await editor.getByRole("button", { name: "Chọn ngày trả xe", exact: true }).click();
      const picker = page.getByRole("dialog", { name: "Thời gian trả thực tế", exact: true });
      await picker.getByRole("button", { name: "01/12/2026", exact: true }).click();
      await picker.getByRole("combobox", { name: "Giờ", exact: true }).fill("9");
      await picker.getByRole("combobox", { name: "Phút", exact: true }).fill("15");
      await picker.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
      await expect(editor).toBeVisible();
      await expect(editor.getByRole("button", { name: "Chọn giờ trả xe", exact: true })).toHaveText("09:15");
      await editor.getByLabel("Lý do sửa biên bản").fill("Đối chiếu giờ trả thực tế");
      await editor.getByRole("button", { name: "Lưu phiên bản mới", exact: true }).click();
      await expect.poll(() => edits.length).toBe(1);
      expect(edits[0].actualReturnAt).toBe("2026-12-01T02:15:00.000Z");
      expect(edits[0].expectedVersion).toBe(1);
    } finally { await context.close(); }
  });
}

test("checkout time dropdown stays usable at small widths and in dark mode", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T03:35:45Z"));
  await setup(page, "Owner", false, { booking: { status: "InProgress", startDate: "2026-12-01T02:00:00Z" }, reports: [] });
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    await page.evaluate(() => document.documentElement.classList.toggle("dark", innerWidth === 390));
    await page.getByRole("button", { name: "Chọn giờ trả xe", exact: true }).click();
    const picker = page.getByRole("dialog", { name: "Thời gian trả thực tế", exact: true });
    await picker.getByRole("button", { name: "Phút", exact: true }).click();
    await expect(picker.locator('[role="option"][aria-selected="true"]')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.screenshot({ path: test.info().outputPath(`web-return-time-dropdown-${width}.png`) });
    await picker.getByRole("option", { name: "20", exact: true }).click();
    await picker.getByRole("button", { name: "Áp dụng thời gian", exact: true }).click();
    await expect(page.getByRole("button", { name: "Chọn giờ trả xe", exact: true })).toHaveText("10:20");
  }
});

async function captureDirect(page: Page) {
  const dialog = page.getByRole("dialog").last();
  await expect(dialog.locator('input[type="file"]')).toHaveCount(0);
  await dialog.locator(".handover-photo-capture").click();
  await expect(dialog.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
  await dialog.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("movevn-lang", "vi")); await failCameraRequests(page, "NotReadableError", 0); });

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["camera"] });

async function openHandoverStep(page: Page, step: 1 | 2 | 3) {
  await page.locator('.handover-workspace').waitFor({ state: "visible" });
  const draft = page.locator('.handover-workspace[data-handover-draft="true"]');
  if (await draft.count()) await draft.locator(`.handover-steps [data-step="${step}"]`).click();
}

async function openFrontPhoto(page: Page) {
  await page.getByRole('button', { name: /^(Thêm ảnh|Xem hoặc thay ảnh) Mặt trước$/ }).click();
}

async function failCameraRequests(page: Page, name: string, count: number) {
  await page.addInitScript(({ name, count }) => {
    const state = { requests: 0, failures: count, errors: [] as string[] };
    Object.assign(window, { inspectionCameraTest: state });
    navigator.mediaDevices.getUserMedia = async () => {
      state.requests++;
      if (state.failures > 0) { state.failures--; state.errors.push(name); throw new DOMException("Simulated camera failure", name); }
      // Supply real video frames without depending on the OS camera service.
      const canvas = document.createElement("canvas"); canvas.width = 1000; canvas.height = 750;
      const context = canvas.getContext("2d")!; context.fillStyle = "#2574b8"; context.fillRect(0, 0, 1000, 750);
      return canvas.captureStream(30);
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
  await openHandoverStep(page, 2);
  await openFrontPhoto(page);
  await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
  await expect(page.locator(".handover-photo-tile img")).toHaveCount(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("camera permission denial offers a deliberate retry without repeated permission requests", async ({ page }) => {
  await failCameraRequests(page, "NotAllowedError", 1);
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await openHandoverStep(page, 2);
  await openFrontPhoto(page);
  await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBe(1);
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Thử mở lại camera", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
});

test("camera retries stop after the limit and the owner can retry manually", async ({ page }) => {
  await failCameraRequests(page, "NotReadableError", 4);
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await openHandoverStep(page, 2);
  await openFrontPhoto(page);
  await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBe(4);
  await page.getByRole("button", { name: "Thử mở lại camera", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
});

test("camera releases a stream that arrives after the modal is closed", async ({ page }) => {
  await page.addInitScript(() => {
    const state = { stream: null as MediaStream | null, release: null as (() => void) | null };
    Object.assign(window, { inspectionCameraTest: state });
    navigator.mediaDevices.getUserMedia = async () => {
      // Control arrival independently of the OS camera service.
      const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 480;
      const stream = canvas.captureStream();
      state.stream = stream;
      return new Promise<MediaStream>(resolve => { state.release = () => resolve(stream); });
    };
  });
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true }, reports: [] });
  await openHandoverStep(page, 2);
  await openFrontPhoto(page);
  await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { inspectionCameraTest: { release: unknown } }).inspectionCameraTest.release))).toBe(true);
  await page.getByRole("dialog").getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
  await page.evaluate(() => (window as unknown as { inspectionCameraTest: { release: () => void } }).inspectionCameraTest.release());
  await expect.poll(() => page.evaluate(() => (window as unknown as { inspectionCameraTest: { stream: MediaStream } }).inspectionCameraTest.stream.getTracks().every(track => track.readyState === "ended"))).toBe(true);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const closing of ["button", "Escape"] as const) {
  test(`closing a photo dialog with ${closing} cancels encoding without affecting the next angle`, async ({ page }) => {
    await failCameraRequests(page, "NotReadableError", 0);
    await page.addInitScript(() => {
      const state = { release: null as (() => void) | null, held: false };
      Object.assign(window, { delayedPhotoEncoding: state });
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function(callback, type, quality) {
        if (state.held) return original.call(this, callback, type, quality);
        state.held = true;
        original.call(this, blob => { state.release = () => callback(blob); }, type, quality);
      };
    });
    await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true, vehicleType: "Car" }, reports: [] });
    await openHandoverStep(page, 2);
    await openFrontPhoto(page);
    await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
    await expect(page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { delayedPhotoEncoding: { release: unknown } }).delayedPhotoEncoding.release))).toBe(true);
    if (closing === "Escape") await page.keyboard.press("Escape");
    else await page.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Thêm ảnh Mặt sau", exact: true }).click();
    await page.evaluate(async () => {
      (window as unknown as { delayedPhotoEncoding: { release: () => void } }).delayedPhotoEncoding.release();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    await expect(page.getByRole("dialog", { name: "Mặt sau", exact: true })).toBeVisible();
    await expect(page.locator(".handover-photo-tile img")).toHaveCount(0);
    await page.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    // Cancelling a capture must not prevent taking and retaking this angle afterwards.
    await openFrontPhoto(page);
    await page.getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
    await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
    const photo = page.locator(".handover-photo-tile img");
    await expect(photo).toHaveCount(1);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const firstSource = await photo.getAttribute("src");
    await openFrontPhoto(page);
    await page.getByRole("button", { name: "Chụp lại", exact: true }).click();
    await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(photo).toHaveCount(1);
    await expect(photo).not.toHaveAttribute("src", firstSource!);
  });
}

for (const type of ["CheckIn", "CheckOut"] as const) {
  test(`${type} keeps Other and Damage photos separate while damage is noted`, async ({ page }) => {
    const id = type === "CheckIn" ? "checkin" : "checkout";
    const width = type === "CheckIn" ? 390 : 1280;
    await page.setViewportSize({ width, height: 900 });
    await setup(page, "Owner", false, { booking: { status: type === "CheckIn" ? "DepositPaid" : "InProgress", canCheckInNow: true, vehicleType: "Car" }, reports: [] });
    await page.locator(`#${id}-odometer`).fill("1250");
    await page.locator(".handover-damage-toggle input").check();
    await page.locator(`#${id}-description`).fill("Vết xước bên trái; ảnh phụ kiện được ghi nhận riêng.");
    await openHandoverStep(page, 2);

    await page.getByRole("button", { name: "Thêm ảnh khác", exact: true }).click();
    await captureDirect(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Thêm ảnh hư hỏng", exact: true }).click();
    await captureDirect(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const extra = page.locator(".handover-photo-extra-grid");
    await expect(extra.locator(".handover-photo-label")).toHaveText(["Ảnh bổ sung 1", "Trầy xước / hư hỏng 2"]);
    await extra.locator(".handover-photo-open").first().click();
    await captureDirect(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(extra.locator(".handover-photo-label")).toHaveText(["Ảnh bổ sung 1", "Trầy xước / hư hỏng 2"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.locator(".handover-photo-extra").screenshot({ path: test.info().outputPath(`photo-category-actions-${width}.png`) });
    let categories: FormDataEntryValue[] | undefined;
    await page.route(`**/api/bookings/51/${type === "CheckIn" ? "check-in" : "check-out"}`, async route => {
      const body = await new Response(new Uint8Array(route.request().postDataBuffer()!), { headers: { "Content-Type": route.request().headers()["content-type"] } }).formData();
      categories = body.getAll("photoCategories");
      await route.fulfill({ json: { success: true, data: { id: 99, type, images: [] } } });
    });
    await openHandoverStep(page, 3);
    await page.getByRole("button", { name: "Gửi khách xác nhận", exact: true }).click();
    await page.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
    await expect.poll(() => categories).toEqual(["Other", "Damage"]);
  });
}

for (const width of [390, 1280]) {
  for (const vehicleType of ["Car", "Motorbike"]) {
    test(`photo guidance permits missing angles and previews replacements (${vehicleType}, ${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true, vehicleType }, reports: [] });
      await openHandoverStep(page, 2);
      const guide = page.getByRole("region", { name: "Hướng dẫn chụp xe", exact: true });
      await expect(guide).toBeVisible();
      await page.getByRole("button", { name: vehicleType === "Car" ? "Đồng hồ & nội thất · 2 góc" : "Đồng hồ · 1 góc", exact: true }).click();
      await expect(guide.getByRole("button", { name: "Thêm ảnh Tổng quan nội thất", exact: true })).toHaveCount(vehicleType === "Car" ? 1 : 0);
      await page.getByRole("button", { name: "Ngoại thất · 8 góc", exact: true }).click();
      await openFrontPhoto(page);

      await captureDirect(page);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(guide.locator(".handover-photo-tile img")).toHaveCount(1);
      await openFrontPhoto(page);
      await expect(page.getByRole("dialog").getByText("Đã gắn watermark · Bấm ảnh để phóng to", { exact: true })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Phóng to ảnh đã chọn 1", exact: true }).click();
      const viewer = page.getByRole("dialog").last();
      await expect(viewer.locator("img")).toBeVisible();
      await viewer.getByRole("button", { name: /Đóng/ }).click();
      await captureDirect(page);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(guide.locator(".handover-photo-tile img")).toHaveCount(1);
      await openFrontPhoto(page);
      await expect(page.getByRole("dialog").locator(".handover-photo-filename")).toHaveText(/^camera-/);
      await page.getByRole("dialog").getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
      let submitted = "";
      await page.route("**/api/bookings/51/check-in", async route => {
        submitted = route.request().postData() ?? "";
        await route.fulfill({ json: { success: true, data: { id: 99, images: [] } } });
      });
      const send = page.getByRole("button", { name: "Gửi khách xác nhận", exact: true });
      await openHandoverStep(page, 3);
      await send.click();
      const prompt = page.getByRole("dialog", { name: /góc chưa chụp/ });
      await expect(prompt).toBeVisible();
      expect(submitted).toBe("");
      await prompt.getByRole("button", { name: "Chụp bổ sung", exact: true }).click();
      await expect(guide.getByRole("button", { name: "Xem hoặc thay ảnh Mặt trước", exact: true })).toBeVisible();
      await openHandoverStep(page, 3);
      await send.click();
      await prompt.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
      await expect.poll(() => submitted).toContain('name="photoCategories"');
      expect(submitted).toContain("Front");
    });
  }
}

async function setup(page: Page, role: "Owner" | "Customer" | "Staff" | "Admin", completed = false, options: { booking?: Record<string, unknown>; reports?: unknown[]; publicConfig?: Record<string, unknown>; vehicleImages?: unknown[]; imageStatus?: number } = {}) {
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
    else if (path.endsWith("/public/vehicles/91/images")) {
      if (options.imageStatus) return route.fulfill({ status: options.imageStatus, json: { success: false } });
      data = options.vehicleImages ?? [];
    }
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [], ...options.publicConfig };
    await route.fulfill({ json: { success: true, data } });
  });
  const view = completed || ["Pending", "Approved", "Cancelled", "Rejected"].includes(String(booking.status)) ? "" : booking.status === "DepositPaid" ? "/check-in" : "/check-out";
  await page.goto(`/${role.toLowerCase()}/bookings/51${view}`);
  return edits;
}

for (const type of ["CheckIn", "CheckOut"] as const) {
  test(`${type} photo popup keeps tiles compact and bakes a watermark into the selected image`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
      const state = { requests: 0 };
      Object.assign(window, { inspectionCameraTest: state });
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = constraints => { state.requests++; return original(constraints); };
    });
    await setup(page, "Owner", false, { booking: { status: type === "CheckIn" ? "DepositPaid" : "InProgress", canCheckInNow: true, vehicleType: "Car" }, reports: [] });
    await openHandoverStep(page, 2);
    const tiles = page.locator(".handover-photo-tile:visible");
    const before = await tiles.first().boundingBox();
    await openFrontPhoto(page);
    const dialog = page.getByRole("dialog", { name: "Mặt trước", exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".handover-camera-stage")).toHaveCSS("height", "220px");
    await expect(dialog.getByRole("button", { name: "Chụp ảnh xe", exact: true })).toBeVisible();
    await expect(dialog.locator('input[type="file"]')).toHaveCount(0);
    await expect(dialog.getByText("Chỉ chụp trực tiếp bằng camera. Không chọn ảnh từ thư viện.")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { inspectionCameraTest: { requests: number } }).inspectionCameraTest.requests)).toBe(0);
    expect((await tiles.first().boundingBox())!.height).toBe(before!.height);
    await dialog.screenshot({ path: test.info().outputPath("photo-popup.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(tiles.first().getByRole("button")).toBeFocused();
    await openFrontPhoto(page);
    await captureDirect(page);
    await expect(dialog).toHaveCount(0);
    await expect(tiles.first().getByRole("img")).toHaveCount(1);
    await expect(tiles.first().getByRole("img")).toHaveCSS("object-fit", "contain");
    await expect(tiles.first().getByRole("button")).toHaveCount(1);
    expect((await tiles.first().boundingBox())!.height).toBe(before!.height);
    const watermark = await tiles.first().getByRole("img").evaluate(async element => {
      const image = element as HTMLImageElement; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!; context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 600, 1000, 150).data;
      let white = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! > 220 && pixels[i + 1]! > 220 && pixels[i + 2]! > 220) white++;
      const blob = await (await fetch(image.src)).blob();
      return { white, type: blob.type };
    });
    expect(watermark.type).toBe("image/jpeg");
    expect(watermark.white).toBeGreaterThan(100);
    await tiles.first().screenshot({ path: test.info().outputPath("single-watermarked-tile.png") });
    await openFrontPhoto(page);
    await expect(dialog.getByRole("img")).toHaveCount(1);
    await expect(dialog.getByRole("img")).toHaveCSS("object-fit", "contain");
    await expect(dialog.getByText("Đã gắn watermark · Bấm ảnh để phóng to", { exact: true })).toBeVisible();
    const stage = await dialog.locator(".handover-camera-stage").boundingBox();
    const fitted = await dialog.getByRole("img").boundingBox();
    expect(fitted!.y).toBeGreaterThanOrEqual(stage!.y);
    expect(fitted!.y + fitted!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 1);
    expect(fitted!.x).toBeGreaterThanOrEqual(stage!.x);
    expect(fitted!.x + fitted!.width).toBeLessThanOrEqual(stage!.x + stage!.width + 1);
    await dialog.screenshot({ path: test.info().outputPath("photo-popup-with-watermark.png") });
    const stampedSource = await dialog.getByRole("img").getAttribute("src");
    await dialog.getByRole("button", { name: "Phóng to ảnh đã chọn 1", exact: true }).click();
    const viewer = page.getByRole("dialog").last();
    await expect(viewer).toHaveAccessibleName("Mặt trước");
    await expect(viewer.getByRole("img")).toHaveAttribute("src", stampedSource!);
    await expect(viewer.getByRole("img")).toHaveCSS("object-fit", "contain");
    await viewer.screenshot({ path: test.info().outputPath("full-watermarked-photo.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Phóng to ảnh đã chọn 1", exact: true })).toBeFocused();
  });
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
  await page.getByText("Xem biên bản cần chỉnh sửa", { exact: true }).click();
  await expect(page.getByText("Khách yêu cầu lập lại", { exact: true })).toBeVisible();
  await openHandoverStep(page, 3);
  await expect(page.getByRole("button", { name: "Gửi lại biên bản đã sửa" })).toBeVisible();
  await openHandoverStep(page, 1);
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
  await openHandoverStep(page, 3);
  await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toBeVisible();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: false, checkInUnavailableReason: "Xe chưa trống" }, reports: [] });
  await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toHaveCount(0);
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
  await expect(page.getByRole("heading", { name: "Nhận lại xe. Khép lại chuyến đi.", exact: true })).toBeVisible();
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


test("inspection photos show the full watermarked image in a compact customer popup", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("https://res.cloudinary.com/test-cloud/image/upload/**", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#365d70"/><rect x="25" y="470" width="350" height="100" fill="#12202a"/><text x="40" y="510" fill="white" font-size="18">MoveVN CHECK-OUT</text></svg>' }));
  const report = { id: 60, type: "CheckOut", version: 1, createdAt: new Date().toISOString(), damageNoted: false,
    images: [{ id: 52, imageUrl: "https://res.cloudinary.com/test-cloud/image/upload/v1/portrait.png" }] };
  await setup(page, "Customer", false, { reports: [report] });
  await expect(page.getByRole("tablist", { name: "Cách xem ảnh biên bản", exact: true })).toHaveCount(0);
  const gallery = page.getByLabel("Ảnh biên bản", { exact: true }).first();
  const img = gallery.getByRole("img").first();
  await expect(img).toHaveAttribute("src", report.images[0].imageUrl);
  await expect(img).toHaveCSS("object-fit", "contain");
  const box = await img.boundingBox();
  const galleryBox = await gallery.boundingBox();
  // The compact desktop gallery has four columns and keeps each thumbnail at 4:3.
  expect(box!.width).toBeGreaterThan(100);
  expect(box!.width).toBeLessThan(galleryBox!.width / 3);
  expect(box!.width / box!.height).toBeCloseTo(4 / 3, 1);
  await gallery.screenshot({ path: test.info().outputPath("inspection-photo-gallery.png") });
  await gallery.getByRole("button", { name: "Xem ảnh biên bản 1", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Ảnh biên bản 1/1", exact: true });
  const photo = dialog.getByRole("img", { name: "Ảnh biên bản 1", exact: true });
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute("src", report.images[0].imageUrl);
  await expect(photo).toHaveCSS("object-fit", "contain");
  const enlarged = await photo.boundingBox();
  expect(enlarged!.width).toBeGreaterThan(box!.width * 2);
  expect(enlarged!.height).toBeGreaterThan(box!.height * 2);
  expect((await dialog.boundingBox())!.width).toBeLessThanOrEqual(720);
  expect(enlarged!.height).toBeLessThanOrEqual(420);
  await expect(dialog.getByRole("link", { name: "Mở ảnh gốc", exact: true })).toHaveCount(0);
  await expect(dialog.getByText("Mở ảnh gốc", { exact: true })).toHaveCount(0);
  await photo.evaluate(image => (image as HTMLImageElement).decode());
  await dialog.screenshot({ path: test.info().outputPath("inspection-photo-compact.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await dialog.boundingBox();
  expect(narrow!.x).toBeGreaterThanOrEqual(0);
  expect(narrow!.x + narrow!.width).toBeLessThanOrEqual(390);
  expect(narrow!.height).toBeLessThan(844);
  await expect(photo).toHaveCSS("object-fit", "contain");
  await dialog.screenshot({ path: test.info().outputPath("inspection-photo-narrow.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(gallery.getByRole("button", { name: "Xem ảnh biên bản 1", exact: true })).toBeFocused();
});

for (const role of ["Customer", "Owner"] as const) {
  test(`${role} inspection popup names the angle and opens a larger photo without losing its watermark`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const source = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200"><rect width="800" height="1200" fill="#365d70"/><text x="40" y="1140" fill="white" font-size="30">MoveVN CHECK-OUT</text></svg>')}`;
    const images = [
      { id: 52, imageUrl: source, photoCategory: "Front" },
      { id: 53, imageUrl: `${source}#rear`, photoCategory: "Rear" },
    ];
    await setup(page, role, false, { reports: [{ id: 60, type: "CheckOut", version: 1, createdAt: new Date().toISOString(), damageNoted: false, images }] });
    const gallery = page.getByLabel("Ảnh biên bản", { exact: true }).first();
    await gallery.getByRole("button", { name: "Xem ảnh biên bản 1", exact: true }).click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toHaveAccessibleName("Ảnh biên bản 1/2 · Mặt trước");
    const zoom = dialog.getByRole("button", { name: "Phóng to ảnh Mặt trước", exact: true });
    const compact = await dialog.getByRole("img", { name: "Mặt trước", exact: true }).boundingBox();
    await zoom.click();
    const viewer = page.getByRole("dialog").last();
    await expect(viewer).toHaveAccessibleName("Mặt trước");
    const full = viewer.getByRole("img", { name: "Mặt trước", exact: true });
    await expect(full).toHaveAttribute("src", source);
    await expect(full).toHaveCSS("object-fit", "contain");
    await full.evaluate(image => (image as HTMLImageElement).decode());
    expect((await full.boundingBox())!.height).toBeGreaterThan(compact!.height);
    await viewer.screenshot({ path: test.info().outputPath("named-full-photo.png") });
    await viewer.getByRole("button", { name: "Ảnh sau", exact: true }).click();
    await expect(viewer).toHaveAccessibleName("Mặt sau");
    await expect(viewer.getByRole("img", { name: "Mặt sau", exact: true })).toHaveAttribute("src", images[1].imageUrl);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(dialog).toHaveAccessibleName("Ảnh biên bản 2/2 · Mặt sau");
    await expect(dialog.getByRole("button", { name: "Phóng to ảnh Mặt sau", exact: true })).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    await dialog.getByRole("button", { name: "Phóng to ảnh Mặt sau", exact: true }).click();
    await expect(viewer).toHaveAccessibleName("Mặt sau");
    const narrowPhoto = viewer.getByRole("img", { name: "Mặt sau", exact: true });
    await narrowPhoto.evaluate(image => (image as HTMLImageElement).decode());
    const narrow = await narrowPhoto.boundingBox();
    expect(narrow!.x).toBeGreaterThanOrEqual(0);
    expect(narrow!.x + narrow!.width).toBeLessThanOrEqual(390);
    expect(narrow!.y + narrow!.height).toBeLessThanOrEqual(844);
    await viewer.screenshot({ path: test.info().outputPath("named-full-photo-narrow.png") });
    await viewer.getByRole("button", { name: "Đóng ảnh", exact: true }).click();
    await expect(dialog).toHaveAccessibleName("Ảnh biên bản 2/2 · Mặt sau");
    await dialog.getByRole("button", { name: "Ảnh trước", exact: true }).click();
    await expect(dialog).toHaveAccessibleName("Ảnh biên bản 1/2 · Mặt trước");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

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
  await openHandoverStep(page, 3);
  await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toBeVisible();
  await openHandoverStep(page, 1);
  await expect(page.getByRole("button", { name: "Chọn ngày trả xe", exact: true })).toBeVisible();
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
  await page.getByRole("button", { name: "Lấy giờ hiện tại", exact: true }).click();
  await page.getByPlaceholder("Ví dụ: 15800", { exact: true }).fill("1250");
  const conditionStage = page.locator('.handover-stage:not([hidden])');
  await expect(conditionStage.getByText("Đồng hồ nhận xe: 1.000 km · Đồng hồ trả xe: 1.250 km", { exact: true })).toBeVisible();
  await expect(conditionStage.getByText("Phí vượt km dự tính: 750.000đ (5.000đ/km)", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: /Vệ sinh xe/ }).check();
  await openHandoverStep(page, 2);
  await openFrontPhoto(page);
  await expect(page.getByLabel("Chọn ảnh · Mặt trước", { exact: true })).toBeEnabled();
  await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
  await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();

  await openHandoverStep(page, 3);
  await page.getByRole("button", { name: "Gửi khách xác nhận", exact: true }).click();
  await page.getByRole("button", { name: "Vẫn gửi", exact: true }).click();
  await expect(page.getByText("Phụ thu cần số lượng hợp lệ và lý do phát sinh (tối đa 1000 ký tự).", { exact: true })).toBeVisible();
  expect(upload).toBe("");
  await openHandoverStep(page, 1);
  await page.getByLabel("Lý do Vệ sinh xe", { exact: true }).fill("Bùn đất trong xe");
  await openHandoverStep(page, 3);
  await page.getByRole("button", { name: "Gửi khách xác nhận", exact: true }).click();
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
  await openHandoverStep(page, 3);
  await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toBeVisible();
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", startDate, canCheckInNow: false, checkInUnavailableReason: "Xe chưa trống" }, reports: [] });
  await page.goto("/booking/51/check-in");
  await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toHaveCount(0);
  await expect(page.getByText("Xe chưa trống", { exact: false })).toBeVisible();
});


test("shared checkout defaults to Vietnam time and supports multiple helmets", async ({ page }) => {
  const now = Date.now();
  await setup(page, "Owner", false, { booking: { status: "InProgress", surchargeTerms: [
    { id: 401, feeType: "Custom", name: "Mất mũ bảo hiểm", calculationMethod: "Fixed", unitPrice: 100000 },
  ] }, reports: [{ id: 12, type: "CheckIn", createdAt: new Date(now - 86400000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] }] });
  await page.goto("/booking/51/check-out");
  const expectedTime = await page.evaluate(() => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()));
  await expect(page.getByRole("button", { name: "Chọn giờ trả xe", exact: true })).toHaveText(expectedTime);
  await expect(page.getByText("Giờ Việt Nam · UTC+7", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lấy giờ hiện tại", exact: true }).click();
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
    test.setTimeout(90_000);
    await failCameraRequests(page, "NotReadableError", 0);
    const now = Date.now();
    await setup(page, "Owner", false, { booking: {
      status: type === "CheckIn" ? "DepositPaid" : "InProgress", canCheckInNow: true,
      startDate: new Date(now - 3600000).toISOString(), endDate: new Date(now + 86400000).toISOString(),
    }, reports: type === "CheckIn" ? [] : [{ id: 12, type: "CheckIn", createdAt: new Date(now - 3600000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] }] });
    await openHandoverStep(page, 2);
    await openFrontPhoto(page);
    await page.getByRole("dialog").getByRole("button", { name: "Chụp ảnh xe", exact: true }).click();
    await page.getByRole("button", { name: "Chụp và lưu ảnh", exact: true }).click();
    const previews = page.getByRole("region", { name: "Hướng dẫn chụp xe", exact: true });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const image = previews.getByRole("img", { name: "Mặt trước", exact: true });
    await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await openFrontPhoto(page);
    await expect(page.getByRole("dialog").getByText("Đã gắn watermark · Bấm ảnh để phóng to", { exact: true })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await previews.screenshot({ path: `test-results/${type}-selected-preview.png` });

    await page.getByRole("button", { name: "Thêm ảnh khác", exact: true }).click();
    for (let index = 0; index < 19; index++) {
      if (index > 0) await page.getByRole("button", { name: "Thêm ảnh khác", exact: true }).click();
      await captureDirect(page);
    }
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(previews.getByRole("img")).toHaveCount(20);
    await expect(page.getByRole("button", { name: "Thêm ảnh khác", exact: true })).toBeDisabled();
    for (let remaining = 20; remaining > 0; remaining--) {
      await previews.locator(".handover-photo-tile.is-filled .handover-photo-open").first().click();
      await page.getByRole("dialog").getByRole("button", { name: /Xóa ảnh đã chọn/ }).click();
    }
    await expect(previews.getByRole("img")).toHaveCount(0);
    await openHandoverStep(page, 3);
    await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toBeDisabled();
  });
}

for (const role of ["Owner", "Customer"] as const) {
  test(`${role} overview keeps handover compact and opens a dedicated report page`, async ({ page }) => {
    // This scenario explicitly exercises consent when the GPS feature is enabled.
    await setup(page, role, false, { publicConfig: { gpsTrackingEnabled: true } });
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

for (const width of [320, 390, 768, 1280]) {
  test(`handover UI keeps both owner forms usable without horizontal overflow at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const type of ["CheckIn", "CheckOut"] as const) {
      await setup(page, "Owner", false, { booking: {
        status: type === "CheckIn" ? "DepositPaid" : "InProgress", canCheckInNow: true, vehicleType: "Car",
        vehicleName: "VinFast VF 3", bookingCode: "MV-261201", ownerName: "Minh Trần", customerName: "Hoàng Anh",
      }, reports: type === "CheckIn" ? [] : [{ id: 12, type: "CheckIn", createdAt: new Date(Date.now() - 3600000).toISOString(), odometerKm: 1000, isCustomerConfirmed: true, images: [] }] });
      const id = type === "CheckIn" ? "checkin" : "checkout";
      await expect(page.locator('.handover-workspace')).toBeVisible();
      await expect(page.locator(`#${id}-odometer`)).toBeVisible();
      await page.locator(`#${id}-odometer`).fill("1250");
      await page.getByRole("button", { name: "75%", exact: true }).click();
      await expect(page.locator(`#${id}-fuel`)).toHaveValue("75%");
      await page.locator('.handover-custom-fuel summary').click();
      await page.locator(`#${id}-fuel`).fill("80% — ghi nhận thực tế");
      await expect(page.locator(`#${id}-fuel`)).toHaveValue("80% — ghi nhận thực tế");
      expect(await page.locator(`label[for="${id}-odometer"]`).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBe(12);
      expect(await page.locator(`#${id}-odometer`).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBe(13);
      expect(await page.locator('.handover-aside').evaluate(el => Math.max(...Array.from(el.querySelectorAll('h2,p,dt,dd,li,strong,time,span')).map(item => parseFloat(getComputedStyle(item).fontSize))))).toBeLessThanOrEqual(13);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await page.locator(`#${id}-fuel`).fill("75%");
      await page.locator(`#${id}-fuel`).blur();
      if (width === 1280 || width === 390) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: test.info().outputPath(`${id}-${width}.png`) });
      }
      await page.getByRole("navigation", { name: "Đi tới phần biên bản" }).getByRole("button", { name: "Hình ảnh", exact: true }).click();
      await expect(page.locator('.handover-workspace')).toHaveAttribute('data-handover-step', '2');
      await expect(page.locator(`#${id}-odometer`)).not.toBeVisible();
      await expect(page.getByRole("region", { name: "Hướng dẫn chụp xe", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Thêm ảnh Mặt trước", exact: true })).toHaveCount(1);
      const tiles = page.locator('.handover-photo-tile:visible');
      await expect(tiles).toHaveCount(8);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      const tile = await tiles.first().boundingBox();
      expect(tile!.height).toBeLessThan(190);
      if (width === 1280) {
        const fourth = await tiles.nth(3).boundingBox();
        expect(Math.abs(tile!.y - fourth!.y)).toBeLessThan(2);
      }
      if (width === 1280) await page.screenshot({ path: test.info().outputPath(`${id}-photos.png`) });
      await openHandoverStep(page, 3);
      await expect(page.locator('.handover-workspace')).toHaveAttribute('data-handover-step', '3');
      await expect(page.getByRole("button", { name: "Gửi khách xác nhận", exact: true })).toBeDisabled();
      await expect(page.locator('.handover-submit-group')).toBeInViewport();
      await expect(page.locator(`#${id}-odometer`)).toHaveValue("1250");
      if (width === 320) await page.screenshot({ path: test.info().outputPath(`${id}-review-320.png`) });
    }
    expect(errors).toEqual([]);
  });
}

test("handover UI keeps the customer checkout dispute action and its existing destination", async ({ page }) => {
  await setup(page, "Customer");
  const dispute = page.locator(".handover-dispute-link");
  await expect(dispute).toBeVisible();
  await expect(dispute).toHaveAttribute("href", "/customer/disputes?bookingId=51&reportType=Damage");
  await expect(page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Không đồng ý biên bản / Yêu cầu lập lại" })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("customer-checkout.png"), fullPage: true });
  await page.locator(".handover-record-actions").screenshot({ path: test.info().outputPath("checkout-dispute-actions.png") });
  await dispute.click();
  await expect(page).toHaveURL(/\/customer\/disputes\?bookingId=51&reportType=Damage$/);
});

test("handover UI does not expose customer dispute controls to the owner or after confirmation", async ({ page }) => {
  await setup(page, "Owner");
  await expect(page.locator(".handover-dispute-link")).toHaveCount(0);
  await setup(page, "Customer", false, { booking: { status: "Returned" }, reports: [{ id: 60, type: "CheckOut", version: 1, isCustomerConfirmed: true, createdAt: new Date().toISOString(), images: [] }] });
  await expect(page.locator(".handover-dispute-link")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true })).toHaveCount(0);
});

test("handover UI supports English and dark mode at narrow widths", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("movevn-lang", "en"); localStorage.setItem("theme", "dark"); });
  await page.setViewportSize({ width: 320, height: 900 });
  await setup(page, "Owner", false, { booking: { status: "DepositPaid", canCheckInNow: true, vehicleType: "Motorbike" }, reports: [] });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("navigation", { name: "Go to report section" })).toBeVisible();
  await expect(page.locator(".handover-workspace")).not.toContainText("handover.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await expect(page.locator(".handover-photo-grid > div")).toHaveCount(9);
  await page.screenshot({ path: test.info().outputPath("english-dark-320.png") });
});

for (const type of ["CheckIn", "CheckOut"] as const) {
  test(`${type} loads the primary vehicle photo when booking details omit vehicleImage`, async ({ page }) => {
    const primary = 'https://images.example.invalid/primary.png';
    await page.route('https://images.example.invalid/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"><rect width="400" height="240" fill="purple"/></svg>' }));
    await setup(page, "Owner", false, { booking: { status: type === 'CheckIn' ? 'DepositPaid' : 'InProgress', canCheckInNow: true }, reports: [], vehicleImages: [
      { id: 1, imageUrl: 'https://images.example.invalid/secondary.png', isPrimary: false, sortOrder: 0 },
      { id: 2, imageUrl: primary, isPrimary: true, sortOrder: 5 },
    ] });
    const image = page.locator('.handover-vehicle-image img');
    await expect(image).toHaveAttribute('src', primary);
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  });
}

test('handover uses an existing booking photo without an extra vehicle API request', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (request.url().includes('/public/vehicles/91/images')) requests.push(request.url()); });
  await page.route('https://images.example.invalid/existing.png', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"/>' }));
  await setup(page, 'Owner', false, { booking: { vehicleImage: 'https://images.example.invalid/existing.png' } });
  const image = page.locator('.handover-vehicle-image img');
  await expect(image).toHaveAttribute('src', 'https://images.example.invalid/existing.png');
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(requests).toEqual([]);
});

for (const imageStatus of [undefined, 404]) {
  test(`handover keeps checkout usable when vehicle photos are ${imageStatus ? 'unavailable' : 'empty'}`, async ({ page }) => {
    let requested = false;
    page.on('requestfinished', request => { if (request.url().includes('/public/vehicles/91/images')) requested = true; });
    await setup(page, 'Customer', false, { imageStatus });
    await expect.poll(() => requested).toBe(true);
    await expect(page.locator('.handover-vehicle-image img')).toHaveCount(0);
    await expect(page.locator('.handover-vehicle-image > svg')).toBeVisible();
    await expect(page.locator('.handover-dispute-link')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kiểm tra biên bản và xác nhận trả xe', exact: true })).toBeEnabled();
  });
}

for (const width of [390, 1280]) {
  test(`inspection comparison keeps matching angles, missing photos and zoom usable (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const image = (label: string, color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="${color}"/><text x="40" y="90" fill="white" font-size="44">${label}</text></svg>`)}`;
    const before = image("CHECK-IN / FRONT", "#24545b");
    const after = image("CHECK-OUT / FRONT", "#715132");
    const report = { bookingId: 51, version: 1, odometerKm: 1200, fuelLevel: "75%", damageNoted: false, isCustomerConfirmed: true, createdAt: new Date().toISOString() };
    await setup(page, "Owner", false, { reports: [
      { ...report, id: 59, type: "CheckIn", images: [{ id: 1, imageUrl: before, photoCategory: "Front" }, { id: 2, imageUrl: before, photoCategory: "Rear" }, { id: 3, imageUrl: before }] },
      { ...report, id: 60, type: "CheckOut", images: [{ id: 4, imageUrl: after, photoCategory: "Front" }, { id: 5, imageUrl: after, photoCategory: "Damage" }] },
    ] });
    if (width === 390) await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.getByRole("tab", { name: "Đối chiếu nhận / trả", exact: true }).click();
    const comparison = page.getByRole("region", { name: "Đối chiếu ảnh nhận và trả xe", exact: true });
    await expect(comparison).toBeVisible();
    await expect(comparison.getByRole("img")).toHaveCount(2);
    await expect(comparison.getByRole("img").first()).toHaveAttribute("src", before);
    await expect(comparison.getByRole("img").last()).toHaveAttribute("src", after);
    await comparison.screenshot({ path: test.info().outputPath(`comparison-${width}.png`) });
    await comparison.getByRole("button", { name: "Xem ảnh lớn · Khi nhận xe · Phía trước", exact: true }).click();
    const viewer = page.getByRole("dialog").last();
    await expect(viewer.getByRole("img")).toHaveAttribute("src", before);
    await page.keyboard.press("Escape");
    await expect(viewer).toHaveCount(0);
    await comparison.getByRole("combobox", { name: "Chọn góc chụp", exact: true }).selectOption("Rear");
    await expect(comparison.getByText("Chưa có ảnh góc này")).toBeVisible();
    await expect(comparison.getByRole("img")).toHaveCount(1);
    await comparison.getByRole("combobox", { name: "Chọn góc chụp", exact: true }).selectOption("Unclassified");
    await expect(comparison.getByRole("img")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}

for (const width of [320, 390, 768, 1280]) {
  test(`customer checkout photo views keep the gallery separate and every matching photo reachable (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const image = (label: string, color: string, height: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}"><rect width="800" height="${height}" fill="${color}"/><text x="36" y="70" fill="white" font-size="32">${label}</text><rect x="0" y="${height - 72}" width="800" height="72" fill="#15242d"/><text x="28" y="${height - 28}" fill="white" font-size="24">MoveVN · BK-TEST · 04/12/2026 10:35</text></svg>`)}`;
    const photos = (side: string, categories: Array<string | undefined>, start: number) => categories.map((photoCategory, index) => ({
      id: start + index, photoCategory, imageUrl: image(`${side} / ${photoCategory ?? "LEGACY"} / ${index + 1}`, side === "PICKUP" ? "#315963" : "#74624e", side === "RETURN" && index === 1 ? 1200 : 600),
    }));
    const before = photos("PICKUP", ["Front", "Front", "Rear", undefined], 1);
    const after = photos("RETURN", ["Front", "Front", "Left", "Right", "Damage", "Other"], 10);
    const report = { bookingId: 51, version: 1, odometerKm: 1200, fuelLevel: "75%", damageNoted: false, createdAt: new Date().toISOString() };
    await setup(page, "Customer", false, { reports: [
      { ...report, id: 59, type: "CheckIn", isCustomerConfirmed: true, images: before },
      { ...report, id: 60, type: "CheckOut", isCustomerConfirmed: false, images: after },
    ] });
    const section = page.getByRole("region", { name: "Ảnh hiện trạng trả xe", exact: true });
    const gallery = section.getByLabel("Ảnh biên bản", { exact: true });
    const comparison = section.getByRole("region", { name: "Đối chiếu ảnh nhận và trả xe", exact: true });
    const galleryTab = section.getByRole("tab", { name: "Ảnh trả xe", exact: true });
    const comparisonTab = section.getByRole("tab", { name: "Đối chiếu nhận / trả", exact: true });
    await expect(galleryTab).toHaveAttribute("aria-selected", "true");
    await expect(gallery.getByRole("img")).toHaveCount(6);
    await expect(comparison).toBeHidden();
    if (width === 390 || width === 1280) await section.screenshot({ path: test.info().outputPath(`customer-photos-${width}.png`), animations: "disabled" });

    await galleryTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(comparisonTab).toBeFocused();
    await expect(comparisonTab).toHaveAttribute("aria-selected", "true");
    await expect(gallery).toBeHidden();
    await expect(comparison.getByRole("img")).toHaveCount(2);
    await comparison.getByRole("button", { name: "Ảnh sau · Khi nhận xe", exact: true }).click();
    await expect(comparison.getByRole("img").first()).toHaveAttribute("src", before[1].imageUrl);
    await comparison.getByRole("button", { name: "Ảnh sau · Khi trả xe", exact: true }).click();
    await expect(comparison.getByRole("img").last()).toHaveAttribute("src", after[1].imageUrl);
    await expect(comparison.getByRole("img").last()).toHaveCSS("object-fit", "contain");
    const frames = await comparison.locator(".inspection-comparison-image").evaluateAll(elements => elements.map(element => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height })));
    expect(frames[0].height).toBeCloseTo(frames[1].height, 0);
    expect(frames[1].width / frames[1].height).toBeCloseTo(4 / 3, 1);
    if (width === 390 || width === 1280) await section.screenshot({ path: test.info().outputPath(`customer-comparison-${width}.png`), animations: "disabled" });

    await comparison.getByRole("button", { name: "Xem ảnh lớn · Khi trả xe · Phía trước", exact: true }).click();
    const viewer = page.getByRole("dialog").last();
    await expect(viewer.getByRole("img")).toHaveAttribute("src", after[1].imageUrl);
    await viewer.getByRole("button", { name: "Ảnh sau", exact: true }).click();
    await expect(viewer.getByRole("img")).toHaveAttribute("src", after[0].imageUrl);
    await page.keyboard.press("Escape");
    await expect(comparison.getByRole("img").last()).toHaveAttribute("src", after[0].imageUrl);

    await comparison.getByRole("combobox", { name: "Chọn góc chụp", exact: true }).selectOption("Rear");
    await expect(comparison.getByRole("img")).toHaveCount(1);
    await expect(comparison.getByRole("img")).toHaveAttribute("src", before[2].imageUrl);
    await expect(comparison.getByText("Chưa có ảnh góc này", { exact: true })).toBeVisible();
    await comparison.getByRole("combobox", { name: "Chọn góc chụp", exact: true }).selectOption("Unclassified");
    await expect(comparison.getByRole("img")).toHaveAttribute("src", before[3].imageUrl);

    await comparisonTab.focus();
    await page.keyboard.press("Home");
    await expect(galleryTab).toBeFocused();
    await expect(gallery).toBeVisible();
    await expect(comparison).toBeHidden();
    await expect(page.getByRole("button", { name: "Kiểm tra biên bản và xác nhận trả xe", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    expect(errors).toEqual([]);
  });
}

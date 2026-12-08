import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, role: "Owner" | "Customer", options: { status?: string; plate?: string | null; holdPageTwo?: boolean; query?: string } = {}) {
  const user = { userId: role === "Owner" ? 902 : 901, fullName: "Mock UI User", email: "ui@example.invalid", roles: [role], status: "Active", isEmailVerified: true };
  await page.addInitScript(({ user, role }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "mock-only", refreshToken: "mock-only", sessionId: "mock", accessTokenJti: "mock", accessTokenExpiresAt: "2099-01-01T00:00:00Z", refreshTokenExpiresAt: "2099-01-01T00:00:00Z" }, user }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn-lang", "vi");
  }, { user, role });
  const booking = { id: 951, bookingCode: "BK-UI-ONLY", customerId: 901, ownerId: 902, vehicleId: 991, vehicleName: "Honda City UI Fixture",
    vehicleLicensePlate: options.plate === undefined ? "51K-218.46" : options.plate, vehicleType: "Car", customerName: "Khách thuê mẫu", ownerName: "Chủ xe mẫu",
    startDate: "2026-06-25T17:00:00Z", endDate: "2026-06-27T17:00:00Z", pickupConfirmedAt: null, actualReturnAt: null,
    status: options.status ?? "Confirmed", createdAt: "2026-06-20T03:00:00Z", totalAmount: 1200000, depositAmount: 300000, verifiedRentalPaidAmount: 300000,
    statusHistory: [], riskFactors: [], pickupAddress: "TP HCM", escrowStatus: "Held", surchargeTerms: [] };
  const calls: URLSearchParams[] = [];
  const methods: string[] = [];
  let releasePageTwo: (() => void) | undefined;
  let pageTwoHeld = false;
  // Every API request is fulfilled here. Nothing reaches the application's API or database.
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/hubs/")) {
      if (url.pathname.startsWith("/api/bookings")) methods.push(request.method());
      let data: unknown = [];
      if (url.pathname.endsWith("/auth/me")) data = user;
      else if (url.pathname === "/api/bookings/owner" || url.pathname === "/api/bookings/my-bookings") {
        calls.push(new URLSearchParams(url.searchParams));
        const snapshot = { ...booking };
        if (options.holdPageTwo && url.searchParams.get("page") === "2" && !pageTwoHeld) {
          pageTwoHeld = true;
          await new Promise<void>(resolve => { releasePageTwo = resolve; });
        }
        data = { items: [snapshot], totalCount: 25, page: Number(url.searchParams.get("page") ?? 1), pageSize: 10 };
      } else if (url.pathname === "/api/bookings/951") data = booking;
      else if (url.pathname.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
      return route.fulfill({ json: { status: true, success: true, code: "OK", data } });
    }
    if (url.origin !== "http://localhost:5173") return route.abort();
    return route.continue();
  });
  await page.routeWebSocket("**/*", socket => socket.close());
  await page.goto(`/${role.toLowerCase()}/bookings${options.query ?? ""}`);
  await expect(page.getByRole("heading", { name: role === "Owner" ? "Quản lý booking" : "Booking của tôi", exact: true })).toBeVisible();
  await expect(page.getByRole(page.viewportSize()!.width >= 1024 ? "row" : "link", { name: "Chi tiết booking BK-UI-ONLY", exact: true })).toBeVisible();
  return { calls, methods, booking, release: () => releasePageTwo?.() };
}

test("owner list shows vehicle, renter and deposit, and defaults to newest", async ({ page }) => {
  const state = await setup(page, "Owner");
  const row = page.getByRole("row", { name: "Chi tiết booking BK-UI-ONLY", exact: true });
  await expect(row.getByText("51K-218.46", { exact: true })).toBeVisible();
  await expect(row.getByText("Khách thuê mẫu", { exact: true })).toBeVisible();
  await expect(row.getByText("Cọc đã nộp 300.000đ", { exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Rủi ro", exact: true })).toHaveCount(0);
  expect(state.calls.at(-1)?.get("sortBy")).toBe("Newest");
  await page.screenshot({ path: test.info().outputPath("owner-bookings-desktop.png"), fullPage: true });
  await row.getByText("Honda City UI Fixture", { exact: true }).click();
  await expect(page).toHaveURL(/\/owner\/bookings\/951$/);
  expect(state.methods.every(method => method === "GET")).toBe(true);
});

test("owner historical lookup uses whole Vietnam days and clears current queues", async ({ page }) => {
  const state = await setup(page, "Owner", { query: "?status=ReturnQueue&financialStatus=EscrowHeld" });
  expect(state.calls.at(-1)?.get("financialStatus")).toBe("EscrowHeld");
  await page.getByRole("button", { name: "Lọc thời gian theo", exact: true }).click();
  await page.getByRole("option", { name: "Khoảng thuê thực tế (ghi nhận)", exact: true }).click();
  for (const [label, expectedTime] of [["Từ ngày, giờ", "00:00"], ["Đến ngày, giờ", "23:59"]]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: label, exact: true });
    await expect(dialog.getByRole("button", { name: "Giờ", exact: true })).toHaveText(expectedTime.slice(0, 2));
    await expect(dialog.getByRole("button", { name: "Phút", exact: true })).toHaveText(expectedTime.slice(3));
    await dialog.getByRole("button", { name: "Tháng", exact: true }).click();
    await page.getByRole("option", { name: /^tháng 6$/i }).click();
    await dialog.getByRole("button", { name: "26/06/2026", exact: true }).click();
    if (expectedTime === "23:59") await page.screenshot({ path: test.info().outputPath("booking-date-filter.png"), fullPage: true });
    await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  }
  await page.getByRole("searchbox").fill("51k21846");
  await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect.poll(() => Object.fromEntries(state.calls.at(-1) ?? [])).toMatchObject({ keyword: "51k21846", dateBasis: "RecordedRental", fromAt: "2026-06-25T17:00:00.000Z", toAt: "2026-06-26T16:59:59.999Z", page: "1" });
  await expect.poll(() => state.calls.at(-1)?.has("status")).toBe(false);
  await expect.poll(() => state.calls.at(-1)?.has("financialStatus")).toBe(false);
});

test("customer list preserves private plate visibility and offers simpler filters", async ({ page }) => {
  const state = await setup(page, "Customer", { status: "Pending", plate: null });
  const row = page.getByRole("row", { name: "Chi tiết booking BK-UI-ONLY", exact: true });
  await expect(row.getByText("Biển số hiển thị sau khi đặt cọc", { exact: true })).toBeVisible();
  await expect(row.getByText("Chủ xe mẫu", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lọc thời gian theo", exact: true }).click();
  await expect(page.getByRole("option", { name: "Khoảng thuê thực tế (ghi nhận)", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  expect(state.calls.at(-1)?.get("sortBy")).toBe("Newest");
  await page.screenshot({ path: test.info().outputPath("customer-bookings-desktop.png"), fullPage: true });
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/customer\/bookings\/951$/);
});

test("realtime refresh stays on the selected page and ignores an older response", async ({ page }) => {
  const state = await setup(page, "Owner", { holdPageTwo: true });
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect.poll(() => state.calls.filter(call => call.get("page") === "2").length).toBe(1);
  state.booking.vehicleName = "Xe vừa cập nhật";
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("movevn:booking-updated", { detail: { bookingId: 951, receivedAt: Date.now() } })));
  await expect(page.getByRole("row").getByText("Xe vừa cập nhật", { exact: true })).toBeVisible();
  state.release();
  await expect(page.getByRole("row").getByText("Honda City UI Fixture", { exact: true })).toHaveCount(0);
  expect(state.calls.at(-1)?.get("page")).toBe("2");
  await expect(page.getByRole("row").getByText(/Mới cập nhật/)).toBeVisible();
});

for (const role of ["Owner", "Customer"] as const) {
  test(`${role} mobile cards fit the viewport and show cancelled states in red`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setup(page, role, { status: role === "Owner" ? "Cancelled" : "Rejected" });
    const card = page.getByRole("link", { name: "Chi tiết booking BK-UI-ONLY", exact: true });
    await expect(card).toBeVisible();
    await expect(page.getByRole("button", { name: "Từ ngày, giờ", exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
    await expect(page.getByRole("button", { name: "Từ ngày, giờ", exact: true })).toContainText("00:00");
    await expect(page.getByRole("button", { name: "Đến ngày, giờ", exact: true })).toContainText("23:59");
    await page.getByRole("button", { name: "Thu gọn", exact: true }).click();
    await expect(card.getByText(role === "Owner" ? "Đã hủy" : "Đã từ chối", { exact: true })).toHaveClass(/text-rose-700/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`${role.toLowerCase()}-bookings-mobile.png`), fullPage: true });
    await card.getByText("Honda City UI Fixture", { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${role.toLowerCase()}/bookings/951$`));
  });
}

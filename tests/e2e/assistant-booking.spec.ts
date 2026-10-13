import { test, expect, type Page } from "@playwright/test";
import type { BookingDraft, DraftSlots } from "../../src/features/assistant/assistantService";

test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

async function setupBooking(page: Page, scenario: "success" | "price-change" | "expired" | "payment-retry" = "success", longHistory = false) {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "booking-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Khách kiểm thử", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
  })));
  const id = "2bd3d5ec-3860-41ee-ab30-1a0d4b5aebaf";
  const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(1, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 86400000);
  const slots: DraftSlots = { startAt: start.toISOString(), endAt: end.toISOString() };
  const quote = { quoteId: "quote-test", vehicleId: 12, startAt: slots.startAt!, endAt: slots.endAt!, rental: 1000000,
    rentalDiscount: 0, promotionDiscount: 0, total: 1000000, deposit: 200000, securityDeposit: 0, deliveryFee: 0, expiresAt: end.toISOString() };
  let draft: BookingDraft | null = null;
  let confirmations = 0;
  let links = 0;
  let prepared = 0;
  let historyReads = 0;
  const requests: { path: string; body: unknown }[] = [];
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let data: unknown = [];
    if (req.method() !== "GET") requests.push({ path, body: req.postDataJSON() });
    if (path === "/api/assistant/conversations") {
      const conversation = { id, status: longHistory ? "StaffActive" : "BotActive", ticketId: null, createdAt: start.toISOString() };
      data = req.method() === "GET" ? { items: [conversation], totalCount: 1, page: 1, pageSize: 50 } : conversation;
    } else if (path.endsWith("/messages")) {
      historyReads++;
      const answer = { content: "Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", sources: [], actions: [], cards: [
        { name: "vehicles.search", data: { items: [{ id: 12, brandName: "Toyota", modelName: "Vios", areaName: "Đà Nẵng", pricePerDay: 500000 }], availabilityChecked: true } },
      ] };
      const earlier = longHistory ? Array.from({ length: 20 }, (_, index) => ({ id: `old-${index}`, role: "user", content: `Tin trước ${index}: ${"Nội dung chuyến đi. ".repeat(10)}`, createdAt: start.toISOString(), status: "Completed", answer: null })) : [];
      data = { items: [...earlier, { id: "reply-1", role: "assistant", content: answer.content, createdAt: start.toISOString(), status: "Completed", answer }], totalCount: earlier.length + 1, page: 1, pageSize: 50 };
    } else if (path.endsWith("/state")) {
      data = { activeFilters: slots, focusVehicleId: null, shownVehicles: [{ idx: 1, id: 12, pricePerDay: 500000 }] };
    } else if (path.endsWith("/draft") && req.method() === "GET") data = draft;
    else if (path.endsWith("/draft") && req.method() === "PATCH") {
      const input = req.postDataJSON();
      expect(input.version).toBe(draft?.version ?? 0);
      draft = { draftId: "draft-test", version: (draft?.version ?? 0) + 1, status: "Collecting",
        slots: { ...draft?.slots, ...input.patch }, missing: [], quote: null, previousTotal: null, confirmToken: null, bookingId: null, expiresAt: end.toISOString() };
      data = draft;
    } else if (path.endsWith("/draft/prepare")) {
      prepared++;
      expect(req.postDataJSON().version).toBe(draft!.version);
      draft = { ...draft!, version: draft!.version + 1, status: "AwaitingConfirm", quote, confirmToken: "A".repeat(64) };
      data = draft;
    } else if (path.includes("/actions/") && path.endsWith("/confirm")) {
      confirmations++;
      if (scenario === "expired") {
        await route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ status: false, message: "Xác nhận đã hết hạn. Vui lòng báo giá lại." }) });
        return;
      }
      if (scenario === "price-change" && confirmations === 1) {
        draft = { ...draft!, version: draft!.version + 1, previousTotal: quote.total, quote: { ...quote, total: 1400000, deposit: 280000 }, confirmToken: "B".repeat(64) };
        data = { status: "PriceChanged", draft, message: "Giá thay đổi, vui lòng xác nhận lại." };
      } else {
        if (scenario === "price-change") {
          expect(path).toContain("B".repeat(64));
          expect(req.postDataJSON().acceptPriceChange).toBe(true);
        }
        draft = { ...draft!, bookingId: 71, status: "PaymentPending", version: draft!.version + 1 };
        data = { status: "PaymentPending", bookingId: 71, bookingCode: "B71",
          ...(scenario === "payment-retry" ? { message: "Đơn đã tạo. Bạn có thể lấy lại đường dẫn thanh toán trong đơn." } : {
            payment: { checkoutUrl: "https://pay.payos.vn/web/test-only", qrCode: "test-qr", orderCode: 71, paymentLinkId: "test-link" },
          }) };
      }
    } else if (path.endsWith("/draft/payment-link")) {
      links++;
      data = { checkoutUrl: "https://pay.payos.vn/web/test-only", qrCode: "test-qr", orderCode: 71, paymentLinkId: "test-link" };
    } else if (path.endsWith("/payments/71/status")) {
      data = { bookingId: 71, status: { isConfirmed: true, message: "Paid" } };
    } else if (path === "/api/public/vehicles/12") {
      data = { id: 12, brandName: "Toyota", modelName: "Vios", pricePerDay: 500000, depositPercent: 20, address: "Địa chỉ chủ xe", latitude: 16.05, longitude: 108.2 };
    } else if (path.includes("notifications")) data = { unreadCount: 0, items: [], totalCount: 0 };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: true, code: "200", data }) });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true }).click();
  await expect(page.getByText("Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đặt xe nhanh", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Đặt xe nhanh", exact: true });
  await expect(dialog.getByLabel("Ngày nhận")).not.toHaveValue("");
  return { dialog, requests, confirmations: () => confirmations, links: () => links, prepared: () => prepared, historyReads: () => historyReads };
}

async function prepareBooking(state: Awaited<ReturnType<typeof setupBooking>>) {
  const { dialog } = state;
  await dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await dialog.getByRole("button", { name: /Toyota Vios/ }).click();
  await dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await dialog.getByLabel("Mã khuyến mãi (nếu có)").fill("move10");
  await dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await dialog.getByLabel("Cách nhận xe").selectOption("self_pickup");
  await dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(dialog.getByText("Báo giá chuyến đi", { exact: true })).toBeVisible();
  expect(state.confirmations()).toBe(0);
  expect(state.prepared()).toBe(1);
  expect(state.requests.some(r => JSON.stringify(r.body).includes("MOVE10"))).toBe(true);
}

test("quick booking opens the booking page with selected dates and details, without creating an order", async ({ page }, testInfo) => {
  const state = await setupBooking(page);
  const start = "2090-10-02T09:30";
  const end = "2090-10-04T18:15";
  await state.dialog.getByLabel("Ngày nhận").fill(start);
  await state.dialog.getByLabel("Ngày trả").fill(end);
  await prepareBooking(state);
  const note = [...state.requests].reverse().find(r => r.path.endsWith("/draft"))?.body as { patch: DraftSlots };
  expect(note.patch.pickupMode).toBe("self_pickup");
  await state.dialog.getByRole("button", { name: "Đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/customer\/bookings\/new\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("vehicleId")).toBe("12");
  expect(url.searchParams.get("startDate")).toBe(start);
  expect(url.searchParams.get("endDate")).toBe(end);
  await expect(page.getByLabel("Nhận xe lúc", { exact: true })).toHaveValue(start);
  await expect(page.getByLabel("Trả xe lúc", { exact: true })).toHaveValue(end);
  await expect(page.getByPlaceholder("Nhập mã...")).toHaveValue("MOVE10");
  expect(state.confirmations()).toBe(0);
  expect(state.requests.some(r => r.path === "/api/bookings")).toBe(false);
  await expect(page.getByRole("dialog", { name: "Đặt xe nhanh", exact: true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("quick-booking-prefill.png") });
});

test("quick booking date selection fits the viewport", async ({ page }, testInfo) => {
  const state = await setupBooking(page);
  await state.dialog.getByLabel("Ngày nhận").fill("2090-10-02T09:30");
  await state.dialog.getByLabel("Ngày trả").fill("2090-10-04T18:15");
  await expect(state.dialog.getByLabel("Ngày nhận")).toHaveValue("2090-10-02T09:30");
  const box = await state.dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: testInfo.outputPath("quick-booking-dates.png") });
});

test("chat refresh preserves reading position and edited booking dates", async ({ page }) => {
  const state = await setupBooking(page, "success", true);
  const beforeEdit = state.historyReads();
  await state.dialog.getByLabel("Ngày nhận").fill("2090-10-02T09:30");
  await expect.poll(state.historyReads, { timeout: 10000 }).toBeGreaterThan(beforeEdit);
  await expect(state.dialog.getByLabel("Ngày nhận")).toHaveValue("2090-10-02T09:30");
  await state.dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  const chat = page.getByRole("dialog", { name: "Trợ lý MoveVN", exact: true });
  const timeline = chat.locator('[aria-live="polite"]');
  await timeline.evaluate(node => { node.scrollTop = 0; node.dispatchEvent(new Event("scroll")); });
  const reads = state.historyReads();
  await expect.poll(state.historyReads, { timeout: 10000 }).toBeGreaterThan(reads);
  await expect.poll(() => timeline.evaluate(node => node.scrollTop)).toBe(0);
  await chat.getByLabel("Tin nhắn cho trợ lý").fill("Đang đọc tin cũ");
  await expect.poll(() => timeline.evaluate(node => node.scrollTop)).toBe(0);
});

test("invalid dates and missing car cannot proceed to confirmation", async ({ page }) => {
  const state = await setupBooking(page);
  const pickup = await state.dialog.getByLabel("Ngày nhận").inputValue();
  await state.dialog.getByLabel("Ngày trả").fill(pickup);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Chọn ngày nhận và ngày trả hợp lệ");
  expect(state.requests.filter(r => r.path.endsWith("/draft"))).toHaveLength(0);
  await state.dialog.getByLabel("Ngày trả").fill("2090-10-04T08:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Bạn chọn một xe");
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
});

import { test, expect, type Page } from "@playwright/test";
import type { BookingDraft, DraftSlots } from "../../src/features/assistant/assistantService";

test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

async function setupBooking(page: Page, scenario: "success" | "price-change" | "expired" | "payment-retry" = "success") {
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
  const requests: { path: string; body: unknown }[] = [];
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let data: unknown = [];
    if (req.method() !== "GET") requests.push({ path, body: req.postDataJSON() });
    if (path === "/api/assistant/conversations") {
      const conversation = { id, status: "BotActive", ticketId: null, createdAt: start.toISOString() };
      data = req.method() === "GET" ? { items: [conversation], totalCount: 1, page: 1, pageSize: 50 } : conversation;
    } else if (path.endsWith("/messages")) {
      const answer = { content: "Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", sources: [], actions: [], cards: [
        { name: "vehicles.search", data: { items: [{ id: 12, brandName: "Toyota", modelName: "Vios", areaName: "Đà Nẵng", pricePerDay: 500000 }], availabilityChecked: true } },
      ] };
      data = { items: [{ id: "reply-1", role: "assistant", content: answer.content, createdAt: start.toISOString(), status: "Completed", answer }], totalCount: 1, page: 1, pageSize: 50 };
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
    } else if (path.includes("notifications")) data = { unreadCount: 0, items: [], totalCount: 0 };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: true, code: "200", data }) });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true }).click();
  await expect(page.getByText("Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đặt xe nhanh", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Đặt xe nhanh", exact: true });
  await expect(dialog.getByLabel("Ngày nhận")).not.toHaveValue("");
  return { dialog, requests, confirmations: () => confirmations, links: () => links, prepared: () => prepared };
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

test("customer books from chatbot only after confirmation and can check payment", async ({ page }, testInfo) => {
  const state = await setupBooking(page);
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toHaveAttribute("href", "/customer/bookings/71");
  await expect(state.dialog.getByRole("link", { name: "Mở trang thanh toán" })).toHaveAttribute("href", "https://pay.payos.vn/web/test-only");
  expect(state.confirmations()).toBe(1);
  await state.dialog.getByRole("button", { name: "Tôi đã thanh toán — kiểm tra" }).click();
  await expect(state.dialog.getByText("Đã ghi nhận thanh toán.", { exact: true })).toBeVisible();
  const box = await state.dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: testInfo.outputPath("chatbot-booking-payment.png") });
});

test("a higher price requires a new explicit acceptance before booking", async ({ page }) => {
  const state = await setupBooking(page, "price-change");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Giá thay đổi");
  await expect(state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toBeDisabled();
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toHaveCount(0);
  await state.dialog.getByRole("checkbox", { name: "Giá tăng so với báo giá trước. Tôi đồng ý giá mới." }).check();
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toBeVisible();
  expect(state.confirmations()).toBe(2);
});

test("an expired confirmation does not claim a booking was created", async ({ page }) => {
  const state = await setupBooking(page, "expired");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Xác nhận đã hết hạn");
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toHaveCount(0);
  await expect(state.dialog.getByRole("button", { name: "Báo giá lại" })).toBeVisible();
});

test("payment link recovery does not create another booking", async ({ page }) => {
  const state = await setupBooking(page, "payment-retry");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Lấy đường dẫn thanh toán" }).click();
  await expect(state.dialog.getByRole("link", { name: "Mở trang thanh toán" })).toBeVisible();
  expect(state.confirmations()).toBe(1);
  expect(state.links()).toBe(1);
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

test("past pickup dates cannot be saved or quoted", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByLabel("Ngày nhận").fill("2020-01-01T08:00");
  await state.dialog.getByLabel("Ngày trả").fill("2020-01-03T08:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("tương lai");
  expect(state.requests.filter(r => r.path.endsWith("/draft"))).toHaveLength(0);
  expect(state.prepared()).toBe(0);
});

test("delivery requires an address before requesting a quote", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: /Toyota Vios/ }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("delivery");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("địa chỉ");
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
});

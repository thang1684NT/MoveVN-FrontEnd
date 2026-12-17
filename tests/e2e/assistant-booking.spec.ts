import { test, expect, type Page } from "@playwright/test";
import type { BookingDraft, DraftSlots } from "../../src/features/assistant/assistantService";

test.use({ timezoneId: "Asia/Ho_Chi_Minh", locale: "vi-VN" });

async function setupBooking(page: Page, scenario: "success" | "price-change" | "expired" | "payment-retry" | "chat-confirm" | "chat-address" | "native-dates" | "partial-date" | "draft-missing-dates" | "date-edit-after-results" | "detail-after-date" | "realtime-date-only" | "vf9-selected-trip" = "success", selectedVehicle = 12) {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "booking-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Khách kiểm thử", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
  })));
  const id = "2bd3d5ec-3860-41ee-ab30-1a0d4b5aebaf";
  const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(1, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 86400000);
  const slots: DraftSlots = { startAt: start.toISOString(), endAt: end.toISOString() };
  const quote = { quoteId: "quote-test", vehicleId: selectedVehicle, startAt: slots.startAt!, endAt: slots.endAt!, rental: 1000000,
    rentalDiscount: 0, promotionDiscount: 0, total: 1000000, deposit: 200000, securityDeposit: 0, deliveryFee: 0, expiresAt: end.toISOString() };
  let draft: BookingDraft | null = null;
  let continued = false;
  if (scenario === "chat-address") draft = { draftId: "address-draft", version: 3, status: "Collecting", slots: { ...slots, vehicleId: selectedVehicle, pickupMode: "delivery", pickupAddress: "72 Núi Thành, Đà Nẵng" }, missing: [], quote: null, previousTotal: null, confirmToken: null, bookingId: null, expiresAt: end.toISOString() };
  if (scenario === "chat-confirm") draft = { draftId: "chat-draft", version: 3, status: "AwaitingConfirm", slots: { ...slots, vehicleId: selectedVehicle, pickupMode: "self_pickup" }, missing: [], quote, previousTotal: null, confirmToken: "A".repeat(64), bookingId: null, expiresAt: end.toISOString() };
  if (scenario === "draft-missing-dates") draft = { draftId: "old-empty-draft", version: 2, status: "Collecting", slots: { vehicleId: 12, startAt: null, endAt: null }, missing: ["startAt", "endAt"], quote: null, previousTotal: null, confirmToken: null, bookingId: null, expiresAt: end.toISOString() };
  let confirmations = 0;
  let links = 0;
  let prepared = 0;
  const requests: { path: string; body: unknown }[] = [];
  let draftReads = 0;
  let notifyDraft: (() => void) | undefined;
  if (scenario === "realtime-date-only") {
    await page.route("**/hubs/chat/negotiate*", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "booking-test", connectionToken: "booking-test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
    await page.routeWebSocket("**/hubs/chat?*", socket => {
      socket.onMessage(message => { if (String(message).includes('"protocol"')) socket.send("{}\u001e"); });
      notifyDraft = () => socket.send(JSON.stringify({ type: 1, target: "AssistantUpdated", arguments: [{ conversationId: id, status: "DraftUpdated" }] }) + "\u001e");
    });
  }
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let data: unknown = [];
    if (req.method() !== "GET") requests.push({ path, body: req.postDataJSON() });
    if (path === "/api/assistant/conversations") {
      const conversation = { id, status: "BotActive", ticketId: null, createdAt: start.toISOString() };
      data = req.method() === "GET" ? { items: [conversation], totalCount: 1, page: 1, pageSize: 50 } : conversation;
    } else if (path.endsWith("/messages")) {
      if (scenario === "chat-address") {
        if (req.method() === "POST") {
          expect(draft?.slots.pickupLatitude).toBe(16.1);
          expect(draft?.slots.pickupLongitude).toBe(108);
          expect(req.postDataJSON().content).toBe("Tiếp tục đặt xe với địa chỉ vừa xác nhận");
          continued = true;
          draft = { ...draft!, version: draft!.version + 1, status: "AwaitingConfirm", quote: { ...quote, deliveryFee: 61000, total: 1061000, deposit: 212200 }, confirmToken: "A".repeat(64) };
        }
        const answer = { content: continued ? "Đã kiểm tra lịch trống và báo giá hiện tại." : "Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", sources: [], cards: [], actions: [],
          blocks: [{ type: continued ? "confirmCard" : "addressCard", data: continued ? draft : { draftId: draft!.draftId, version: 3, vehicleId: selectedVehicle, field: "pickup", query: "72 Núi Thành, Đà Nẵng" } }] };
        const row = { id: continued ? "confirmed-location" : "address-turn", requestId: continued ? "confirmed-location" : "address-turn", role: "assistant", content: answer.content, status: "Completed", errorCode: null, createdAt: start.toISOString(), draftVersion: draft!.version, answer };
        data = req.method() === "POST" ? row : { items: [row], totalCount: 1, page: 1, pageSize: 50 };
        await route.fulfill({ json: { status: true, code: "200", data } });
        return;
      }
      const answer = { content: "Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", sources: [], actions: [], ...(scenario === "partial-date" ? { rentalPeriod: { startAt: start.toISOString().slice(0, 10) } } : {}), cards: [
        { name: "vehicles.search", data: { items: [{ id: 12, brandName: "Toyota", modelName: "Vios", areaName: "Đà Nẵng", pricePerDay: 500000 },
          { id: 27, brandName: "Mazda", modelName: "CX-8", areaName: "Đà Nẵng", pricePerDay: 900000 }], availabilityChecked: scenario !== "partial-date", ...(scenario === "native-dates" ? { appliedFilters: { startAt: slots.startAt, endAt: slots.endAt } } : scenario === "partial-date" || scenario === "draft-missing-dates" ? {} : { startDate: slots.startAt, endDate: slots.endAt }) } },
      ] };
      if (scenario === "chat-confirm") Object.assign(answer, { blocks: [{ type: "confirmCard", data: draft }] });
      const rows = [{ id: "reply-1", role: "assistant", content: answer.content, createdAt: start.toISOString(), status: "Completed", answer }];
      if (scenario === "vf9-selected-trip") {
        const selected = { content: "Mình đã ghi nhận xe bạn chọn cùng ngày nhận và trả. Bạn muốn nhận xe và trả xe lúc mấy giờ?", sources: [], actions: [],
          rentalPeriod: { startAt: start.toISOString().slice(0, 10), endAt: end.toISOString().slice(0, 10) },
          cards: [{ name: "vehicles.detail", data: { id: 3, brandName: "VinFast", modelName: "VF 9", pricePerDay: 2310000 } }] };
        rows.push({ id: "selected-vf9", role: "assistant", content: selected.content, createdAt: start.toISOString(), status: "Completed", answer: selected });
      }
      if (scenario === "realtime-date-only") Object.assign(answer, { rentalPeriod: { startAt: start.toISOString().slice(0, 10), endAt: end.toISOString().slice(0, 10) } });
      if (scenario === "detail-after-date") {
        Object.assign(answer, { rentalPeriod: { startAt: start.toISOString().slice(0, 10) }, cards: [] });
        const detail = { content: "Đây là xe điện.", sources: [], actions: [], cards: [{ name: "vehicles.detail", data: { id: 27, brandName: "Mazda", modelName: "CX-8", pricePerDay: 900000 } }] };
        rows.push({ id: "reply-info", role: "assistant", content: detail.content, createdAt: start.toISOString(), status: "Completed", answer: detail });
      }
      if (scenario === "date-edit-after-results") {
        const changed = { content: "Mình đã ghi nhận ngày mới, giữ nguyên các xe đã tìm.", sources: [], cards: [], actions: [], rentalPeriod: {
          startAt: new Date(start.getTime() + 86400000).toISOString(), endAt: new Date(end.getTime() + 86400000).toISOString() } };
        rows.push({ id: "reply-2", role: "assistant", content: changed.content, createdAt: start.toISOString(), status: "Completed", answer: changed });
      }
      data = { items: rows, totalCount: rows.length, page: 1, pageSize: 50 };
    } else if (path === "/api/promotions/active") {
      expect(new URL(req.url()).searchParams.get("vehicleId")).toBe(String(selectedVehicle));
      data = [{ id: 9, code: "CHAT20", name: "Ưu đãi tháng này", discountType: "Percentage", discountValue: 20, minOrderAmount: 500000 }];
    } else if (path === "/api/locations/goong/autocomplete") {
      data = { predictions: [{ placeId: "address-test", description: "123 Nguyễn Văn Linh, Đà Nẵng", structuredFormatting: { mainText: "123 Nguyễn Văn Linh", secondaryText: "Đà Nẵng" } }] };
    } else if (path === "/api/locations/goong/detail") {
      data = { placeId: "address-test", formattedAddress: "123 Nguyễn Văn Linh, Đà Nẵng", name: "Điểm giao", latitude: 16.1, longitude: 108 };
    } else if (path.endsWith("/state")) {
      data = { activeFilters: scenario === "draft-missing-dates" ? slots : {}, focusVehicleId: 12, shownVehicles: [{ idx: 1, id: 12, pricePerDay: 500000 }] };
    } else if (path.endsWith("/draft") && req.method() === "GET") { draftReads++; data = draft; }
    else if (path.endsWith("/draft") && req.method() === "PATCH") {
      const input = req.postDataJSON();
      expect(input.version).toBe(draft?.version ?? 0);
      draft = { draftId: "draft-test", version: (draft?.version ?? 0) + 1, status: "Collecting",
        slots: { ...draft?.slots, ...input.patch }, missing: [], quote: null, previousTotal: null, confirmToken: null, bookingId: null, expiresAt: end.toISOString() };
      data = draft;
    } else if (path.endsWith("/draft/prepare")) {
      prepared++;
      expect(req.postDataJSON().version).toBe(draft!.version);
      const preparedQuote = draft!.slots.pickupMode === "delivery" ? { ...quote, deliveryFee: 61000, deliveryDistanceKm: 11.1, total: 1061000, deposit: 212200 } : quote;
      draft = { ...draft!, version: draft!.version + 1, status: "AwaitingConfirm", quote: preparedQuote, confirmToken: "A".repeat(64) };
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
    } else if (path === "/api/bookings/71") {
      data = { id: 71, bookingCode: "B71", customerId: 1, ownerId: 2, vehicleId: selectedVehicle, vehicleName: "Toyota Vios",
        startDate: draft?.slots.startAt, endDate: draft?.slots.endAt, createdAt: start.toISOString(), status: "Pending",
        totalDays: 2, basePrice: 1000000, totalAmount: draft?.quote?.total ?? 1000000, depositAmount: 200000,
        platformFee: 0, escrowAmount: 0, escrowStatus: "None", deliveryFee: draft?.quote?.deliveryFee ?? 0,
        pickupAddress: draft?.slots.pickupAddress ?? "Đà Nẵng", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] };
    } else if (path.endsWith("/pending-topup")) data = null;
    else if (path.includes("notifications")) data = { unreadCount: 0, items: [], totalCount: 0 };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: true, code: "200", data }) });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await expect(page.getByText("Đây là xe phù hợp. Bạn có thể mở Đặt xe nhanh.", { exact: true })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Đặt xe nhanh", exact: true });
  if (scenario !== "chat-confirm" && scenario !== "chat-address") {
    await page.getByRole("article", { name: selectedVehicle === 3 ? "Xe VinFast VF 9" : selectedVehicle === 12 ? "Xe Toyota Vios" : "Xe Mazda CX-8", exact: true }).getByRole("button", { name: "Đặt xe nhanh", exact: true }).click();
    await expect(dialog.getByLabel("Ngày nhận")).not.toHaveValue("");
  }
  return { dialog, requests, originalStartAt: start.toISOString(), confirmations: () => confirmations, links: () => links, prepared: () => prepared, draftReads: () => draftReads, notifyDraft: () => notifyDraft?.() };
}

test("chat delivery selects the typed address and gets a quote without creating a booking", async ({ page }, testInfo) => {
  const state = await setupBooking(page, "chat-address");
  await expect(page.getByLabel("Tìm địa chỉ", { exact: true })).toHaveValue("72 Núi Thành, Đà Nẵng");
  await expect(page.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "123 Nguyễn Văn Linh, Đà Nẵng", exact: true }).click();
  expect(state.requests.filter(request => request.path.endsWith("/draft"))).toHaveLength(0);
  await page.getByRole("button", { name: "Xác nhận vị trí và tiếp tục", exact: true }).click();
  await expect(page.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toBeVisible();
  await expect(page.getByText("Đã kiểm tra lịch trống và báo giá hiện tại.", { exact: true })).toBeVisible();
  expect(state.confirmations()).toBe(0);
  const patches = state.requests.filter(request => request.path.endsWith("/draft"));
  expect(patches).toHaveLength(1);
  expect(patches[0].body).toMatchObject({ version: 3, patch: { pickupAddress: "123 Nguyễn Văn Linh, Đà Nẵng", pickupLatitude: 16.1, pickupLongitude: 108 } });
  await expect(state.dialog).not.toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("chat-delivery-quote.png") });
});

async function prepareBooking(state: Awaited<ReturnType<typeof setupBooking>>) {
  const { dialog } = state;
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

test("successful quick booking opens the created booking details and closes chat", async ({ page }, testInfo) => {
  const state = await setupBooking(page);
  await prepareBooking(state);
  await expect(page).toHaveURL(/\/how-it-works$/);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/bookings\/71$/);
  await expect(page.getByRole("heading", { name: "Đơn thuê B71" })).toBeVisible();
  await expect(state.dialog).not.toBeVisible();
  await expect(page.getByLabel("Tin nhắn cho trợ lý")).not.toBeVisible();
  expect(state.confirmations()).toBe(1);
  expect(state.links()).toBe(0);
  await page.screenshot({ path: testInfo.outputPath("chatbot-booking-details.png") });
});

test("a chat quote cannot prepare a different draft or silently adopt a newer version", async ({ page }) => {
  const state = await setupBooking(page, "chat-confirm");
  const button = page.getByRole("button", { name: "Báo giá lại", exact: true });
  for (const changed of [{ draftId: "chat-draft", version: 4 }, { draftId: "other-draft", version: 3 }]) {
    await page.route("**/api/assistant/conversations/*/draft", route => route.fulfill({ json: { data: changed } }), { times: 1 });
    await button.click();
    await expect(page.getByRole("alert")).toContainText("Thông tin đã thay đổi");
    await expect(button).toBeEnabled();
    expect(state.prepared()).toBe(0);
  }
  expect(state.confirmations()).toBe(0);
});

test("an unchanged chat quote can be refreshed without confirming a booking", async ({ page }) => {
  const state = await setupBooking(page, "chat-confirm");
  await page.getByRole("button", { name: "Báo giá lại", exact: true }).click();
  await expect.poll(state.prepared).toBe(1);
  await expect(page.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toBeEnabled();
  expect(state.confirmations()).toBe(0);
});

test("confirmation in the chat timeline also opens booking details", async ({ page }) => {
  const state = await setupBooking(page, "chat-confirm");
  await page.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/bookings\/71$/);
  await expect(page.getByRole("heading", { name: "Đơn thuê B71" })).toBeVisible();
  await expect(page.getByLabel("Tin nhắn cho trợ lý")).not.toBeVisible();
  expect(state.confirmations()).toBe(1);
});

test("a higher price requires a new explicit acceptance before booking", async ({ page }) => {
  const state = await setupBooking(page, "price-change");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Giá thay đổi");
  await expect(page).toHaveURL(/\/how-it-works$/);
  await expect(state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toBeDisabled();
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toHaveCount(0);
  await state.dialog.getByRole("checkbox", { name: "Giá tăng so với báo giá trước. Tôi đồng ý giá mới." }).check();
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/bookings\/71$/);
  await expect(state.dialog).not.toBeVisible();
  expect(state.confirmations()).toBe(2);
});

test("an expired confirmation does not claim a booking was created", async ({ page }) => {
  const state = await setupBooking(page, "expired");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("Xác nhận đã hết hạn");
  await expect(page).toHaveURL(/\/how-it-works$/);
  await expect(state.dialog.getByRole("link", { name: "Xem đơn #71" })).toHaveCount(0);
  await expect(state.dialog.getByRole("button", { name: "Báo giá lại" })).toBeVisible();
});

test("a created booking opens details even when its payment link is unavailable", async ({ page }) => {
  const state = await setupBooking(page, "payment-retry");
  await prepareBooking(state);
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/bookings\/71$/);
  await expect(page.getByRole("heading", { name: "Đơn thuê B71" })).toBeVisible();
  await expect(state.dialog).not.toBeVisible();
  expect(state.confirmations()).toBe(1);
  expect(state.links()).toBe(0);
});

test("invalid dates cannot proceed and valid dates preserve the car selected in chat", async ({ page }) => {
  const state = await setupBooking(page);
  const pickup = await state.dialog.getByLabel("Ngày nhận").inputValue();
  await state.dialog.getByLabel("Ngày trả").fill(pickup);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("giờ trả");
  expect(state.requests.filter(r => r.path.endsWith("/draft"))).toHaveLength(0);
  await state.dialog.getByLabel("Ngày trả").fill("2090-10-04");
  await state.dialog.getByLabel("Giờ trả").fill("08:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests.find(r => r.path.endsWith("/draft"))?.body).toMatchObject({ patch: { vehicleId: 12 } });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByLabel("Cách nhận xe")).toBeVisible();
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
});

test("past pickup dates cannot be saved or quoted", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByLabel("Ngày nhận").fill("2020-01-01");
  await state.dialog.getByLabel("Ngày trả").fill("2020-01-03");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("tương lai");
  expect(state.requests.filter(r => r.path.endsWith("/draft"))).toHaveLength(0);
  expect(state.prepared()).toBe(0);
});

test("delivery requires an address before requesting a quote", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("delivery");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("địa chỉ");
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
});

test("booking belongs to the clicked car and fits inside the chat panel", async ({ page }, testInfo) => {
  const state = await setupBooking(page, "success", 27);
  await expect(state.dialog.getByLabel("Xe đã chọn", { exact: true })).toContainText("Mazda CX-8");
  const chat = page.getByLabel("Trợ lý MoveVN", { exact: true });
  const chatBox = (await chat.boundingBox())!, formBox = (await state.dialog.boundingBox())!;
  expect(formBox.x).toBeGreaterThanOrEqual(chatBox.x);
  expect(formBox.y).toBeGreaterThanOrEqual(chatBox.y);
  expect(formBox.x + formBox.width).toBeLessThanOrEqual(chatBox.x + chatBox.width + 1);
  expect(formBox.y + formBox.height).toBeLessThanOrEqual(chatBox.y + chatBox.height + 1);
  expect(await state.dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("booking-at-selected-car.png") });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests.find(r => r.path.endsWith("/draft"))?.body).toMatchObject({ patch: { vehicleId: 27 } });
  expect(state.confirmations()).toBe(0);
  await page.keyboard.press("Escape");
  await expect(state.dialog).toHaveCount(0);
  await expect(chat).toBeVisible();
  await expect(page.getByRole("article", { name: "Xe Mazda CX-8", exact: true }).getByRole("button", { name: "Đặt xe nhanh", exact: true })).toBeFocused();
  await expect(page).toHaveURL(/\/how-it-works$/);
  await page.screenshot({ path: testInfo.outputPath("quick-booking-on-vehicle-card.png") });
});

for (const source of ["native-dates", "draft-missing-dates"] as const) {
  test(`chat dates autofill from ${source} while retaining the clicked car`, async ({ page }) => {
    const state = await setupBooking(page, source, 27);
    await expect(state.dialog.getByLabel("Ngày trả")).not.toHaveValue("");
    await expect(state.dialog.getByLabel("Giờ nhận")).toHaveValue("08:00");
    await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("08:00");
    await state.dialog.getByLabel("Giờ nhận").fill("09:30");
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    expect(state.requests.find(r => r.path.endsWith("/draft"))?.body).toMatchObject({ patch: { vehicleId: 27 } });
    const body = state.requests.find(r => r.path.endsWith("/draft"))?.body as { patch: DraftSlots };
    expect(body.patch.startAt).toContain("T02:30:");
  });
}

test("a date-only chat request fills the known day without inventing time or return date", async ({ page }, testInfo) => {
  const state = await setupBooking(page, "partial-date", 27);
  await expect(state.dialog.getByLabel("Ngày nhận")).not.toHaveValue("");
  await expect(state.dialog.getByLabel("Giờ nhận")).toHaveValue("");
  await expect(state.dialog.getByLabel("Ngày trả")).toHaveValue("");
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests.filter(r => r.path.endsWith("/draft"))).toHaveLength(0);
  expect(state.prepared()).toBe(0);
  await page.screenshot({ path: testInfo.outputPath("chat-prefill-known-date.png") });
});

test("clicking an earlier car uses dates from the latest chat correction", async ({ page }) => {
  const state = await setupBooking(page, "date-edit-after-results", 27);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  const body = state.requests.find(r => r.path.endsWith("/draft"))?.body as { patch: DraftSlots };
  expect(body.patch.vehicleId).toBe(27);
  expect(body.patch.startAt).toBe(new Date(Date.parse(state.originalStartAt) + 86400000).toISOString());
});

test("booking from a later detail answer retains the day supplied before vehicle questions", async ({ page }) => {
  const state = await setupBooking(page, "detail-after-date", 27);
  await expect(state.dialog.getByLabel("Ngày nhận")).toHaveValue(state.originalStartAt.slice(0, 10));
  await expect(state.dialog.getByLabel("Giờ nhận")).toHaveValue("");
  await expect(state.dialog.getByLabel("Ngày trả")).toHaveValue("");
  await state.dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(page.getByRole("article", { name: "Xe Mazda CX-8", exact: true })).toContainText("Giá niêm yết:");
});

test("selecting VF9 after a budget browse prefills the trip and quotes the exact chosen car", async ({ page }) => {
  const state = await setupBooking(page, "vf9-selected-trip", 3);
  await expect(state.dialog.getByLabel("Xe đã chọn", { exact: true })).toContainText("VinFast VF 9");
  await expect(state.dialog.getByLabel("Ngày nhận")).toHaveValue(state.originalStartAt.slice(0, 10));
  await expect(state.dialog.getByLabel("Ngày trả")).not.toHaveValue("");
  await expect(state.dialog.getByLabel("Giờ nhận")).toHaveValue("");
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("");
  await state.dialog.getByLabel("Giờ nhận").fill("09:00");
  await state.dialog.getByLabel("Giờ trả").fill("18:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("self_pickup");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByText("Báo giá chuyến đi", { exact: true })).toBeVisible();
  expect(state.requests.find(r => r.path.endsWith("/draft"))?.body).toMatchObject({ patch: { vehicleId: 3 } });
  expect(state.confirmations()).toBe(0);
});

test("realtime draft updates do not erase customer times with date-only chat suggestions", async ({ page }) => {
  const state = await setupBooking(page, "realtime-date-only");
  await state.dialog.getByLabel("Giờ nhận").fill("09:30");
  await state.dialog.getByLabel("Giờ trả").fill("18:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toBeVisible();
  const reads = state.draftReads();
  state.notifyDraft();
  await expect.poll(state.draftReads).toBeGreaterThan(reads);
  let staleRead = false;
  await page.route("**/api/assistant/conversations/*/draft", async route => {
    if (route.request().method() !== "GET") return route.fallback();
    staleRead = true;
    await route.fulfill({ json: { data: { draftId: "draft-test", version: 0, status: "Collecting", slots: {}, missing: ["startAt", "endAt"] } } });
  });
  state.notifyDraft();
  await expect.poll(() => staleRead).toBe(true);
  await state.dialog.getByRole("button", { name: "Quay lại", exact: true }).click();
  await expect(state.dialog.getByLabel("Giờ nhận")).toHaveValue("09:30");
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("18:00");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("self_pickup");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByText("Báo giá chuyến đi", { exact: true })).toBeVisible();
  const patch = state.requests.filter(r => r.path.endsWith("/draft")).at(-1)?.body as { patch: DraftSlots };
  expect(patch.patch.startAt).not.toBeNull();
  expect(state.prepared()).toBe(1);
});

test("a saved draft missing dates returns to the date step instead of attempting a quote", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("self_pickup");
  await page.route("**/api/assistant/conversations/*/draft", async route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    const { version, patch } = route.request().postDataJSON();
    await route.fulfill({ json: { data: { draftId: "draft-test", version: version + 1, status: "Collecting", slots: { ...patch, vehicleId: 12, startAt: state.originalStartAt, endAt: null }, missing: ["endAt"], quote: null, bookingId: null } } });
  });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("ngày và giờ trả");
  await expect(state.dialog.getByLabel("Ngày trả")).toHaveValue("");
  await expect(state.dialog.getByLabel("Ngày nhận")).not.toHaveValue("");
  expect(state.prepared()).toBe(0);
});

test("promotion list can select and clear a code and persists selection in the draft", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  const promo = state.dialog.getByRole("button", { name: /CHAT20/ });
  await expect(promo).toContainText("Giảm 20%");
  await promo.click();
  await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toHaveValue("CHAT20");
  await promo.click();
  await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toHaveValue("");
  await promo.click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests.some(r => JSON.stringify(r.body).includes('"promoCode":"CHAT20"'))).toBe(true);
});

test("delivery address suggestions are selectable and submitted with the booking draft", async ({ page }, testInfo) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("delivery");
  await state.dialog.getByLabel("Địa chỉ giao").fill("123 Nguyễn");
  await state.dialog.getByRole("button", { name: /123 Nguyễn Văn Linh/ }).click();
  await expect(state.dialog.getByLabel("Địa chỉ giao")).toHaveValue("123 Nguyễn Văn Linh, Đà Nẵng");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests.some(r => JSON.stringify(r.body).includes('"pickupAddress":"123 Nguyễn Văn Linh, Đà Nẵng"'))).toBe(true);
  const request = state.requests.filter(r => r.path.endsWith("/draft")).at(-1)!.body as { patch: DraftSlots };
  expect(request.patch).toMatchObject({ pickupLatitude: 16.1, pickupLongitude: 108 });
  await expect(state.dialog.getByText(/Phí giao xe.*61\.000/)).toBeVisible();
  await expect(state.dialog.getByText(/Tổng tiền thuê:.*1\.061\.000/)).toBeVisible();
  await expect(state.dialog.getByText(/Nhận xe tại địa chỉ của chủ xe/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("assistant-delivery-quote.png") });
  await state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/bookings\/71$/);
  await expect(state.dialog).not.toBeVisible();
  expect(state.confirmations()).toBe(1);
});

test("typing or editing a delivery address requires selecting fresh coordinates before quoting", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByLabel("Cách nhận xe").selectOption("delivery");
  const address = state.dialog.getByLabel("Địa chỉ giao", { exact: true });
  await address.fill("123 Nguyễn");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("danh sách gợi ý");
  expect(state.prepared()).toBe(0);
  await address.click();
  await state.dialog.getByRole("button", { name: /123 Nguyễn Văn Linh/ }).click();
  await address.fill("Một địa chỉ khác");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toContainText("danh sách gợi ý");
  expect(state.prepared()).toBe(0);
});

test("a late address-detail response cannot overwrite a new address or reuse old coordinates", async ({ page }) => {
  const state = await setupBooking(page);
  let release!: () => void;
  let requested = false;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/locations/goong/detail*", async route => {
    requested = true;
    await pending;
    await route.fulfill({ json: { data: { placeId: "address-test", formattedAddress: "Địa chỉ cũ", latitude: 16.1, longitude: 108 } } });
  });
  try {
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await state.dialog.getByLabel("Cách nhận xe").selectOption("delivery");
    const address = state.dialog.getByLabel("Địa chỉ giao", { exact: true });
    await address.fill("123 Nguyễn");
    await state.dialog.getByRole("button", { name: /123 Nguyễn Văn Linh/ }).click();
    await expect.poll(() => requested).toBe(true);
    await address.fill("Địa chỉ vừa nhập mới");
    release();
    await expect(address).toHaveValue("Địa chỉ vừa nhập mới");
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await expect(state.dialog.getByRole("alert")).toContainText("danh sách gợi ý");
    expect(state.prepared()).toBe(0);
  } finally { release(); }
});

test("return calendar and time follow pickup, and moving pickup clears an incompatible return", async ({ page }) => {
  const state = await setupBooking(page);
  const pickup = state.dialog.getByLabel("Ngày nhận");
  const returned = state.dialog.getByLabel("Ngày trả");
  const day = await pickup.inputValue();
  await expect(returned).toHaveAttribute("min", day);
  await returned.fill(day);
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("");
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveAttribute("min", "08:01");
  await state.dialog.getByLabel("Giờ trả").fill("07:00");
  await expect(state.dialog.getByLabel("Giờ trả")).toHaveValue("");
  await state.dialog.getByLabel("Giờ trả").fill("09:00");
  await pickup.fill("2090-11-04");
  await expect(returned).toHaveValue("");
  await expect(returned).toHaveAttribute("min", "2090-11-04");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  expect(state.requests).toHaveLength(0);
});

test("promotion outage offers retry and an empty list still allows booking", async ({ page }) => {
  const state = await setupBooking(page);
  let calls = 0;
  await page.route("**/api/promotions/active*", route => {
    calls++;
    return route.fulfill(calls === 1 ? { status: 503, json: { message: "Unavailable" } } : { json: { data: [] } });
  });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByText("Chưa tải được danh sách khuyến mãi.", { exact: false })).toBeVisible();
  await state.dialog.getByRole("button", { name: "Tải lại", exact: true }).click();
  await expect(state.dialog.getByText("Hiện chưa có khuyến mãi.", { exact: false })).toBeVisible();
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByLabel("Cách nhận xe")).toBeVisible();
});

test("a failed draft save preserves edited pickup time when recovery returns the same version", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await state.dialog.getByRole("button", { name: "Quay lại", exact: true }).click();
  await state.dialog.getByLabel("Giờ nhận", { exact: true }).fill("09:45");
  const attempts: { key: string | undefined; body: { version: number; patch: DraftSlots } }[] = [];
  const reads = state.draftReads();
  await page.route("**/api/assistant/conversations/*/draft", async route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    attempts.push({ key: route.request().headers()["idempotency-key"], body: route.request().postDataJSON() });
    return attempts.length === 1 ? route.fulfill({ status: 503, json: { message: "Unavailable" } }) : route.fallback();
  });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toBeVisible();
  await expect.poll(state.draftReads).toBeGreaterThan(reads);
  await expect(state.dialog.getByLabel("Giờ nhận", { exact: true })).toHaveValue("09:45");
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toBeVisible();
  expect(attempts).toHaveLength(2);
  expect(attempts[0].key).toBeTruthy();
  expect(attempts[1]).toEqual(attempts[0]);
  expect(attempts[1].body.patch.startAt).toContain("T02:45:");
});

test("a lost draft response reconciles a newer committed version without repeating the save", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  const original = state.requests.find(request => request.path.endsWith("/draft"))!.body as { patch: DraftSlots };
  await state.dialog.getByRole("button", { name: "Quay lại", exact: true }).click();
  await state.dialog.getByLabel("Giờ nhận", { exact: true }).fill("10:15");
  let committed: BookingDraft | undefined;
  let saves = 0;
  await page.route("**/api/assistant/conversations/*/draft", async route => {
    if (route.request().method() === "PATCH") {
      saves++;
      const input = route.request().postDataJSON();
      committed = { draftId: "draft-test", version: input.version + 1, status: "Collecting", slots: { ...original.patch, ...input.patch }, missing: [], quote: null, previousTotal: null, confirmToken: null, bookingId: null, expiresAt: original.patch.endAt! };
      return route.abort("failed");
    }
    return committed ? route.fulfill({ json: { data: committed } }) : route.fallback();
  });
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByRole("alert")).toBeVisible();
  await expect(state.dialog.getByLabel("Giờ nhận", { exact: true })).toHaveValue("10:15");
  await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toBeVisible();
  expect(saves).toBe(1);
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
});

for (const status of [409, 422, 503]) {
  test(`quote preparation HTTP ${status} stays recoverable and cannot confirm automatically`, async ({ page }) => {
    const state = await setupBooking(page);
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await state.dialog.getByLabel("Cách nhận xe").selectOption("self_pickup");
    let attempts = 0;
    await page.route("**/api/assistant/conversations/*/draft/prepare", route => {
      attempts++;
      return attempts === 1 ? route.fulfill({ status, json: { message: "Rejected test request" } }) : route.fallback();
    });
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await expect(state.dialog.getByRole("alert")).toBeVisible();
    await expect(state.dialog.getByLabel("Cách nhận xe")).toHaveValue("self_pickup");
    await expect(state.dialog.getByRole("button", { name: "Xác nhận đặt xe", exact: true })).toHaveCount(0);
    expect(state.confirmations()).toBe(0);
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).click();
    await expect(state.dialog.getByText("Báo giá chuyến đi", { exact: true })).toBeVisible();
    expect(attempts).toBe(2);
    expect(state.confirmations()).toBe(0);
  });
}

test("a failed initial draft load blocks continuation and reopening can retry safely", async ({ page }) => {
  const state = await setupBooking(page);
  await state.dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  let reads = 0;
  await page.route("**/api/assistant/conversations/*/draft", route => {
    if (route.request().method() !== "GET") return route.fallback();
    reads++;
    return reads === 1 ? route.fulfill({ status: 503, json: { message: "Unavailable" } }) : route.fallback();
  });
  const open = page.getByRole("article", { name: "Xe Toyota Vios", exact: true }).getByRole("button", { name: "Đặt xe nhanh", exact: true });
  await open.click();
  await expect(state.dialog.getByRole("alert")).toBeVisible();
  await expect(state.dialog.getByRole("button", { name: "Tiếp tục", exact: true })).toHaveCount(0);
  expect(state.prepared()).toBe(0);
  expect(state.confirmations()).toBe(0);
  await state.dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await open.click();
  await expect(state.dialog.getByLabel("Ngày nhận", { exact: true })).not.toHaveValue("");
  await expect(state.dialog.getByRole("button", { name: "Tiếp tục", exact: true })).toBeEnabled();
});

test("rapid Next clicks send only one save and advance only one step", async ({ page }) => {
  const state = await setupBooking(page);
  let saves = 0;
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/assistant/conversations/*/draft", async route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    saves++;
    await held;
    return route.fallback();
  });
  try {
    await state.dialog.getByRole("button", { name: "Tiếp tục", exact: true }).dblclick();
    await expect.poll(() => saves).toBe(1);
    release();
    await expect(state.dialog.getByLabel("Mã khuyến mãi (nếu có)")).toBeVisible();
    expect(saves).toBe(1);
    expect(state.prepared()).toBe(0);
    expect(state.confirmations()).toBe(0);
  } finally { release(); }
});

import { test, expect } from "@playwright/test";
import type { Page, WebSocketRoute } from "@playwright/test";
import type { ChatMessage, ChatRoom } from "../../src/features/chat/types";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL });
const time = "2026-10-07T08:00:00Z";
const room = (id: string, customerId: number, customerName: string, overrides: Partial<ChatRoom> = {}): ChatRoom => ({
  id, bookingId: customerId + 100, bookingCode: `BK2026100${customerId}`, customerId, customerName, ownerId: 2, ownerName: "Chủ xe kiểm thử",
  vehicleId: customerId + 10, vehicleName: "Xe máy · 43C2-07290", participants: [{ userId: 2, fullName: "Chủ xe kiểm thử", role: "Owner", isOnline: true }, { userId: customerId, fullName: customerName, role: "Customer", isOnline: false }],
  unreadCount: 0, isActive: true, createdAt: "2026-07-01T00:00:00Z", updatedAt: time, lastMessage: { text: "Hẹn nhận xe nhé", senderId: customerId, sentAt: time }, ...overrides,
});
const message = (id: string, roomId: string, content: string, overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id, roomId, bookingId: 101, senderId: 1, senderName: "Nguyễn An", senderRole: "Customer", content, messageType: "text", isRead: false, sentAt: time, ...overrides,
});
function gate() { let release!: () => void; const promise = new Promise<void>((resolve) => { release = resolve; }); return { promise, release }; }

async function setup(page: Page, options: { customer?: boolean; dark?: boolean; history?: boolean; empty?: boolean; many?: boolean } = {}) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(({ customer, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "ui-test-only", refreshToken: "", accessTokenJti: "chat-ui-test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: customer ? 1 : 2, fullName: customer ? "Nguyễn An" : "Chủ xe kiểm thử", email: "test@example.invalid", roles: [customer ? "Customer" : "Owner"], status: "Active", isEmailVerified: true },
    }));
    localStorage.setItem("movevn_active_role", customer ? "Customer" : "Owner");
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, options);
  let rooms = options.empty ? [] : [room("room-b", 3, "Lê Bình", { lastMessage: { text: "Tin cũ B", senderId: 3, sentAt: "2026-07-27T08:00:00Z" } }), room("room-c", 4, "Trần Chi", { participants: [], lastMessage: null, createdAt: "2026-08-01T00:00:00Z" }), room("room-a", 1, "Nguyễn An")];
  if (options.customer) rooms = rooms.filter((r) => r.id === "room-a");
  if (options.many) rooms.push(...Array.from({ length: 52 }, (_, i) => room(`extra-${i}`, 10 + i, `Khách ${i}`, { createdAt: "2026-06-01T00:00:00Z", lastMessage: null })));
  const history: Record<string, ChatMessage[]> = {
    "room-a": options.history ? Array.from({ length: 65 }, (_, i) => message(`a-${i}`, "room-a", `Tin nhắn ${i}`, { senderId: i % 2 ? 2 : 1, sentAt: new Date(Date.parse(time) + i * 60_000).toISOString() })) : [message("a-1", "room-a", "Hẹn nhận xe nhé")],
    "room-b": [message("b-1", "room-b", "Tin cũ B", { senderId: 3, sentAt: "2026-07-27T08:00:00Z" })], "room-c": [],
  };
  const messageGates = new Map<string, ReturnType<typeof gate>>();
  let sendGate: ReturnType<typeof gate> | null = null;
  let sendStarted = false;
  let failSend = false;
  let socket: WebSocketRoute | null = null;
  let connectionCount = 0;
  const reads: string[] = [];
  await page.routeWebSocket(/\/hubs\//, (ws) => {
    if (ws.url().includes("/hubs/chat")) { socket = ws; connectionCount++; }
    ws.onMessage((raw) => {
      for (const part of String(raw).split("\x1e").filter(Boolean)) {
        const data = JSON.parse(part);
        if (data.protocol) ws.send("{}\x1e");
        else if (data.invocationId) ws.send(`${JSON.stringify({ type: 3, invocationId: data.invocationId })}\x1e`);
      }
    });
  });
  await page.route("**/hubs/**", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] }) }));
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    let data: unknown = { items: [], unreadCount: 0, totalCount: 0 };
    let status = 200;
    if (url.pathname === "/api/chats/rooms") {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const size = Number(url.searchParams.get("pageSize") || 50);
      data = { items: rooms.slice((pageNumber - 1) * size, pageNumber * size), totalCount: rooms.length, page: pageNumber, pageSize: size };
    } else if (url.pathname.includes("/api/chats/rooms/booking/")) data = rooms.find((r) => String(r.bookingId) === url.pathname.split("/").pop());
    else if (url.pathname.endsWith("/read")) {
      const id = url.pathname.split("/").at(-2)!;
      reads.push(id);
      const r = rooms.find((item) => item.id === id)!;
      r.unreadCount = 0;
      data = { ...r, updatedAt: new Date().toISOString() }; // Legacy server's read-time mutation must not reorder rooms.
    } else if (url.pathname.endsWith("/messages")) {
      const id = url.pathname.split("/").at(-2)!;
      if (request.method() === "POST") {
        sendStarted = true;
        if (sendGate) { await sendGate.promise; sendGate = null; }
        if (failSend) { failSend = false; status = 503; }
        else {
          const sent = message(`sent-${Date.now()}`, id, request.postDataJSON().content, { senderId: options.customer ? 1 : 2, sentAt: new Date().toISOString() });
          history[id].push(sent);
          const r = rooms.find((item) => item.id === id)!;
          r.lastMessage = { text: sent.content, senderId: sent.senderId, sentAt: sent.sentAt };
          data = sent;
        }
      } else {
        const pageNumber = Number(url.searchParams.get("page") || 1);
        const sorted = [...(history[id] ?? [])].sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
        data = { items: sorted.slice((pageNumber - 1) * 50, pageNumber * 50).reverse(), totalCount: sorted.length, page: pageNumber, pageSize: 50 };
        const pending = messageGates.get(id);
        if (pending) { messageGates.delete(id); await pending.promise; }
      }
    } else if (url.pathname.includes("wallet")) data = { balance: 302775 };
    else if (/\/(navigation|areas|homepage)$/.test(url.pathname)) data = [];
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status: status < 400, code: String(status), data, message: status >= 400 ? "Gửi tin nhắn thất bại" : "OK" }) });
  });
  return {
    errors, reads,
    delayMessages(id: string) { const pending = gate(); messageGates.set(id, pending); return pending.release; },
    delaySend() { sendStarted = false; sendGate = gate(); return sendGate.release; },
    sendStarted: () => sendStarted,
    failNextSend() { failSend = true; },
    disconnect() { socket!.close(); },
    connectionCount: () => connectionCount,
    emit(id: string, text: string, messageId = `event-${Date.now()}`, recipientUnreadCounts?: Record<string, number>) {
      const r = rooms.find((item) => item.id === id)!;
      const msg = message(messageId, id, text, { senderId: r.customerId, sentAt: new Date().toISOString() });
      if (!history[id].some((m) => m.id === messageId)) { history[id].push(msg); r.unreadCount++; }
      r.lastMessage = { text, senderId: msg.senderId, sentAt: msg.sentAt };
      socket!.send(`${JSON.stringify({ type: 1, target: "chat.messageCreated", arguments: [{ message: msg, room: { ...r, unreadCount: 0 }, recipientUnreadCounts }] })}\x1e`);
    },
  };
}

async function chooseRoom(page: Page, roomId: string) {
  const back = page.getByLabel("Quay lại cuộc trò chuyện");
  if (await back.isVisible()) await back.click();
  await page.locator(`[data-room-id="${roomId}"]`).click();
}

async function openChat(page: Page, roomId = "room-a") {
  await page.goto("/chat");
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  await chooseRoom(page, roomId);
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
}

test("room order and selected person stay stable on read, search and reload", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  await expect(page.getByText("Chat realtime", { exact: false })).toHaveCount(0);
  const roomIds = () => page.locator("[data-room-id]").evaluateAll((elements) => elements.map((e) => e.getAttribute("data-room-id")));
  expect(await roomIds()).toEqual(["room-a", "room-c", "room-b"]);
  await chooseRoom(page, "room-b");
  await expect(page.locator("[data-chat-feed]")).toContainText("Tin cũ B");
  expect(await roomIds()).toEqual(["room-a", "room-c", "room-b"]);
  if (await page.getByLabel("Quay lại cuộc trò chuyện").isVisible()) await page.getByLabel("Quay lại cuộc trò chuyện").click();
  await page.getByLabel("Tìm cuộc trò chuyện").fill("tran chi");
  await expect(page.locator("[data-room-id]")).toHaveCount(1);
  await expect(page.locator('[data-room-id="room-c"]')).toContainText("Trần Chi");
  await page.getByLabel("Xóa tìm kiếm").click();
  await page.reload();
  await expect(page.locator('[data-room-id="room-b"]')).toHaveAttribute("aria-pressed", "true");
  expect(state.errors).toEqual([]);
});

test("late loading and sending cannot leak messages or drafts into another room", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  await page.getByLabel("Nội dung tin nhắn").fill("Nháp riêng A");
  await chooseRoom(page, "room-b");
  await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("");
  const finishLoading = state.delayMessages("room-a");
  await chooseRoom(page, "room-a");
  await chooseRoom(page, "room-b");
  finishLoading();
  await expect(page.locator("[data-chat-feed]")).toContainText("Tin cũ B");
  await expect(page.locator("[data-chat-feed]")).not.toContainText("Hẹn nhận xe nhé");
  await chooseRoom(page, "room-a");
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
  await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("Nháp riêng A");
  const finishSending = state.delaySend();
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect.poll(state.sendStarted).toBe(true);
  await chooseRoom(page, "room-b");
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
  await page.getByLabel("Nội dung tin nhắn").fill("Nháp riêng B");
  finishSending();
  await expect(page.getByLabel("Gửi tin nhắn", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("Nháp riêng B");
  await expect(page.locator("[data-chat-feed]")).not.toContainText("Nháp riêng A");
  await chooseRoom(page, "room-a");
  await expect(page.locator("[data-chat-feed]").getByText("Nháp riêng A", { exact: true })).toHaveCount(1);
  expect(state.errors).toEqual([]);
});

test("incoming events survive slow history loading and duplicate socket delivery", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  const finish = state.delayMessages("room-b");
  await chooseRoom(page, "room-b");
  state.emit("room-b", "Tin vừa đến", "socket-1");
  state.emit("room-b", "Tin vừa đến", "socket-1");
  finish();
  await expect(page.locator("[data-chat-feed]").getByText("Tin vừa đến", { exact: true })).toHaveCount(1);
  await expect(page.locator("[data-chat-feed]")).toContainText("Tin cũ B");
  await expect(page.locator('[data-room-id="room-b"]')).toHaveAttribute("aria-pressed", "true");
  expect(state.errors).toEqual([]);
});

test("unread totals count each inactive message once and preserve the current selection", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  state.emit("room-b", "Tin ngoài phòng đang mở", "inactive-event");
  state.emit("room-b", "Tin ngoài phòng đang mở", "inactive-event");
  await expect(page.getByText("1 chưa đọc", { exact: true })).toHaveCount(1);
  await expect(page.locator('[data-room-id="room-a"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-chat-feed]")).not.toContainText("Tin ngoài phòng đang mở");
  await chooseRoom(page, "room-b");
  await expect(page.getByText("1 chưa đọc", { exact: true })).toHaveCount(0);
  await expect(page.locator("[data-chat-feed]").getByText("Tin ngoài phòng đang mở", { exact: true })).toHaveCount(1);
});

test("reconnecting refreshes history without changing the selected room", async ({ page }) => {
  const state = await setup(page);
  await openChat(page, "room-b");
  state.disconnect();
  await expect.poll(state.connectionCount).toBeGreaterThan(1);
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  await expect(page.locator('[data-room-id="room-b"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-chat-feed]")).toContainText("Tin cũ B");
  expect(state.errors).toEqual([]);
});

test("server unread counts are taken for the recipient rather than the sender", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  state.emit("room-b", "Tin nhắn chưa đọc mới nhất", "server-count", { "2": 7, "3": 0 });
  await expect(page.getByText("7 chưa đọc", { exact: true })).toHaveCount(1);
  await expect(page.locator('[data-room-id="room-a"]')).toHaveAttribute("aria-pressed", "true");
});

test("history, failed sends and long text remain usable without moving the page", async ({ page }) => {
  const state = await setup(page, { history: true });
  await openChat(page);
  await page.getByRole("button", { name: "Xem tin nhắn trước đó" }).click();
  await expect(page.locator("[data-message-id]")).toHaveCount(65);
  await expect(page.getByRole("button", { name: "Xem tin nhắn trước đó" })).toHaveCount(0);
  state.failNextSend();
  await page.getByLabel("Nội dung tin nhắn").fill("Giữ tin này để thử lại");
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("Giữ tin này để thử lại");
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect(page.locator("[data-chat-feed]")).toContainText("Giữ tin này để thử lại");
  const feed = page.locator("[data-chat-feed]");
  await feed.evaluate((element) => { element.scrollTop = 0; });
  await expect(page.getByRole("button", { name: "Tin nhắn mới nhất" })).toBeVisible();
  const before = await feed.evaluate((element) => element.scrollTop);
  state.emit("room-a", "Tin khi đang xem lịch sử");
  await expect(feed).toContainText("Tin khi đang xem lịch sử");
  expect(await feed.evaluate((element) => element.scrollTop)).toBe(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  state.emit("room-a", `https://example.invalid/${"a".repeat(500)}`, "long-link");
  await expect(feed.locator('[data-message-id="long-link"]')).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(state.errors).toEqual([]);
});

test("owner and customer identities, responsive layout and themes are clear", async ({ page }, testInfo) => {
  const state = await setup(page, { dark: true, customer: true });
  await openChat(page);
  const thread = page.getByRole("region", { name: "Nội dung cuộc trò chuyện" });
  await expect(thread.getByRole("heading", { name: "Chủ xe kiểm thử" })).toBeVisible();
  await expect(thread.getByRole("link", { name: "Booking" })).toHaveAttribute("href", "/customer/bookings/101");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("chat-dark.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Chuyển sang giao diện sáng" }).click();
  await page.screenshot({ path: testInfo.outputPath("chat-light.png"), fullPage: true, animations: "disabled" });
  if (testInfo.project.name === "mobile") {
    await page.getByLabel("Quay lại cuộc trò chuyện").click();
    await expect(page.getByLabel("Tìm cuộc trò chuyện")).toBeVisible();
    await expect(page.getByLabel("Nội dung tin nhắn")).not.toBeVisible();
  }
  expect(state.errors).toEqual([]);
});

test("all rooms remain available beyond the first API page", async ({ page }) => {
  await setup(page, { many: true });
  await openChat(page);
  await expect(page.locator("[data-room-id]")).toHaveCount(55);
});

test("booking deep links open the correct room and refreshing preserves manual selection", async ({ page }) => {
  await setup(page);
  await page.goto("/chat/booking/101");
  await expect(page.locator('[data-room-id="room-a"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  await chooseRoom(page, "room-b");
  await page.getByLabel("Làm mới tin nhắn").click();
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
  await expect(page.locator('[data-room-id="room-b"]')).toHaveAttribute("aria-pressed", "true");
});

test("mobile list does not mark unopened conversations as read", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Only applicable when the thread is hidden behind the mobile list.");
  const state = await setup(page);
  await page.goto("/chat");
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
  expect(state.reads).toEqual([]);
  await chooseRoom(page, "room-a");
  await expect.poll(() => state.reads.includes("room-a")).toBe(true);
});

test("empty accounts show an understandable state", async ({ page }) => {
  const state = await setup(page, { empty: true });
  await page.goto("/chat");
  await expect(page.getByText("Chưa có cuộc trò chuyện", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Gửi tin nhắn", { exact: true })).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("home chat uses the same identities and keeps delayed messages and drafts in their room", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mở tin nhắn", exact: true }).click();
  const panel = page.locator("section").filter({ has: page.getByLabel("Đóng cửa sổ tin nhắn") });
  const back = panel.getByLabel("Quay lại danh sách trò chuyện");
  const input = panel.getByPlaceholder("Nhập tin nhắn...");
  await panel.getByRole("button", { name: "Nguyễn An", exact: false }).click();
  await expect(panel).toContainText("Hẹn nhận xe nhé");
  await input.fill("Nháp A");
  await back.click();
  await panel.getByRole("button", { name: "Lê Bình", exact: false }).click();
  await expect(panel).toContainText("Tin cũ B");
  await expect(input).toHaveValue("");
  const finishSend = state.delaySend();
  await input.fill("Tin riêng B");
  await panel.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect.poll(state.sendStarted).toBe(true);
  await back.click();
  await panel.getByRole("button", { name: "Trần Chi", exact: false }).click();
  await expect(input).toBeVisible();
  await input.fill("Nháp C");
  finishSend();
  await expect(input).toHaveValue("Nháp C");
  await expect(panel.getByLabel("Gửi tin nhắn", { exact: true })).toBeEnabled();
  await expect(panel).not.toContainText("Tin riêng B");
  await back.click();
  const finishLoad = state.delayMessages("room-a");
  await panel.getByRole("button", { name: "Nguyễn An", exact: false }).click();
  await back.click();
  await panel.getByRole("button", { name: "Trần Chi", exact: false }).click();
  finishLoad();
  await expect(panel).not.toContainText("Hẹn nhận xe nhé");
  await expect(input).toHaveValue("Nháp C");
  expect(state.errors).toEqual([]);
});

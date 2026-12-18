import { test, expect } from "@playwright/test";
import type { Page, WebSocketRoute } from "@playwright/test";
import type { ChatMessage, ChatRoom } from "../../src/features/chat/types";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL, locale: "vi-VN" });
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

async function setup(page: Page, options: { customer?: boolean; dark?: boolean; history?: boolean; empty?: boolean; many?: boolean; images?: boolean; avatars?: boolean } = {}) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(({ customer, dark, avatars }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "ui-test-only", refreshToken: "", accessTokenJti: "chat-ui-test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: customer ? 1 : 2, fullName: customer ? "Nguyễn An" : "Chủ xe kiểm thử", email: "test@example.invalid", roles: [customer ? "Customer" : "Owner"], status: "Active", isEmailVerified: true, avatarUrl: avatars ? "/chat-avatar-account.png" : undefined },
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
  if (options.avatars) {
    for (const item of rooms) {
      for (const person of item.participants) {
        person.avatarUrl = person.role === "Owner" ? "/chat-avatar-owner.png" : item.id === "room-b" ? "/chat-avatar-missing.png" : "/chat-avatar-customer.png";
      }
    }
    history["room-a"].push(message("a-2", "room-a", "Tin tiếp theo cùng người gửi"));
    await page.route("**/chat-avatar-*.png", (route) => route.request().url().endsWith("missing.png")
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: "image/png", body: pngFile.buffer }));
  }
  const messageGates = new Map<string, ReturnType<typeof gate>>();
  const photo = (messageId: string, roomId = "room-a") => ({ url: `/api/chats/rooms/${roomId}/messages/${messageId}/attachments/0`, name: "nhan-xe.png", contentType: "image/png", size: 70, width: 1, height: 1 });
  if (options.images) history["room-a"].push(message("photo-1", "room-a", "Ảnh lúc nhận xe", { messageType: "image", attachments: [photo("photo-1")] }));
  const receivedClientKeys: string[] = [];
  const sendBodies: string[] = [];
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
    if (/\/attachments\/\d+$/.test(url.pathname)) {
      await route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1WQAAAAASUVORK5CYII=", "base64") });
      return;
    }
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
    } else if (url.pathname.endsWith("/messages/search")) {
      const id = url.pathname.split("/").at(-3)!;
      const keyword = (url.searchParams.get("keyword") || "").toLowerCase();
      const number = Number(url.searchParams.get("page") || 1);
      const size = Number(url.searchParams.get("pageSize") || 20);
      const found = history[id].filter(item => item.content.toLowerCase().includes(keyword)).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
      data = { items: found.slice((number - 1) * size, number * size), totalCount: found.length, page: number, pageSize: size };
    } else if (url.pathname.endsWith("/images") && request.method() === "GET") {
      const id = url.pathname.split("/").at(-2)!;
      const found = history[id].filter(item => item.attachments?.length);
      data = { items: found, totalCount: found.length, page: 1, pageSize: 12 };
    } else if (/\/messages\/[^/]+$/.test(url.pathname) && !url.pathname.endsWith("/messages/images")) {
      const id = url.pathname.split("/").at(-3)!;
      data = history[id].find(item => item.id === url.pathname.split("/").at(-1));
      if (!data) status = 404;
    } else if (url.pathname.endsWith("/messages") || url.pathname.endsWith("/messages/images")) {
      const imageSend = url.pathname.endsWith("/messages/images");
      const id = url.pathname.split("/").at(imageSend ? -3 : -2)!;
      if (request.method() === "POST") {
        sendBodies.push(request.postData() || "");
        sendStarted = true;
        if (sendGate) { await sendGate.promise; sendGate = null; }
        if (failSend) { failSend = false; status = 503; }
        else {
          const multipart = (name: string) => request.postData()?.match(new RegExp(`name="${name}"\\r?\\n\\r?\\n([^\\r]*)`))?.[1];
          const payload = imageSend ? { content: multipart("content") || "", replyToId: multipart("replyToId"), clientMessageId: multipart("clientMessageId") } : request.postDataJSON();
          if (payload.clientMessageId) receivedClientKeys.push(payload.clientMessageId);
          const parent = history[id].find(item => item.id === payload.replyToId);
          const sent = message(`sent-${Date.now()}`, id, payload.content, { senderId: options.customer ? 1 : 2, sentAt: new Date().toISOString(),
            ...(imageSend ? { messageType: "image", attachments: [photo(`sent-${Date.now()}`, id)] } : {}),
            ...(parent ? { replyToId: parent.id, replyTo: { id: parent.id, content: parent.content, senderName: parent.senderName, messageType: parent.messageType, attachments: parent.attachments } } : {}),
          });
          history[id].push(sent);
          const r = rooms.find((item) => item.id === id)!;
          r.lastMessage = { text: sent.content || (sent.attachments?.length ? `Đã gửi ${sent.attachments.length} ảnh` : "Tin nhắn"), senderId: sent.senderId, sentAt: sent.sentAt };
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
    errors, reads, receivedClientKeys, sendBodies,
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
  await expect(page.getByTitle("Đã kết nối", { exact: true })).toBeVisible();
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
  await expect(page.getByTitle("Đã kết nối", { exact: true })).toBeAttached();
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
  await expect(thread.getByRole("link", { name: "Xem booking" })).toHaveAttribute("href", "/customer/bookings/101");
  await expect(thread.getByText("BK20261001 · 43C2-07290", { exact: true })).toBeVisible();
  const composer = thread.getByLabel("Nội dung tin nhắn");
  await expect(composer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  const launcher = page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true });
  await expect(launcher).toBeVisible();
  const sendBox = (await thread.getByLabel("Gửi tin nhắn", { exact: true }).boundingBox())!;
  const launcherBox = (await launcher.boundingBox())!;
  expect(launcherBox.x - (sendBox.x + sendBox.width)).toBeGreaterThanOrEqual(8);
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
  await expect(page.getByLabel("Tìm cuộc trò chuyện")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  expect(state.errors).toEqual([]);
});

test("all rooms remain available beyond the first API page", async ({ page }) => {
  await setup(page, { many: true });
  await openChat(page);
  await expect(page.locator("[data-room-id]")).toHaveCount(55);
});

test("chat displays account avatars once per message group and falls back to initials", async ({ page }) => {
  await setup(page, { avatars: true });
  await openChat(page);
  const feed = page.locator("[data-chat-feed]");
  const firstAvatar = feed.locator('[data-message-id="a-1"] [data-chat-sender-avatar]');
  await expect(firstAvatar.locator("img")).toHaveAttribute("src", "/chat-avatar-customer.png");
  await expect(firstAvatar).toHaveAttribute("title", "Nguyễn An");
  await expect(feed.locator('[data-message-id="a-2"] [data-chat-sender-avatar]')).toHaveCount(0);

  await page.getByLabel("Nội dung tin nhắn").fill("Mình đã nhận được tin");
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  const ownMessage = feed.locator("[data-message-id]").filter({ hasText: "Mình đã nhận được tin" });
  await expect(ownMessage.locator("[data-chat-sender-avatar] img")).toHaveAttribute("src", "/chat-avatar-account.png");

  await chooseRoom(page, "room-b");
  const fallback = feed.locator('[data-message-id="b-1"] [data-chat-sender-avatar]');
  await expect(fallback.getByText("LB", { exact: true })).toBeVisible();
  await expect(fallback.locator("img")).toHaveCount(0);
});

test("booking deep links open the correct room and refreshing preserves manual selection", async ({ page }) => {
  await setup(page);
  await page.goto("/chat/booking/101");
  await expect(page.locator('[data-room-id="room-a"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTitle("Đã kết nối", { exact: true })).toBeAttached();
  await chooseRoom(page, "room-b");
  const back = page.getByLabel("Quay lại cuộc trò chuyện");
  if (await back.isVisible()) await back.click();
  await page.getByLabel("Làm mới tin nhắn").click();
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeEnabled();
  await expect(page.locator('[data-room-id="room-b"]')).toHaveAttribute("aria-pressed", "true");
});

test("mobile list does not mark unopened conversations as read", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Only applicable when the thread is hidden behind the mobile list.");
  const state = await setup(page);
  await page.goto("/chat");
  await expect(page.getByTitle("Đã kết nối", { exact: true })).toBeVisible();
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
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở tin nhắn MoveVN", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Tin nhắn MoveVN", exact: true });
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

const pngFile = { name: "nhan-xe.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1WQAAAAASUVORK5CYII=", "base64") };

test("reply quotes remain in their room and appear in a successfully sent message", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  await page.locator('[data-message-id="a-1"]').getByRole("button", { name: "Trả lời tin nhắn", exact: false }).click();
  await expect(page.getByText("Đang trả lời Nguyễn An")).toBeVisible();
  await chooseRoom(page, "room-b");
  await expect(page.getByText("Đang trả lời Nguyễn An")).toHaveCount(0);
  await chooseRoom(page, "room-a");
  await expect(page.getByText("Đang trả lời Nguyễn An")).toBeVisible();
  await page.getByLabel("Nội dung tin nhắn").fill("Em xác nhận địa điểm nhé");
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect(page.locator("[data-chat-feed]").getByText("Em xác nhận địa điểm nhé", { exact: true })).toBeVisible();
  await expect(page.locator("[data-chat-feed]").getByLabel("Xem tin nhắn được trả lời")).toContainText("Hẹn nhận xe nhé");
  await expect(page.getByLabel("Hủy trả lời")).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("selecting, removing and sending an image works without a text caption", async ({ page }) => {
  const state = await setup(page);
  await openChat(page);
  await page.getByLabel("Chọn ảnh chat").setInputFiles(pngFile);
  await expect(page.getByAltText("Ảnh đính kèm nhan-xe.png")).toBeVisible();
  await chooseRoom(page, "room-b");
  await expect(page.getByAltText("Ảnh đính kèm nhan-xe.png")).toHaveCount(0);
  await chooseRoom(page, "room-a");
  await expect(page.getByAltText("Ảnh đính kèm nhan-xe.png")).toBeVisible();
  await page.getByLabel("Xóa ảnh nhan-xe.png").click();
  await expect(page.getByLabel("Gửi tin nhắn", { exact: true })).toBeDisabled();
  await page.getByLabel("Chọn ảnh chat").setInputFiles(pngFile);
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  const photoBubble = page.locator("[data-chat-feed] [data-chat-message-bubble]").filter({ has: page.getByRole("button", { name: "Xem ảnh nhan-xe.png" }) });
  await expect(photoBubble.getByAltText("nhan-xe.png")).toBeVisible();
  await expect(photoBubble).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(photoBubble).toHaveCSS("padding", "0px");
  await expect(photoBubble).toHaveCSS("border-top-width", "0px");
  await expect(page.getByAltText("Ảnh đính kèm nhan-xe.png")).toHaveCount(0);
  await expect(page.locator('[data-room-id="room-a"]')).toContainText("Đã gửi 1 ảnh");
  expect(state.errors).toEqual([]);
});

test("compact composer reveals the counter only near the limit and emoji replies keep drafts", async ({ page }, testInfo) => {
  const state = await setup(page);
  await openChat(page);
  const composer = page.getByLabel("Nội dung tin nhắn");
  await composer.fill("a".repeat(1500));
  await expect(page.getByText(/\/2\.000$/)).toHaveCount(0);
  await composer.fill("a".repeat(1501));
  await expect(page.getByText("1.501/2.000")).toBeVisible();
  await composer.fill("Bản nháp đang viết");

  const original = page.locator('[data-message-id="a-1"]');
  const actions = original.getByRole("button", { name: "Thả cảm xúc" }).locator("../..");
  if (testInfo.project.name === "desktop") {
    await page.mouse.move(0, 0);
    await expect(actions).toHaveCSS("opacity", "0");
    await original.getByText("Hẹn nhận xe nhé", { exact: true }).hover();
  }
  await expect(actions).toHaveCSS("opacity", "1");
  await original.getByRole("button", { name: "Thả cảm xúc" }).click();
  await original.getByRole("button", { name: "Thích", exact: true }).click();
  await expect(page.locator("[data-chat-feed]").getByText("👍", { exact: true })).toBeVisible();
  await expect(composer).toHaveValue("Bản nháp đang viết");
  expect(JSON.parse(state.sendBodies[0])).toMatchObject({ content: "👍", replyToId: "a-1" });
});

test("invalid file types, empty files and oversize images are rejected before upload", async ({ page }) => {
  const state = await setup(page); await openChat(page);
  await page.getByLabel("Chọn ảnh chat").setInputFiles({ name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg></svg>") });
  await expect(page.getByRole("alert")).toContainText("Chỉ hỗ trợ ảnh JPG");
  await page.getByLabel("Chọn ảnh chat").setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
  await expect(page.getByRole("alert")).toContainText("5 MB");
  await page.getByLabel("Chọn ảnh chat").setInputFiles({ name: "large.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(page.getByRole("alert")).toContainText("5 MB");
  expect(state.sendBodies).toEqual([]);
});

test("a failed image send keeps the draft and retries with the same client identifier", async ({ page }) => {
  const state = await setup(page); await openChat(page);
  await page.getByLabel("Chọn ảnh chat").setInputFiles(pngFile);
  state.failNextSend();
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByAltText("Ảnh đính kèm nhan-xe.png")).toBeVisible();
  await page.getByLabel("Gửi tin nhắn", { exact: true }).click();
  await expect(page.locator("[data-chat-feed]").getByRole("button", { name: "Xem ảnh nhan-xe.png" })).toBeVisible();
  const keys = state.sendBodies.map(body => body.match(/name="clientMessageId"\r?\n\r?\n([^\r]*)/)?.[1]);
  expect(keys).toHaveLength(2); expect(keys[0]).toBeTruthy(); expect(keys[0]).toBe(keys[1]);
});

test("search finds older unloaded messages and supports numbered pages and reply from a result", async ({ page }) => {
  const state = await setup(page, { history: true }); await openChat(page);
  await expect(page.locator('[data-message-id="a-0"]')).toHaveCount(0);
  await page.getByLabel("Tìm tin nhắn", { exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Tìm tin nhắn trong booking" });
  await dialog.getByLabel("Từ khóa tin nhắn").fill("Tin nhắn");
  await dialog.getByLabel("Tìm trong lịch sử").click();
  await expect(dialog.getByRole("navigation")).toBeVisible();
  await dialog.getByRole("navigation").getByRole("button", { name: "4", exact: true }).click();
  await expect(dialog.getByText("Tin nhắn 0", { exact: true })).toBeVisible();
  await dialog.getByText("Tin nhắn 0", { exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Chi tiết tin nhắn" })).toContainText("Tin nhắn 0");
  await page.getByRole("button", { name: "Trả lời tin nhắn", exact: true }).click();
  await expect(page.getByLabel("Hủy trả lời")).toBeVisible();
  await expect(page.getByLabel("Nội dung tin nhắn")).toBeFocused();
  expect(state.errors).toEqual([]);
});

test("gallery shows shared photos, opens full-size images and closes with Escape", async ({ page }) => {
  const state = await setup(page, { images: true }); await openChat(page);
  const authorized: string[] = [];
  page.on("request", request => { if (request.url().includes("/attachments/")) authorized.push(request.headers()["authorization"] || ""); });
  await page.getByLabel("Thư viện ảnh booking", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xem ảnh nhan-xe.png" }).click();
  await expect(page.getByRole("dialog", { name: "Xem ảnh booking" }).getByAltText("nhan-xe.png")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tải ảnh" })).toHaveAttribute("download", "nhan-xe.png");
  expect(authorized.every(value => value.startsWith("Bearer "))).toBe(true);
  expect(authorized.length).toBeGreaterThan(0);
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("rich chat layout is usable with image and reply drafts in both themes", async ({ page }, testInfo) => {
  const state = await setup(page, { images: true, dark: true }); await openChat(page);
  await page.locator('[data-message-id="a-1"]').getByRole("button", { name: "Trả lời tin nhắn", exact: false }).click();
  await page.getByLabel("Chọn ảnh chat").setInputFiles(pngFile);
  await page.getByLabel("Nội dung tin nhắn").fill("Ảnh tình trạng xe khi bàn giao");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2)).toBe(true);
  await page.screenshot({ path: `test-results/chat-enhanced-${testInfo.project.name}.png` });
  expect(state.errors).toEqual([]);
});

test("homepage widget displays a link for image-only messages instead of an empty bubble", async ({ page }) => {
  const state = await setup(page, { images: true }); await page.goto("/");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở tin nhắn MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Nguyễn An", exact: false }).click();
  await expect(page.getByRole("link", { name: "Xem 1 ảnh trong chat booking" })).toHaveAttribute("href", "/chat/booking/101");
  expect(state.errors).toEqual([]);
});

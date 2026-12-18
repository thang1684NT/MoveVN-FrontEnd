import { test, expect, type Page } from "@playwright/test";
import type { SupportTicketDetailResponse } from "../../src/features/supportTickets/types";
import { supportTicketRoot, ticketNotificationTarget } from "../../src/features/supportTickets/supportTicketNavigation";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL, locale: "vi-VN" });

test("ticket destinations respect the active role, staff permissions, and valid identifiers", () => {
  expect(supportTicketRoot(["Owner"], "Customer")).toBe("/owner/support-tickets");
  expect(supportTicketRoot(["Owner", "Customer"], "Customer")).toBe("/customer/support-tickets");
  expect(supportTicketRoot(["Admin", "Owner"], "Admin")).toBe("/support-tickets");
  expect(supportTicketRoot(["Staff"])).toBe("/support-tickets");
  expect(ticketNotificationTarget({ targetPath: "/customer/support-tickets/77" }, ["Owner"])).toBe("/owner/support-tickets/77");
  expect(ticketNotificationTarget({ targetPath: "/support-tickets/77" }, ["Staff"])).toBe("/support-tickets/77");
  for (const ticketId of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "77", null]) expect(ticketNotificationTarget({ ticketId }, ["Owner"])).toBeNull();
  expect(ticketNotificationTarget({ targetPath: "https://example.com/customer/support-tickets/77" }, ["Owner"])).toBeNull();
});

const time = "2026-10-23T03:00:00Z";
const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jFzQAAAAASUVORK5CYII=", "base64");
function ticket(id = 77): SupportTicketDetailResponse {
  return { id, userId: 10, customerName: "Chủ xe kiểm thử", ticketNumber: `TK-OWNER-${id}`, subject: "Kiểm tra tiền thanh toán đơn thuê", category: "Payment", priority: "Normal", status: "Open", assignedStaffId: 2, assignedStaffName: "Nhân viên hỗ trợ", messageCount: 1, createdAt: time, lastMessageAt: time,
    messages: [{ id: 1, ticketId: id, senderId: 10, senderName: "Chủ xe kiểm thử", senderRoles: ["Owner"], message: "Tôi cần kiểm tra giao dịch của đơn thuê.", createdAt: time }] };
}

async function setup(page: Page, options: { roles?: string[]; activeRole?: string; dark?: boolean } = {}) {
  const { roles = ["Owner"], activeRole = roles[0], dark = false } = options;
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ roles, activeRole, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-owner-support-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 10, fullName: "Chủ xe kiểm thử", roles, status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", activeRole); localStorage.setItem("theme", dark ? "dark" : "light");
  }, { roles, activeRole, dark });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const m = JSON.parse(part); if (m.protocol) ws.send("{}\x1e"); else if (m.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: m.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("https://images.example.com/**", route => route.fulfill({ contentType: "image/png", body: image }));
  const state = { current: ticket(), failList: false, failSend: false, detailStatus: 200, empty: false, listQueries: [] as string[], requests: [] as string[], creates: [] as Record<string, unknown>[], replies: [] as Record<string, unknown>[], uploads: 0, failUpload: false, rate: null as unknown,
    bookingOwnerId: 10, bookingCalls: 0, delayCreate: false, releaseCreate: undefined as (() => void) | undefined, delayReply: false, releaseReply: undefined as (() => void) | undefined,
    notifications: [{ id: 1, userId: 10, type: "SupportTicket", title: "Nhân viên đã phản hồi", body: "Xem yêu cầu của bạn", isRead: false, createdAt: time, dataJson: JSON.stringify({ ticketId: 77, targetPath: "/customer/support-tickets/77" }) }],
    assistant: false,
  };
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    state.requests.push(`${request.method()} ${path}`);
    let data: unknown = { items: [], totalCount: 0, unreadCount: 0 }; let status = 200; let message = "OK";
    if (path === "/api/support-tickets/my") {
      state.listQueries.push(url.search); if (state.failList) { status = 503; message = "Tạm thời chưa tải được yêu cầu hỗ trợ."; }
      const p = Number(url.searchParams.get("page") || 1);
      data = { items: state.empty ? [] : [ticket(77 + (p - 1) * 10)], page: p, pageSize: 10, totalCount: state.empty ? 0 : 23, totalPages: state.empty ? 0 : 3 };
    } else if (path === "/api/support-tickets" && request.method() === "POST") {
      const body = request.postDataJSON(); state.creates.push(body);
      if (state.delayCreate) await new Promise<void>(resolve => { state.releaseCreate = resolve; });
      if (state.failSend) { status = 409; message = "Chưa gửi được yêu cầu. Hãy kiểm tra lại."; }
      state.current = { ...state.current, subject: body.subject, category: body.category, bookingId: body.bookingId ?? null, messages: [{ ...state.current.messages[0], message: body.message, attachmentUrls: body.attachmentUrls }] };
      data = state.current;
    } else if (path === "/api/support-tickets/attachments") {
      state.uploads++; if (state.failUpload && state.uploads === 2) { status = 503; message = "Chưa tải được ảnh"; }
      data = { url: `https://images.example.com/evidence-${state.uploads}.png` };
    } else if (/^\/api\/support-tickets\/\d+\/messages$/.test(path)) {
      const body = request.postDataJSON(); state.replies.push(body);
      if (state.delayReply) await new Promise<void>(resolve => { state.releaseReply = resolve; });
      if (state.failSend) { status = 409; message = "Yêu cầu đã kết thúc. Vui lòng làm mới."; }
      else state.current.messages.push({ id: 2, ticketId: 77, senderId: 10, senderName: "Chủ xe kiểm thử", senderRoles: ["Owner"], message: body.message, attachmentUrls: body.attachmentUrls, createdAt: time });
      data = state.current;
    } else if (/^\/api\/support-tickets\/\d+$/.test(path)) {
      status = state.detailStatus; data = state.current; if (status >= 400) message = "Bạn không có quyền xem yêu cầu này.";
    } else if (path === "/api/bookings/19") {
      state.bookingCalls++; data = { id: 19, bookingCode: "BK-OWNER-19", ownerId: state.bookingOwnerId, customerId: 11 };
    } else if (path.endsWith("/feedback")) { state.rate = request.postDataJSON(); data = { id: 1, cycleNumber: 0, ...request.postDataJSON(), createdAt: time }; }
    else if (path.startsWith("/api/support-quality/tickets/")) data = { ticketId: 77, generatedAt: time, tracked: false, cycles: [], feedback: state.rate ? [{ id: 1, cycleNumber: 0, ...(state.rate as object), createdAt: time }] : [], canRate: state.current.status === "Resolved" && !state.rate };
    else if (path === "/api/notifications") data = { items: state.notifications, totalCount: state.notifications.length, page: 1, pageSize: 10 };
    else if (path.includes("unread-count")) data = { unreadCount: 1 };
    else if (path.includes("wallet")) data = { balance: 0 };
    else if (path.endsWith("/navigation")) data = [];
    else if (path === "/api/assistant/conversations") data = { items: state.assistant ? [{ id: "11111111-1111-4111-8111-111111111111", title: "Trao đổi hỗ trợ", status: "StaffActive", ticketId: 77, updatedAt: time }] : [], totalCount: state.assistant ? 1 : 0 };
    await route.fulfill({ status, json: { status: status < 400, code: String(status), message, data } });
  });
  return { state, errors };
}

async function fillCreate(page: Page) {
  const form = page.getByRole("form", { name: "Tạo yêu cầu hỗ trợ", exact: true });
  if (!await form.isVisible()) await page.getByRole("button", { name: "Tạo yêu cầu mới", exact: true }).first().click();
  await expect(page.getByRole("dialog", { name: "Tạo yêu cầu mới", exact: true })).toBeVisible();
  await form.getByLabel("Tiêu đề", { exact: true }).fill("Cần kiểm tra thanh toán booking");
  await form.getByLabel("Nội dung", { exact: true }).fill("Tôi đã hoàn thành chuyến nhưng cần hỗ trợ kiểm tra giao dịch.");
  return form;
}

test("owner-only account accesses support, numbered pages, filters, and own details", async ({ page }, info) => {
  const { state, errors } = await setup(page); await page.goto("/owner/support-tickets");
  await expect(page.getByRole("heading", { name: "Trung tâm hỗ trợ", exact: true })).toBeVisible();
  await expect(page.getByRole("form", { name: "Tạo yêu cầu hỗ trợ", exact: true })).toHaveCount(0);
  await expect(page.locator('a[href="/owner/support-tickets"]').filter({ hasText: "Hỗ trợ" })).toHaveCount(1);
  await expect(page.getByText("TK-OWNER-77", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "3", exact: true }).click(); await expect(page.getByText("TK-OWNER-97", { exact: true })).toBeVisible();
  await page.getByLabel("Trạng thái yêu cầu").selectOption("InProgress"); await expect.poll(() => state.listQueries.at(-1)).toContain("page=1"); await expect.poll(() => state.listQueries.at(-1)).toContain("status=InProgress");
  await page.getByLabel("Tìm yêu cầu hỗ trợ").fill("TK-OWNER"); await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click(); await expect.poll(() => state.listQueries.at(-1)).toContain("keyword=TK-OWNER");
  expect(state.requests.some(value => value.includes("/support-tickets/staff"))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("owner-support-list.png"), fullPage: true });
  await page.getByRole("link").filter({ hasText: "TK-OWNER-77" }).click(); await expect(page).toHaveURL(/\/owner\/support-tickets\/77$/);
  await expect(page.getByLabel("Nội dung trao đổi")).toContainText("Tôi cần kiểm tra giao dịch");
  await page.getByRole("link", { name: "Quay lại yêu cầu của tôi" }).click(); await expect(page).toHaveURL(/\/owner\/support-tickets$/); expect(errors).toEqual([]);
});

test("create with attachment and reply preserve the owner destination and avoid double submission", async ({ page }, info) => {
  const { state, errors } = await setup(page); state.delayCreate = true; await page.goto("/owner/support-tickets");
  const form = await fillCreate(page); await form.getByLabel("Nhóm hỗ trợ").selectOption("Payment");
  await form.getByLabel("Ảnh đính kèm").setInputFiles({ name: "payment.png", mimeType: "image/png", buffer: image }); await expect(form.getByText("1/3 ảnh", { exact: false })).toBeVisible();
  await form.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click(); await expect.poll(() => state.creates.length).toBe(1); await expect(form.getByRole("button", { name: "Gửi yêu cầu", exact: true })).toBeDisabled();
  state.releaseCreate!(); await expect(page).toHaveURL(/\/owner\/support-tickets\/77$/); expect(state.creates[0]).toMatchObject({ category: "Payment", priority: "Normal", attachmentUrls: '["https://images.example.com/evidence-1.png"]' });
  await expect(page.getByRole("img", { name: "Ảnh đính kèm 1", exact: true })).toBeVisible();
  state.delayReply = true; await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Tôi bổ sung thông tin giao dịch để nhân viên kiểm tra.");
  await page.getByRole("button", { name: "Gửi phản hồi", exact: true }).click(); await expect.poll(() => state.replies.length).toBe(1); await expect(page.getByRole("button", { name: "Gửi phản hồi", exact: true })).toBeDisabled();
  state.releaseReply!(); await expect(page.getByLabel("Nội dung trao đổi")).toContainText("Tôi bổ sung thông tin giao dịch"); await expect(page.getByLabel("Nội dung phản hồi", { exact: true })).toHaveValue("");
  await page.screenshot({ path: info.outputPath("owner-support-thread.png"), fullPage: true }); expect(errors).toEqual([]);
});

test("booking context is verified and attached to the support request", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/support-tickets?bookingId=19");
  await expect(page.getByText("Booking BK-OWNER-19", { exact: true })).toBeVisible(); const form = await fillCreate(page);
  await expect(form.getByLabel("Nhóm hỗ trợ")).toBeDisabled(); await form.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click();
  await expect(page).toHaveURL(/\/owner\/support-tickets\/77$/); expect(state.creates[0]).toMatchObject({ bookingId: 19, category: "Booking" }); await expect(page.getByRole("link", { name: "Xem booking liên quan" })).toHaveAttribute("href", "/owner/bookings/19");
});

test("invalid or other-owner booking context cannot be submitted", async ({ page }) => {
  const { state } = await setup(page); state.bookingOwnerId = 55; await page.goto("/owner/support-tickets?bookingId=19");
  await expect(page.getByRole("alert")).toContainText("Không thể xác minh booking"); await expect(page.getByRole("button", { name: "Gửi yêu cầu", exact: true })).toBeDisabled(); expect(state.creates).toEqual([]);
  const previousCalls = state.bookingCalls; await page.goto("/owner/support-tickets?bookingId=bad"); await expect(page.getByRole("alert")).toContainText("Mã booking không hợp lệ"); expect(state.bookingCalls).toBe(previousCalls);
  await page.getByRole("link", { name: "Chuyển sang yêu cầu chung" }).click(); await expect(page.getByRole("button", { name: "Gửi yêu cầu", exact: true })).toBeEnabled();
});

test("load errors are distinct from empty results and can recover", async ({ page }) => {
  const { state } = await setup(page); state.failList = true; await page.goto("/owner/support-tickets"); await expect(page.getByRole("alert")).toContainText("Tạm thời chưa tải được"); await expect(page.getByText("Bạn chưa gửi yêu cầu nào", { exact: true })).toHaveCount(0);
  state.failList = false; state.empty = true; await page.getByRole("button", { name: "Thử lại", exact: true }).click(); await expect(page.getByText("Bạn chưa gửi yêu cầu nào", { exact: true })).toBeVisible();
});

test("failed sends retain create and reply drafts", async ({ page }) => {
  const { state } = await setup(page); state.failSend = true; await page.goto("/owner/support-tickets"); const form = await fillCreate(page); await form.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click(); await expect(page.getByRole("alert")).toContainText("Chưa gửi được yêu cầu"); await expect(form.getByLabel("Tiêu đề", { exact: true })).toHaveValue("Cần kiểm tra thanh toán booking");
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  const create = page.getByRole("button", { name: "Tạo yêu cầu mới", exact: true });
  await expect(create).toBeFocused();
  await create.click();
  await expect(form.getByLabel("Tiêu đề", { exact: true })).toHaveValue("Cần kiểm tra thanh toán booking");
  await page.goto("/owner/support-tickets/77"); await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Nội dung cần giữ lại"); await page.getByRole("button", { name: "Gửi phản hồi", exact: true }).click(); await expect(page.getByRole("alert")).toContainText("Yêu cầu đã kết thúc"); await expect(page.getByLabel("Nội dung phản hồi", { exact: true })).toHaveValue("Nội dung cần giữ lại");
});

test("closed ticket disables replies and owner can rate support once", async ({ page }, info) => {
  const { state, errors } = await setup(page, { dark: true }); state.current.status = "Resolved"; await page.goto("/owner/support-tickets/77"); await expect(page.getByRole("button", { name: "Gửi phản hồi", exact: true })).toHaveCount(0);
  await page.getByRole("radio", { name: "5 sao", exact: true }).check(); await page.getByLabel("Nhận xét (không bắt buộc)", { exact: true }).fill("Nhân viên đã giải thích rõ giao dịch."); await page.getByRole("button", { name: "Gửi đánh giá", exact: true }).click();
  await expect(page.getByText("Cảm ơn bạn! Đánh giá đã được lưu.", { exact: true })).toBeVisible(); await expect(page.getByRole("button", { name: "Gửi đánh giá", exact: true })).toHaveCount(0); expect(state.rate).toMatchObject({ rating: 5 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); await page.screenshot({ path: info.outputPath("owner-support-dark.png"), fullPage: true }); expect(errors).toEqual([]);
});

test("own-thread permissions and invalid IDs do not expose another user", async ({ page }) => {
  const { state } = await setup(page); state.detailStatus = 403; await page.goto("/owner/support-tickets/77"); await expect(page.getByRole("alert")).toContainText("không có quyền"); await expect(page.getByLabel("Nội dung trao đổi")).toHaveCount(0);
  state.detailStatus = 200; state.current.userId = 88; await page.getByRole("button", { name: "Thử lại", exact: true }).click(); await expect(page.getByRole("alert")).toContainText("không có quyền"); await expect(page.getByLabel("Nội dung trao đổi")).toHaveCount(0);
  await page.goto("/owner/support-tickets/not-an-id"); await expect(page.getByRole("alert")).toContainText("Mã yêu cầu không hợp lệ");
});

test("legacy customer notification and ticketId-only notification open owner support", async ({ page }) => {
  const { state } = await setup(page, { roles: ["Customer", "Owner"], activeRole: "Customer" }); await page.goto("/owner/support-tickets");
  await page.getByRole("button", { name: /Thông báo/ }).click(); await page.getByRole("button").filter({ hasText: "Nhân viên đã phản hồi" }).click(); await expect(page).toHaveURL(/\/owner\/support-tickets\/77$/);
  state.notifications[0].dataJson = JSON.stringify({ ticketId: 77 }); await page.getByRole("button", { name: /Thông báo/ }).click(); await page.getByRole("button").filter({ hasText: "Nhân viên đã phản hồi" }).click(); await expect(page).toHaveURL(/\/owner\/support-tickets\/77$/);
});

test("customer workflow remains in customer routes and customer-only account cannot enter owner support", async ({ page }) => {
  const { errors } = await setup(page, { roles: ["Customer"] }); await page.goto("/customer/support-tickets"); const form = await fillCreate(page); await form.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click(); await expect(page).toHaveURL(/\/customer\/support-tickets\/77$/); await expect(page.getByRole("link", { name: "Quay lại yêu cầu của tôi" })).toHaveAttribute("href", "/customer/support-tickets");
  await page.goto("/owner/support-tickets"); await expect(page).toHaveURL(/\/khong-co-quyen$/); expect(errors).toEqual([]);
});

test("visible ticket polling fetches staff replies and closed state without losing the draft", async ({ page }) => {
  const { state } = await setup(page); await page.clock.install(); await page.goto("/owner/support-tickets/77"); await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Thông tin đang soạn");
  state.current.messages.push({ id: 2, ticketId: 77, senderId: 2, senderName: "Nhân viên hỗ trợ", senderRoles: ["Staff"], message: "Chúng tôi đang kiểm tra giao dịch cho bạn.", createdAt: time }); await page.clock.fastForward(20000);
  await expect(page.getByLabel("Nội dung trao đổi")).toContainText("Chúng tôi đang kiểm tra giao dịch"); await expect(page.getByLabel("Nội dung phản hồi", { exact: true })).toHaveValue("Thông tin đang soạn");
  state.current.status = "Closed"; await page.clock.fastForward(20000); await expect(page.getByRole("button", { name: "Gửi phản hồi", exact: true })).toHaveCount(0);
});

test("attachments enforce limits and keep successful uploads after a partial failure", async ({ page }) => {
  const { state } = await setup(page); state.failUpload = true; await page.goto("/owner/support-tickets"); const form = await fillCreate(page);
  await form.getByLabel("Ảnh đính kèm").setInputFiles([1, 2].map(i => ({ name: `${i}.png`, mimeType: "image/png", buffer: image }))); await expect(form.getByText("1/3 ảnh", { exact: false })).toBeVisible();
  state.failUpload = false; await form.getByLabel("Ảnh đính kèm").setInputFiles([3, 4, 5].map(i => ({ name: `${i}.png`, mimeType: "image/png", buffer: image }))); await expect(form.getByText("3/3 ảnh", { exact: false })).toBeVisible(); expect(state.uploads).toBe(4);
  await expect(form.getByRole("button", { name: "Thêm ảnh", exact: true })).toBeDisabled();
});

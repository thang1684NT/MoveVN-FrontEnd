import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

test.use({ locale: "vi-VN" });

async function setup(page: Page, authenticated: boolean, fail = false, failureCode = "AI_UNAVAILABLE", transientSync = false) {
  if (authenticated) await page.addInitScript(() => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "ui-test-only", refreshToken: "", accessTokenJti: "ui-test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 1, fullName: "Khách kiểm thử", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
    }));
  });
  const conversation = { id: "2bd3d5ec-3860-41ee-ab30-1a0d4b5aebaf", status: "BotActive", ticketId: null as number | null, createdAt: new Date().toISOString() };
  let exists = false;
  const messages: Record<string, unknown>[] = [];
  let transfers = 0;
  const sentClientIds: string[] = [];
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = [];
    let status = 200;
    if (path === "/api/assistant/conversations") {
      if (request.method() === "POST") { exists = true; data = conversation; }
      else data = { items: exists ? [conversation] : [], totalCount: exists ? 1 : 0 };
    } else if (path.endsWith("/handoff")) {
      expect(request.postDataJSON().confirmed).toBe(true);
      transfers++; conversation.status = "WaitingForStaff"; conversation.ticketId = 45;
      data = conversation;
    } else if (path.endsWith("/messages") && path.includes("/assistant/")) {
      if (request.method() === "POST") {
        const input = request.postDataJSON();
        sentClientIds.push(input.clientMessageId);
        if (transientSync && sentClientIds.length === 1) {
          await route.fulfill({ status: 503, json: { status: false, code: "AI_STATE_SYNC_PENDING", message: "Sync pending" } });
          return;
        }
        messages.push({ id: `user:${messages.length}`, role: "user", content: input.content, createdAt: new Date().toISOString(), status: fail ? "Failed" : "Completed", requestId: "req-1", answer: null, errorCode: fail ? failureCode : null });
        if (!fail) {
          const answer = { content: "Bạn cần giấy phép lái xe hợp lệ. Bạn muốn tìm xe ở khu vực nào?", sources: [{ id: 1, version: 1, title: "Chính sách thuê xe", slug: "rental-policy", excerpt: "Giấy phép lái xe hợp lệ" }], cards: [], actions: [] };
          messages.push({ id: `assistant:${messages.length}`, role: "assistant", content: answer.content, status: "Completed", requestId: "req-1", createdAt: new Date().toISOString(), answer });
        }
        data = { id: "req-1", status: fail ? "Failed" : "Completed", errorCode: fail ? failureCode : null, answer: null };
        status = 202;
      } else data = { items: messages, totalCount: messages.length, page: 1, pageSize: 50 };
    } else if (path.includes("/assistant/") && path.includes("/messages/")) {
      data = { id: "req-1", status: "Failed", errorCode: failureCode, answer: null };
    } else if (path.includes("notifications")) {
      data = { unreadCount: 0, items: [], totalCount: 0 };
    }
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status: true, code: "200", data }) });
  });
  return { transfers: () => transfers, sentClientIds };
}

test("a transient sync error recovers the same message without an error banner", async ({ page }) => {
  const state = await setup(page, true, false, "AI_UNAVAILABLE", true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Thuê xe cần giấy tờ gì?", exact: true }).click();
  await expect(page.getByText("Bạn cần giấy phép lái xe hợp lệ. Bạn muốn tìm xe ở khu vực nào?", { exact: true })).toBeVisible();
  expect(state.sentClientIds).toHaveLength(2);
  expect(state.sentClientIds[0]).toBe(state.sentClientIds[1]);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("guest sees neither chat bubble and sends no assistant requests", async ({ page }) => {
  await setup(page, false);
  const requests: string[] = [];
  page.on("request", request => { if (request.url().includes("/api/assistant/")) requests.push(request.url()); });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("quick booking is not offered in the header before there is a vehicle card", async ({ page }) => {
  await setup(page, true);
  const posts: string[] = [];
  page.on("request", request => { if (request.method() === "POST") posts.push(new URL(request.url()).pathname); });
  await page.route("**/api/assistant/conversations/*/draft", route => route.fulfill({ json: { data: null } }));
  await page.route("**/api/assistant/conversations/*/state", route => route.fulfill({ json: { data: { activeFilters: {}, focusVehicleId: null, shownVehicles: [] } } }));
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  const booking = page.getByRole("button", { name: "Đặt xe nhanh", exact: true });
  await expect(booking).toHaveCount(0);
  expect(posts.filter(path => path === "/api/assistant/conversations")).toHaveLength(0);
  expect(posts.some(path => path.endsWith("/messages"))).toBe(false);
});

test("customer gets cited answer and explicitly confirms staff handoff", async ({ page }, testInfo) => {
  const state = await setup(page, true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Thuê xe cần giấy tờ gì?", exact: true }).click();
  await expect(page.getByText("Bạn cần giấy phép lái xe hợp lệ. Bạn muốn tìm xe ở khu vực nào?", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Chính sách thuê xe" })).toHaveAttribute("href", "/policies/rental-policy");
  expect(await page.locator(".assistant-quick-replies").evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return [...element.querySelectorAll("button")].every(button => button.getBoundingClientRect().bottom <= bounds.bottom);
  })).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("assistant-answer.png") });
  await page.getByRole("button", { name: "Gặp nhân viên", exact: true }).click();
  expect(state.transfers()).toBe(0);
  await expect(page.getByText("Nhân viên sẽ được xem nội dung cuộc trò chuyện để hỗ trợ bạn.")).toBeVisible();
  await page.getByRole("button", { name: "Đồng ý chuyển", exact: true }).click();
  await expect(page.getByText("Đang chờ nhân viên", { exact: true })).toBeVisible();
  expect(state.transfers()).toBe(1);
  await expect(page.getByRole("link", { name: "Xem yêu cầu #45" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("assistant-handoff.png") });
});

test("logging out removes both bubbles and an open assistant panel", async ({ page }) => {
  await setup(page, true);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Trợ lý AI MoveVN", exact: true })).toBeVisible();
  await page.goto("/logout");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Trợ lý AI MoveVN", exact: true })).toHaveCount(0);
});

test("missing AI configuration shows failure instead of a fake answer", async ({ page }) => {
  await setup(page, true, true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" }).fill("Xin chào");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  const response = page.getByLabel("Phản hồi chưa hoàn tất");
  await expect(response).toContainText("Trợ lý chưa được kết nối với AI");
  await expect(response.getByRole("button", { name: "Thử lại yêu cầu", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a generation timeout has a persistent assistant explanation and can retry the original question", async ({ page }) => {
  await setup(page, true, true, "AI_TIMEOUT");
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" }).fill("Tìm xe 7 chỗ ngày mai, ngân sách 1 triệu mỗi ngày");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  const response = page.getByLabel("Phản hồi chưa hoàn tất");
  await expect(response).toContainText("Mình xử lý lâu hơn dự kiến");
  await expect(page.getByText(/Mình xử lý lâu hơn dự kiến/)).toHaveCount(1);
  await expect(response.getByRole("button", { name: "Thử lại yêu cầu", exact: true })).toBeVisible();
  await expect(page.getByText("Chưa nhận được câu trả lời", { exact: true })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await expect(response).toContainText("Mình xử lý lâu hơn dự kiến");
  await expect(page.getByText(/Mình xử lý lâu hơn dự kiến/)).toHaveCount(1);
});

test("sending appears immediately and a slow history refresh does not hold the composer", async ({ page }, testInfo) => {
  await setup(page, true);
  let accept!: () => void;
  let releaseHistory!: () => void;
  const acceptance = new Promise<void>(resolve => { accept = resolve; });
  const historyReady = new Promise<void>(resolve => { releaseHistory = resolve; });
  const question = "Tìm xe 7 chỗ ngày mai";
  let accepted = false;
  let historyWaiting = false;
  await page.route("**/api/assistant/conversations/*/messages*", async route => {
    if (route.request().method() === "POST") {
      await acceptance;
      accepted = true;
      await route.fulfill({ status: 202, json: { data: { id: "instant", status: "Queued", answer: null, errorCode: null } } });
    } else {
      if (accepted) { historyWaiting = true; await historyReady; }
      await route.fulfill({ json: { data: { items: [], totalCount: 0, page: 1, pageSize: 50 } } });
    }
  });
  await page.route("**/api/assistant/conversations/*/messages/*", route => route.fulfill({ json: { data: { id: "instant", status: "Processing", answer: null, errorCode: null } } }));
  try {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await input.fill(question);
    await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
    await expect(page.getByText(question, { exact: true })).toBeVisible();
    await expect(input).toHaveValue("");
    await expect(page.getByRole("status", { name: "Trợ lý đang phản hồi" })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("assistant-sending.png") });
    await input.fill("2 triệu thì sao");
    accept();
    await expect.poll(() => historyWaiting).toBe(true);
    await expect(page.getByRole("button", { name: "Gửi tin nhắn", exact: true })).toBeEnabled();
    await expect(input).toHaveValue("2 triệu thì sao");
    await expect(page.getByText(question, { exact: true })).toHaveCount(1);
    releaseHistory();
    await expect(page.getByText(question, { exact: true })).toHaveCount(1);
  } finally { accept(); releaseHistory(); }
});

test("an incoming response does not pull a reader away from older messages", async ({ page }) => {
  await setup(page, true);
  const rows = Array.from({ length: 24 }, (_, index) => ({ id: `old:${index}`, role: index % 2 ? "assistant" : "user", content: `Nội dung cuộc trò chuyện trước ${index}. ${"Thông tin thuê xe. ".repeat(8)}`, status: "Completed", createdAt: new Date().toISOString(), answer: null }));
  let completed = false;
  await page.route("**/api/assistant/conversations/*/messages*", route => route.request().method() === "POST"
    ? route.fulfill({ status: 202, json: { data: { id: "scroll-turn", status: "Queued", answer: null, errorCode: null } } })
    : route.fulfill({ json: { data: { items: rows, totalCount: rows.length, page: 1, pageSize: 50 } } }));
  await page.route("**/api/assistant/conversations/*/messages/*", route => route.fulfill({ json: { data: {
    id: "scroll-turn", status: completed ? "Completed" : "Processing", errorCode: null,
    answer: completed ? { content: "Mình đã tìm được xe phù hợp cho bạn.", sources: [], cards: [], actions: [] } : null,
  } } }));
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" }).fill("Tìm xe giúp mình");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  const area = page.getByLabel("Nội dung trò chuyện", { exact: true });
  await expect(page.getByText(rows[0].content, { exact: true })).toHaveCount(1);
  await area.evaluate(element => { element.scrollTop = 0; element.dispatchEvent(new Event("scroll")); });
  await expect(page.getByRole("button", { name: "Xuống tin mới" })).toBeVisible();
  completed = true;
  await expect(page.getByText("Mình đã tìm được xe phù hợp cho bạn.", { exact: true })).toHaveCount(1);
  expect(await area.evaluate(element => element.scrollTop)).toBe(0);
  await page.getByRole("button", { name: "Xuống tin mới" }).click();
  await expect.poll(() => area.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeLessThan(72);
});

test("202 queued turns remain composable and complete by status polling without realtime", async ({ page }) => {
  await setup(page, true);
  const rows: Record<string, unknown>[] = [];
  const accepted: { id: string; content: string }[] = [];
  let polls = 0;
  const answer = { content: "Xin chào lần nữa, mình vẫn ở đây để giúp bạn.", sources: [], cards: [], actions: [] };
  await page.route("**/api/assistant/conversations/*/messages", async route => {
    if (route.request().method() === "POST") {
      const input = route.request().postDataJSON();
      const id = `queued-${accepted.length + 1}`;
      accepted.push({ id, content: input.content });
      rows.push({ id: `user:${id}`, requestId: id, role: "user", content: input.content, status: "Queued", createdAt: new Date().toISOString(), answer: null });
      await route.fulfill({ status: 202, json: { data: { id, status: "Queued", answer: null, errorCode: null } } });
    } else await route.fulfill({ json: { data: { items: rows, totalCount: rows.length, page: 1, pageSize: 50 } } });
  });
  await page.route("**/api/assistant/conversations/*/messages/*", async route => {
    polls++;
    const id = new URL(route.request().url()).pathname.split("/").pop()!;
    await route.fulfill({ json: { data: { id, status: polls < 3 ? "Processing" : "Completed", answer: polls < 3 ? null : answer, errorCode: null, projectionStatus: "Pending" } } });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
  await input.fill("hello");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  await input.fill("hello lần nữa");
  await expect(page.getByRole("button", { name: "Gửi tin nhắn", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  await expect.poll(() => accepted.length).toBe(2);
  await expect(page.getByText(answer.content, { exact: true }).first()).toBeVisible({ timeout: 20000 });
  expect(polls).toBeGreaterThanOrEqual(3);
});

for (const [status, expected] of [[400, "Yêu cầu chưa hợp lệ"], [403, "Bạn chưa có quyền"], [404, "Không tìm thấy cuộc trò chuyện"], [422, "Yêu cầu chưa hợp lệ"]] as const) {
  test(`HTTP ${status} preserves the draft and does not offer a blind resend`, async ({ page }) => {
    await setup(page, true);
    await page.route("**/api/assistant/conversations/*/messages", async route => {
      if (route.request().method() !== "POST") { await route.fallback(); return; }
      await route.fulfill({ status, json: { message: "private server detail" } });
    });
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await input.fill("Xin chào");
    await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText(expected);
    await expect(page.getByRole("alert")).not.toContainText("private server detail");
    await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toHaveCount(0);
    await expect(input).toHaveValue("Xin chào");
  });
}

for (const failure of ["schema503", "lost response"] as const) {
  test(`${failure} keeps the same message id on retry`, async ({ page }) => {
    await setup(page, true);
    const attempts: unknown[] = [];
    await page.route("**/api/assistant/conversations/*/messages", async route => {
      if (route.request().method() !== "POST") { await route.fallback(); return; }
      attempts.push(route.request().postDataJSON());
      if (attempts.length > (failure === "lost response" ? 2 : 1)) {
        await route.fulfill({ status: 202, json: { data: { id: "retried", status: "Completed", answer: { content: "Mình đã nhận tin nhắn của bạn.", sources: [], cards: [], actions: [] } } } });
      } else if (failure === "schema503") await route.fulfill({ status: 503, json: { code: "AI_SCHEMA_NOT_READY", message: "relation private_table does not exist" } });
      else await route.abort("failed");
    });
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await input.fill("Xin chào");
    await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText(failure === "schema503" ? "đang được cập nhật" : "Chưa xác nhận tin nhắn đã được nhận");
    await expect(page.getByRole("alert")).not.toContainText("private_table");
    await expect(input).toHaveValue("Xin chào");
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect(page.getByText("Mình đã nhận tin nhắn của bạn.", { exact: true })).toBeVisible();
    expect(attempts).toHaveLength(failure === "lost response" ? 3 : 2);
    for (const attempt of attempts) expect(attempt).toEqual(attempts[0]);
  });
}

test("an acknowledgement cannot erase a newly typed identical follow-up", async ({ page }) => {
  await setup(page, true);
  let acknowledge!: () => void;
  const ready = new Promise<void>(resolve => { acknowledge = resolve; });
  await page.route("**/api/assistant/conversations/*/messages", async route => {
    if (route.request().method() !== "POST") { await route.fallback(); return; }
    await ready;
    await route.fulfill({ status: 202, json: { data: { id: "same-follow-up", status: "Queued", answer: null } } });
  });
  await page.route("**/api/assistant/conversations/*/messages/*", route => route.fulfill({ json: { data: { id: "same-follow-up", status: "Processing", answer: null } } }));
  try {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await input.fill("Xe này còn không?");
    await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
    await expect(input).toHaveValue("");
    const bubble = await page.getByText("Xe này còn không?", { exact: true }).elementHandle();
    await input.fill("Xe này còn không?");
    acknowledge();
    await expect(page.getByRole("button", { name: "Gửi tin nhắn", exact: true })).toBeEnabled();
    await expect(input).toHaveValue("Xe này còn không?");
    expect(await bubble!.evaluate(element => element.isConnected)).toBe(true);
  } finally { acknowledge(); }
});

test("switching conversations hides old results, blocks premature send and restores each unsent draft", async ({ page }) => {
  await setup(page, true);
  const conversations = ["2026-11-03T01:00:00Z", "2026-11-02T01:00:00Z"].map((createdAt, index) => ({ id: `switch-${index}`, status: "BotActive", ticketId: null, createdAt }));
  let release!: () => void;
  const waitForSecond = new Promise<void>(resolve => { release = resolve; });
  let secondWaiting = false;
  await page.route("**/api/assistant/conversations?*", route => route.fulfill({ json: { data: { items: conversations, totalCount: 2 } } }));
  await page.route("**/api/assistant/conversations/*/messages?*", async route => {
    const second = route.request().url().includes("switch-1");
    if (second) { secondWaiting = true; await waitForSecond; }
    const content = second ? "Xe của cuộc trò chuyện thứ hai" : "Xe của cuộc trò chuyện thứ nhất";
    await route.fulfill({ json: { data: { items: [{ id: second ? "a2" : "a1", role: "assistant", content, status: "Completed", answer: null, createdAt: conversations[0].createdAt }], totalCount: 1, page: 1, pageSize: 50 } } });
  });
  try {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await expect(page.getByText("Xe của cuộc trò chuyện thứ nhất", { exact: true })).toBeVisible();
    await input.fill("Nháp cho chuyến gia đình");
    await page.getByRole("button", { name: "Lịch sử trò chuyện", exact: true }).click();
    await page.getByRole("button").filter({ hasText: "Trò chuyện với MoveVN" }).nth(1).click();
    await expect.poll(() => secondWaiting).toBe(true);
    await expect(page.getByText("Xe của cuộc trò chuyện thứ nhất", { exact: true })).toHaveCount(0);
    await input.fill("Nháp cho chuyến công tác");
    await expect(page.getByRole("button", { name: "Gửi tin nhắn", exact: true })).toBeDisabled();
    release();
    await expect(page.getByText("Xe của cuộc trò chuyện thứ hai", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Lịch sử trò chuyện", exact: true }).click();
    await page.getByRole("button").filter({ hasText: "Trò chuyện với MoveVN" }).nth(0).click();
    await expect(input).toHaveValue("Nháp cho chuyến gia đình");
  } finally { release(); }
});

test("multiline input grows, IME Enter does not send, and Shift Enter keeps a newline", async ({ page }) => {
  await setup(page, true);
  let posts = 0;
  page.on("request", request => { if (request.method() === "POST" && request.url().includes("/messages")) posts++; });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
  const initial = await input.evaluate(element => element.clientHeight);
  await input.fill("Xe cho gia đình\nNgân sách 2 triệu/ngày\nNhận ngày mai\nMuốn xem xe 7 chỗ");
  await expect.poll(() => input.evaluate(element => element.clientHeight)).toBeGreaterThan(initial);
  await input.dispatchEvent("keydown", { key: "Enter", code: "Enter", isComposing: true });
  expect(posts).toBe(0);
  await input.press("End");
  await input.press("Shift+Enter");
  await expect(input).toHaveValue(/\n$/);
  expect(posts).toBe(0);
});

test("mobile chat follows the visible viewport while preserving composer focus", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "The desktop dock retains its normal size.");
  await setup(page, true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
  await input.fill("Tìm xe 7 chỗ cho gia đình\nNgân sách 2 triệu mỗi ngày");
  // Simulate the VisualViewport signals sent by an on-screen keyboard. This is
  // layout coverage, not a claim that a physical phone keyboard was exercised.
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, value: 430 });
    Object.defineProperty(window.visualViewport, "offsetTop", { configurable: true, value: 24 });
    window.visualViewport!.dispatchEvent(new Event("resize"));
  });
  const panel = page.getByRole("dialog", { name: "Trợ lý AI MoveVN", exact: true });
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeLessThanOrEqual(414);
  const bounds = await panel.boundingBox();
  const composer = await input.boundingBox();
  expect(bounds!.y).toBeGreaterThanOrEqual(24);
  expect(composer!.y + composer!.height).toBeLessThanOrEqual(454);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Tìm xe 7 chỗ cho gia đình\nNgân sách 2 triệu mỗi ngày");
  await page.screenshot({ path: testInfo.outputPath("assistant-visible-viewport.png") });
});

test("failed resource lookups do not render empty promotions, reviews or date prompts", async ({ page }) => {
  await setup(page, true);
  await page.route("**/api/assistant/conversations/*/messages", async route => {
    if (route.request().method() !== "POST") { await route.fallback(); return; }
    await route.fulfill({ status: 202, json: { data: { id: "failed-lookups", status: "Completed", answer: {
      content: "Phần tra cứu đang bị gián đoạn. Bạn thử lại sau một chút nhé.", sources: [], actions: [],
      cards: ["promotions.list", "vehicles.reviews", "vehicles.search"].map(name => ({ name, data: { items: [], lookupStatus: "unavailable", availabilityChecked: false } })),
    } } } });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
  await page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" }).fill("Tìm xe, khuyến mãi và đánh giá giúp tôi");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  await expect(page.getByText("Tra cứu đang gián đoạn. Bạn thử lại hoặc gặp nhân viên nhé.", { exact: true })).toHaveCount(3);
  await expect(page.getByText("Hiện chưa có mã giảm giá nào.", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Xe này chưa có đánh giá công khai/)).toHaveCount(0);
  await expect(page.getByText("Giá tham khảo; cần ngày nhận và trả để kiểm tra lịch trống.", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Đặt xe nhanh", exact: true })).toHaveCount(0);
});

for (const theme of ["light", "dark"] as const) {
  test(`long quick replies wrap inside the panel and remain actionable in ${theme} mode`, async ({ page }, testInfo) => {
    if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 320, height: 640 });
    await setup(page, true);
    await page.addInitScript(value => localStorage.setItem("theme", value), theme);
    const suggestion = "Tìm xe 7 chỗ cho gia đình ở Đà Nẵng, ngân sách dưới 1 triệu mỗi ngày";
    const unbroken = "MoveVN".repeat(30);
    const submitted: string[] = [];
    await page.route("**/api/assistant/conversations/*/messages", async route => {
      if (route.request().method() !== "POST") return route.fallback();
      submitted.push(route.request().postDataJSON().content);
      await route.fulfill({ status: 202, json: { data: { id: `reply-${submitted.length}`, status: "Completed", answer: {
        content: "Bạn có thể chọn gợi ý bên dưới.", sources: [], cards: [], actions: [], quickReplies: [suggestion, unbroken],
      } } } });
    });
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Mở trò chuyện MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Mở trợ lý AI MoveVN", exact: true }).click();
    await page.getByRole("button", { name: "Thuê xe cần giấy tờ gì?", exact: true }).click();
    const replies = page.locator(".assistant-quick-replies");
    await expect(replies.getByRole("button")).toHaveCount(2);
    expect(await replies.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const panel = page.getByRole("dialog", { name: "Trợ lý AI MoveVN", exact: true });
    expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const composer = page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" });
    await expect(composer).toBeInViewport();
    await replies.getByRole("button", { name: suggestion, exact: true }).click();
    await expect.poll(() => submitted[1]).toBe(suggestion);
    await expect(page.getByRole("button", { name: "Gửi tin nhắn", exact: true })).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath(`assistant-quick-replies-${theme}.png`) });
  });
}

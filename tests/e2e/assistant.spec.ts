import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function setup(page: Page, authenticated: boolean, fail = false) {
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
        messages.push({ id: `user:${messages.length}`, role: "user", content: input.content, createdAt: new Date().toISOString(), status: fail ? "Failed" : "Completed", requestId: "req-1", answer: null });
        if (!fail) {
          const answer = { content: "Bạn cần giấy phép lái xe hợp lệ. Bạn muốn tìm xe ở khu vực nào?", sources: [{ id: 1, version: 1, title: "Chính sách thuê xe", slug: "rental-policy", excerpt: "Giấy phép lái xe hợp lệ" }], cards: [], actions: [] };
          messages.push({ id: `assistant:${messages.length}`, role: "assistant", content: answer.content, status: "Completed", requestId: "req-1", createdAt: new Date().toISOString(), answer });
        }
        data = { id: "req-1", status: fail ? "Failed" : "Completed", errorCode: fail ? "AI_UNAVAILABLE" : null, answer: null };
        status = 202;
      } else data = { items: messages, totalCount: messages.length, page: 1, pageSize: 50 };
    } else if (path.includes("/assistant/") && path.includes("/messages/")) {
      data = { id: "req-1", status: "Failed", errorCode: "AI_UNAVAILABLE", answer: null };
    } else if (path.includes("notifications")) {
      data = { unreadCount: 0, items: [], totalCount: 0 };
    }
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status: true, code: "200", data }) });
  });
  return { transfers: () => transfers };
}

test("guest sees neither chat bubble and sends no assistant requests", async ({ page }) => {
  await setup(page, false);
  const requests: string[] = [];
  page.on("request", request => { if (request.url().includes("/api/assistant/")) requests.push(request.url()); });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở tin nhắn", exact: true })).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("customer gets cited answer and explicitly confirms staff handoff", async ({ page }, testInfo) => {
  const state = await setup(page, true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true }).click();
  await page.getByRole("button", { name: "Thuê xe cần giấy tờ gì?", exact: true }).click();
  await expect(page.getByText("Bạn cần giấy phép lái xe hợp lệ. Bạn muốn tìm xe ở khu vực nào?", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Chính sách thuê xe" })).toHaveAttribute("href", "/policies/rental-policy");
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
  await expect(page.getByRole("button", { name: "Mở tin nhắn", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Trợ lý MoveVN", exact: true })).toBeVisible();
  await page.goto("/logout");
  await expect(page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở tin nhắn", exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Trợ lý MoveVN", exact: true })).toHaveCount(0);
});

test("missing AI configuration shows failure instead of a fake answer", async ({ page }) => {
  await setup(page, true, true);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Mở trợ lý MoveVN", exact: true }).click();
  await page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" }).fill("Xin chào");
  await page.getByRole("button", { name: "Gửi tin nhắn", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Trợ lý chưa được kết nối với AI");
  await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
});

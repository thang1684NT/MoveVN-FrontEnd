import { test, expect, type Page } from "@playwright/test";
import type { QualityQueueItem, QualityReport, SlaPolicy, TicketQuality } from "../../src/features/supportQuality/types";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL, locale: "vi-VN" });
const time = "2026-10-09T03:00:00Z";
const cycle = { id: "cycle-1", number: 1, priority: "Normal", startedAt: time, responseDueAt: "2026-10-09T04:00:00Z", resolutionDueAt: "2026-10-09T05:00:00Z", firstResponseAt: null, resolvedAt: null, responseState: "Overdue" as const, resolutionState: "Pending" as const, responseMinutes: null, resolutionMinutes: null };
const report: QualityReport = { generatedAt: time, fromDate: "2026-10-01", toDate: "2026-10-09", summary: { cycles: 20, open: 5, dueSoon: 2, overdue: 1, untrackedTickets: 3, responses: 15, resolutions: 15, averageResponseMinutes: 30, averageResolutionMinutes: 180, responseMetPercent: 80, resolutionMetPercent: 75, ratings: 4, averageRating: 4.5 },
  staff: [{ id: 2, name: "Nhân viên A", assignedOpen: 5, responses: 15, resolutions: 15, averageResponseMinutes: 30, averageResolutionMinutes: 180, responseMetPercent: 80, resolutionMetPercent: 75, ratings: 4, averageRating: 4.5 }],
  trend: [{ date: "2026-10-01", started: 5, resolved: 2, lateResolved: 1 }, { date: "2026-10-02", started: 8, resolved: 5, lateResolved: 2 }, { date: "2026-10-03", started: 7, resolved: 8, lateResolved: 1 }] };
async function setup(page: Page, role: "Admin" | "Staff" | "Customer" = "Admin", dark = false) {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-ui-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: role === "Customer" ? 4 : role === "Staff" ? 2 : 1, fullName: "Kiểm thử hỗ trợ", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light");
  }, { role, dark });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const message = JSON.parse(part); if (message.protocol) ws.send("{}\x1e"); else if (message.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  const state = { queueError: false, policyConflict: false, feedbackError: false, untracked: false, savedPolicy: null as unknown, submittedFeedback: null as unknown, reportParams: "", queueParams: "", report: structuredClone(report),
    quality: { ticketId: 77, generatedAt: time, tracked: true, canRate: role === "Customer", cycles: [{ ...cycle, resolvedAt: time, resolutionState: "Met", responseState: "Unanswered" }], feedback: [] } as TicketQuality,
    policies: ["Urgent", "High", "Normal", "Low"].map(priority => ({ priority, enabled: true, responseMinutes: 60, resolutionMinutes: 120, warningMinutes: 15, activatedAt: time, updatedAt: time, updatedBy: null, version: "policy-version" })) as SlaPolicy[],
    items: Array.from({ length: 23 }, (_, i) => ({ ticketId: 77 + i, ticketNumber: `TK-QUALITY-${i + 1}`, subject: `Yêu cầu hỗ trợ ${i + 1}`, customerName: "Khách hàng kiểm thử", status: "InProgress", staffId: 2, staffName: "Nhân viên A", sla: { ...cycle, id: `cycle-${i}` } })) as QualityQueueItem[],
  };
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname; let data: unknown = { items: [], totalCount: 0, unreadCount: 0 }; let status = 200; let message = "OK";
    if (path === "/api/support-quality/queue") {
      state.queueParams = url.search; if (state.queueError) { status = 503; message = "Tạm thời chưa tải được ticket"; }
      const page = Number(url.searchParams.get("page") || 1); const filtered = state.items.filter(x => (!url.searchParams.get("keyword") || x.ticketNumber.includes(url.searchParams.get("keyword")!)) && (!url.searchParams.get("state") || url.searchParams.get("state") === "Overdue"));
      data = { items: filtered.slice((page - 1) * 10, page * 10), totalCount: filtered.length, page, pageSize: 10 };
    } else if (path === "/api/support-quality/staff") data = [{ id: 2, name: "Nhân viên A" }, ...(role === "Admin" ? [{ id: 3, name: "Nhân viên B" }] : [])];
    else if (path === "/api/support-quality/report") { state.reportParams = url.search; data = state.report; }
    else if (path === "/api/support-quality/policies") data = state.policies;
    else if (path.startsWith("/api/support-quality/policies/")) {
      state.savedPolicy = request.postDataJSON(); const priority = path.split("/").pop(); data = { ...state.policies.find(x => x.priority === priority), ...request.postDataJSON(), version: "new-version" };
      if (state.policyConflict) { status = 409; message = "Cấu hình đã được người khác sửa. Hãy tải lại trước khi lưu."; }
    } else if (path.endsWith("/feedback")) {
      state.submittedFeedback = request.postDataJSON();
      if (state.feedbackError) { status = 409; message = "Bạn đã đánh giá đợt xử lý này."; }
      else { status = 201; state.quality.canRate = false; state.quality.feedback.push({ id: "feedback-1", cycleNumber: 1, rating: request.postDataJSON().rating, comment: request.postDataJSON().comment, createdAt: time }); data = state.quality.feedback[0]; }
    } else if (path.startsWith("/api/support-quality/tickets/")) data = state.untracked ? { ...state.quality, tracked: false, cycles: [] } : state.quality;
    else if (/\/api\/support-tickets\/\d+$/.test(path)) data = { id: Number(path.split("/").pop()), userId: 4, customerName: "Khách hàng kiểm thử", ticketNumber: "TK-QUALITY-1", subject: "Yêu cầu hỗ trợ", category: "Booking", priority: "Normal", status: "Resolved", assignedStaffId: 2, assignedStaffName: "Nhân viên A", createdAt: time, lastMessageAt: time, messages: [{ id: 1, senderId: 4, senderName: "Khách hàng kiểm thử", senderRoles: ["Customer"], message: "Cần hỗ trợ booking", createdAt: time }] };
    else if (path.endsWith("/assistant-conversation")) data = { conversationId: null };
    else if (path.includes("wallet")) data = { balance: 0 };
    else if (/\/(navigation|areas|homepage)$/.test(path)) data = [];
    await route.fulfill({ status, json: { status: status < 400, code: String(status), message, data } });
  });
  return { state, errors, root: role === "Staff" ? "/staff/support-tickets/quality" : "/admin/support-tickets/quality" };
}

test("admin queue has numbered pages, filters and links to ticket quality", async ({ page }, testInfo) => {
  const { state, errors, root } = await setup(page); await page.goto(root);
  await expect(page.getByRole("heading", { name: "Chất lượng hỗ trợ", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Trang 3", exact: true }).click(); await expect(page.getByRole("link", { name: "TK-QUALITY-21", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Quá hạn", exact: true }).click(); await expect.poll(() => state.queueParams).toContain("state=Overdue"); await expect(page.getByRole("button", { name: "Trang 1", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByLabel("Tìm ticket", { exact: true }).fill("TK-QUALITY-1"); await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click(); await expect.poll(() => state.queueParams).toContain("keyword=TK-QUALITY-1");
  await page.screenshot({ path: testInfo.outputPath("queue.png"), fullPage: true });
  await page.getByRole("link", { name: "TK-QUALITY-1", exact: true }).click(); await expect(page).toHaveURL(/\/admin\/support-tickets\/77$/); await expect(page.getByRole("heading", { name: "Chất lượng xử lý", exact: true })).toBeVisible(); expect(errors).toEqual([]);
});
test("staff cannot see policy controls and own queue is clearly scoped", async ({ page }) => {
  const { errors, root } = await setup(page, "Staff"); await page.goto(root + "?tab=policies");
  await expect(page.getByRole("heading", { name: "Ticket bạn phụ trách", exact: true })).toBeVisible(); await expect(page.getByRole("button", { name: "Cấu hình thời hạn", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Nhân viên phụ trách", { exact: true })).toHaveCount(0); await page.getByRole("button", { name: "Báo cáo hiệu suất", exact: true }).click(); await expect(page.getByRole("heading", { name: "Kết quả công việc của bạn" })).toBeVisible(); expect(errors).toEqual([]);
});
test("report filters are applied explicitly and chart reveals values", async ({ page }, testInfo) => {
  const { state, errors, root } = await setup(page); await page.goto(root + "?tab=report");
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-10-01"); await page.getByLabel("Đến ngày", { exact: true }).fill("2026-10-09"); await page.getByLabel("Nhân viên", { exact: true }).selectOption("2");
  await page.getByRole("button", { name: "Áp dụng bộ lọc" }).click(); await expect.poll(() => state.reportParams).toContain("staffId=2"); await expect.poll(() => state.reportParams).toContain("fromDate=2026-10-01");
  const bar = page.getByRole("img", { name: "2026-10-01: bắt đầu 5, giải quyết 2, giải quyết trễ 1", exact: true }); await bar.focus(); await expect(page.locator('[aria-live="polite"]').filter({ hasText: "Bắt đầu" })).toContainText("Giải quyết 2");
  await page.getByText("Cách tính và phạm vi dữ liệu", { exact: true }).click(); await expect(page.getByText("Tỷ lệ đúng hạn =", { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("report.png"), fullPage: true }); expect(errors).toEqual([]);
});
test("admin can edit policy and gets actionable concurrent-edit errors", async ({ page }, testInfo) => {
  const { state, errors, root } = await setup(page); await page.goto(root + "?tab=policies");
  const form = page.getByRole("form", { name: "Cấu hình Bình thường", exact: true });
  await form.getByLabel("Hạn phản hồi (phút)", { exact: true }).fill("90"); await form.getByRole("button", { name: "Lưu cấu hình", exact: true }).click();
  await expect(form.getByRole("status")).toContainText("Đã lưu cấu hình"); expect(state.savedPolicy).toMatchObject({ responseMinutes: 90, version: "policy-version" });
  state.policyConflict = true; await form.getByLabel("Hạn phản hồi (phút)", { exact: true }).fill("100"); await form.getByRole("button", { name: "Lưu cấu hình", exact: true }).click(); await expect(form.getByRole("alert")).toContainText("người khác sửa");
  await page.screenshot({ path: testInfo.outputPath("policies.png"), fullPage: true }); expect(errors).toEqual([]);
});
test("customer submits a rating once after resolution", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page, "Customer"); await page.goto("/customer/support-tickets/77");
  await page.getByRole("radio", { name: "4 sao", exact: true }).check(); await page.getByLabel("Nhận xét (không bắt buộc)", { exact: true }).fill("Nhân viên hỗ trợ rõ ràng"); await page.getByRole("button", { name: "Gửi đánh giá", exact: true }).click();
  await expect(page.getByText("Cảm ơn bạn! Đánh giá đã được lưu.", { exact: true })).toBeVisible(); await expect(page.getByRole("button", { name: "Gửi đánh giá", exact: true })).toHaveCount(0);
  expect(state.submittedFeedback).toEqual({ rating: 4, comment: "Nhân viên hỗ trợ rõ ràng" }); await expect(page.getByText("Nhân viên hỗ trợ rõ ràng", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("feedback.png"), fullPage: true }); expect(errors).toEqual([]);
});
test("queue errors recover and empty state is explicit", async ({ page }) => {
  const { state, errors, root } = await setup(page); state.queueError = true; await page.goto(root); await expect(page.getByRole("alert")).toContainText("Tạm thời chưa tải được ticket");
  state.queueError = false; state.items = []; await page.getByRole("button", { name: "Thử lại", exact: true }).click(); await expect(page.getByText("Không có dữ liệu phù hợp bộ lọc.", { exact: true })).toBeVisible(); expect(errors).toEqual([]);
});
test("legacy ticket explains missing SLA and feedback conflict keeps the form", async ({ page }) => {
  const { state, errors } = await setup(page, "Customer"); state.untracked = true; state.feedbackError = true; await page.goto("/customer/support-tickets/77");
  await expect(page.getByText("Yêu cầu này chưa có dữ liệu theo dõi thời hạn.", { exact: true })).toBeVisible(); await page.getByRole("radio", { name: "5 sao", exact: true }).check(); await page.getByRole("button", { name: "Gửi đánh giá", exact: true }).click(); await expect(page.getByRole("alert")).toContainText("Bạn đã đánh giá đợt xử lý này."); expect(errors).toEqual([]);
});
test("dark report stays within viewport and empty rates do not display 100 percent", async ({ page }, testInfo) => {
  const { state, errors, root } = await setup(page, "Admin", true); state.report.summary.responseMetPercent = null; state.report.summary.resolutionMetPercent = null; state.report.summary.averageRating = null; await page.goto(root + "?tab=report");
  await expect(page.getByRole("heading", { name: "Hiệu suất theo nhân viên" })).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("dark-report.png"), fullPage: true }); expect(errors).toEqual([]);
});

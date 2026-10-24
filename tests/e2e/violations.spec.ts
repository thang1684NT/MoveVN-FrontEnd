import { test, expect, type Page } from "@playwright/test";
import type { ViolationDetail } from "../../src/features/violations/violationService";

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL });
const id = "497d6739-df48-4ab1-9f9a-80468bd8f090";
const time = "2026-10-15T03:00:00Z";
const seed: ViolationDetail = { id, reporterId: 3, reporterName: "Khách hàng kiểm thử", targetType: "Vehicle", targetId: 10,
  targetLabel: "Xe #10 · 43A-12345", targetSnapshot: '{"Id":10,"Status":"Approved"}', reason: "FalseInformation",
  description: "Tin đăng có thông tin khác với xe thực tế được cung cấp.", evidenceUrls: ["https://example.com/evidence.png"], status: "Open",
  assignedTo: null, assigneeName: null, decision: null, resolution: null, closedAt: null, version: "v1", createdAt: time, updatedAt: time,
  allowedActions: ["Claim"], history: [{ id: 1, action: "Submitted", note: "Đã tiếp nhận báo cáo. Chưa có kết luận vi phạm.", internal: false, actorName: "Khách hàng kiểm thử", createdAt: time }] };
async function setup(page: Page, role: "Admin" | "Staff" | "Customer" = "Admin", dark = false) {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-violation-test", accessTokenJti: "test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: role === "Admin" ? 1 : role === "Staff" ? 2 : 3, fullName: "Kiểm thử vi phạm", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light");
  }, { role, dark });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const message = JSON.parse(part); if (message.protocol) ws.send("{}\x1e"); else if (message.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e"); }
  }));
  const state = { detail: structuredClone(seed), actions: [] as Record<string, unknown>[], created: null as Record<string, unknown> | null,
    conflict: false, listError: false, query: "" };
  if (role === "Customer") { state.detail.allowedActions = []; state.detail.targetSnapshot = null; state.detail.reporterName = null; }
  await page.route("**/api/**", async route => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname;
    let data: unknown = { items: [], totalCount: 0, unreadCount: 0 }; let status = 200; let message = "OK";
    if (path === "/api/violation-reports/reasons") data = [
      { code: "FalseInformation", label: "Thông tin sai lệch / giả mạo", targetTypes: ["User", "Vehicle"] },
      { code: "Fraud", label: "Có dấu hiệu lừa đảo", targetTypes: ["User", "Vehicle", "Booking"] },
      { code: "BookingMisconduct", label: "Vi phạm thỏa thuận chuyến đi", targetTypes: ["Booking"] },
    ];
    else if (path === "/api/violation-reports/queue" || path === "/api/violation-reports/my") {
      state.query = url.search; if (state.listError) { status = 503; message = "Không tải được hàng đợi."; }
      data = { items: [state.detail], totalCount: 12, page: Number(url.searchParams.get("page") || 1), pageSize: 10, totalPages: 2 };
    }
    else if (path === `/api/violation-reports/${id}`) data = state.detail;
    else if (path === `/api/violation-reports/${id}/actions`) {
      const body = req.postDataJSON(); state.actions.push(body);
      if (state.conflict) { status = 409; message = "Hồ sơ đã thay đổi. Vui lòng tải lại."; }
      else {
        state.detail.version = "v2";
        if (body.action === "Claim") { state.detail.status = "InReview"; state.detail.assignedTo = role === "Staff" ? 2 : 1; state.detail.assigneeName = "Kiểm thử vi phạm"; state.detail.allowedActions = ["Note", "Release", "Reject", "ConfirmViolation", "HideVehicle"]; }
        else if (body.action !== "Note") { state.detail.status = body.action === "Reject" ? "Rejected" : "Resolved"; state.detail.resolution = body.resolution; state.detail.decision = body.action; state.detail.allowedActions = role === "Admin" ? ["Reopen"] : []; }
        state.detail.history.push({ id: 2, action: body.action, note: body.resolution || body.note || "Nhân viên đã nhận xử lý báo cáo.", internal: body.action === "Note", actorName: "Kiểm thử vi phạm", createdAt: time });
        data = state.detail;
      }
    }
    else if (path === "/api/violation-reports" && req.method() === "POST") { state.created = req.postDataJSON(); data = state.detail; }
    else if (path === "/api/cms-pages/navigation") data = [];
    else if (path === "/api/wallets/my-wallet") data = { balance: 0 };
    else if (path === "/api/users/4/profile") data = { userId: 4, fullName: "Chủ xe thử nghiệm", avatarUrl: null, isOnline: false, lastSeenAt: null, createdAt: time, isOwner: true, isVerified: true, completedTripsAsOwner: 5, completedTripsAsCustomer: 0, totalVehicles: 0, totalReviewsReceived: 0, averageRating: null, vehicles: [], reviews: [] };
    else if (path.includes("/hubs/")) data = { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] };
    await route.fulfill({ status, json: { status: status < 400, message, data } });
  });
  return { state, errors };
}

test("queue filters, paging and detail links preserve context", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page);
  await page.goto("/admin/violations"); await expect(page.getByRole("heading", { name: "Xử lý báo cáo vi phạm" })).toBeVisible();
  await page.getByLabel("Đối tượng", { exact: true }).selectOption("Vehicle");
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("Open");
  await page.getByLabel("Phân công", { exact: true }).selectOption("unassigned");
  await expect.poll(() => state.query).toContain("unassigned=true");
  await page.getByRole("button", { name: "Trang sau" }).click(); await expect.poll(() => state.query).toContain("page=2");
  await expect(page.getByRole("link", { name: /43A-12345/ })).toHaveAttribute("href", `/admin/violations/${id}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("violation-queue-light.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("claim then explicitly confirm hiding a vehicle with public conclusion and internal note", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page);
  await page.goto(`/admin/violations/${id}`);
  await expect(page.getByRole("button", { name: "Nhận xử lý", exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("violation-detail.png"), fullPage: true });
  await page.getByRole("button", { name: "Nhận xử lý", exact: true }).click(); await page.getByRole("dialog").getByRole("button", { name: "Xác nhận", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận vi phạm và ẩn xe", exact: true }).click();
  const dialog = page.getByRole("dialog"); await expect(dialog.getByText(/Booking đang tồn tại/)).toBeVisible();
  await dialog.getByLabel("Kết luận gửi người báo cáo *").fill("Đã xác minh tin đăng sai lệch; ẩn xe để chủ xe điều chỉnh thông tin.");
  await dialog.getByLabel("Ghi chú nội bộ (không bắt buộc)").fill("Đã đối chiếu ảnh với hồ sơ xe lưu trong hệ thống.");
  await page.screenshot({ path: testInfo.outputPath("violation-decision.png") });
  await expect(dialog.getByRole("button", { name: "Xác nhận", exact: true })).toBeDisabled();
  await dialog.getByRole("checkbox").check(); await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kết luận xử lý" })).toBeVisible();
  expect(state.actions.map(x => x.action)).toEqual(["Claim", "HideVehicle"]); expect(state.actions[1].version).toBe("v2"); expect(errors).toEqual([]);
});

test("conflict keeps draft and does not pretend a decision succeeded", async ({ page }, testInfo) => {
  const { state } = await setup(page, "Admin", true); state.detail.status = "InReview"; state.detail.allowedActions = ["Reject"]; state.conflict = true;
  await page.goto(`/admin/violations/${id}`); await page.getByRole("button", { name: "Không đủ căn cứ vi phạm", exact: true }).click();
  const dialog = page.getByRole("dialog"); const text = "Chưa có bằng chứng xác thực để kết luận hành vi vi phạm.";
  await dialog.getByLabel("Kết luận gửi người báo cáo *").fill(text); await dialog.getByRole("checkbox").check(); await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Hồ sơ đã thay đổi"); await expect(dialog.getByLabel("Kết luận gửi người báo cáo *")).toHaveValue(text);
  await expect(page.getByRole("heading", { name: "Kết luận xử lý" })).toHaveCount(0);
  expect(await dialog.evaluate(el => !!el.closest(".dark"))).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("violation-decision-dark.png") });
  await dialog.getByRole("button", { name: "Đóng hộp thoại" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Xác nhận", exact: true })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Không đủ căn cứ vi phạm", exact: true })).toBeFocused();
});

test("staff sees only server-authorized actions and booking route keeps financial warning", async ({ page }) => {
  const { state } = await setup(page, "Staff"); state.detail.targetType = "Booking"; state.detail.targetLabel = "BK-TEST-20"; state.detail.targetId = 20; state.detail.status = "InReview";
  state.detail.allowedActions = ["Note", "Reject", "ConfirmViolation"];
  await page.goto(`/staff/violations/${id}`); await expect(page.getByText(/Booking, hợp đồng, tiền cọc và hoàn tiền được giữ nguyên/)).toBeVisible();
  await expect(page.getByRole("button", { name: /khóa tài khoản/ })).toHaveCount(0); await expect(page.getByRole("button", { name: /ẩn xe/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Xem đối tượng hiện tại" })).toHaveAttribute("href", "/staff/bookings/20");
});

test("customer can track public history without staff actions", async ({ page }) => {
  const { errors } = await setup(page, "Customer"); await page.goto(`/my-violations/${id}`);
  await expect(page.getByRole("heading", { name: "Tiến trình xác minh" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nhận xử lý" })).toHaveCount(0); await expect(page.getByText("Thông tin đối tượng tại thời điểm báo cáo")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("report account from profile requires a reason and submits the correct target", async ({ page }, testInfo) => {
  const { state, errors } = await setup(page, "Customer"); await page.goto("/users/4");
  await page.getByRole("button", { name: "Báo cáo tài khoản" }).click(); const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Gửi báo cáo", exact: true })).toBeDisabled();
  await dialog.getByLabel("Lý do báo cáo", { exact: true }).selectOption("Fraud");
  await dialog.getByLabel("Mô tả sự việc *").fill("Tài khoản yêu cầu chuyển tiền ngoài nền tảng khi đặt xe.");
  await page.screenshot({ path: testInfo.outputPath("violation-report-form.png") });
  await dialog.getByRole("button", { name: "Gửi báo cáo", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("Đã tiếp nhận báo cáo");
  expect(state.created).toMatchObject({ targetType: "User", targetId: 4, reason: "Fraud", evidenceUrls: [] }); expect(errors).toEqual([]);
});

test("list error is recoverable and dark layout stays within the viewport", async ({ page }, testInfo) => {
  const { state } = await setup(page, "Admin", true); state.listError = true;
  await page.goto("/admin/violations"); await expect(page.getByRole("alert")).toContainText("Không tải được hàng đợi");
  state.listError = false; await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("link", { name: /43A-12345/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("violation-queue-dark.png"), fullPage: true });
});

test("admin reviews the saved facts and explicitly lifts a hold without republishing", async ({ page }) => {
  const { state, errors } = await setup(page);
  state.detail.status = "Resolved"; state.detail.decision = "HideVehicle";
  state.detail.allowedActions = ["Reopen", "LiftVehicleRestriction"];
  await page.goto(`/admin/violations/${id}`);
  await expect(page.getByRole("link", { name: "Xem đối tượng hiện tại" })).toHaveAttribute("href", "/admin/vehicles/10");
  await page.getByText("Thông tin đối tượng tại thời điểm báo cáo", { exact: true }).click();
  await expect(page.getByText("Trạng thái khi báo cáo", { exact: true })).toBeVisible();
  await expect(page.locator("pre")).toHaveCount(0);
  await page.getByRole("button", { name: "Gỡ hạn chế đăng xe sau xác minh", exact: true }).click();
  const dialog = page.getByRole("dialog"); await expect(dialog.getByText(/không tự động đăng lại/)).toBeVisible();
  await dialog.getByLabel("Lý do gỡ hạn chế gửi chủ xe *").fill("Đã xác minh chủ xe khắc phục thông tin và được gỡ biện pháp hạn chế.");
  await dialog.getByRole("checkbox").check(); await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(dialog).toHaveCount(0); expect(state.actions[0]).toMatchObject({ action: "LiftVehicleRestriction", version: "v1" });
  expect(errors).toEqual([]);
});

import { test, expect, type Page } from "@playwright/test";
import type { DisputeDetailResponse } from "../../src/features/disputes/types";
import type { ContractItem } from "../../src/features/contract/types";

const time = "2026-12-03T03:00:00Z";
const later = "2026-12-03T04:00:00Z";
const reason = "Đã đối chiếu biên bản. Hai bên chưa thống nhất thời điểm hư hỏng; đề nghị Admin xem xét ảnh bàn giao.";
const recordedProposal = { status: "DecisionIssued", resolution: "Kết quả đã gửi cho hai bên.", decisionIssuedAt: time };
type Role = "Staff" | "Admin" | "Customer" | "Owner";

test("external settlement shows owner transfer details only while customer payment is outstanding", async ({ page }) => {
  const state = await setup(page, "Customer", { detail: {
    status: "AwaitingExternalSettlement", compensationDirection: "CustomerPaysOwner", externalSettlementAmount: 150000,
    ownerPayment: { bankName: "Vietcombank", bankAccountNumber: "0123456789", bankAccountHolderName: "LE HOANG NAM",
      amount: 150000, transferContent: "MOVEVN TC 77 BK 88", qrCode: null },
  } });
  const card = page.getByRole("region", { name: "Chuyển khoản cho chủ xe", exact: true });
  await expect(card.getByText("0123456789")).toBeVisible();
  await expect(card.getByText("150.000đ")).toBeVisible();
  expect(state.writes).toEqual([]);
  state.detail.customerExternalConfirmed = true;
  await page.reload();
  await expect(card).toHaveCount(0);
});

function session(role: Role) {
  return {
    token: { accessToken: "isolated-dispute-workflow-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: role === "Staff" ? 9 : role === "Admin" ? 1 : role === "Customer" ? 40 : 8, fullName: "Trần Minh Phương", roles: [role], status: "Active", isEmailVerified: true },
  };
}

function dispute(overrides: Partial<DisputeDetailResponse> = {}): DisputeDetailResponse {
  return {
    id: 77, bookingId: 88, bookingCode: "BK-0088", openedBy: 40, openedByName: "Nguyễn Minh Anh",
    customerId: 40, customerName: "Nguyễn Minh Anh", ownerId: 8, ownerName: "Lê Hoàng Nam",
    assignedStaffId: 9, assignedStaffName: "Trần Minh Phương", status: "Investigating", reportType: "Damage",
    description: "Hai bên chưa thống nhất vết xước được ghi nhận khi trả xe.", evidenceUrls: null,
    adminManaged: false, customerAccepted: false, ownerAccepted: false, resolution: null,
    compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", compensationAmount: null,
    adminApprovedAmount: null, finalCompensationAmount: null, platformSettledAmount: 0, platformSettlementCompletedAt: null,
    externalSettlementAmount: 0, customerExternalConfirmed: false, customerExternalConfirmedAt: null,
    ownerExternalConfirmed: false, ownerExternalConfirmedAt: null, decisionIssuedAt: null, closedAt: null,
    adminCloseReason: null, escalatedBy: null, escalatedAt: null, evidenceRequestedFrom: null,
    evidenceRequestMessage: null, evidenceRequestedAt: null, evidenceRespondedAt: null, resolvedAt: null,
    createdAt: time, updatedAt: time, auditLogs: [], inspectionReports: [], evidenceSubmissions: [],
    followUpDueAt: "2026-12-06T03:00:00Z", followUpOverdue: false,
    ...overrides,
  };
}

async function setup(page: Page, role: Role = "Staff", options: { detail?: Partial<DisputeDetailResponse>; open?: boolean; extraItems?: number; extraBookings?: number; dark?: boolean } = {}) {
  const detail = dispute(options.detail);
  const state = {
    detail,
    actor: role,
    notify: null as null | (() => void),
    writes: [] as { path: string; body: Record<string, unknown> }[],
    queries: [] as Record<string, string>[],
    bookingQueries: [] as Record<string, string>[],
    errors: [] as string[],
    booking: { id: 88, bookingCode: "BK-0088", customerId: 40, ownerId: 8, vehicleId: 91, vehicleName: "Honda City 2025",
      customerName: "Nguyễn Minh Anh", ownerName: "Lê Hoàng Nam", status: "Completed", startDate: "2026-12-01T02:30:00Z", endDate: "2026-12-03T11:00:00Z",
      createdAt: "2026-11-28T03:15:00Z", pickupAddress: "12 Nguyễn Văn Linh, Đà Nẵng", statusHistory: [], pricingDetails: [], surchargeTerms: [] },
    contracts: [] as ContractItem[],
    failNext: "",
    extra: Array.from({ length: options.extraItems ?? 0 }, (_, index) => dispute({ id: 90 + index, bookingCode: `BK-${90 + index}` })),
  };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.addInitScript(({ auth, role, dark }) => {
    if (!localStorage.getItem("movevn_auth_session")) {
      localStorage.setItem("movevn_auth_session", JSON.stringify(auth));
      localStorage.setItem("movevn_active_role", role);
    }
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn-lang", "vi");
  }, { auth: session(role), role, dark: options.dark ?? test.info().project.name.includes("dark") });
  let notificationId = 100;
  await page.routeWebSocket(/\/hubs\//, socket => {
    const publish = () => socket.send(JSON.stringify({ type: 1, target: "notification.created", arguments: [{ unreadCount: 1, notification: {
      id: notificationId++, type: "Dispute", channel: "InApp", title: "Hồ sơ có thông tin mới", body: "Kiểm tra tiến trình xử lý.",
      isRead: false, createdAt: later, dataJson: JSON.stringify({ disputeId: 77 }),
    } }] }) + "\x1e");
    socket.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const message = JSON.parse(part);
      if (message.protocol) socket.send("{}\x1e");
      else if (message.type === 6 && socket.url().includes("/hubs/notifications")) state.notify = publish;
      else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e");
    }
    });
  });
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname;
    let data: unknown = { items: [], totalCount: 0, unreadCount: 0 };
    if (request.method() === "PUT" && path.startsWith("/api/disputes/77/")) {
      const body = request.postData() ? request.postDataJSON() as Record<string, unknown> : {};
      state.writes.push({ path, body });
      if (state.failNext && path.endsWith(state.failNext)) {
        state.failNext = "";
        detail.updatedAt = later;
        await route.fulfill({ status: 409, json: { status: false, message: "Hồ sơ vừa được cập nhật. Vui lòng kiểm tra và gửi lại." } });
        return;
      }
      if (path.endsWith("/investigate")) {
        const oldStatus = detail.status;
        if (["Open", "Escalated"].includes(detail.status)) detail.status = "Investigating";
        if (state.actor === "Admin") detail.adminManaged = true;
        else { detail.assignedStaffId = 9; detail.assignedStaffName = "Trần Minh Phương"; }
        detail.auditLogs.push({ id: detail.auditLogs.length + 1, actorId: state.actor === "Admin" ? 1 : 9, actorName: "Trần Minh Phương",
          actorRole: state.actor, action: "DisputeInvestigating", oldValue: oldStatus, newValue: detail.status, createdAt: later });
      }
      if (path.endsWith("/admin-close")) {
        detail.status = "Resolved";
        detail.adminCloseReason = String(body.reason);
      }
      if (path.endsWith("/escalate") && body.requestAdminReview) {
        detail.status = "Investigating";
        detail.auditLogs.push({ id: 3, actorId: 40, actorName: detail.customerName, actorRole: "Customer", action: "DisputeReviewRequested", oldValue: "DecisionIssued", newValue: String(body.resolution), createdAt: later });
      } else if (path.endsWith("/escalate")) {
        detail.status = "Escalated"; detail.adminManaged = true; detail.escalatedBy = 9; detail.escalatedAt = later;
        detail.auditLogs.push({ id: 1, actorId: 9, actorName: "Trần Minh Phương", actorRole: "Staff", action: "DisputeEscalated", oldValue: "Investigating", newValue: String(body.resolution), createdAt: later });
      }
      if (path.endsWith("/request-more-evidence")) {
        detail.status = "NeedMoreEvidence"; detail.evidenceRequestedFrom = body.requestedFrom as "Both";
        detail.evidenceRequestMessage = String(body.message); detail.evidenceRequestedAt = later;
      }
      if (path.endsWith("/resolve") || path.endsWith("/admin-override")) {
        detail.contactAuthoritiesIfUnresolved = Boolean(body.contactAuthoritiesIfUnresolved);
        detail.compensationDirection = body.compensationDirection as DisputeDetailResponse["compensationDirection"];
        detail.settlementMethod = body.settlementMethod as DisputeDetailResponse["settlementMethod"];
        detail.compensationAmount = body.compensationAmount as number | null;
        detail.compensationTotalAmount = body.compensationTotalAmount as number | null;
        detail.customerResponsibilityPercent = body.customerResponsibilityPercent as number | null;
        detail.ownerResponsibilityPercent = body.ownerResponsibilityPercent as number | null;
        detail.finalCompensationAmount = detail.compensationAmount;
        detail.externalSettlementAmount = detail.compensationAmount ?? 0;
        detail.status = "DecisionIssued";
        if (path.endsWith("/admin-override")) detail.adminManaged = true;
        detail.resolution = String(body.resolution); detail.decisionIssuedAt = later;
      }
      if (path.endsWith("/evidence")) {
        detail.evidenceSubmissions.push({ id: detail.evidenceSubmissions.length + 1, submittedBy: state.actor === "Customer" ? 40 : 8, submittedByName: state.actor === "Customer" ? detail.customerName : detail.ownerName,
          submittedRole: state.actor, message: String(body.message), evidenceUrls: null, createdAt: later });
        const roles = new Set(detail.evidenceSubmissions.filter(item => +new Date(item.createdAt) >= +new Date(detail.evidenceRequestedAt ?? time)).map(item => item.submittedRole));
        const complete = detail.evidenceRequestedFrom === "Both" ? roles.has("Customer") && roles.has("Owner") : roles.has(detail.evidenceRequestedFrom!);
        detail.status = complete ? detail.adminManaged ? "Escalated" : "Investigating" : "NeedMoreEvidence";
      }
      if (path.endsWith("/accept-resolution")) {
        if (state.actor === "Customer") detail.customerAccepted = true; else detail.ownerAccepted = true;
        if (detail.customerAccepted && detail.ownerAccepted) detail.status = detail.externalSettlementAmount > 0 ? "AwaitingExternalSettlement" : "Resolved";
      }
      if (path.endsWith("/confirm-external-settlement")) {
        if (state.actor === "Customer") detail.customerExternalConfirmed = true; else detail.ownerExternalConfirmed = true;
        if (detail.customerExternalConfirmed && detail.ownerExternalConfirmed) detail.status = "Resolved";
      }
      detail.updatedAt = later;
      data = detail;
    } else if (path === "/api/disputes/staff" || path === "/api/disputes/my") {
      state.queries.push(Object.fromEntries(url.searchParams.entries()));
      const status = url.searchParams.get("status"), page = Number(url.searchParams.get("page") ?? 1);
      const items = [...state.extra, detail].filter(item => !status || item.status === status);
      data = { items: items.slice((page - 1) * 10, page * 10), totalCount: items.length, page, pageSize: 10, totalPages: Math.ceil(items.length / 10) };
    } else if (path === "/api/disputes/77") data = detail;
    else if (path === "/api/bookings/88") data = state.booking;
    else if (path === "/api/bookings/my-bookings" || path === "/api/bookings/owner") {
      state.bookingQueries.push(Object.fromEntries(url.searchParams.entries()));
      const bookings = url.searchParams.get("status") === "Completed" ? [state.booking, ...Array.from({ length: options.extraBookings ?? 0 }, (_, index) => ({
        ...state.booking, id: 1000 + index, bookingCode: `BK-${1000 + index}`, vehicleName: `Xe máy Đà Nẵng ${index}`,
      }))] : [];
      const page = Number(url.searchParams.get("page") ?? 1);
      data = { items: bookings.slice((page - 1) * 50, page * 50), totalCount: bookings.length, page, pageSize: 50 };
    }
    else if (path === "/api/contracts/by-booking/88") data = state.contracts;
    else if (path === "/api/contracts/17") data = state.contracts[0];
    else if (path === "/api/contracts/17/audit") data = [];
    else if (path.includes("wallet")) data = { balance: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto(`/${role.toLowerCase()}/disputes${options.open === false ? "" : "?disputeId=77"}`);
  return state;
}

for (const role of ["Customer", "Owner"] as const) {
  test(`${role}: evidence report selection never duplicates the response and survives a failed submission`, async ({ page }) => {
    const reports = [
      { id: 5, type: "CheckIn", version: 1, createdAt: time, images: [] },
      { id: 6, type: "CheckOut", version: 1, createdAt: later, images: [] },
    ] as DisputeDetailResponse["inspectionReports"];
    const state = await setup(page, role, { detail: { status: "NeedMoreEvidence", evidenceRequestedFrom: role, evidenceRequestedAt: time, inspectionReports: reports } });
    const photoTokens = ["submission-photo-1", "submission-photo-2"];
    await page.route("**/api/disputes/evidence-images", async route => {
      const photos = route.request().postDataBuffer()?.toString("latin1").match(/name="images"; filename=/g);
      expect(photos).toHaveLength(2);
      await route.fulfill({ json: { status: true, data: { urls: ["https://image.example.invalid/1.png", "https://image.example.invalid/2.png"], tokens: photoTokens } } });
    });
    const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
    const response = drawer.getByRole("textbox", { name: "Nội dung phản hồi...", exact: true });
    const picker = drawer.getByRole("button", { name: /^Tham chiếu biên bản / });
    const submit = drawer.getByRole("button", { name: "Gửi bổ sung", exact: true });
    await expect(submit).toBeDisabled();
    await drawer.getByRole("button", { name: "Phản hồi yêu cầu", exact: true }).click();
    await expect(response).toBeInViewport();
    await picker.click();
    await drawer.getByRole("button", { name: /^Biên bản check-in / }).click();
    await expect(submit).toBeEnabled();
    await expect(response).toHaveValue("");
    await response.fill("Ảnh đã ghi nhận đầy đủ tình trạng xe.");
    // Selecting the same report repeatedly must keep the user's draft unchanged.
    for (let index = 0; index < 2; index++) {
      await picker.click();
      await drawer.getByRole("button", { name: /^Biên bản check-in / }).click();
    }
    await expect(response).toHaveValue("Ảnh đã ghi nhận đầy đủ tình trạng xe.");
    await picker.click();
    await drawer.getByRole("button", { name: /^Biên bản check-out / }).click();
    await drawer.getByRole("button", { name: "Bỏ biên bản tham chiếu", exact: true }).click();
    await expect(response).toHaveValue("Ảnh đã ghi nhận đầy đủ tình trạng xe.");
    await expect(picker).toContainText("Chọn biên bản giao/nhận xe");
    await picker.click();
    await drawer.getByRole("button", { name: /^Biên bản check-out / }).click();
    await picker.click();
    await picker.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath("evidence-reference-options.png") });
    await picker.press("Escape");
    await expect(picker).toHaveAttribute("aria-expanded", "false");
    await expect(drawer).toBeVisible();
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=", "base64");
    const upload = drawer.getByLabel(/^Ảnh bằng chứng/);
    await upload.setInputFiles({ name: "anh-1.png", mimeType: "image/png", buffer: png });
    await upload.setInputFiles({ name: "anh-2.png", mimeType: "image/png", buffer: png });
    await expect(upload).toHaveAccessibleName("Ảnh bằng chứng (2/6)");
    state.failNext = "/evidence";
    await submit.click();
    await expect(response).toHaveValue("Ảnh đã ghi nhận đầy đủ tình trạng xe.");
    await expect(picker).toContainText("Biên bản check-out");
    await expect(drawer.getByRole("img", { name: "anh-1.png", exact: true })).toBeVisible();
    await expect(drawer.getByRole("img", { name: "anh-2.png", exact: true })).toBeVisible();
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect.poll(() => state.writes.length).toBe(2);
    for (const write of state.writes) {
      const message = String(write.body.message);
      expect(message).toContain("Ảnh đã ghi nhận đầy đủ tình trạng xe.");
      expect(message.match(/Tham chiếu biên bản/g)).toHaveLength(1);
      expect(message).toContain("check-out");
      expect(message).not.toContain("check-in");
      expect(write.body.evidenceUploadTokens).toEqual(photoTokens);
    }
    expect(state.writes[1].body.updatedAt).toBe(later);
    await expect(response).toHaveCount(0);
    expect(state.errors).toEqual([]);
  });
}

test("staff receives a new case before entering a decision and sees what happens after submission", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: { status: "Open", assignedStaffId: null, assignedStaffName: null } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await expect(drawer.getByLabel("Bên cần bổ sung bằng chứng", { exact: true })).toHaveCount(0);
  await expect(drawer.getByRole("textbox", { name: "Yêu cầu bổ sung bằng chứng", exact: true })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  await expect(drawer.locator('[aria-current="step"]')).toContainText("Tiếp nhận");
  await drawer.getByRole("button", { name: "Đến phần xử lý" }).click();
  await expect(drawer.getByRole("button", { name: "Tiếp nhận xử lý", exact: true })).toBeInViewport();
  await drawer.getByRole("button", { name: "Tiếp nhận xử lý", exact: true }).click();
  await expect(drawer.locator('[aria-current="step"]')).toContainText("Xác minh");
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Tiếp nhận xử lý", exact: true })).toHaveCount(0);
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu ảnh nhận và trả xe, hai bên không phát sinh bồi thường.");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  const progress = drawer.getByRole("region", { name: "Tiến trình xử lý" });
  await expect(progress).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  await expect(progress.locator('[aria-current="step"]')).toContainText("Xác nhận");
  await expect(progress).toContainText("Khách thuê: Chờ xác nhận");
  expect(state.writes.map(write => write.path)).toEqual(["/api/disputes/77/investigate", "/api/disputes/77/resolve"]);
  expect(state.errors).toEqual([]);
});

test("handoff uses its own reason, preserves the existing decision and is immediately readable by Admin", async ({ page }, info) => {
  const state = await setup(page, "Staff", { detail: {
    ...recordedProposal,
    evidenceSubmissions: [{ id: 1, submittedBy: 8, submittedByName: "Owner", submittedRole: "Owner", message: "Check-out", evidenceUrls: null, createdAt: time }],
  } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Chuyển Admin", exact: true }).click();
  const form = drawer.getByRole("region", { name: "Bàn giao cho Admin" });
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeDisabled();
  await form.getByLabel("Lý do chuyển Admin").fill("   ");
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeDisabled();
  await form.getByLabel("Lý do chuyển Admin").fill(reason);
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeDisabled();
  await form.getByRole("checkbox", { name: /Đã trao đổi phương án/ }).check();
  await expect(form).toContainText("khách thuê và chủ xe");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  expect(await drawer.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("staff-handoff.png") });
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  await expect(drawer).toContainText("Staff tiếp tục theo dõi");
  await expect(drawer.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  for (const section of ["handling", "documents"]) {
    await expect(drawer.locator(`[data-dispute-section="${section}"] h3`).filter({ hasText: /Phản hồi bằng chứng/ })).toHaveCount(1);
  }
  expect(state.writes[0]).toEqual({ path: "/api/disputes/77/escalate", body: { resolution: reason, agreementFailed: true, compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", updatedAt: time } });
  expect(state.detail.resolution).toBe("Kết quả đã gửi cho hai bên.");
  await page.evaluate(auth => {
    localStorage.setItem("movevn_auth_session", JSON.stringify(auth));
    localStorage.setItem("movevn_active_role", "Admin");
  }, session("Admin"));
  state.actor = "Admin";
  await page.goto("/admin/disputes?disputeId=77&status=Escalated");
  const adminDrawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(adminDrawer.locator('[data-dispute-section="handling"]')).toContainText("Check-out");
  const progress = adminDrawer.getByRole("region", { name: "Tiến trình xử lý" });
  await expect(progress).toContainText(reason);
  await expect(progress).toContainText("Trần Minh Phương");
  await expect(progress).toContainText("Tiếp nhận hồ sơ (Admin)");
  await page.screenshot({ path: info.outputPath("admin-handoff.png") });
  await expect(adminDrawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await adminDrawer.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true }).click();
  await adminDrawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await adminDrawer.getByLabel("Nội dung kết quả xử lý").fill("Admin đã đối chiếu và thống nhất kết quả cuối cùng.");
  await adminDrawer.getByRole("button", { name: "Ghi nhận kết quả (Admin)", exact: true }).click();
  await expect(progress).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  await expect(adminDrawer).toContainText("Số tiền và phương án này chỉ để tham khảo");
  expect(state.writes.at(-1)?.path).toBe("/api/disputes/77/admin-override");
  expect(state.errors).toEqual([]);
});

test("handoff in progress prevents duplicate submissions and accidental drawer dismissal", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: recordedProposal });
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  await page.route("**/api/disputes/77/escalate", async route => {
    requests++;
    await gate;
    await route.fallback();
  });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Chuyển Admin", exact: true }).click();
  const form = drawer.getByRole("region", { name: "Bàn giao cho Admin" });
  await form.getByLabel("Lý do chuyển Admin").fill(reason);
  await form.getByRole("checkbox", { name: /Đã trao đổi phương án/ }).check();
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeDisabled();
  await expect(drawer.getByRole("button", { name: "Đóng chi tiết", exact: true })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeVisible();
  expect(requests).toBe(1);
  release();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  expect(state.writes).toHaveLength(1);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("failed handoff keeps the reason and refreshes the record version before an explicit retry", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: recordedProposal });
  state.failNext = "/escalate";
  await page.getByRole("button", { name: "Chuyển Admin", exact: true }).click();
  const form = page.getByRole("region", { name: "Bàn giao cho Admin" });
  await form.getByLabel("Lý do chuyển Admin").fill(reason);
  await form.getByRole("checkbox", { name: /Đã trao đổi phương án/ }).check();
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(form.getByRole("alert")).toContainText("Hồ sơ vừa được cập nhật");
  await expect(form.getByLabel("Lý do chuyển Admin")).toHaveValue(reason);
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeEnabled();
  expect(state.writes).toHaveLength(1);
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(page.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  expect(state.writes[1].body.updatedAt).toBe(later);
  expect(state.errors).toEqual([]);
});

test("failed decision keeps resolution and compensation drafts while refreshing the version", async ({ page }) => {
  const state = await setup(page);
  state.failNext = "/resolve";
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu bằng chứng về khoản bồi thường.");
  await drawer.getByRole("button", { name: "Hướng bồi thường", exact: true }).click();
  await drawer.getByRole("option", { name: /^Khách thuê chịu toàn bộ/ }).click();
  await drawer.getByLabel("Số tiền bồi thường tham khảo", { exact: true }).fill("275000");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer.getByRole("alert")).toContainText("Nội dung đang soạn vẫn được giữ");
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveValue("Đã đối chiếu bằng chứng về khoản bồi thường.");
  await expect(drawer.getByLabel("Số tiền bồi thường tham khảo", { exact: true })).toHaveValue("275000");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  expect(state.writes[1].body).toMatchObject({ updatedAt: later, compensationAmount: 275000 });
  expect(state.errors).toEqual([]);
});

test("staff cannot hand off another staff member's case", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: { assignedStaffId: 12, assignedStaffName: "Phạm Thanh Hà" } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer).toContainText("Phạm Thanh Hà đang phụ trách hồ sơ");
  await expect(drawer.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Yêu cầu bổ sung", exact: true })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Tiếp nhận xử lý", exact: true })).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("Admin evidence requests keep Admin ownership and display the current request above the record", async ({ page }) => {
  const state = await setup(page, "Admin", { detail: { status: "Escalated", adminManaged: true, escalatedAt: time, auditLogs: [{ id: 1, actorId: 9, actorName: "Trần Minh Phương", actorRole: "Staff", action: "DisputeEscalated", oldValue: "Investigating", newValue: reason, createdAt: time }] } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByLabel("Bên cần bổ sung bằng chứng", { exact: true })).toHaveCount(0);
  await drawer.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true }).click();
  await drawer.getByRole("button", { name: "Yêu cầu bằng chứng", exact: true }).click();
  await drawer.getByLabel("Bên cần bổ sung bằng chứng", { exact: true }).selectOption("Both");
  await drawer.getByRole("textbox", { name: "Yêu cầu bổ sung bằng chứng", exact: true }).fill("Gửi ảnh gốc lúc nhận và trả xe để đối chiếu.");
  await drawer.getByRole("button", { name: "Yêu cầu bổ sung", exact: true }).click();
  const progress = drawer.getByRole("region", { name: "Tiến trình xử lý" });
  await expect(progress).toContainText("Đang chờ bằng chứng từ Cả hai bên");
  await expect(progress).toContainText("Gửi ảnh gốc lúc nhận và trả xe để đối chiếu.");
  await expect(progress.locator("dd").first()).toHaveText("Admin");
  await expect(progress).toContainText(reason);
  expect(state.writes.at(-1)?.body).toMatchObject({ requestedFrom: "Both", updatedAt: later });
  expect(state.errors).toEqual([]);
});

test("admin queue shortcut and deep link apply the server status filter", async ({ page }) => {
  const state = await setup(page, "Admin", { open: false, detail: { status: "Escalated", adminManaged: true } });
  const quick = page.getByRole("group", { name: "Lọc nhanh hồ sơ tranh chấp" });
  await quick.getByRole("button", { name: "Chờ Admin xem xét" }).click();
  await expect.poll(() => state.queries.at(-1)).toMatchObject({ status: "Escalated", page: "1" });
  await expect(page.locator("tbody tr").first().locator("td").nth(5)).toHaveText("Admin");
  await page.goto("/admin/disputes?status=Escalated");
  await expect(page.getByLabel("Lọc trạng thái tranh chấp")).toHaveValue("Escalated");
  await expect(quick.getByRole("button", { name: "Chờ Admin xem xét" })).toHaveAttribute("aria-pressed", "true");
  expect(state.errors).toEqual([]);
});

test("recording a proposal on the last filtered page allows handoff and returns to a valid page", async ({ page }) => {
  const state = await setup(page, "Staff", { open: false, extraItems: 10 });
  await page.getByLabel("Lọc trạng thái tranh chấp").selectOption("Investigating");
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Chi tiết", exact: true }).click();
  await expect(page.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await page.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu biên bản và gửi phương án để hai bên xem xét.");
  await page.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await page.getByRole("button", { name: "Chuyển Admin", exact: true }).click();
  const form = page.getByRole("region", { name: "Bàn giao cho Admin" });
  await form.getByLabel("Lý do chuyển Admin").fill(reason);
  await form.getByRole("checkbox", { name: /Đã trao đổi phương án/ }).check();
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(page.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  await page.getByRole("button", { name: "Đóng chi tiết", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  expect(state.queries.at(-1)).toMatchObject({ page: "1", status: "Investigating" });
  expect(state.errors).toEqual([]);
});

test("slow detail loading gives immediate feedback and closing cancels a late result", async ({ page }) => {
  const state = await setup(page, "Staff", { open: false });
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/disputes/77", async route => {
    await gate;
    await route.fulfill({ json: { status: true, data: state.detail } });
  });
  await page.getByRole("button", { name: "Chi tiết", exact: true }).click();
  await expect(page.getByRole("status", { name: "Đang tải chi tiết tranh chấp" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Chi tiết tranh chấp" })).toHaveCount(0);
  const completed = page.waitForResponse(response => new URL(response.url()).pathname === "/api/disputes/77");
  release();
  await completed;
  await expect(page.getByRole("dialog", { name: "Chi tiết tranh chấp" })).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("detail popup keeps its size while loading and animates open and closed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setup(page, "Staff", { open: false });
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/disputes/77", async route => {
    await gate;
    await route.fallback();
  });
  await page.evaluate(() => {
    document.addEventListener("transitionrun", event => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || event.propertyName !== "opacity") return;
      if (!target.matches(".dispute-detail, .dispute-modal-overlay")) return;
      const modal = target.closest(".dispute-detail-modal");
      if (!modal) return;
      const phase = modal.hasAttribute("data-closing") ? "close" : "open";
      const part = target.matches(".dispute-modal-overlay") ? "overlay" : "panel";
      document.body.classList.add(`tested-dispute-${phase}-${part}`);
    });
  });
  const trigger = page.getByRole("button", { name: "Chi tiết", exact: true });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await trigger.focus();
  await trigger.click();
  await expect(popup.getByRole("status", { name: "Đang tải chi tiết tranh chấp" })).toBeVisible();
  await expect(page.locator("body.tested-dispute-open-panel.tested-dispute-open-overlay")).toHaveCount(1);
  const loadingHeight = await popup.evaluate(element => element.clientHeight);
  release();
  await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toBeVisible();
  expect(await popup.evaluate(element => element.clientHeight)).toBe(loadingHeight);
  await page.keyboard.press("Escape");
  await expect(page.locator("body.tested-dispute-close-panel.tested-dispute-close-overlay")).toHaveCount(1);
  await expect(popup).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("customer can still escalate a disputed decision with a reason", async ({ page }) => {
  const state = await setup(page, "Customer", { detail: { ...recordedProposal, resolution: "Kết quả staff đã gửi." } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Đọc kết quả xử lý bên dưới");
  await drawer.getByRole("button", { name: "Không đồng ý", exact: true }).click();
  await drawer.getByLabel("Lý do chuyển Admin").fill("Tôi cần Admin xem lại ảnh bàn giao đã gửi.");
  await drawer.getByRole("button", { name: "Chuyển Admin (không đồng ý)" }).click();
  await expect(drawer).toContainText("Do Admin xử lý");
  expect(state.writes[0].body.resolution).toBe("Tôi cần Admin xem lại ảnh bàn giao đã gửi.");
  expect(state.errors).toEqual([]);
});

async function switchRole(page: Page, role: Role, state: Awaited<ReturnType<typeof setup>>) {
  state.actor = role;
  await page.evaluate(({ auth, role }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify(auth));
    localStorage.setItem("movevn_active_role", role);
  }, { auth: session(role), role });
  await page.goto(`/${role.toLowerCase()}/disputes?disputeId=77`);
  await expect(page.getByRole("dialog", { name: "Chi tiết tranh chấp" }).getByRole("region", { name: "Tiến trình xử lý" })).toBeVisible();
}

test("invalid compensation stays on the form without submitting a decision", async ({ page }) => {
  const state = await setup(page);
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu khoản bồi thường theo bằng chứng.");
  await drawer.getByRole("button", { name: "Hướng bồi thường", exact: true }).click();
  await drawer.getByRole("option", { name: /^Khách thuê chịu toàn bộ/ }).click();
  const amount = drawer.getByLabel("Số tiền bồi thường tham khảo", { exact: true });
  for (const value of ["", "-1", "1250.5", "1000000000001"]) {
    await amount.fill(value);
    await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
    await expect(amount).toHaveAttribute("aria-invalid", "true");
    await expect(drawer.getByRole("alert")).toContainText("Kiểm tra các trường được đánh dấu");
    expect(state.writes).toEqual([]);
  }
  await amount.fill("275000");
  await expect(amount).not.toHaveAttribute("aria-invalid", "true");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  expect(state.writes[0].body.compensationAmount).toBe(275000);
  expect(state.errors).toEqual([]);
});

test("payment disputes require their adjustment note before any request is sent", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: { reportType: "Payment" } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đề xuất điều chỉnh khoản cọc qua nền tảng.");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  const note = drawer.getByLabel("Ghi chú đề xuất điều chỉnh thanh toán", { exact: true });
  await expect(note).toHaveAttribute("aria-invalid", "true");
  expect(state.writes).toEqual([]);
  await note.fill("Đã đối chiếu khoản cọc và giao dịch ghi nhận trên nền tảng.");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  expect(state.writes[0].body).toMatchObject({ compensationDirection: "NoCompensation", compensationAmount: null, paymentAdjustmentNote: "Đã đối chiếu khoản cọc và giao dịch ghi nhận trên nền tảng." });
  expect(state.errors).toEqual([]);
});

test("late-return amounts are recommendations and the checkout report stays read only", async ({ page }) => {
  const report = { id: 5, type: "CheckOut", version: 3, createdAt: time, odometerKm: 12000, fuelLevel: "Full", images: [], lateReturnFee: 100000, excessMileageFee: 50000,
    additionalSurcharges: [{ termId: 6, name: "Vệ sinh xe", amount: 70000 }] } as DisputeDetailResponse["inspectionReports"][number];
  const state = await setup(page, "Staff", { detail: { reportType: "LateReturn", inspectionReports: [report] } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByLabel("Phụ phí trả trễ cuối cùng", { exact: true })).toHaveCount(0);
  await expect(drawer.getByLabel("Phương thức thanh toán", { exact: true })).toHaveCount(0);
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(drawer).toContainText("MoveVN không giữ, thu, chuyển hoặc hoàn tiền tranh chấp");
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đề xuất phụ phí trả muộn để hai bên tự thỏa thuận.");
  await drawer.getByRole("button", { name: "Hướng bồi thường", exact: true }).click();
  await drawer.getByRole("option", { name: /^Khách thuê chịu toàn bộ/ }).click();
  await drawer.getByLabel("Số tiền bồi thường tham khảo", { exact: true }).fill("50000");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  expect(state.writes[0].body).toMatchObject({ compensationDirection: "CustomerPaysOwner", compensationAmount: 50000, settlementMethod: "ExternalOnly" });
  expect(state.writes[0].body).not.toHaveProperty("checkoutAdjustment");
  expect(state.detail.inspectionReports[0]).toMatchObject({ version: 3, lateReturnFee: 100000, excessMileageFee: 50000 });
  expect(state.errors).toEqual([]);
});

test("current evidence progress ignores old rounds and staff waits for the missing party", async ({ page }, info) => {
  const state = await setup(page, "Staff", { detail: { status: "NeedMoreEvidence", evidenceRequestedFrom: "Both", evidenceRequestedAt: later, evidenceRequestMessage: "Gửi ảnh gốc cho đợt đối chiếu mới.",
    evidenceSubmissions: [
      { id: 1, submittedBy: 40, submittedByName: "Nguyễn Minh Anh", submittedRole: "Customer", message: "Phản hồi đợt trước", evidenceUrls: null, createdAt: time },
      { id: 2, submittedBy: 8, submittedByName: "Lê Hoàng Nam", submittedRole: "Owner", message: "Phản hồi đợt này", evidenceUrls: null, createdAt: later },
    ] } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  const progress = drawer.getByRole("region", { name: "Tiến trình xử lý" });
  await expect(progress).toContainText("Đang chờ bằng chứng từ Khách thuê");
  await expect(progress.getByText("Chủ xe", { exact: true }).locator("..")).toContainText("Đã gửi phản hồi");
  await expect(drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true })).toHaveCount(0);
  await expect(drawer).toContainText("Hồ sơ còn chờ bằng chứng trong đợt yêu cầu hiện tại");
  await page.screenshot({ path: info.outputPath("staff-evidence-progress.png") });
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("a party without an evidence request sees who must respond and has no submission form", async ({ page }) => {
  const state = await setup(page, "Customer", { detail: { status: "NeedMoreEvidence", evidenceRequestedFrom: "Owner", evidenceRequestedAt: time, evidenceRequestMessage: "Chủ xe gửi hóa đơn đối chiếu." } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Yêu cầu hiện tại dành cho bên còn lại");
  await expect(drawer.getByRole("button", { name: "Gửi bổ sung", exact: true })).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("Admin explicitly takes over an escalated case and the original staff remains read only", async ({ page }, info) => {
  const state = await setup(page, "Admin", { detail: { status: "Escalated", adminManaged: true, escalatedAt: time } });
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await expect(drawer.getByLabel("Bên cần bổ sung bằng chứng", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("admin-before-reception.png") });
  await drawer.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true }).click();
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toBeEnabled();
  await page.screenshot({ path: info.outputPath("admin-after-reception.png") });
  expect(state.detail.assignedStaffId).toBe(9);
  await switchRole(page, "Staff", state);
  await expect(drawer).toContainText("Staff tiếp tục theo dõi");
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Yêu cầu bổ sung", exact: true })).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test("live evidence updates refresh the current stage and retain a staff decision draft", async ({ page }) => {
  const state = await setup(page);
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Nội dung đối chiếu đang soạn và cần giữ lại.");
  await expect.poll(() => state.notify !== null).toBe(true);
  state.detail.status = "NeedMoreEvidence"; state.detail.evidenceRequestedFrom = "Both"; state.detail.evidenceRequestedAt = later; state.detail.updatedAt = later;
  state.notify!();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Đang chờ bằng chứng từ Cả hai bên");
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  state.detail.status = "Investigating"; state.detail.updatedAt = "2026-12-03T05:00:00Z";
  state.notify!();
  await expect(drawer.getByLabel("Nội dung kết quả xử lý")).toHaveValue("Nội dung đối chiếu đang soạn và cần giữ lại.");
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("staff, customer and owner complete evidence, decision acceptance and external settlement in sequence", async ({ page }) => {
  const state = await setup(page);
  const drawer = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await drawer.getByRole("button", { name: "Yêu cầu bằng chứng", exact: true }).click();
  await drawer.getByLabel("Bên cần bổ sung bằng chứng", { exact: true }).selectOption("Both");
  await drawer.getByRole("textbox", { name: "Yêu cầu bổ sung bằng chứng", exact: true }).fill("Mỗi bên gửi giải trình bàn giao để đối chiếu.");
  await drawer.getByRole("button", { name: "Yêu cầu bổ sung", exact: true }).click();
  await expect(drawer).toContainText("Hồ sơ còn chờ bằng chứng trong đợt yêu cầu hiện tại");
  await switchRole(page, "Customer", state);
  await drawer.getByPlaceholder("Nội dung phản hồi...").fill("Khách đã bổ sung giải trình bàn giao.");
  await drawer.getByRole("button", { name: "Gửi bổ sung", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Đang chờ bằng chứng từ Chủ xe");
  await switchRole(page, "Owner", state);
  await drawer.getByPlaceholder("Nội dung phản hồi...").fill("Chủ xe đã gửi thông tin đối chiếu.");
  await drawer.getByRole("button", { name: "Gửi bổ sung", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Nhân viên phụ trách đang đối chiếu hồ sơ");
  await switchRole(page, "Staff", state);
  await drawer.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await drawer.getByLabel("Nội dung kết quả xử lý").fill("Đã nhận phản hồi hai bên và xác định khoản bồi thường.");
  await drawer.getByRole("button", { name: "Hướng bồi thường", exact: true }).click();
  await drawer.getByRole("option", { name: /^Khách thuê chịu toàn bộ/ }).click();
  await drawer.getByLabel("Số tiền bồi thường tham khảo", { exact: true }).fill("275000");
  await drawer.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(drawer).toContainText("Đang chờ khách thuê và chủ xe xác nhận");
  await switchRole(page, "Customer", state);
  await drawer.getByRole("button", { name: "Chấp nhận kết quả xử lý", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Bạn đã chấp nhận kết quả");
  await switchRole(page, "Owner", state);
  await drawer.getByRole("button", { name: "Chấp nhận kết quả xử lý", exact: true }).click();
  await expect(drawer.getByRole("button", { name: "Xác nhận đã nhận tiền", exact: true })).toBeVisible();
  await drawer.getByRole("button", { name: "Xác nhận đã nhận tiền", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Đã ghi nhận xác nhận quyết toán của bạn");
  await switchRole(page, "Customer", state);
  await drawer.getByRole("button", { name: "Xác nhận đã thanh toán", exact: true }).click();
  await expect(drawer.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Hồ sơ đã hoàn tất");
  expect(state.writes.map(write => write.path.split("/").at(-1))).toEqual(["request-more-evidence", "evidence", "evidence", "resolve", "accept-resolution", "accept-resolution", "confirm-external-settlement", "confirm-external-settlement"]);
  expect(state.errors).toEqual([]);
});

for (const role of ["Customer", "Owner"] as const) for (const status of ["Open", "Investigating", "NeedMoreEvidence"]) {
  test(`${role}: no Admin handoff before a saved proposal in ${status}`, async ({ page }) => {
    const state = await setup(page, role, { detail: { status, followUpOverdue: true } });
    const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
    await expect(popup.getByRole("button", { name: "Chuyển Admin (không đồng ý)" })).toHaveCount(0);
    await expect(popup.getByRole("button", { name: "Không đồng ý", exact: true })).toHaveCount(0);
    await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("sẽ không tự chuyển Admin");
    expect(state.writes).toEqual([]);
  });
}

test("owner sees both confirmation states and uses the same review button as the customer", async ({ page }, info) => {
  const state = await setup(page, "Owner", { detail: { ...recordedProposal, customerAccepted: true } });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  const actions = popup.getByRole("region", { name: "Phản hồi phương án xử lý" });
  await expect(actions.locator(".dispute-confirmations > div").first()).toContainText("Đã xác nhận");
  await expect(actions.locator(".dispute-confirmations > div").last()).toContainText("Chờ xác nhận");
  await actions.getByRole("button", { name: "Không đồng ý", exact: true }).click();
  await expect(actions.getByRole("button", { name: "Chuyển Admin (không đồng ý)" })).toBeDisabled();
  await actions.getByLabel("Lý do chuyển Admin").fill("Chủ xe cần xem lại ảnh lúc trả xe.");
  await expect(actions.getByRole("button", { name: "Chuyển Admin (không đồng ý)" })).toBeEnabled();
  await actions.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("owner-confirmations.png") });
  expect(await popup.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  expect(state.writes).toEqual([]);
});

test("staff must save a proposal before handoff and the authority contact option survives reload", async ({ page }) => {
  const state = await setup(page);
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await expect(popup.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await popup.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu ảnh và trao đổi phương án với chủ xe, khách thuê.");
  await expect(popup.getByRole("button", { name: "Chuyển Admin", exact: true })).toHaveCount(0);
  await popup.getByRole("checkbox", { name: /Liên hệ cơ quan chức năng/ }).check();
  await popup.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(popup.getByRole("button", { name: "Chuyển Admin", exact: true })).toBeEnabled();
  expect(state.writes[0].body.contactAuthoritiesIfUnresolved).toBe(true);
  await page.reload();
  await expect(popup.locator(".dispute-authority-note")).toContainText("Liên hệ cơ quan chức năng nếu không đạt thỏa thuận");
  await popup.getByRole("button", { name: "Chuyển Admin", exact: true }).click();
  const form = popup.getByRole("region", { name: "Bàn giao cho Admin" });
  await form.getByLabel("Lý do chuyển Admin").fill(reason);
  await expect(form.getByRole("button", { name: "Xác nhận chuyển Admin" })).toBeDisabled();
  await form.getByRole("checkbox", { name: /Đã trao đổi phương án/ }).check();
  await form.getByRole("button", { name: "Xác nhận chuyển Admin" }).click();
  await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  expect(state.writes.map(write => write.path)).toEqual(["/api/disputes/77/resolve", "/api/disputes/77/escalate"]);
  expect(state.errors).toEqual([]);
});

test("case PDF downloads from the fixed footer and a failed download can be retried", async ({ page }) => {
  const state = await setup(page, "Customer");
  let requests = 0;
  await page.route("**/api/disputes/77/pdf", route => {
    requests++;
    return requests === 1
      ? route.fulfill({ status: 500, json: { status: false, message: "Không thể xuất PDF" } })
      : route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7\nMock download\n%%EOF" });
  });
  const button = page.getByRole("button", { name: "Tải PDF hồ sơ", exact: true });
  await expect(button).toBeInViewport();
  await button.click();
  await expect(button).toBeEnabled();
  const completed = page.waitForEvent("download");
  await button.click();
  const download = await completed;
  expect(download.suggestedFilename()).toBe("MoveVN-tranh-chap-77.pdf");
  expect(await download.failure()).toBeNull();
  expect(requests).toBe(2);
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("Admin reception failure keeps decision allocation evidence and closure locked until success", async ({ page }) => {
  const state = await setup(page, "Admin", { detail: { status: "Investigating", adminManaged: true,
    compensationDirection: "CustomerPaysOwner", compensationTotalAmount: 1000000,
    customerResponsibilityPercent: 70, ownerResponsibilityPercent: 30 } });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  const reception = popup.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true });
  const plan = popup.getByRole("button", { name: "Lập phương án", exact: true });
  const evidence = popup.getByRole("button", { name: "Yêu cầu bằng chứng", exact: true });
  const close = popup.getByRole("button", { name: "Đóng hồ sơ", exact: true });
  await expect(reception).toBeVisible();
  for (const field of [plan, evidence, close]) await expect(field).toHaveCount(0);
  expect(state.writes).toEqual([]);
  state.failNext = "/investigate";
  await reception.click();
  await expect(popup.getByRole("alert").first()).toContainText("Hồ sơ vừa được cập nhật");
  for (const field of [plan, evidence, close]) await expect(field).toHaveCount(0);
  await reception.click();
  for (const field of [plan, evidence, close]) await expect(field).toBeEnabled();
  await plan.click();
  await expect(popup.getByLabel("Hướng bồi thường", { exact: true })).toBeEnabled();
  await evidence.click();
  await expect(popup.getByLabel("Bên cần bổ sung bằng chứng", { exact: true })).toBeEnabled();
  await expect(popup.getByLabel("Hướng bồi thường", { exact: true })).toHaveCount(0);
  await expect(reception).toHaveCount(0);
  await page.reload();
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toBeEnabled();
  expect(state.writes.map(write => write.path)).toEqual(["/api/disputes/77/investigate", "/api/disputes/77/investigate"]);
});

test("Admin reception retains a pending evidence request and another Admin receipt does not unlock this Admin", async ({ page }) => {
  const state = await setup(page, "Admin", { detail: { status: "NeedMoreEvidence", adminManaged: true,
    evidenceRequestedFrom: "Both", evidenceRequestedAt: time, evidenceRequestMessage: "Gửi ảnh gốc của hai bên.",
    auditLogs: [{ id: 1, actorId: 2, actorName: "Admin khác", actorRole: "Admin", action: "DisputeInvestigating", oldValue: "Investigating", newValue: "Investigating", createdAt: time }] } });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await popup.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true }).click();
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toBeEnabled();
  expect(state.detail.status).toBe("NeedMoreEvidence");
  expect(state.detail.evidenceRequestedAt).toBe(time);
  await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toContainText("Gửi ảnh gốc của hai bên.");
});

test("centered popup compares matching photo angles and opens the real contract above the dispute", async ({ page }, info) => {
  const image = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#d3ddd6"/><rect x="110" y="140" width="420" height="150" rx="40" fill="#49745b"/><circle cx="200" cy="290" r="35" fill="#33443a"/><circle cx="440" cy="290" r="35" fill="#33443a"/></svg>');
  const reports = (["CheckIn", "CheckOut"] as const).map((type, index) => ({ id: 61 + index, bookingId: 88, type, version: 1, createdByUserId: 8,
    odometerKm: 12000 + index * 135, fuelLevel: index ? "50%" : "100%", damageNoted: index === 1, damageDescription: index ? "Vết xước ở cửa trước bên phải." : "",
    isCustomerConfirmed: true, createdAt: time, images: ["Front", "Rear", "Left", "Right", "FrontLeft", "FrontRight", "RearLeft", "RearRight", "Dashboard", "Interior", "Damage", "Other"].map((photoCategory, i) => ({ id: index * 20 + i, bookingId: 88, inspectionId: 61 + index,
      imageUrl: image, imageType: type, photoCategory, uploadedBy: 8, createdAt: time })) }));
  const state = await setup(page, "Staff", { detail: { inspectionReports: reports } });
  state.contracts.push({ id: 17, bookingId: 88, contractNumber: "HD-BK-0088", version: "1.0", status: "Completed", ownerId: 8, customerId: 40,
    ownerSignStatus: "Signed", customerSignStatus: "Signed", signMethod: "OTP", createdAt: time, updatedAt: time });
  await page.reload();
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await expect(popup.getByText("HD-BK-0088", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("dispute-record-overview.png") });
  const box = await popup.boundingBox(), viewport = page.viewportSize()!;
  expect(Math.abs(box!.x + box!.width / 2 - viewport.width / 2)).toBeLessThan(2);
  expect(box!.height).toBeLessThan(viewport.height);
  expect(await popup.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  const comparison = popup.getByRole("region", { name: "Đối chiếu ảnh nhận và trả xe" });
  await expect(comparison).toBeVisible();
  const angles = comparison.getByRole("button", { name: "Chọn góc chụp" });
  await expect(angles).toHaveText("Phía trước");
  await angles.click();
  await expect(comparison.getByRole("option")).toHaveCount(12);
  await page.screenshot({ path: info.outputPath("dispute-angle-options.png") });
  await page.keyboard.press("End");
  await expect(comparison.getByRole("option", { name: "Góc bổ sung" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(angles).toBeFocused();
  await angles.click();
  await comparison.getByRole("option", { name: "Bên phải" }).click();
  await expect(angles).toHaveText("Bên phải");
  await expect(comparison.getByRole("img", { name: /Bên phải/ })).toHaveCount(2);
  await expect(popup.locator(".inspection-comparison-side img")).toHaveCount(2);
  await popup.locator(".inspection-comparison").scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("dispute-photo-comparison.png") });
  await popup.getByRole("button", { name: "Xem hợp đồng", exact: true }).click();
  const contract = page.getByRole("dialog", { name: "Hợp đồng HD-BK-0088 · v1.0", exact: true });
  await expect(contract).toBeVisible();
  await expect(contract.getByRole("heading", { name: "HỢP ĐỒNG THUÊ XE", exact: true })).toBeVisible();
  if (viewport.width < 640) {
    const logoBox = await contract.getByRole("img", { name: "MoveVN", exact: true }).boundingBox();
    const titleBox = await contract.getByRole("heading", { name: "HỢP ĐỒNG THUÊ XE", exact: true }).boundingBox();
    expect(logoBox!.y + logoBox!.height).toBeLessThan(titleBox!.y);
  }
  await page.screenshot({ path: info.outputPath("dispute-contract-viewer.png") });
  await expect(contract.getByRole("button", { name: "Tải PDF", exact: true })).toBeVisible();
  await expect(contract.getByRole("button", { name: /Ký/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(contract).toHaveCount(0);
  await expect(popup).toBeVisible();
  expect(state.errors).toEqual([]);
});

test("one compensation selector controls shared responsibility and survives reopening", async ({ page }, info) => {
  const state = await setup(page);
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  const mode = popup.getByRole("button", { name: "Hướng bồi thường", exact: true });
  const customer = popup.getByLabel("Khách thuê chịu (%)", { exact: true });
  const owner = popup.getByLabel("Chủ xe chịu (%)", { exact: true });
  await mode.click();
  await popup.getByRole("option", { name: /^Chủ xe chịu toàn bộ/ }).click();
  await expect(customer).toHaveValue("0");
  await expect(owner).toHaveValue("100");
  await mode.click();
  await popup.getByRole("option", { name: /^Hai bên cùng chịu/ }).click();
  await expect(customer).toHaveValue("50");
  await expect(owner).toHaveValue("50");
  await customer.fill("60");
  await expect(popup.getByRole("button", { name: "Hướng thanh toán giữa hai bên", exact: true })).toHaveCount(0);
  await expect(popup.getByRole("region", { name: "Phân chia mức đền bù", exact: true }).locator('[aria-haspopup="listbox"]')).toHaveCount(1);
  await expect(customer).toHaveValue("60");
  await expect(owner).toHaveValue("40");
  await popup.getByLabel("Số tiền bồi thường tham khảo", { exact: true }).fill("1000000");
  await expect(popup.getByText("Khách thuê thanh toán cho chủ xe: 600.000đ", { exact: true })).toBeVisible();
  await mode.click();
  await popup.getByRole("option", { name: /^Hai bên cùng chịu/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("shared-responsibility-dropdown.png") });
  await popup.getByRole("option", { name: /^Hai bên cùng chịu/ }).click();
  await expect(customer).toHaveValue("60");
  await expect(owner).toHaveValue("40");
  await mode.click();
  await page.keyboard.press("Escape");
  await expect(mode).toHaveAttribute("aria-expanded", "false");
  await expect(popup).toBeVisible();
  await popup.getByLabel("Nội dung kết quả xử lý").fill("Hai bên cùng chịu chi phí: khách thuê 60%, chủ xe 40%.");
  await popup.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes[0].body).toMatchObject({ compensationDirection: "CustomerPaysOwner", compensationTotalAmount: 1000000, compensationAmount: 600000, customerResponsibilityPercent: 60, ownerResponsibilityPercent: 40 });
  await page.reload();
  await expect(popup.getByText("Hai bên cùng chịu", { exact: true })).toBeVisible();
  await expect(popup.getByText("Khách bồi thường cho chủ xe", { exact: true })).toBeVisible();
  await expect(popup.getByText("Khách thuê chịu 60%", { exact: true })).toBeVisible();
  await expect(popup.getByText("Chủ xe chịu 40%", { exact: true })).toBeVisible();
  expect(state.errors).toEqual([]);
});

test("compensation split auto-balances both percentages, persists and is visible to the customer", async ({ page }, info) => {
  const state = await setup(page);
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await popup.getByLabel("Nội dung kết quả xử lý").fill("Đã đối chiếu ảnh. Khách thuê chịu 70%, chủ xe chịu 30% chi phí sửa chữa.");
  await popup.getByRole("button", { name: "Hướng bồi thường", exact: true }).click();
  await popup.getByRole("option", { name: /^Hai bên cùng chịu/ }).click();
  await expect(popup.getByLabel("Khách thuê chịu (%)", { exact: true })).toHaveValue("50");
  await expect(popup.getByLabel("Chủ xe chịu (%)", { exact: true })).toHaveValue("50");
  await popup.getByLabel("Số tiền bồi thường tham khảo", { exact: true }).fill("1000001");
  await popup.getByLabel("Khách thuê chịu (%)", { exact: true }).fill("70");
  await expect(popup.getByLabel("Chủ xe chịu (%)", { exact: true })).toHaveValue("30");
  await expect(popup.getByText("Khách thuê thanh toán cho chủ xe: 700.001đ", { exact: true })).toBeVisible();
  await popup.getByLabel("Chủ xe chịu (%)", { exact: true }).fill("25");
  await expect(popup.getByLabel("Khách thuê chịu (%)", { exact: true })).toHaveValue("75");
  await popup.getByLabel("Khách thuê chịu (%)", { exact: true }).fill("101");
  await popup.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect(popup.getByText(/Tỷ lệ mỗi bên phải từ 0 đến 100%/)).toBeVisible();
  expect(state.writes).toEqual([]);
  await popup.getByLabel("Khách thuê chịu (%)", { exact: true }).fill("70");
  await popup.getByRole("region", { name: "Phân chia mức đền bù", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("dispute-compensation-split.png") });
  await popup.getByRole("button", { name: "Ghi nhận kết quả xử lý", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  expect(state.writes[0].body).toMatchObject({ compensationAmount: 700001, compensationTotalAmount: 1000001, customerResponsibilityPercent: 70, ownerResponsibilityPercent: 30 });
  await switchRole(page, "Customer", state);
  await expect(popup.getByText("Khách thuê chịu 70%", { exact: true })).toBeVisible();
  await expect(popup.getByText("Chủ xe chịu 30%", { exact: true })).toBeVisible();
  await expect(popup.locator(".dispute-allocation-shares").getByText("700.001đ", { exact: true })).toBeVisible();
  await expect(popup.getByText("300.000đ", { exact: true })).toBeVisible();
  expect(state.errors).toEqual([]);
});

for (const role of ["Customer", "Owner"] as const) test(`${role}: booking options include vehicle and rental times and show the selected booking facts`, async ({ page }, info) => {
  const state = await setup(page, role, { open: false });
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "Tạo tranh chấp mới", exact: true });
  const bookingSelect = popup.getByRole("button", { name: "Mã booking", exact: true });
  await expect(bookingSelect).toBeEnabled();
  await bookingSelect.click();
  const option = popup.getByRole("option", { name: /BK-0088/ });
  await expect(option).toContainText("Honda City 2025");
  await expect(option).toContainText("09:30");
  await option.click();
  await expect(popup.locator(".dispute-booking-facts").getByText("Honda City 2025", { exact: true })).toBeVisible();
  await expect(popup).toContainText("Ngày, giờ nhận xe");
  await expect(popup).toContainText("Thời điểm đặt đơn");
  await expect(popup).toContainText("12 Nguyễn Văn Linh, Đà Nẵng");
  expect(await popup.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("dispute-booking-picker.png") });
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("booking search stays bounded for long histories and changing ordinary issue types reuses loaded bookings", async ({ page }, info) => {
  const state = await setup(page, "Customer", { open: false, extraBookings: 125 });
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "Tạo tranh chấp mới", exact: true });
  const picker = popup.getByRole("button", { name: "Mã booking", exact: true });
  await expect(picker).toBeEnabled();
  await picker.click();
  const results = popup.getByRole("listbox");
  const search = popup.getByRole("combobox", { name: "Tìm mã booking, tên xe hoặc biển số" });
  await expect(results.getByRole("option")).toHaveCount(40);
  await expect(popup.getByRole("button", { name: "Xem thêm booking" })).toBeVisible();
  await search.fill("khong co booking");
  await expect(popup.getByRole("status")).toHaveText("Không tìm thấy booking phù hợp.");
  await search.fill("xe may da nang 124");
  await expect(results.getByRole("option")).toHaveCount(1);
  await expect(results.getByRole("option")).toContainText("BK-1124");
  await search.press("Enter");
  await expect(picker).toContainText("BK-1124");
  const reads = state.bookingQueries.length;
  await popup.getByLabel("Loại vấn đề", { exact: true }).selectOption("Damage");
  await popup.getByLabel("Mô tả sự việc").fill("Cần đối chiếu tình trạng xe lúc bàn giao.");
  await expect(popup.getByRole("button", { name: "Gửi tranh chấp", exact: true })).toBeInViewport();
  await picker.click();
  await expect(search).toBeFocused();
  await page.screenshot({ path: info.outputPath("searchable-dispute-bookings.png") });
  await page.keyboard.press("Escape");
  await expect(picker).toHaveAttribute("aria-expanded", "false");
  await expect(popup).toBeVisible();
  await page.screenshot({ path: info.outputPath("compact-dispute-create.png") });
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: true }).click();
  await expect(picker).toBeEnabled();
  expect(state.bookingQueries).toHaveLength(reads);
  expect(state.errors).toEqual([]);
});

test("traffic fine adds in-progress bookings without fetching completed history again", async ({ page }) => {
  const state = await setup(page, "Owner", { open: false });
  await page.route("**/api/bookings/owner?**", route => {
    if (new URL(route.request().url()).searchParams.get("status") !== "InProgress") return route.fallback();
    state.bookingQueries.push({ status: "InProgress" });
    return route.fulfill({ json: { status: true, data: { items: [{ ...state.booking, id: 99, bookingCode: "BK-ACTIVE", status: "InProgress" }], totalCount: 1 } } });
  });
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "Tạo tranh chấp mới", exact: true });
  const picker = popup.getByRole("button", { name: "Mã booking", exact: true });
  await expect(picker).toBeEnabled();
  await popup.getByLabel("Loại vấn đề", { exact: true }).selectOption("TrafficFine");
  await expect(picker).toBeEnabled();
  await picker.click();
  await popup.getByRole("option", { name: /BK-ACTIVE/ }).click();
  await expect(picker).toContainText("BK-ACTIVE");
  await popup.getByLabel("Loại vấn đề", { exact: true }).selectOption("Other");
  await popup.getByLabel("Mô tả sự việc").fill("Đối chiếu chuyến thuê.");
  await expect(picker).toBeEnabled();
  await expect(popup.getByRole("button", { name: "Gửi tranh chấp", exact: true })).toBeDisabled();
  await picker.click();
  await expect(popup.getByRole("option", { name: /BK-ACTIVE/ })).toHaveCount(0);
  await popup.getByRole("option", { name: /BK-0088/ }).click();
  await expect(popup.getByRole("button", { name: "Gửi tranh chấp", exact: true })).toBeEnabled();
  expect(state.bookingQueries.map(query => query.status).sort()).toEqual(["Completed", "InProgress", "Returned", "Returning"]);
  expect(state.errors).toEqual([]);
});

test("contract loading failure has an explicit retry and does not claim the booking has no contract", async ({ page }) => {
  const state = await setup(page);
  state.contracts.push({ id: 17, bookingId: 88, contractNumber: "HD-BK-0088", version: "1.0", status: "Completed", ownerId: 8, customerId: 40,
    ownerSignStatus: "Signed", customerSignStatus: "Signed", signMethod: "OTP", createdAt: time, updatedAt: time });
  await page.route("**/api/contracts/by-booking/88", route => route.fulfill({ status: 503, json: { status: false } }), { times: 1 });
  await page.reload();
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await expect(popup.getByText("Chưa tải được hợp đồng. Vui lòng thử lại.", { exact: true })).toBeVisible();
  await popup.getByRole("button", { name: "Tải lại hợp đồng", exact: true }).click();
  await expect(popup.getByText("HD-BK-0088", { exact: true })).toBeVisible();
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("legacy unassigned investigation requires staff reception before editing", async ({ page }) => {
  const state = await setup(page, "Staff", { detail: { assignedStaffId: null, assignedStaffName: null, status: "Investigating" } });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await popup.getByRole("button", { name: "Tiếp nhận xử lý", exact: true }).click();
  await popup.getByRole("button", { name: "Lập phương án", exact: true }).click();
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toBeEnabled();
  expect(state.writes.map(write => write.path)).toEqual(["/api/disputes/77/investigate"]);
});

test("case navigation reaches evidence and handling while header stays visible on narrow screens", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const state = await setup(page, "Admin", { detail: { status: "Open", assignedStaffId: null,
    customerName: "Nguyễn Thị Minh Anh", ownerName: "Công ty dịch vụ vận tải Hoàng Nam" } });
  if (info.project.name.includes("mobile")) await page.setViewportSize({ width: 320, height: 740 });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp", exact: true });
  const navigation = popup.getByRole("navigation", { name: "Đi tới phần tranh chấp" });
  await navigation.getByRole("button", { name: "Ảnh nhận / trả xe" }).click();
  await expect(navigation.getByRole("button", { name: "Ảnh nhận / trả xe" })).toHaveAttribute("aria-current", "location");
  await expect(popup.getByRole("heading", { name: "Biên bản check-in / check-out", exact: true })).toBeInViewport();
  await navigation.getByRole("button", { name: "Xử lý & phản hồi" }).click();
  await expect(popup.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)", exact: true })).toBeInViewport();
  await expect(popup.getByLabel("Nội dung kết quả xử lý")).toHaveCount(0);
  await expect(popup.getByRole("button", { name: "Đóng chi tiết", exact: true })).toBeInViewport();
  expect(await popup.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  expect(await popup.locator(".dispute-detail-scroll").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("dispute-narrow-handling.png") });
  await navigation.getByRole("button", { name: "Hồ sơ & hợp đồng" }).click();
  state.detail.evidenceUrls = "https://evidence.example.invalid/dispute-photo.svg";
  await page.route("https://evidence.example.invalid/dispute-photo.svg", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#d3ddd6"/></svg>' }));
  await popup.getByRole("button", { name: "Làm mới trạng thái hồ sơ", exact: true }).click();
  await popup.getByRole("button", { name: /Bằng chứng ban đầu/ }).click();
  await popup.getByRole("button", { name: "Phóng to ảnh bằng chứng", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(popup).toBeVisible();
  expect(state.writes).toEqual([]);
  expect(state.errors).toEqual([]);
});

test("Admin proposal feedback returns to review and closing requires a shared reason and confirmation", async ({ page }, info) => {
  const state = await setup(page, "Customer", { detail: { ...recordedProposal, adminManaged: true } });
  const popup = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(popup.getByLabel("Lý do chưa đồng ý")).toHaveCount(0);
  await popup.getByRole("button", { name: "Không đồng ý", exact: true }).click();
  const send = popup.getByRole("button", { name: "Đề nghị xem xét lại", exact: true });
  await expect(send).toBeDisabled();
  await popup.getByLabel("Lý do chưa đồng ý").fill(reason);
  await send.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("participant-feedback.png") });
  await send.click();
  await expect(popup.locator('[aria-current="step"]')).toContainText("Xác minh");
  expect(state.writes[0].body.requestAdminReview).toBe(true);
  await switchRole(page, "Admin", state);
  await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(reason);
  await popup.getByRole("button", { name: "Tiếp nhận hồ sơ (Admin)" }).click();
  await popup.getByRole("button", { name: "Đóng hồ sơ", exact: true }).click();
  const submit = popup.locator(".dispute-danger fieldset button");
  const note = "Hai bên chưa thống nhất sau khi đối chiếu.";
  await popup.getByLabel("Lý do Admin đóng hồ sơ").fill(note);
  await expect(submit).toBeDisabled();
  await popup.getByRole("checkbox", { name: /Tôi xác nhận kết thúc/ }).check();
  await submit.click();
  await expect(popup.locator('[aria-current="step"]')).toContainText("Hoàn tất");
  await switchRole(page, "Owner", state);
  await expect(popup.getByRole("region", { name: "Tiến trình xử lý" })).toContainText(note);
  expect(state.writes.map(item => item.path.split("/").at(-1))).toEqual(["escalate", "investigate", "admin-close"]);
  expect(state.errors).toEqual([]);
});

test("owner refund points each party to the correct confirmation and closes only after both", async ({ page }) => {
  const state = await setup(page, "Owner", { detail: { ...recordedProposal, status: "AwaitingExternalSettlement",
    compensationDirection: "OwnerRefundsCustomer", externalSettlementAmount: 250000, customerAccepted: true, ownerAccepted: true } });
  const progress = page.getByRole("region", { name: "Tiến trình xử lý" });
  await expect(progress).toContainText("Bạn cần thanh toán trực tiếp 250.000đ");
  await progress.getByRole("button", { name: "Xem thông tin thanh toán" }).click();
  const pay = page.getByRole("button", { name: "Xác nhận đã thanh toán", exact: true });
  await expect(pay).toBeInViewport();
  await pay.click();
  await expect(pay).toHaveCount(0);
  await expect(progress.locator('[aria-current="step"]')).toContainText("Thanh toán");
  await switchRole(page, "Customer", state);
  await expect(progress).toContainText("Bạn cần nhận 250.000đ");
  await page.getByRole("button", { name: "Xác nhận đã nhận tiền", exact: true }).click();
  await expect(progress.locator('[aria-current="step"]')).toContainText("Hoàn tất");
  expect(state.writes).toHaveLength(2);
});

test("accepted Admin proposal cannot be disputed again and closes without payment", async ({ page }) => {
  const state = await setup(page, "Owner", { detail: { ...recordedProposal, adminManaged: true, ownerAccepted: true } });
  const actions = page.getByRole("region", { name: "Phản hồi phương án xử lý" });
  await expect(actions).toContainText("Bạn đã đồng ý");
  await expect(actions.getByRole("button")).toHaveCount(0);
  await switchRole(page, "Customer", state);
  await actions.getByRole("button", { name: "Không đồng ý", exact: true }).click();
  await actions.getByRole("button", { name: "Quay lại" }).click();
  await actions.getByRole("button", { name: "Chấp nhận kết quả xử lý" }).click();
  await expect(page.locator('.dispute-stages [aria-current="step"]')).toContainText("Hoàn tất");
  await expect(page.locator(".dispute-stages")).not.toContainText("Thanh toán");
  expect(state.writes).toHaveLength(1);
});

test("staff can switch between evidence and proposal drafts without submitting", async ({ page }) => {
  const state = await setup(page);
  const plan = page.getByRole("button", { name: "Lập phương án", exact: true });
  const evidence = page.getByRole("button", { name: "Yêu cầu bằng chứng", exact: true });
  const proposal = page.getByLabel("Nội dung kết quả xử lý");
  const request = page.getByRole("textbox", { name: "Yêu cầu bổ sung bằng chứng", exact: true });
  await plan.click();
  await proposal.fill("Đối chiếu theo biên bản");
  await evidence.click();
  await request.fill("Bổ sung ảnh phía trước xe");
  await expect(proposal).toHaveCount(0);
  await plan.click();
  await expect(proposal).toHaveValue("Đối chiếu theo biên bản");
  await evidence.click();
  await expect(request).toHaveValue("Bổ sung ảnh phía trước xe");
  expect(state.writes).toEqual([]);
});

for (const role of ["Customer", "Owner"] as const) test(`${role}: participant layout prioritizes the decision and reveals documents on demand`, async ({ page }, info) => {
  await setup(page, role, { detail: { ...recordedProposal, externalSettlementAmount: 250000, compensationDirection: "CustomerPaysOwner" } });
  const dialog = page.getByRole("dialog", { name: "Chi tiết tranh chấp" });
  await expect(dialog).toHaveAttribute("data-layout", "participant");
  await expect(dialog.getByText(role === "Customer" ? "Số tiền bạn sẽ trả nếu đồng ý" : "Số tiền bạn sẽ nhận nếu đồng ý")).toBeVisible();
  const records = dialog.locator(".dispute-records");
  await expect(records).toHaveJSProperty("open", false);
  await page.screenshot({ path: info.outputPath("participant-overview.png") });
  await dialog.getByRole("button", { name: "Ảnh nhận / trả xe", exact: true }).click();
  await expect(records).toHaveJSProperty("open", true);
  await expect(dialog.locator('[data-dispute-section="inspections"]')).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Lập phương án" })).toHaveCount(0);
});

for (const role of ["Customer", "Owner"] as const) test(`${role}: 48-hour window closes every ordinary dispute and keeps traffic fines available`, async ({ page }) => {
  const state = await setup(page, role, { open: false });
  Object.assign(state.booking, { completedAt: "2026-12-03T11:00:00Z", returnedAt: "2026-12-03T09:00:00Z" });
  await page.clock.setFixedTime(new Date("2026-12-05T11:00:00Z"));
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: true }).click();
  const popup = page.getByRole("dialog", { name: "Tạo tranh chấp mới" });
  await popup.getByRole("button", { name: "Mã booking", exact: true }).click();
  await popup.getByRole("option", { name: /BK-0088/ }).click();
  const type = popup.getByLabel("Loại vấn đề", { exact: true });
  await type.selectOption("Damage");
  const description = popup.getByLabel("Mô tả sự việc");
  await description.fill("Cần đối chiếu ảnh trả xe.");
  const send = popup.getByRole("button", { name: "Gửi tranh chấp", exact: true });
  await expect(send).toBeEnabled();
  if (role === "Owner") {
    await send.click();
    await expect(page.getByRole("dialog", { name: "Trước khi tạo tranh chấp" })).toBeVisible();
  }
  await page.clock.setFixedTime(new Date("2026-12-05T11:00:00.001Z"));
  if (role === "Owner") await page.getByRole("button", { name: "Tiếp tục tạo", exact: true }).click();
  else await send.click();
  await expect(popup.getByRole("alert")).toContainText("48 giờ");
  await expect(send).toBeDisabled();
  for (const ordinary of ["Accident", "Payment", "LateReturn", "Other", "Damage"]) {
    await type.selectOption(ordinary);
    await expect(description).toHaveValue("Cần đối chiếu ảnh trả xe.");
    await expect(popup.getByRole("alert")).toContainText("48 giờ");
    await expect(send).toBeDisabled();
  }
  await type.selectOption("TrafficFine");
  await expect(popup.getByRole("alert")).toHaveCount(0);
  await expect(send).toBeEnabled();
  await type.selectOption("Other");
  await expect(send).toBeDisabled();
  expect(state.errors).toEqual([]);
});

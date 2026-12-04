import { test, expect, type Page } from "@playwright/test";
import { makeVietQRContent } from "../../src/lib/vietqr";

const png = { name: "bien-lai.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=", "base64") };
async function setup(page: Page, role: "Customer" | "Owner" | "Staff" | "Admin", status = "AwaitingCustomerResponse", mode = "CustomerPaysAuthority", legacy = false) {
  const id = role === "Customer" ? 40 : role === "Owner" ? 8 : 9;
  await page.addInitScript(({ role, id }) => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "traffic-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: id, fullName: "Người dùng kiểm thử", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true },
  })), { role, id });
  const fine = { id: 5, version: 3, status, paymentMode: mode, noticeNumber: "BB-001", issuingAuthority: "Đơn vị thông báo A", licensePlate: "43A1-12345",
    violationAt: "2026-09-15T03:00:00Z", dueAt: "2026-10-10T16:59:59Z", amount: 500000, rentalStartAt: "2026-09-14T03:00:00Z", rentalEndAt: "2026-09-16T03:00:00Z",
    hasConfirmedRentalTimes: true, matchesRentalPeriod: true, isOverdue: false, paymentProofs: [] as any[], verificationNote: "Đã đối chiếu thông báo và giờ bàn giao." };
  if (status === "PaymentProofSubmitted") fine.paymentProofs.push({ id: 10, amount: 500000, paidAt: "2026-10-05T03:00:00Z", transactionReference: "RECEIPT-001", status: "Pending", evidenceUrls: "https://image.example.invalid/receipt.png" });
  const detail: any = { id: 77, bookingId: 88, bookingCode: "BK-88", openedBy: 8, openedByName: "Chủ xe", customerId: 40, customerName: "Khách thuê", ownerId: 8, ownerName: "Chủ xe",
    status: "Investigating", reportType: "TrafficFine", description: "Phạt nguội trong thời gian thuê", adminManaged: false, customerAccepted: false, ownerAccepted: false,
    compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", platformSettledAmount: 0, externalSettlementAmount: 0,
    createdAt: "2026-10-01T03:00:00Z", updatedAt: "2026-10-01T03:00:00Z", auditLogs: [], inspectionReports: [], evidenceSubmissions: [], trafficFine: legacy ? null : fine };
  const writes: { path: string; body: any }[] = [];
  const queries: Record<string, string>[] = [];
  await page.route("**/api/**", async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    let data: any = [];
    if (req.method() !== "GET") {
      const body = req.headers()["content-type"]?.includes("json") ? req.postDataJSON() : null;
      writes.push({ path, body });
      if (path.endsWith("evidence-images")) data = { urls: ["https://image.example.invalid/upload.png"], tokens: ["signed-upload-token"] };
      else if (path === "/api/disputes") { detail.trafficFine = { ...fine, ...body.trafficFine, status: "Submitted", version: 1 }; data = detail; }
      else if (path.endsWith("/request-more-evidence")) { detail.status = "NeedMoreEvidence"; detail.evidenceRequestedFrom = body.requestedFrom; detail.evidenceRequestMessage = body.message; data = detail; }
      else if (path.endsWith("/escalate")) { detail.status = "Escalated"; detail.adminManaged = true; data = detail; }
      else {
        expect(body.expectedVersion).toBe(fine.version);
        fine.version++;
        if (path.endsWith("/respond")) fine.status = body.acceptResponsibility ? "AwaitingPayment" : "ResponsibilityDisputed";
        if (path.endsWith("/payment-proof")) { fine.status = "PaymentProofSubmitted"; fine.paymentProofs.push({ id: 10, ...body, status: "Pending" }); }
        if (path.endsWith("/confirm-owner-receipt")) fine.paymentProofs[0].ownerReceiptConfirmedAt = "2026-10-07T03:00:00Z";
        if (path.endsWith("/review-payment")) { fine.paymentProofs[0].status = body.accept ? "Approved" : "Rejected"; fine.paymentProofs[0].reviewNote = body.note; fine.status = body.accept ? "Resolved" : "AwaitingPayment"; if (body.accept) detail.status = "Resolved"; }
        if (path.endsWith("/verify")) fine.status = "AwaitingCustomerResponse";
        data = detail;
      }
    } else if (path === "/api/disputes/77") data = detail;
    else if (path === "/api/disputes/my" || path === "/api/disputes/staff") { queries.push(Object.fromEntries(url.searchParams.entries())); data = { items: [{ ...detail, trafficFineStatus: legacy ? null : fine.status, trafficFineAmount: 500000 }], totalCount: 1, page: 1, pageSize: 10, totalPages: 1 }; }
    else if (path.includes("bookings")) data = { items: url.searchParams.get("status") === "Completed" ? [{ id: 88, bookingCode: "BK-88", status: "Completed", startDate: "2026-09-14T03:00:00Z" }] : [], totalCount: url.searchParams.get("status") === "Completed" ? 1 : 0, page: 1, totalPages: 1 };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path === "/api/wallets/my-wallet") data = { id: 3, userId: id, balance: 5000, totalEarned: 5000, totalSpent: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto(`/${role.toLowerCase()}/disputes?disputeId=77`);
  return { writes, queries, fine, detail };
}

test("accepted reimbursement shows current owner bank and QR without recording payment", async ({ page }) => {
  const state = await setup(page, "Customer", "AwaitingPayment", "ReimburseOwner");
  state.detail.ownerPayment = {
    bankName: "Vietcombank", bankAccountNumber: "0123456789", bankAccountHolderName: "LE HOANG NAM",
    amount: 500000, transferContent: "MOVEVN TC 77 BK 88",
    qrCode: makeVietQRContent({ bankId: "970436", accountId: "0123456789", amount: 500000, description: "MOVEVN TC 77 BK 88" }),
  };
  await page.reload();
  const card = page.getByRole("region", { name: "Chuyển khoản cho chủ xe", exact: true });
  await expect(card.getByText("0123456789", { exact: true })).toBeVisible();
  await expect(card.getByText("LE HOANG NAM", { exact: true })).toBeVisible();
  await expect(card.getByText("MOVEVN TC 77 BK 88", { exact: true })).toBeVisible();
  await expect(card.getByRole("img", { name: "Mã QR chuyển khoản cho chủ xe" })).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("direct authority payment does not offer owner QR and missing bank has a contact fallback", async ({ page }) => {
  const state = await setup(page, "Customer", "AwaitingPayment");
  await expect(page.getByRole("region", { name: "Chuyển khoản cho chủ xe", exact: true })).toHaveCount(0);
  state.fine.paymentMode = "ReimburseOwner";
  await page.reload();
  await expect(page.getByText("Chủ xe chưa có đủ thông tin ngân hàng.", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "Mã QR chuyển khoản cho chủ xe" })).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("customer acceptance keeps payment outstanding; uploading receipt keeps case waiting for review", async ({ page }) => {
  const { writes } = await setup(page, "Customer");
  const panel = page.getByRole("region", { name: "Hồ sơ phạt nguội" });
  await panel.getByRole("button", { name: "Đồng ý trách nhiệm", exact: true }).click();
  await expect(panel.getByText("Chờ chứng từ thanh toán", { exact: true })).toBeVisible();
  await panel.getByLabel("Thời điểm thanh toán (giờ Việt Nam)").fill("2026-10-05T10:00");
  await panel.getByLabel("Mã biên lai / giao dịch").fill("RECEIPT-001");
  await panel.getByLabel("Ảnh chứng từ thanh toán", { exact: false }).setInputFiles(png);
  await panel.getByRole("button", { name: "Gửi chứng từ để xác minh" }).click();
  await expect(panel.getByText("Chờ xác minh chứng từ", { exact: true })).toBeVisible();
  expect(writes.filter(w => w.path.endsWith("/payment-proof"))[0].body).toMatchObject({ amount: 500000, expectedVersion: 4, paidAt: "2026-10-05T03:00:00.000Z", evidenceUploadTokens: ["signed-upload-token"] });
  expect(writes.some(w => /wallet|payment-link|accept-resolution|\/resolve$/.test(w.path))).toBeFalsy();
  await page.screenshot({ path: "test-results/traffic-fine-payment-review.png", fullPage: true });
});

test("staff reviews payment proof; admin cannot use generic force-close", async ({ page }) => {
  const { writes } = await setup(page, "Admin", "PaymentProofSubmitted");
  const panel = page.getByRole("region", { name: "Hồ sơ phạt nguội" });
  await expect(page.getByRole("button", { name: "Đóng hồ sơ", exact: true })).toHaveCount(0);
  await panel.getByLabel("Ghi chú / kết quả kiểm tra").fill("Đã đối chiếu biên lai với cơ quan nhận tiền.");
  await panel.getByRole("button", { name: "Duyệt chứng từ và hoàn tất hồ sơ" }).click();
  await expect(panel.getByText("Đã xác minh hoàn tất", { exact: true })).toBeVisible();
  expect(writes.at(-1)).toMatchObject({ path: "/api/disputes/77/traffic-fine/review-payment", body: { expectedVersion: 3, proofId: 10, accept: true } });
});

test("owner confirms actual reimbursement receipt; staff must wait for this confirmation", async ({ page }) => {
  const { writes } = await setup(page, "Owner", "PaymentProofSubmitted", "ReimburseOwner");
  const panel = page.getByRole("region", { name: "Hồ sơ phạt nguội" });
  await panel.getByRole("button", { name: "Tôi xác nhận đã nhận đủ 500.000đ" }).click();
  await expect(panel.getByText("Chủ xe xác nhận đã nhận tiền:", { exact: false })).toBeVisible();
  expect(writes.at(-1)?.path).toBe("/api/disputes/77/traffic-fine/confirm-owner-receipt");
});

test("staff cannot approve reimbursement before owner confirms", async ({ page }) => {
  await setup(page, "Staff", "PaymentProofSubmitted", "ReimburseOwner");
  const panel = page.getByRole("region", { name: "Hồ sơ phạt nguội" });
  await panel.getByLabel("Ghi chú / kết quả kiểm tra").fill("Đã đối chiếu biên lai.");
  await expect(panel.getByRole("button", { name: "Duyệt chứng từ và hoàn tất hồ sơ" })).toBeDisabled();
  await expect(panel.getByRole("button", { name: "Từ chối chứng từ, yêu cầu gửi lại" })).toBeEnabled();
});

test("staff can request additional evidence and hand disputed responsibility to admin", async ({ page }) => {
  const { writes } = await setup(page, "Staff", "ResponsibilityDisputed");
  const panel = page.getByRole("region", { name: "Hồ sơ phạt nguội" });
  await panel.getByLabel("Ghi chú / kết quả kiểm tra").fill("Cần ảnh bàn giao và thông báo gốc để đối chiếu thời gian.");
  await panel.getByLabel("Bên cần bổ sung bằng chứng").selectOption("Both");
  await panel.getByRole("button", { name: "Yêu cầu bổ sung bằng chứng", exact: true }).click();
  await expect.poll(() => writes.at(-1)).toMatchObject({ path: "/api/disputes/77/request-more-evidence", body: { requestedFrom: "Both", updatedAt: "2026-10-01T03:00:00Z" } });
  await panel.getByLabel("Ghi chú / kết quả kiểm tra").fill("Hai bên không thống nhất thời điểm bàn giao; đề nghị quản trị xem xét.");
  await panel.getByRole("button", { name: "Chuyển hồ sơ phạt nguội cho quản trị" }).click();
  await expect.poll(() => writes.at(-1)?.path).toBe("/api/disputes/77/escalate");
  await expect(panel.getByRole("button", { name: "Xác minh hồ sơ, yêu cầu khách phản hồi" })).toHaveCount(0);
});

test("legacy cases expose lack of payment evidence; list supports dedicated fine filters", async ({ page }) => {
  const { queries, writes } = await setup(page, "Admin", "AwaitingCustomerResponse", "CustomerPaysAuthority", true);
  await expect(page.getByRole("heading", { name: "Hồ sơ phạt nguội cũ" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đóng hồ sơ", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Chi ti?t tranh ch?p" })).toHaveCount(0);
  await page.getByLabel("Lọc loại vấn đề").selectOption("TrafficFine");
  await page.getByLabel("Lọc trạng thái phạt nguội").selectOption("AwaitingPayment");
  await expect.poll(() => queries.at(-1)).toMatchObject({ reportType: "TrafficFine", trafficFineStatus: "AwaitingPayment" });
  expect(writes).toEqual([]);
});

test("owner creates structured notice with separately signed prepaid receipt", async ({ page }) => {
  const { writes } = await setup(page, "Owner");
  await page.locator('button').filter({ has: page.locator('svg.lucide-x') }).first().click();
  await page.getByRole("button", { name: "Tạo tranh chấp", exact: false }).first().click();
  await page.getByLabel("Loại vấn đề", { exact: true }).selectOption("TrafficFine");
  await page.getByLabel("Mã booking").selectOption("88");
  await page.getByLabel("Số thông báo / biên bản").fill("BB-002");
  await page.getByLabel("Đơn vị thông báo").fill("Đơn vị A");
  await page.getByLabel("Biển số xe", { exact: true }).fill("43A1-12345");
  await page.getByLabel("Số tiền phạt (VND)").fill("500000");
  await page.getByLabel("Thời điểm vi phạm (giờ Việt Nam)").fill("2026-09-15T10:00");
  await page.getByLabel("Hạn xử lý theo thông báo").fill("2026-10-10");
  await page.getByLabel("Hình thức xử lý").selectOption("ReimburseOwner");
  await page.getByLabel("Thời điểm chủ xe đã nộp phạt (giờ Việt Nam)").fill("2026-10-05T10:00");
  await page.getByLabel("Biên lai chủ xe đã nộp đầy đủ tiền phạt", { exact: false }).setInputFiles(png);
  await page.getByLabel("Mô tả sự việc").fill("Thông báo liên quan chuyến thuê BK-88.");
  const modal = page.locator('form').filter({ has: page.getByLabel("Loại vấn đề", { exact: true }) });
  await modal.locator('input[type=file]').last().setInputFiles(png);
  await page.getByRole("button", { name: "Gửi tranh chấp", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục tạo", exact: true }).click();
  await expect.poll(() => writes.find(w => w.path === "/api/disputes")?.body.trafficFine).toMatchObject({ noticeNumber: "BB-002", paymentMode: "ReimburseOwner", amount: 500000,
    violationAt: "2026-09-15T03:00:00.000Z", dueAt: "2026-10-10T16:59:59.000Z", ownerPaymentEvidenceTokens: ["signed-upload-token"] });
});

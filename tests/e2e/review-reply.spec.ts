import { test, expect, type Page } from "@playwright/test";
import type { ReviewResponse } from "../../src/features/review/reviewService";

const time = "2026-10-23T03:00:00Z";
function review(id: number): ReviewResponse {
  return { id, bookingId: 77, reviewerId: id === 1 ? 20 : 10, revieweeId: id === 1 ? 10 : 20,
    reviewerName: id === 1 ? "Khách thuê thử nghiệm" : "Chủ xe thử nghiệm", reviewerAvatar: null, vehicleId: id === 1 ? 1 : null,
    rating: 4, cleanlinessScore: 4, accuracyScore: 4, supportScore: 4, comment: id === 1 ? "Xe sạch, giao xe đúng giờ." : "Khách giữ gìn xe tốt.", reviewType: id === 1 ? "Customer" : "Owner", createdAt: time, reply: null };
}

async function setup(page: Page, options: { role?: string | null; userId?: number; dark?: boolean; replied?: boolean; profileId?: number } = {}) {
  const role = options.role === undefined ? "Owner" : options.role;
  const userId = options.userId ?? (role === "Customer" ? 20 : 10);
  const profileId = options.profileId ?? 10;
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ role, userId, dark }) => {
    localStorage.setItem("theme", dark ? "dark" : "light");
    if (!role) { localStorage.removeItem("movevn_auth_session"); return; }
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-review-test", accessTokenExpiresAt: "2099-01-01T00:00:00Z", refreshToken: "" }, user: { userId, fullName: "Người thử nghiệm", email: "test@example.invalid", roles: [role], status: "Active", isEmailVerified: true } }));
  }, { role, userId, dark: options.dark ?? false });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const message = JSON.parse(part); if (message.protocol) ws.send("{}\x1e"); else if (message.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  const state = { reviews: [review(1), review(2)], requests: [] as { id: number; comment: string; version?: number }[], fail: false, conflict: false, hold: false, release: undefined as (() => void) | undefined };
  if (options.replied) state.reviews[0].reply = { id: 8, reviewId: 1, replierId: 10, replierName: "Chủ xe thử nghiệm", replierAvatar: null, comment: "Cảm ơn bạn đã tin tưởng MoveVN!", createdAt: time, updatedAt: time, version: 1 };
  await page.route("**/api/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    let status = 200; let data: unknown = []; let message = "OK";
    if (/^\/api\/reviews\/\d+\/reply$/.test(path)) {
      expect(request.method()).toBe("PUT");
      const id = Number(path.split("/")[3]); const body = request.postDataJSON(); state.requests.push({ id, ...body });
      if (state.hold) await new Promise<void>(resolve => { state.release = resolve; });
      if (state.fail || state.conflict) { status = state.conflict ? 409 : 503; message = state.conflict ? "Phản hồi đã thay đổi. Vui lòng tải lại trang trước khi chỉnh sửa." : "Tạm thời chưa gửi được phản hồi."; }
      else {
        const current = state.reviews.find(r => r.id === id)!;
        current.reply = { id: current.reply?.id ?? 8, reviewId: id, replierId: current.revieweeId, replierName: current.revieweeId === 10 ? "Chủ xe thử nghiệm" : "Khách thuê thử nghiệm", replierAvatar: null, comment: body.comment, createdAt: time, updatedAt: time, version: (current.reply?.version ?? 0) + 1 }; data = current;
      }
    } else if (path === "/api/reviews/booking/77") data = state.reviews;
    else if (path === "/api/reviews/vehicle/1") data = state.reviews.filter(r => r.vehicleId === 1);
    else if (path.endsWith("/has-reviewed")) data = true;
    else if (path === `/api/users/${profileId}/profile`) data = { userId: profileId, fullName: profileId === 10 ? "Chủ xe thử nghiệm" : "Khách thuê thử nghiệm", avatarUrl: null, createdAt: time, lastSeenAt: time, isOnline: false, isOwner: profileId === 10, isVerified: profileId === 10, averageRating: 4, completedTripsAsOwner: 1, completedTripsAsCustomer: 1, totalReviewsReceived: 1, totalVehicles: 0, vehicles: [], reviews: state.reviews.filter(r => r.revieweeId === profileId) };
    else if (path === "/api/bookings/77") data = { id: 77, bookingCode: "BK-REVIEW-77", customerId: 20, ownerId: 10, customerName: "Khách thuê thử nghiệm", ownerName: "Chủ xe thử nghiệm", vehicleId: 1, vehicleName: "Honda City", vehicleType: "Car", startDate: time, endDate: time, completedAt: time, status: "Completed", totalDays: 1, totalAmount: 500000, basePrice: 500000, platformFee: 50000, depositAmount: 100000, escrowStatus: "Released", escrowAmount: 0, outstandingSurchargeAmount: 0, pickupAddress: "Đà Nẵng", returnAddress: "Đà Nẵng", statusHistory: [], pricingDetails: [], surchargeTerms: [], riskFactors: [] };
    else if (path.includes("pending-top-up")) data = null;
    else if (path.endsWith("/availability")) data = { vehicleId: 1, busyPeriods: [] };
    else if (path === "/api/public/vehicles/1") data = { id: 1, ownerId: 10, ownerName: "Chủ xe thử nghiệm", vehicleType: "Car", brandName: "Honda", modelName: "City", licensePlate: "43A-12345", pricePerDay: 500000, securityDepositAmount: 0, depositPercent: 20, odometerKm: 1000, features: [], address: "Đà Nẵng", year: 2024, seats: 5, description: "Xe thử nghiệm", status: "Approved" };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("wallet")) data = { balance: 0 };
    await route.fulfill({ status, json: { status: status < 400, code: String(status), message, data } });
  });
  return { state, errors };
}

async function openProfile(page: Page, id = 10) {
  await page.goto(`/users/${id}`);
  if (id === 10) await page.getByRole("tab", { name: /Đánh giá nhận được/ }).click();
  await expect(page.getByRole("heading", { name: "Đánh giá nhận được" })).toBeVisible();
}

test("owner responds to customer review, edits the same response and sees it after reload", async ({ page }) => {
  const { state, errors } = await setup(page);
  await page.goto("/owner/bookings/77");
  await expect(page.getByRole("button", { name: "Phản hồi đánh giá", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("  Cảm ơn bạn, hẹn gặp lại!  ");
  await page.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
  await expect(page.getByText("Cảm ơn bạn, hẹn gặp lại!", { exact: true })).toBeVisible();
  expect(state.requests).toEqual([{ id: 1, comment: "Cảm ơn bạn, hẹn gặp lại!" }]);
  await page.getByRole("button", { name: "Chỉnh sửa phản hồi", exact: true }).click();
  await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Cảm ơn và chúc bạn thượng lộ bình an.");
  await page.getByRole("button", { name: "Lưu chỉnh sửa", exact: true }).click();
  await expect(page.getByText(/Đã chỉnh sửa/)).toBeVisible();
  expect(state.requests[1]).toEqual({ id: 1, comment: "Cảm ơn và chúc bạn thượng lộ bình an.", version: 1 });
  await page.reload();
  await expect(page.getByText("Cảm ơn và chúc bạn thượng lộ bình an.", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("customer responds only to the owner's review", async ({ page }) => {
  const { state, errors } = await setup(page, { role: "Customer" });
  await page.goto("/customer/bookings/77");
  const received = page.locator("#review-2"); const authored = page.locator("#review-1");
  await expect(authored.getByRole("button", { name: "Phản hồi đánh giá", exact: true })).toHaveCount(0);
  await received.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  await received.getByLabel("Nội dung phản hồi", { exact: true }).fill("Cảm ơn chủ xe!");
  await received.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
  await expect(received.getByText("Cảm ơn chủ xe!", { exact: true })).toBeVisible();
  expect(state.requests[0].id).toBe(2); expect(errors).toEqual([]);
});

for (const id of [10, 20]) test(`recipient responds from public profile ${id}`, async ({ page }) => {
  const { state, errors } = await setup(page, { profileId: id, userId: id, role: id === 10 ? "Owner" : "Customer" });
  await openProfile(page, id);
  await expect(page.getByLabel("Nội dung phản hồi", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Cảm ơn bạn đã đánh giá.");
  await page.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
  await expect(page.getByText("Cảm ơn bạn đã đánh giá.", { exact: true })).toBeVisible();
  expect(state.requests[0].id).toBe(id === 10 ? 1 : 2); expect(errors).toEqual([]);
});

for (const role of [null, "Owner", "Admin", "Staff"]) test(`public profile displays existing response without edit controls for visitor ${role}`, async ({ page }) => {
  const { state, errors } = await setup(page, { role, userId: role === "Owner" ? 99 : 10, replied: true });
  await openProfile(page);
  await expect(page.getByText("Cảm ơn bạn đã tin tưởng MoveVN!", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Phản hồi đánh giá|Chỉnh sửa phản hồi/, exact: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Nội dung phản hồi" })).toHaveCount(0);
  expect(state.requests).toHaveLength(0); expect(errors).toEqual([]);
});

test("validation, cancel, duplicate-submit protection and recoverable errors preserve the draft", async ({ page }) => {
  const { state, errors } = await setup(page);
  await openProfile(page);
  await page.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  const input = page.getByLabel("Nội dung phản hồi", { exact: true }); const send = page.getByRole("button", { name: "Gửi phản hồi", exact: true });
  await input.fill(" \n "); await expect(send).toBeDisabled();
  await expect(input).toHaveAttribute("maxlength", "1000");
  await input.fill("Bản nháp chưa gửi");
  await page.getByRole("button", { name: "Hủy", exact: true }).click(); expect(state.requests).toHaveLength(0);
  await page.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click(); await expect(input).toHaveValue("");
  state.fail = true;
  await input.fill("Giữ nguyên bản nháp khi mạng lỗi"); await send.click();
  await expect(page.getByRole("alert")).toContainText("Tạm thời chưa gửi được phản hồi.");
  await expect(input).toHaveValue("Giữ nguyên bản nháp khi mạng lỗi");
  state.fail = false; state.hold = true; await send.click();
  await expect(input).toBeDisabled(); await expect(send).toBeDisabled(); expect(state.requests).toHaveLength(2);
  await expect.poll(() => Boolean(state.release)).toBe(true); state.release!();
  await expect(page.getByText("Giữ nguyên bản nháp khi mạng lỗi", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("stale update keeps the original response and explains reload is needed", async ({ page }) => {
  const { state } = await setup(page, { replied: true }); state.conflict = true;
  await openProfile(page);
  await page.getByRole("button", { name: "Chỉnh sửa phản hồi", exact: true }).click();
  await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Bản chỉnh sửa từ tab cũ");
  await page.getByRole("button", { name: "Lưu chỉnh sửa", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Vui lòng tải lại trang");
  await expect(page.getByLabel("Nội dung phản hồi", { exact: true })).toHaveValue("Bản chỉnh sửa từ tab cũ");
  expect(state.requests[0].version).toBe(1);
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  await expect(page.getByText("Cảm ơn bạn đã tin tưởng MoveVN!", { exact: true })).toBeVisible();
});

test("vehicle page shows replies publicly and lets its owner respond", async ({ page }) => {
  const { state, errors } = await setup(page);
  await page.goto("/vehicle/1");
  await page.getByRole("button", { name: "Phản hồi đánh giá", exact: true }).click();
  await page.getByLabel("Nội dung phản hồi", { exact: true }).fill("Rất vui được phục vụ bạn.");
  await page.getByRole("button", { name: "Gửi phản hồi", exact: true }).click();
  await expect(page.getByText("Rất vui được phục vụ bạn.", { exact: true })).toBeVisible();
  expect(state.requests[0].id).toBe(1); expect(errors).toEqual([]);
});

test("dark profile response remains readable without horizontal overflow", async ({ page }, testInfo) => {
  const { errors } = await setup(page, { dark: true, replied: true });
  await openProfile(page);
  const panel = page.getByRole("region", { name: "Đánh giá nhận được", exact: true });
  await expect(panel.getByText("Cảm ơn bạn đã tin tưởng MoveVN!", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await panel.screenshot({ path: testInfo.outputPath("review-reply-dark.png") });
  expect(errors).toEqual([]);
});

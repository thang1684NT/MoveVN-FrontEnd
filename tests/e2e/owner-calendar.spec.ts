import { test, expect, type Page } from "@playwright/test";
import { eventsOnDay, periodFor, validDates, calendarDays, dateShift, type FleetCalendar, type CalendarVehicle } from "../../src/features/ownerCalendar/calendarModel";

test("calendar uses Vietnam days, exclusive midnight, leap months, and bounded intervals", () => {
  expect(periodFor("week", "2026-10-25")).toEqual({ fromDate: "2026-10-19", toDate: "2026-10-25" });
  expect(periodFor("month", "2024-02-29")).toEqual({ fromDate: "2024-02-01", toDate: "2024-02-29" });
  expect(calendarDays("2026-12-31", "2027-01-02")).toEqual(["2026-12-31", "2027-01-01", "2027-01-02"]);
  expect(validDates("2026-02-30", "2026-03-01")).toBe(false); expect(validDates("2026-01-01", "2026-04-01")).toBe(false);
  const event = { id: "a", kind: "Booking" as const, startAt: "2026-10-21T02:00:00Z", endAt: "2026-10-21T17:00:00Z", bookingId: 1, bookingCode: "BK-1", bookingStatus: "Approved", label: "BK-1", estimatedReturn: false };
  expect(eventsOnDay([event], "2026-10-21")).toHaveLength(1); expect(eventsOnDay([event], "2026-10-22")).toHaveLength(0);
});

async function setup(page: Page, role = "Owner", dark = false) {
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-calendar-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 10, fullName: "Chủ xe kiểm thử", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light");
  }, { role, dark });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const m = JSON.parse(part); if (m.protocol) ws.send("{}\x1e"); else if (m.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: m.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  const state = { fail: false, empty: false, queries: [] as string[], foreignCalls: [] as string[], response: null as FleetCalendar | null };
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url()); let status = 200; let data: unknown = { items: [], totalCount: 0, unreadCount: 0 };
    if (request.method() !== "GET" && !url.pathname.includes("negotiate")) state.foreignCalls.push(`${request.method()} ${url.pathname}`);
    if (url.pathname === "/api/owner/calendar") {
      state.queries.push(url.search); if (state.fail) status = 503;
      const from = url.searchParams.get("fromDate")!, to = url.searchParams.get("toDate")!, p = Number(url.searchParams.get("page") || 1);
      const first = from + "T02:00:00Z", until = dateShift(from, 1) + "T17:00:00Z";
      const base: CalendarVehicle = { vehicleId: 1 + (p - 1) * 10, name: "Honda City", licensePlate: `43A-${p}2345`, vehicleType: "Car", listingStatus: "Approved", nowState: "Available", activeBookingId: null, activeBookingCode: null, events: [
        { id: "before-1", kind: "Preparation", startAt: from + "T01:00:00Z", endAt: first, bookingId: 77, bookingCode: "BK-CALENDAR-77", bookingStatus: "Approved", label: "Chuẩn bị giao xe", estimatedReturn: false },
        { id: "booking-1", kind: "Booking", startAt: first, endAt: until, bookingId: 77, bookingCode: "BK-CALENDAR-77", bookingStatus: "Approved", label: "BK-CALENDAR-77", estimatedReturn: false },
        { id: "after-1", kind: "Preparation", startAt: until, endAt: dateShift(from, 1) + "T18:00:00Z", bookingId: 77, bookingCode: "BK-CALENDAR-77", bookingStatus: "Approved", label: "Dự kiến chuẩn bị sau chuyến", estimatedReturn: false },
      ] };
      const blocked: CalendarVehicle = { ...base, vehicleId: 2, licensePlate: "43A-BLOCK", nowState: "Blocked", events: [{ id: "blocked-1", kind: "Blocked", startAt: from + "T00:00:00+07:00", endAt: dateShift(from, 2) + "T00:00:00+07:00", bookingId: null, bookingCode: null, bookingStatus: null, label: "Xe dùng riêng", estimatedReturn: false }] };
      const late: CalendarVehicle = { ...base, vehicleId: 3, licensePlate: "43A-LATE", nowState: "Overdue", activeBookingId: 88, activeBookingCode: "BK-LATE-88", events: [] };
      const filter = url.searchParams.get("state");
      const items = state.empty ? [] : filter === "Blocked" ? [blocked] : filter === "Overdue" ? [late] : filter === "Available" ? [base] : [base, blocked, late];
      state.response = { fromDate: from, toDate: to, generatedAt: "2026-10-22T05:00:00Z", timeZone: "Asia/Ho_Chi_Minh", turnaroundMinutes: 60, summary: { vehicles: 23, available: 10, rented: 3, blocked: 2, overdue: 1, pickupsNext24Hours: 4, returnsNext24Hours: 3 }, vehicles: { items, totalCount: state.empty ? 0 : filter ? items.length : 23, page: p, pageSize: 10, totalPages: filter || state.empty ? 1 : 3 } };
      data = state.response;
    } else if (url.pathname.includes("wallet")) data = { balance: 0 };
    else if (url.pathname.endsWith("/navigation")) data = [];
    await route.fulfill({ status, json: { status: status < 400, message: status === 503 ? "Tạm thời không tải được lịch." : "OK", data } });
  });
  return { state, errors };
}

test("owner sees fleet week, current-state summary, event detail and booking links", async ({ page }, info) => {
  const { state, errors } = await setup(page); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await expect(page.getByRole("heading", { name: "Lịch đội xe", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Xe đang trống", exact: true })).toContainText("10"); await expect(page.getByRole("article", { name: "Xe quá giờ trả", exact: true })).toContainText("1");
  await expect(page.getByText("23 xe theo bộ lọc", { exact: false })).toBeVisible(); await expect(page.getByRole("link", { name: "BK-LATE-88", exact: true })).toHaveAttribute("href", "/owner/bookings/88");
  const day = state.response!.fromDate;
  await page.getByRole("button", { name: `43A-12345, ${day}, 2 mục lịch`, exact: true }).click();
  const detail = page.getByRole("region", { name: "Chi tiết ô lịch", exact: true }); await expect(detail).toContainText("Chuẩn bị giao xe"); await expect(detail).toContainText("09:00"); await expect(detail).toContainText("Giờ trả dự kiến");
  await expect(detail.getByRole("link", { name: "Mở booking BK-CALENDAR-77" }).first()).toHaveAttribute("href", "/owner/bookings/77");
  await expect(detail.getByRole("link", { name: "Xem xe và quản lý ngày chặn" })).toHaveAttribute("href", "/owner/vehicles/1");
  await page.getByRole("button", { name: "Đóng chi tiết lịch" }).click(); await expect(detail).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: info.outputPath("calendar-week.png"), fullPage: true }); expect(state.foreignCalls).toEqual([]); expect(errors).toEqual([]);
});

test("month view, period navigation and explicit date filters preserve bounds", async ({ page }, info) => {
  const { state, errors } = await setup(page, "Owner", true); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "Tháng", exact: true }).click();
  await expect.poll(() => state.response!.fromDate.slice(8)).toBe("01"); const previous = state.response!.fromDate;
  await page.getByRole("button", { name: "Kỳ sau", exact: true }).click(); await expect.poll(() => state.response!.fromDate).not.toBe(previous);
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-12-30"); await page.getByLabel("Đến ngày", { exact: true }).fill("2027-01-03"); await page.getByRole("button", { name: "Áp dụng", exact: true }).click(); await expect.poll(() => state.queries.at(-1)).toContain("fromDate=2026-12-30");
  await expect(page.getByRole("columnheader", { name: /30\/12/ })).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: info.outputPath("calendar-dark.png"), fullPage: true }); expect(errors).toEqual([]);
});

test("filters reset paging and summary remains independent of the current-state filter", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "3", exact: true }).click(); await expect.poll(() => state.queries.at(-1)).toContain("page=3");
  await page.getByLabel("Tìm xe", { exact: true }).fill("City"); await page.getByLabel("Loại xe", { exact: true }).selectOption("Car"); await page.getByRole("button", { name: "Áp dụng", exact: true }).click(); await expect.poll(() => state.queries.at(-1)).toContain("page=1"); await expect.poll(() => state.queries.at(-1)).toContain("keyword=City");
  await page.getByLabel("Hiện trạng xe", { exact: true }).selectOption("Blocked"); await expect.poll(() => state.queries.at(-1)).toContain("state=Blocked"); await expect(page.getByRole("article", { name: "Xe đang trống", exact: true })).toContainText("10"); await expect(page.getByRole("rowheader")).toContainText(["43A-BLOCK"]);
});

test("invalid dates prevent requests; API failures do not claim an empty fleet", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await expect(page.getByRole("table")).toBeVisible(); const count = state.queries.length;
  await page.getByLabel("Từ ngày", { exact: true }).fill("2026-01-01"); await page.getByLabel("Đến ngày", { exact: true }).fill("2026-04-01"); await page.getByRole("button", { name: "Áp dụng", exact: true }).click(); await expect(page.getByRole("alert")).toContainText("tối đa 62 ngày"); expect(state.queries.length).toBe(count);
  state.fail = true; await page.getByRole("button", { name: "Làm mới", exact: true }).click(); await expect(page.getByRole("alert").filter({ hasText: "Tạm thời" })).toBeVisible(); await expect(page.getByText("Không có xe phù hợp", { exact: true })).toHaveCount(0);
  state.fail = false; state.empty = true; await page.getByRole("button", { name: "Thử lại", exact: true }).click(); await expect(page.getByText("Không có xe phù hợp", { exact: true })).toBeVisible();
});

test("customer-only account cannot open owner calendar", async ({ page }) => {
  const { state } = await setup(page, "Customer"); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await expect(page).toHaveURL(/\/khong-co-quyen$/); expect(state.queries).toHaveLength(0);
});

test("midnight-exclusive booking ends on the prior day, preparation appears on the next", async ({ page }) => {
  const { state } = await setup(page); await page.goto("/owner/calendar", { waitUntil: "domcontentloaded" }); await expect(page.getByRole("table")).toBeVisible(); const next = dateShift(state.response!.fromDate, 2);
  await page.getByRole("button", { name: `43A-12345, ${next}, 1 mục lịch`, exact: true }).click();
  const detail = page.getByRole("region", { name: "Chi tiết ô lịch", exact: true }); await expect(detail).toContainText("Dự kiến chuẩn bị sau chuyến"); await expect(detail).not.toContainText("Giờ trả dự kiến");
});

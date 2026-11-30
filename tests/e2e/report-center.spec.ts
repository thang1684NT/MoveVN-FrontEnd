import { test, expect, type Page } from "@playwright/test";
import type { ReportCatalog, ReportDefinition, ReportForm, ReportJob, ReportSchedule, ReportTemplate } from "../../src/features/reportCenter/types";
import { chooseDropdown } from "./dropdownHelpers";

const time = "2026-10-08T02:00:00Z";
const definition: ReportDefinition = { kind: "bookings", rangeMode: "previousWeek", granularity: "day", keyword: "", status: "", onlyWithoutBookings: false, columns: ["bookingCode", "customerName", "totalAmount"] };
const catalog: ReportCatalog = { maxRows: 20000, retentionDays: 14, timeZone: "Asia/Ho_Chi_Minh", kinds: [
  { id: "overview", label: "Tổng quan kinh doanh", columns: [] },
  { id: "bookings", label: "Booking", columns: [{ id: "bookingCode", label: "Mã booking" }, { id: "customerName", label: "Khách thuê" }, { id: "totalAmount", label: "Giá trị booking (VND)" }] },
  { id: "vehicles", label: "Xe & khai thác", columns: [{ id: "vehicleId", label: "ID xe" }, { id: "licensePlate", label: "Biển số" }] },
  { id: "users", label: "Người dùng", columns: [{ id: "userId", label: "ID người dùng" }, { id: "fullName", label: "Họ tên" }] },
  { id: "operations", label: "Hỗ trợ & vận hành", columns: [] },
] };
const template: ReportTemplate = { id: "template-1", name: "Booking tuần trước", definition, createdAt: time, updatedAt: time };
function job(i: number): ReportJob { return { id: `job-${i}`, name: `Báo cáo ${i}`, definition, kind: "bookings", status: "Completed", fromDate: "2026-09-28", toDate: "2026-10-04", attempts: 1, rowCount: 61, fileSize: 1024, fileName: "movevn-bookings.xlsx", createdAt: time, expiresAt: "2099-01-01T00:00:00Z", canDownload: true }; }

async function setup(page: Page, options: { staff?: boolean; dark?: boolean; empty?: boolean } = {}) {
  const role = options.staff ? "Staff" : "Admin";
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "ui-test-only", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 1, fullName: "Kiểm thử báo cáo", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light"); localStorage.setItem("movevn-lang", "vi");
  }, { role, dark: options.dark });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const data = JSON.parse(part); if (data.protocol) ws.send("{}\x1e"); else if (data.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: data.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ headers: { "access-control-allow-origin": route.request().headers().origin ?? "http://127.0.0.1:5298", "access-control-allow-credentials": "true", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "authorization, content-type, x-signalr-user-agent, x-requested-with" }, json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  const state = { templates: options.empty ? [] : [structuredClone(template)], schedules: [] as ReportSchedule[], jobs: options.empty ? [] : Array.from({ length: 23 }, (_, i) => job(i)), exported: null as ReportForm | null, failMetadata: false, failDownload: false };
  await page.route("**/api/**", async route => {
    const request = route.request(); const url = new URL(request.url()); const method = request.method();
    const path = url.pathname.replace("/api/reports/center/", "");
    let data: unknown = { items: [], unreadCount: 0, totalCount: 0 }; let status = 200; let message = "OK";
    if (url.pathname.startsWith("/api/reports/center/")) {
      if (path === "catalog") { data = catalog; if (state.failMetadata) { status = 503; message = "Không thể tải danh mục"; } }
      else if (path === "templates" && method === "GET") data = state.templates;
      else if (path.startsWith("templates") && ["POST", "PUT"].includes(method)) {
        const form = request.postDataJSON() as ReportForm;
        const id = path.split("/")[1]; const saved = { ...form, id: id || `template-${Date.now()}`, createdAt: time, updatedAt: time };
        state.templates = id ? state.templates.map(x => x.id === id ? saved : x) : [saved, ...state.templates]; data = saved;
      } else if (path.startsWith("templates/") && method === "DELETE") {
        const id = path.split("/")[1];
        if (state.schedules.some(x => x.templateId === id)) { status = 409; message = "Mẫu đang được dùng trong lịch tự động. Hãy xóa lịch đó trước."; }
        else state.templates = state.templates.filter(x => x.id !== id);
      } else if (path === "schedules" && method === "GET") data = state.schedules;
      else if (path.startsWith("schedules") && ["POST", "PUT"].includes(method)) {
        const form = request.postDataJSON(); const id = path.split("/")[1];
        const saved: ReportSchedule = { ...form, id: id || `schedule-${Date.now()}`, templateName: state.templates.find(x => x.id === form.templateId)!.name, nextRunAt: "2026-11-01T01:00:00Z", lastRunAt: null };
        state.schedules = id ? state.schedules.map(x => x.id === id ? saved : x) : [...state.schedules, saved]; data = saved;
      } else if (path.startsWith("schedules/") && method === "DELETE") state.schedules = state.schedules.filter(x => x.id !== path.split("/")[1]);
      else if (path === "jobs" && method === "GET") {
        const filtered = state.jobs.filter(x => !url.searchParams.get("status") || x.status === url.searchParams.get("status"));
        const page = Number(url.searchParams.get("page")); data = { items: filtered.slice((page - 1) * 10, page * 10), totalCount: filtered.length, page, pageSize: 10 };
      } else if (path === "jobs" && method === "POST") {
        state.exported = request.postDataJSON(); const created: ReportJob = { ...job(100), ...state.exported!, status: "Pending", rowCount: null, fileSize: null, canDownload: false };
        state.jobs.unshift(created); data = created; status = 202;
      } else if (path.endsWith("/download")) {
        if (!state.failDownload) return route.fulfill({ contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", body: "workbook-ui-fixture" });
        status = 410; message = "File đã hết hạn lưu trữ. Bạn có thể tạo lại báo cáo với cùng bộ lọc.";
      } else if (path.endsWith("/cancel") || path.endsWith("/retry")) {
        const current = state.jobs.find(x => x.id === path.split("/")[1])!; current.status = path.endsWith("/retry") ? "Pending" : "Cancelled"; current.error = null; data = current;
      }
    } else if (url.pathname === "/api/reports/statistics") {
      const period = { fromDate: url.searchParams.get("fromDate"), toDate: url.searchParams.get("toDate"), granularity: "day" };
      const metrics = Object.fromEntries("bookingsCreated completedBookings cancelledBookings rejectedBookings completionEvents bookingValue recordedRevenue revenueTransactions newUsers newVehicles ticketsCreated ticketsResolved averageResolutionHours disputesCreated disputesResolved completionRate cancellationRate".split(" ").map(key => [key, 0]));
      data = { period, comparisonPeriod: period, generatedAt: time, summary: metrics, previousSummary: metrics, snapshot: {}, trend: [], bookingStatuses: [], vehicleTypes: [], ticketStatuses: [], ticketCategories: [], ticketPriorities: [], disputeStatuses: [], topVehicles: [], staffPerformance: [] };
    } else if (url.pathname === "/api/reports/statistics/bookings") data = { summary: { totalCreated: 0, statusesInPeriod: [] }, history: { items: [], totalCount: 0, page: 1, pageSize: 10 } };
    else if (url.pathname.includes("wallet")) data = { balance: 0 };
    else if (/\/(navigation|areas|homepage)$/.test(url.pathname)) data = [];
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ status: status < 400, code: String(status), message, data }) });
  });
  return { state, errors, root: options.staff ? "/staff/reports/exports" : "/admin/reports/exports" };
}

test("admin exports selected columns and exact filters from report link", async ({ page }, info) => {
  const { state, errors, root } = await setup(page);
  await page.goto(root + "?kind=bookings&fromDate=2026-09-01&toDate=2026-09-30&granularity=week&keyword=Nguyen&status=Completed");
  await expect(page.getByLabel("Từ khóa", { exact: true })).toHaveValue("Nguyen");
  await page.screenshot({ path: info.outputPath("report-center-create.png"), fullPage: true, animations: "disabled" });
  await page.getByLabel("Khách thuê", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Tạo file Excel" }).click();
  await expect(page.getByText("Đã nhận yêu cầu.", { exact: false })).toBeVisible();
  expect(state.exported!.definition).toMatchObject({ keyword: "Nguyen", status: "Completed", fromDate: "2026-09-01", toDate: "2026-09-30", granularity: "week", columns: ["bookingCode", "totalAmount"] });
  await expect(page.getByRole("region").getByText("Đang chờ", { exact: true }).first()).toBeVisible(); expect(errors).toEqual([]);
});

test("booking money export link carries applied filters to the correct staff route", async ({ page }) => {
  const { root, errors } = await setup(page, { staff: true });
  await page.goto(root.replace("/exports", "/bookings") + "?fromDate=2026-09-01&toDate=2026-09-30&granularity=week");
  await page.getByRole("button", { name: "Dòng tiền & chi tiết", exact: true }).click();
  await page.getByLabel("Tìm booking", { exact: true }).fill("BK-KIEMTHU");
  await chooseDropdown(page.getByLabel("Trạng thái booking", { exact: true }), "Hoàn tất");
  await page.getByRole("button", { name: "Áp dụng bộ lọc", exact: true }).click();
  await page.getByRole("link", { name: "Xuất Excel", exact: true }).click();
  await expect(page).toHaveURL(/\/staff\/reports\/exports\?/);
  await expect(page.getByLabel("Từ khóa", { exact: true })).toHaveValue("BK-KIEMTHU");
  await expect(page.getByLabel("Trạng thái booking", { exact: true })).toContainText("Hoàn tất");
  await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-09-01");
  await expect(page.getByLabel("Nhóm dữ liệu", { exact: true })).toContainText("Theo tuần"); expect(errors).toEqual([]);
});

test("staff can save and reuse templates and change report kind without leftover filters", async ({ page }) => {
  const { state, errors, root } = await setup(page, { staff: true, empty: true }); await page.goto(root);
  await page.getByLabel("Tên báo cáo", { exact: true }).fill("Xe chưa khai thác");
  await chooseDropdown(page.getByLabel("Loại báo cáo", { exact: true }), "Xe & khai thác");
  await page.getByLabel("Chỉ xuất xe chưa có booking trong kỳ").check();
  await page.getByRole("button", { name: "Lưu thành mẫu" }).click();
  await expect(page.getByRole("heading", { name: "Xe chưa khai thác" })).toBeVisible();
  expect(state.templates[0].definition).toMatchObject({ kind: "vehicles", status: "", onlyWithoutBookings: true, columns: ["vehicleId", "licensePlate"] });
  await page.getByRole("button", { name: "Dùng mẫu", exact: true }).click();
  await expect(page.getByLabel("Chỉ xuất xe chưa có booking trong kỳ")).toBeChecked(); expect(errors).toEqual([]);
});

test("schedule supports monthly day and Vietnam hour and preserves template in use", async ({ page }) => {
  const { state, root } = await setup(page); await page.goto(root + "?tab=templates");
  await page.getByRole("button", { name: "Tạo lịch", exact: true }).click();
  const modal = page.getByRole("dialog", { name: "Tạo lịch báo cáo" });
  await chooseDropdown(modal.getByLabel("Tần suất", { exact: true }), "Hàng tháng"); await chooseDropdown(modal.getByLabel("Ngày trong tháng", { exact: true }), "Ngày 28");
  await chooseDropdown(modal.getByLabel("Giờ tạo file (giờ Việt Nam)", { exact: true }), "08:00");
  await modal.getByRole("button", { name: "Lưu lịch" }).click();
  await expect(page.getByText("Đang bật", { exact: true })).toBeVisible(); expect(state.schedules[0]).toMatchObject({ frequency: "monthly", day: 28, hour: 8 });
  await page.getByRole("button", { name: "Tạm dừng", exact: true }).click(); await expect(page.getByText("Tạm dừng", { exact: true }).first()).toBeVisible();
  await expect.poll(() => state.schedules[0]?.enabled).toBe(false);
  await page.getByRole("button", { name: /^Mẫu đã lưu/ }).click();
  await expect(page.getByRole("heading", { name: "Mẫu báo cáo của tôi", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Mẫu đang được dùng"); expect(state.templates).toHaveLength(1);
});

test("history has numbered pagination, downloads and expired-file errors", async ({ page }) => {
  const { state, errors, root } = await setup(page); await page.goto(root + "?tab=history");
  await page.getByRole("button", { name: "Trang 3", exact: true }).click();
  await expect(page.getByText("Báo cáo 20", { exact: true })).toBeVisible();
  const downloadEvent = page.waitForEvent("download"); await page.getByRole("button", { name: "Tải Excel", exact: true }).first().click();
  expect((await downloadEvent).suggestedFilename()).toBe("movevn-bookings.xlsx");
  state.failDownload = true; await page.getByRole("button", { name: "Tải Excel", exact: true }).first().click();
  await expect(page.getByRole("alert")).toContainText("File đã hết hạn"); expect(errors).toEqual([]);
});

test("cancel request then reuse frozen dates and retry failed request", async ({ page }) => {
  const { state, root } = await setup(page, { empty: true });
  state.jobs = [{ ...job(1), status: "Pending", rowCount: null, canDownload: false }, { ...job(2), status: "Failed", rowCount: null, canDownload: false, error: "Báo cáo bị gián đoạn" }];
  await page.goto(root + "?tab=history");
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hủy yêu cầu", exact: true }).click();
  await expect(page.getByRole("region").getByText("Đã hủy", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("region").getByText("Đang chờ", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dùng lại bộ lọc", exact: true }).click();
  await expect(page.getByLabel("Kỳ báo cáo", { exact: true })).toContainText("Khoảng ngày tùy chọn");
  await expect(page.getByLabel("Từ ngày", { exact: true })).toHaveValue("2026-09-28");
});

test("metadata errors recover and empty history stays clear", async ({ page }) => {
  const { state, errors, root } = await setup(page, { empty: true }); state.failMetadata = true; await page.goto(root);
  await expect(page.getByRole("alert")).toContainText("Không thể tải danh mục");
  state.failMetadata = false; await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByLabel("Tên báo cáo", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lịch sử xuất", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tải Excel", exact: true })).toHaveCount(0); expect(errors).toEqual([]);
});

test("dark layout and modal fit viewport", async ({ page }, testInfo) => {
  const { errors, root } = await setup(page, { dark: true }); await page.goto(root);
  await expect(page.getByLabel("Tên báo cáo", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("report-center-dark.png"), fullPage: true });
  await page.getByRole("button", { name: /^Mẫu đã lưu/ }).click(); await page.getByRole("button", { name: "Tạo lịch", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.getByRole("dialog").evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe("rgb(255, 255, 255)");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Đóng hộp thoại" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Lưu lịch" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("report-center-schedule.png"), fullPage: true }); expect(errors).toEqual([]);
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
});

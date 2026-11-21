import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";

const at = "2026-11-20T02:00:00Z";
const listing = (id: number, vehicleType: string) => ({ id, vehicleType, brandName: vehicleType === "Car" ? "Toyota" : "Honda", modelName: vehicleType === "Car" ? "Vios" : "Vision", licensePlate: "43A-123.45", pricePerDay: 450000, status: "Pending", createdAt: at });

async function setup(page: Page, role: "Admin" | "Staff", dark: boolean) {
  const state = { extra: false, fail: false, socket: null as WebSocketRoute | null, requests: [] as string[] };
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-operations-ui-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 3, fullName: "Nhân sự kiểm thử", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn-lang", "vi");
  }, { role, dark });
  await page.route("**/hubs/**", (route) => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.routeWebSocket(/\/hubs\//, (socket) => socket.onMessage((raw) => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const message = JSON.parse(part);
      if (message.protocol) {
        if (socket.url().includes("/hubs/operations")) state.socket = socket;
        socket.send("{}\x1e");
      } else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e");
    }
  }));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const { pathname, search, searchParams } = url;
    state.requests.push(pathname + search);
    let data: unknown = [];
    if (pathname.endsWith("/dashboard/workspace")) {
      if (state.fail) return route.fulfill({ status: 503, json: { status: false } });
      const items = [71, ...(state.extra ? [72] : [])].map((id) => ({ id, reference: `TK-${id}`, status: "Open", priority: "Urgent", createdAt: at, dueState: "overdue", dueAt: at }));
      const scoped = searchParams.get("scope") === "mine" ? items.slice(0, 1) : items;
      const trend = (count: number) => Array.from({ length: 7 }, (_, index) => ({ date: `2026-11-${String(14 + index).padStart(2, "0")}`, count: index === 6 ? count : index % 3 }));
      data = {
        asOf: at, overdueTickets: scoped.length, overdueTrend: trend(scoped.length), todayBookings: 4,
        queues: [
          { kind: "support", count: scoped.length, items: scoped, trend: trend(scoped.length) },
          ...["vehicles", "documents", "licenses", "identity", "bookings", "disputes", "violations", "withdrawals"].map((kind) => ({ kind, count: 0, items: [], trend: trend(0) })),
        ],
        activity: items.map(({ id, reference }) => ({ id, reference, kind: "support", action: "created", status: null, at })),
        bookingTrend: [{ date: "2026-11-19", count: 2 }, { date: "2026-11-20", count: 4 }],
        bookingStatuses: [{ status: "DepositPaid", count: 4 }],
        revenueTrend: role === "Admin" ? [{ date: "2026-11-20", revenue: 120000 }] : null,
      };
    } else if (pathname.endsWith("/posts/stats")) {
      const type = searchParams.get("vehicleType");
      const added = searchParams.get("days") === "7" ? 2 : 5;
      data = {
        totalVehicles: 12, totalOwners: 5, pendingListings: 5, approvedListings: 6, rejectedListings: 1, hiddenListings: 0,
        addedInPeriod: added, vehicleTypes: [{ vehicleType: "Car", total: 7, addedInPeriod: added - 1, pending: 3, approved: 4 }, { vehicleType: "Motorbike", total: 5, addedInPeriod: 1, pending: 2, approved: 2 }],
        monthlyPostStats: [{ month: "10/2026", count: 7 }, { month: "11/2026", count: 5 }],
        monthlyPostTypes: [{ month: "10/2026", vehicleType: "Car", count: 3 }, { month: "10/2026", vehicleType: "Motorbike", count: 4 }, { month: "11/2026", vehicleType: "Car", count: 4 }, { month: "11/2026", vehicleType: "Motorbike", count: 1 }],
        recentPosts: [listing(77, "Car"), listing(78, "Motorbike")].filter((item) => !type || type === item.vehicleType),
      };
    } else if (pathname.includes("notifications")) data = { items: [], unreadCount: 0 };
    else if (pathname.endsWith("/vehicles")) data = { items: [], totalCount: 0, page: 1, pageSize: 10 };
    else if (pathname.endsWith("/vehicles/moderation-overview")) data = { totalVehicles: 0, listingStatusChart: [], vehicleTypeChart: [], documentStatusChart: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  return state;
}

async function checkWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

for (const role of ["Admin", "Staff"] as const) {
  const root = `/${role.toLowerCase()}`;
  test(`${role}: live work queue, assignment scope and stale data`, async ({ page }, info) => {
    const state = await setup(page, role, info.project.name.includes("dark"));
    await page.goto(root);
    await expect(page.getByRole("heading", { name: "Trung tâm vận hành" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Trực tiếp" })).toBeVisible();
    await expect(page.locator(".ops-dash-metric-chart svg")).toHaveCount(8);
    await expect(page.getByRole("heading", { name: "Duyệt xe & hồ sơ" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hỗ trợ & xử lý" })).toBeVisible();
    const queue = page.locator("section").filter({ has: page.getByRole("heading", { name: "Hỗ trợ & xử lý" }) });
    const feed = page.locator("section").filter({ has: page.getByRole("heading", { name: "Hoạt động gần đây" }) });
    const ticket = queue.getByRole("link", { name: /TK-71/ });
    await expect(ticket).toHaveAttribute("href", `${root}/support-tickets/71`);
    await expect(page.getByRole("heading", { name: "Doanh thu nền tảng" })).toHaveCount(role === "Admin" ? 1 : 0);
    await ticket.focus();
    state.extra = true;
    state.socket?.send('{"type":1,"target":"operations.changed","arguments":[{"workspace":true,"posts":false}]}\x1e');
    await expect(feed.getByRole("link", { name: /TK-72/ })).toBeVisible();
    await expect(queue.getByRole("link", { name: /TK-72/ })).toHaveCount(0);
    await queue.getByRole("button", { name: "Có cập nhật mới" }).click();
    await expect(queue.getByRole("link", { name: /TK-72/ })).toBeVisible();
    await page.getByRole("combobox", { name: "Phạm vi công việc" }).selectOption("mine");
    await expect.poll(() => state.requests.some((url) => url.includes("scope=mine"))).toBe(true);
    await expect(queue.getByRole("link", { name: /TK-72/ })).toHaveCount(0);
    state.fail = true;
    await page.getByRole("button", { name: "Làm mới" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Dữ liệu chưa cập nhật" })).toBeVisible();
    await expect(ticket).toBeVisible();
    await checkWidth(page);
    await page.screenshot({ path: info.outputPath("operations-dashboard.png"), fullPage: true });
  });

  test(`${role}: vehicle totals, new period, type filter and moderation links`, async ({ page }, info) => {
    const state = await setup(page, role, info.project.name.includes("dark"));
    await page.goto(`${root}/posts`);
    await expect(page.getByRole("heading", { name: "Bài đăng xe", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Xe mới theo tháng" })).toBeVisible();
    const cars = page.locator("article").filter({ has: page.getByRole("heading", { name: "Ô tô", exact: true }) });
    await expect(cars.locator("strong")).toHaveText("7");
    await expect(cars.locator("dd").first()).toHaveText("4");
    await page.getByRole("button", { name: "7 ngày", exact: true }).click();
    await expect(cars.locator("dd").first()).toHaveText("1");
    await expect(cars.locator("strong")).toHaveText("7");
    await expect(page.getByRole("link", { name: "Xe theo chủ xe" })).toHaveCount(role === "Admin" ? 1 : 0);
    await page.getByRole("combobox", { name: "Loại xe" }).selectOption("Motorbike");
    await expect(page.getByRole("link", { name: "Honda Vision" })).toHaveAttribute("href", `${root}/vehicle-listings/78`);
    await expect(page.getByRole("link", { name: "Toyota Vios" })).toHaveCount(0);
    expect(state.requests.some((request) => request.startsWith(`/api${root}/posts/stats?`))).toBe(true);
    await checkWidth(page);
    await page.screenshot({ path: info.outputPath("post-dashboard.png"), fullPage: true });
    await page.getByRole("link", { name: "Xem Ô tô" }).click();
    await expect(page).toHaveURL(`${root}/vehicle-listings?vehicleType=Car`);
    await expect.poll(() => state.requests.some((request) => request.startsWith(`/api${root}/vehicles?`) && request.includes("vehicleType=Car"))).toBe(true);
  });
}

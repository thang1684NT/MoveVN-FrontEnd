import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { chartScale } from "../../src/components/dashboard/chartScale";

const analytics = JSON.parse(readFileSync(new URL("../fixtures/owner-analytics.json", import.meta.url), "utf8"));
const routes = JSON.parse(readFileSync(new URL("../fixtures/design-system-routes.json", import.meta.url), "utf8")) as { pattern: string; path: string; role: string | null }[];
const widths = [320, 360, 375, 390, 768, 1024, 1280, 1440, 1920];

async function setup(page: Page, role: string | null, dark: boolean, healthy = false) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.clear();
    localStorage.setItem("theme", dark ? "dark" : "light");
    if (role) {
      localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-design-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 10, fullName: "Người dùng kiểm thử", roles: [role], status: "Active", isEmailVerified: true } }));
      localStorage.setItem("movevn_active_role", role);
    }
  }, { role, dark });
  await page.routeWebSocket(/\/hubs\//, socket => socket.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const message = JSON.parse(part);
      if (message.protocol) socket.send("{}\x1e");
      else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e");
    }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = { items: [], totalCount: 0, totalPages: 0, unreadCount: 0, page: 1, pageSize: 10 };
    let status = 503;
    if (path.endsWith("/navigation")) { status = 200; data = []; }
    if (path.includes("notifications")) status = 200;
    if (path === "/api/wallets/my-wallet") { status = 200; data = { balance: 0 }; }
    if (healthy && path === "/api/owner/analytics") { status = 200; data = analytics; }
    if (healthy && path.startsWith("/api/support-tickets")) status = 200;
    return route.fulfill({ status, json: { status: status === 200, message: status === 200 ? "OK" : "Không thể tải dữ liệu kiểm thử. Vui lòng thử lại.", data } });
  });
  return errors;
}

async function settled(page: Page) {
  await expect(page.locator("body")).not.toBeEmpty();
  await expect(page.getByRole("status").filter({ hasText: /^Đang (tải|tổng hợp)/ })).toHaveCount(0);
  await expect.poll(() => page.locator("h1, h2, main, [role=alert]").count()).toBeGreaterThan(0);
}

async function overflow(page: Page) {
  return page.evaluate(() => {
    const excess = document.documentElement.scrollWidth - innerWidth;
    return excess <= 1 ? [] : [{ documentOverflow: excess }, ...[...document.querySelectorAll<HTMLElement>("body *")].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.right > innerWidth + 2 && getComputedStyle(element).position !== "fixed" && !element.closest(".overflow-x-auto, .overflow-auto, svg");
    }).slice(0, 8).map(element => ({ tag: element.tagName, class: element.className, text: element.textContent?.slice(0, 70), width: Math.round(element.getBoundingClientRect().width) }))];
  });
}

for (const route of routes) {
  test(`route ${route.pattern} retains a usable shell when API is unavailable`, async ({ page }, info) => {
    const errors = await setup(page, route.role, info.project.name.includes("dark"));
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await settled(page);
    expect(await overflow(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

for (const width of widths) {
  test(`responsive families at ${width}px`, async ({ page }, info) => {
    test.setTimeout(90_000);
    const errors = await setup(page, "Owner", info.project.name.includes("dark"), true);
    await page.setViewportSize({ width, height: 960 });
    for (const path of ["/", "/vehicle", "/owner/statistics", "/owner/bookings", "/owner/support-tickets", "/account", "/chat"]) {
      await test.step(path, async () => {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await settled(page);
        expect(await overflow(page), path).toEqual([]);
        expect(await page.locator("body").evaluate(element => getComputedStyle(element).fontFamily)).toContain("Be Vietnam Pro");
      });
    }
    expect(errors).toEqual([]);
  });
  test(`authentication at ${width}px`, async ({ page }, info) => {
    await setup(page, null, info.project.name.includes("dark"));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Đăng nhập", exact: true })).toBeVisible();
    expect(await overflow(page)).toEqual([]);
    await page.getByLabel("Hiện mật khẩu").click();
    await expect(page.getByLabel("Ẩn mật khẩu")).toBeVisible();
  });
}

test("mobile navigation traps focus, closes with Escape, and restores its trigger", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await setup(page, "Owner", false, true);
  await page.goto("/owner/statistics");
  const trigger = page.getByRole("button", { name: "Mở menu", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Điều hướng", exact: true });
  await expect(dialog).toBeVisible();
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("link", { name: "Yêu cầu thuê", exact: true }).click();
  await expect(page).toHaveURL(/\/owner\/bookings$/);
  await expect(dialog).toHaveCount(0);
});

test("theme survives public, authentication and role route transitions", async ({ page }) => {
  await setup(page, null, false);
  await page.goto("/");
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: "Mở menu" }).click();
  const toggle = page.getByRole("button", { name: /Chuyển sang giao diện tối|^Tối$/ }).first();
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("link", { name: "Đăng nhập", exact: true }).filter({ visible: true }).first().click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Chuyển sang giao diện sáng" })).toBeVisible();
});

test("chart count axes stay integral and negative money stays represented", () => {
  expect(chartScale([1, 0, 1, 4, 1], true).ticks.every(Number.isInteger)).toBe(true);
  const money = chartScale([-250000, 0, 675000]);
  expect(money.min).toBeLessThanOrEqual(-250000);
  expect(money.max).toBeGreaterThanOrEqual(675000);
});

test("trend chart keeps readable height, keyboard periods and an equivalent data table", async ({ page }, info) => {
  await setup(page, "Owner", info.project.name.includes("dark"), true);
  await page.goto("/owner/statistics");
  const chart = page.getByRole("group", { name: "Biểu đồ Thu nhập qua ví", exact: true });
  await expect(chart).toBeVisible();
  await expect.poll(async () => (await chart.boundingBox())?.height ?? 0).toBeGreaterThan(220);
  const first = chart.locator('[data-report-point="0"]');
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(chart.locator('[data-report-point="1"]')).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("Tuần 05/10");
  await expect(page.getByRole("tooltip")).toContainText("225.000");
  await page.keyboard.press("Escape");
  await page.getByText("Xem bảng số liệu", { exact: true }).click();
  const table = page.getByRole("table", { name: "Thu nhập qua ví theo kỳ", exact: true });
  await expect(table.getByRole("rowheader", { name: "Tuần 05/10", exact: true })).toBeVisible();
  await expect(table).toContainText("225.000");
  expect(await overflow(page)).toEqual([]);
  await page.getByText("Xem bảng số liệu", { exact: true }).click();
  await chart.scrollIntoViewIfNeeded();
  await chart.locator('[data-report-point="1"]').focus();
  await page.screenshot({ path: info.outputPath("readable-trend-chart.png"), animations: "disabled" });
});

test("shared modal keeps keyboard focus and inherits the document theme", async ({ page }, info) => {
  const dark = info.project.name.includes("dark");
  await setup(page, "Admin", dark);
  await page.goto("/admin/vehicle-brands");
  const trigger = page.getByRole("button", { name: "Thêm hãng xe", exact: true });
  await trigger.click();
  const modal = page.getByRole("dialog", { name: "Thêm hãng xe", exact: true });
  await expect(modal).toBeVisible();
  for (let index = 0; index < 12; index++) {
    await page.keyboard.press(index % 3 ? "Tab" : "Shift+Tab");
    expect(await modal.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  expect(await modal.evaluate(element => getComputedStyle(element).backgroundColor)).toBe(dark ? "rgb(18, 27, 43)" : "rgb(255, 255, 255)");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("homepage API failure never fabricates vehicles, prices or ratings", async ({ page }) => {
  await setup(page, null, false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Chưa tải được danh sách xe", exact: true })).toBeVisible();
  await expect(page.getByText("VinFast VF8 2026", { exact: true })).toHaveCount(0);
  await expect(page.getByText("1.200.000đ", { exact: true })).toHaveCount(0);
});

test("core text and action colors meet AA contrast on their intended surfaces", async ({ page }, info) => {
  await setup(page, null, info.project.name.includes("dark"));
  await page.goto("/login");
  const ratios = await page.evaluate(() => {
    const node = document.createElement("span");
    document.body.append(node);
    const color = (token: string) => { node.style.color = `var(${token})`; return getComputedStyle(node).color.match(/[\d.]+/g)!.slice(0, 3).map(Number); };
    const luminance = (rgb: number[]) => rgb.map(value => { const s = value / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    const contrast = (a: number[], b: number[]) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const surface = color("--color-surface-card");
    const values = ["--color-text-primary", "--color-text-secondary", "--color-text-muted"].map(token => contrast(color(token), surface));
    values.push(contrast(color("--color-action-text"), color("--color-action")));
    node.remove();
    return values;
  });
  for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
});

for (const sample of [{ path: "/", role: null, name: "home" }, { path: "/login", role: null, name: "login" }, { path: "/owner/statistics", role: "Owner", name: "analytics" }, { path: "/owner/support-tickets", role: "Owner", name: "support" }]) {
  test(`visual reference ${sample.name}`, async ({ page }, info) => {
    await setup(page, sample.role, info.project.name.includes("dark"), true);
    await page.goto(sample.path);
    await settled(page);
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
        scrollTo(0, y);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      scrollTo(0, 0);
    });
    await page.locator('img[src*="/src/assets/"]').evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode().catch(() => undefined))));
    await page.screenshot({ path: info.outputPath(`${sample.name}-viewport.png`), animations: "disabled" });
    await page.screenshot({ path: info.outputPath(`${sample.name}.png`), fullPage: true, animations: "disabled" });
  });
}

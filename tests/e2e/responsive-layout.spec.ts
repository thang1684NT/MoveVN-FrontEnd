import { expect, test, type Page } from "@playwright/test";

type Language = "vi" | "en";
type Role = "Admin" | "Customer";
const area = { id: 12, province: "Đà Nẵng", district: "Hải Châu" };

async function setup(page: Page, language: Language, role: Role | null = null, dark = false) {
  const user = { userId: 10, fullName: "Đinh Văn Thành — Kiểm tra giao diện", email: "responsive.layout.with.a.long.email@example.test", roles: [role ?? "Customer"], status: "Active", isEmailVerified: true };
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ user, language, role, dark }) => {
    localStorage.clear();
    localStorage.setItem("movevn-lang", language);
    localStorage.setItem("theme", dark ? "dark" : "light");
    if (role) {
      localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-responsive-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user }));
      localStorage.setItem("movevn_active_role", role);
    }
  }, { user, language, role, dark });
  await page.routeWebSocket(/\/hubs\//, socket => socket.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const message = JSON.parse(part);
      if (message.protocol) socket.send("{}\x1e");
      else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e");
    }
  }));
  const mockHeaders = {
    "access-control-allow-origin": "http://127.0.0.1:5298",
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, x-signalr-user-agent, x-requested-with",
  };
  await page.route("**/hubs/**", route => route.fulfill({ headers: mockHeaders, json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = { items: [], totalCount: 0, totalPages: 0, unreadCount: 0, page: 1, pageSize: 10 };
    if (path === "/api/auth/me" || path === "/api/users/me") data = user;
    else if (path === "/api/wallets/my-wallet") data = { balance: 123456789 };
    else if (path === "/api/owner-applications/me") data = { id: 1, nationalIdVerified: false, bankInfoCompleted: false };
    else if (path === "/api/driver-licenses/me") data = { verified: false };
    else if (path.endsWith("/pin/status")) data = { isPinSet: false };
    else if (path === "/api/catalog/areas") data = [area];
    else if (path.includes("/catalog/") || path.endsWith("/navigation") || path.startsWith("/api/banners")) data = [];
    return route.fulfill({ headers: mockHeaders, json: { status: true, message: "OK", data } });
  });
  return errors;
}

async function expectNoPageOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

for (const language of ["vi", "en"] as const) {
  test(`dark surfaces keep mobile search, navigation and account content readable (${language})`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await setup(page, language, "Customer", true);
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoPageOverflow(page);
    await page.locator("#homepage-vehicle-search").screenshot({ path: info.outputPath("dark-search.png"), animations: "disabled" });
    await page.getByRole("button", { name: language === "en" ? "Open menu" : "Mở menu", exact: true }).click();
    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: language === "en" ? "My dashboard" : "Khu vực của tôi", exact: true })).toBeInViewport();
    await page.screenshot({ path: info.outputPath("dark-menu.png"), animations: "disabled" });
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/account");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(4);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoPageOverflow(page);
    await page.screenshot({ path: info.outputPath("dark-account.png"), animations: "disabled" });
    expect(errors).toEqual([]);
  });

  for (const role of ["Customer", "Admin"] as const) {
    for (const width of [320, 390, 640, 768, 1024, 1280, 1440]) {
      test(`${role} account cards stay inside their containers at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const errors = await setup(page, language, role);
        await page.goto("/account");
        const identity = page.getByRole("region", { name: language === "en" ? "Identity verification" : "Xác minh danh tính", exact: true });
        await expect(identity.getByRole("listitem")).toHaveCount(4);
        await expect(identity.getByText(language === "en" ? "Not verified" : "Chưa xác minh", { exact: true })).toHaveCount(3);
        await expectNoPageOverflow(page);
        const escaped = await identity.getByRole("listitem").evaluateAll(cards => cards.flatMap(card => {
          const bounds = card.getBoundingClientRect();
          return [...card.querySelectorAll("span,p,svg")].filter(element => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || rect.bottom > bounds.bottom + 1);
          }).map(element => element.textContent);
        }));
        expect(escaped).toEqual([]);
        const pin = page.locator("main").getByRole("button", { name: /Change PIN|Đổi mã PIN/ });
        await expect(pin).toBeVisible();
        const badge = pin.getByText(language === "en" ? "Not set up" : "Chưa thiết lập", { exact: true });
        await expect(badge).toBeVisible();
        expect(await badge.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
        if (language === "en" && role === "Admin" && [768, 1280].includes(width)) {
          await identity.screenshot({ path: info.outputPath(`identity-${width}.png`), animations: "disabled" });
          await page.screenshot({ path: info.outputPath(`account-${width}.png`), animations: "disabled" });
        }
        expect(errors).toEqual([]);
      });
    }
  }

  for (const width of [320, 390, 640, 768, 1024, 1440]) {
    test(`native rental-date fields fit and preserve search at ${width}px (${language})`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 844 });
      const errors = await setup(page, language);
      await page.goto("/");
      const search = page.locator("#homepage-vehicle-search");
      const fields = search.locator('input[type="datetime-local"]');
      await expect(fields).toHaveCount(2);
      for (const field of await fields.all()) {
        const fieldBounds = await field.boundingBox();
        const parentBounds = await field.locator("..").boundingBox();
        expect(fieldBounds!.x + fieldBounds!.width).toBeLessThanOrEqual(parentBounds!.x + parentBounds!.width + 1);
        expect(fieldBounds!.width).toBeGreaterThan(100);
        if (width < 640) expect(await field.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
      }
      await expectNoPageOverflow(page);
      await search.locator("select").first().selectOption(area.province);
      await search.locator("select").nth(1).selectOption(area.district);
      await page.locator("#homepage-search-start").fill("2030-06-15T09:00");
      await page.locator("#homepage-search-end").fill("2030-06-18T09:00");
      if (width === 390) await search.screenshot({ path: info.outputPath(`rental-search-${language}.png`), animations: "disabled" });
      await search.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/vehicle\?/);
      const url = new URL(page.url());
      expect(url.searchParams.get("type")).toBe("Car");
      expect(url.searchParams.get("areaId")).toBe(String(area.id));
      expect(url.searchParams.get("startDate")).toBe("2030-06-15T02:00:00.000Z");
      expect(url.searchParams.get("endDate")).toBe("2030-06-18T02:00:00.000Z");
      expect(errors).toEqual([]);
    });
  }

  for (const viewport of [{ width: 320, height: 380 }, { width: 390, height: 844 }, { width: 1024, height: 600 }]) {
    test(`public menu fits ${viewport.width}x${viewport.height}, locks background and restores focus (${language})`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await setup(page, language);
      await page.goto("/");
      const trigger = page.getByRole("button", { name: language === "en" ? "Open menu" : "Mở menu", exact: true });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: language === "en" ? "Navigation" : "Điều hướng", exact: true });
      await expect(dialog).toBeVisible();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
      const bounds = await dialog.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1);
      const login = dialog.getByRole("link", { name: language === "en" ? "Sign in" : "Đăng nhập", exact: true });
      await expect(login).toBeInViewport();
      for (let index = 0; index < 12; index++) {
        await page.keyboard.press("Tab");
        expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
      }
      if (viewport.width === 390) await page.screenshot({ path: info.outputPath(`mobile-menu-${language}.png`), animations: "disabled" });
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
      await trigger.click();
      await dialog.getByRole("link", { name: language === "en" ? "Sign in" : "Đăng nhập", exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      const loginDialog = page.getByRole("dialog", { name: language === "en" ? "Sign in" : "Đăng nhập", exact: true });
      await expect(loginDialog).toBeVisible();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await loginDialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
    });
  }

  test(`signed-in public navigation avoids header overlap and closes on desktop resize (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await setup(page, language, "Customer");
    await page.goto("/");
    const trigger = page.getByRole("button", { name: language === "en" ? "Open menu" : "Mở menu", exact: true });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    const overlapping = await page.locator("nav").first().evaluate(nav => {
      const children = [...nav.firstElementChild!.children].filter(element => getComputedStyle(element).display !== "none");
      return children.slice(1).some((element, index) => children[index].getBoundingClientRect().right > element.getBoundingClientRect().left + 1);
    });
    expect(overlapping).toBe(false);
    await expectNoPageOverflow(page);
  });

  for (const width of [320, 768, 1024]) {
    test(`verification details and account forms fit at ${width}px (${language})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const errors = await setup(page, language, "Customer");
      await page.goto("/account/verification");
      const cards = page.locator("main a.group");
      await expect(cards).toHaveCount(4);
      const clipped = await cards.evaluateAll(elements => elements.flatMap(card => {
        const bounds = card.getBoundingClientRect();
        return [...card.querySelectorAll("span,p")].filter(element => element.getBoundingClientRect().right > bounds.right + 1).map(element => element.textContent);
      }));
      expect(clipped).toEqual([]);
      for (const path of ["/account/profile", "/account/wallet", "/account/security/password"]) {
        await page.goto(path);
        await expect(page.locator("main h1")).toBeVisible();
        await expectNoPageOverflow(page);
      }
      expect(errors).toEqual([]);
    });
  }
}

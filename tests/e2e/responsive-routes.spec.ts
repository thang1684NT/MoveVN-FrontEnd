import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const routes = JSON.parse(readFileSync(new URL("../fixtures/design-system-routes.json", import.meta.url), "utf8")) as { pattern: string; path: string; role: string | null }[];

for (const route of routes) {
  test(`route shell ${route.pattern} stays usable without API data`, async ({ page }, info) => {
    const language = info.project.name === "english" ? "en" : "vi";
    await page.setViewportSize({ width: language === "en" ? 320 : 390, height: 900 });
    await page.addInitScript(({ role, language }) => {
      localStorage.clear();
      localStorage.setItem("movevn-lang", language);
      localStorage.setItem("theme", "light");
      if (role) {
        localStorage.setItem("movevn_active_role", role);
        localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-responsive-sweep", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 10, fullName: "Responsive layout review", roles: [role], status: "Active", isEmailVerified: true } }));
      }
    }, { role: route.role, language });
    await page.routeWebSocket(/\/hubs\//, socket => socket.close());
    await page.route("**/hubs/**", request => request.abort());
    await page.route("**/api/**", request => {
      const path = new URL(request.request().url()).pathname;
      if (path.endsWith("/navigation")) return request.fulfill({ json: { status: true, data: [] } });
      if (path.includes("notifications")) return request.fulfill({ json: { status: true, data: { items: [], totalCount: 0, unreadCount: 0 } } });
      if (path === "/api/wallets/my-wallet") return request.fulfill({ json: { status: true, data: { balance: 123456789 } } });
      return request.fulfill({ status: 503, json: { status: false, message: "Layout review: data temporarily unavailable." } });
    });
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("status").filter({ hasText: /^(Loading\.\.\.|Đang tải\.\.\.)$/ })).toHaveCount(0);
    const issues: unknown[] = [];
    const inspect = async (stage: string) => {
      for (const width of language === "en" ? [320, 768, 1024] : [390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const result = await page.evaluate(() => {
          const excess = document.documentElement.scrollWidth - innerWidth;
          const wide = [...document.querySelectorAll<HTMLElement>("body *")].filter(element => {
            const box = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            if (box.width <= 0 || style.visibility === "hidden" || style.position === "fixed" || box.right <= innerWidth + 2) return false;
            for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
              if (/auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowX)) return false;
            }
            return true;
          }).slice(0, 8).map(element => ({ tag: element.tagName, className: element.className, text: element.textContent?.slice(0, 90), right: Math.round(element.getBoundingClientRect().right) }));
          const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter(element => {
            const box = element.getBoundingClientRect();
            return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1 || box.top < -1);
          }).map(element => ({ text: element.textContent?.slice(0, 90), bounds: element.getBoundingClientRect().toJSON() }));
          return { excess, wide, dialogs };
        });
        if (result.excess > 1 || result.dialogs.length) {
          issues.push({ stage, width, url: page.url(), ...result });
          await page.screenshot({ path: info.outputPath(`overflow-${stage}-${width}.png`), animations: "disabled" });
        }
      }
    };
    await inspect("page");
    const create = page.locator("main").getByRole("button", { name: /^(Add |Create |Thêm |Tạo )/ }).filter({ visible: true }).first();
    if (await create.count() && await create.isEnabled()) {
      await create.click();
      await expect(page.getByRole("status").filter({ hasText: /^(Loading\.\.\.|Đang tải\.\.\.)$/ })).toHaveCount(0);
      await inspect("create");
    }
    await info.attach("layout-audit", { body: JSON.stringify({ route, language, issues }, null, 2), contentType: "application/json" });
    expect(issues).toEqual([]);
  });
}

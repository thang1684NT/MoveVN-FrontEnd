import { expect, test, type Page } from "@playwright/test";
import { longEmail, longName, mockResponsiveContent } from "../fixtures/responsive-content";

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

for (const width of [320, 768, 1024]) {
  test(`vehicle loading placeholders fit at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await mockResponsiveContent(page, "Admin", "en");
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/admin/vehicles/77", async route => { await pending; await route.fallback(); });
    try {
      await page.goto("/admin/vehicle-listings/77");
      await expect(page.locator('main [aria-hidden="true"].isolate').first()).toBeVisible();
      await fits(page);
      if (width === 320) await page.screenshot({ path: info.outputPath("loading.png"), animations: "disabled" });
    } finally {
      release();
    }
    await expect(page.locator("main h1")).toContainText("Toyota Vios");
    await fits(page);
  });
}

for (const language of ["vi", "en"] as const) {
  for (const width of [320, 768, 1024]) {
    for (const role of ["Admin", "Staff"] as const) {
      test(`${role} long user profile fits at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const writes = await mockResponsiveContent(page, role, language);
        await page.goto(`/${role.toLowerCase()}/users/8`);
        await expect(page.getByRole("heading", { name: longName, exact: true })).toBeVisible();
        const email = page.locator("main p").filter({ hasText: longEmail }).first();
        await expect(email).toBeVisible();
        expect(await email.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
        await fits(page);
        if (width === 320) await page.screenshot({ path: info.outputPath("long-profile.png"), animations: "disabled" });
        expect(writes).toEqual([]);
      });

      test(`${role} vehicle moderation actions fit at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const writes = await mockResponsiveContent(page, role, language);
        await page.goto(`/${role.toLowerCase()}/vehicles/77`);
        await expect(page.locator("main h1")).toContainText("Toyota Vios");
        const reject = page.getByRole("button", { name: language === "en" ? "Reject listing" : "Từ chối bài", exact: true });
        await expect(reject).toBeVisible();
        await fits(page);
        if (width === 320) await page.locator(".ops-hero").screenshot({ path: info.outputPath("moderation-actions.png"), animations: "disabled" });
        await reject.click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        const bounds = await dialog.boundingBox();
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        expect(writes).toEqual([]);
      });
    }

    test(`public vehicle calendar and price fit at ${width}px (${language})`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.clock.setFixedTime(new Date("2030-06-15T03:00:00Z"));
      const writes = await mockResponsiveContent(page, "Customer", language);
      await page.goto("/vehicle/77");
      await expect(page.locator("main h1")).toContainText("Toyota Vios");
      const day = page.getByRole("button", { name: "16", exact: true });
      await expect(day).toBeVisible();
      await day.click();
      await page.getByRole("button", { name: "18", exact: true }).click();
      await expect(page.getByRole("button", { name: language === "en" ? "Complete booking" : "Hoàn tất đặt xe", exact: true })).toBeVisible();
      await fits(page);
      const daysFit = await day.evaluate(element => {
        const bounds = element.getBoundingClientRect(), parent = element.parentElement!.getBoundingClientRect();
        return bounds.left >= parent.left - 1 && bounds.right <= parent.right + 1;
      });
      expect(daysFit).toBe(true);
      if (width === 320) await day.locator("../../..").screenshot({ path: info.outputPath("calendar.png"), animations: "disabled" });
      expect(writes).toEqual([]);
    });
  }
}

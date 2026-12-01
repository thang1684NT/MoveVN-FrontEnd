import { expect, test, type Locator, type Page } from "@playwright/test";
import vi from "../../src/i18n/locales/vi/reporting.json" with { type: "json" };
import en from "../../src/i18n/locales/en/reporting.json" with { type: "json" };
import { amounts, setupReport } from "../fixtures/report-presentation";
import { chooseDropdown } from "./dropdownHelpers";

const period = "fromDate=2026-11-01&toDate=2026-11-27&granularity=day";
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function checkDialog(page: Page, trigger: Locator) {
  await trigger.click();
  const dialog = page.getByRole("dialog").last();
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press(i % 2 ? "Tab" : "Shift+Tab");
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  return dialog;
}

for (const language of ["vi", "en"] as const) {
  const labels = language === "vi" ? vi : en;
  for (const role of ["Admin", "Staff"]) {
    for (const width of [320, 1440]) {
      test(`${role} booking overview keeps stage details on demand at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 1000 });
        const state = await setupReport(page, { language, role, dark: role === "Staff" });
        await page.goto(`/${role.toLowerCase()}/reports/bookings?${period}`);
        await expect(page.getByRole("heading", { name: labels.reportUi.bookingsTitle, exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: labels.bookingsWorkspace.overview.pendingTitle, exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: labels.bookingsWorkspace.overview.stagesTitle, exact: true })).toHaveCount(0);
        await fits(page);
        const stages = page.getByRole("button", { name: labels.reportUi.bookingStages, exact: true });
        const dialog = await checkDialog(page, stages);
        await expect(dialog.getByRole("img")).toHaveCount(4);
        await page.keyboard.press("Escape");
        await expect(stages).toBeFocused();
        const statusPanel = page.getByRole("heading", { name: labels.bookingsWorkspace.overview.statusTitle, exact: true }).locator("xpath=ancestor::section[1]");
        expect(await statusPanel.evaluate(section => {
          const bounds = section.getBoundingClientRect();
          return [...section.querySelectorAll("button, svg[role='img']")].every(element => {
            const child = element.getBoundingClientRect();
            return child.bottom <= bounds.bottom + 1 && child.right <= bounds.right + 1;
          });
        })).toBe(true);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: info.outputPath("booking-overview.png"), fullPage: true, animations: "disabled" });
        await page.getByRole("button", { name: labels.financial.viewDetails, exact: true }).click();
        await expect(page.getByRole("article", { name: "MV-FIN-1", exact: true })).toBeVisible();
        const url = new URL(page.url());
        expect(url.searchParams.get("fromDate")).toBe("2026-11-01");
        expect(url.searchParams.get("toDate")).toBe("2026-11-27");
        expect(url.searchParams.get("tab")).toBe("financials");
        expect(state.errors).toEqual([]);
        expect(state.writes).toEqual([]);
      });
    }
    for (const width of [320, 768, 1440]) {
      test(`${role} overview stays compact and opens supporting data at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 1000 });
        const state = await setupReport(page, { language, role, dark: role === "Staff" });
        await page.goto(`/${role.toLowerCase()}/reports?${period}`);
        await expect(page.getByRole("heading", { name: labels.financial.title, exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: labels.statistical.charts.businessTrend, exact: true })).toBeVisible();
        await fits(page);
        await expect(page.getByLabel(labels.statistical.period.fromDate, { exact: true })).toHaveCount(0);
        if (width === 320) {
          const revenue = page.getByRole("article", { name: labels.statistical.metrics.recordedRevenue, exact: true });
          const money = new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(450000);
          expect(await revenue.getByText(money, { exact: true }).evaluate(element => element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight))).toBeLessThan(1.2);
        }
        if (width === 1440) {
          expect((await page.getByRole("heading", { name: labels.statistical.charts.businessTrend }).boundingBox())!.y).toBeLessThan(800);
        }
        await page.screenshot({ path: info.outputPath("overview.png"), fullPage: true, animations: "disabled" });
        const reconcile = page.getByRole("button", { name: labels.reportUi.moneyDetails, exact: true });
        const dialog = await checkDialog(page, reconcile);
        for (const key of ["depositRequired", "directPaymentPlanned", "bookingValue"] as const) {
          const row = dialog.getByText(labels.financial.flow[key], { exact: true }).locator("..");
          await expect(row).toContainText(new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US").format(amounts[key]));
        }
        await expect(dialog.getByText(labels.financial.directNote, { exact: true })).toBeVisible();
        await expect(dialog.getByText(labels.financial.fields.securityDeposit, { exact: true })).toBeVisible();
        await page.screenshot({ path: info.outputPath("reconciliation.png"), animations: "disabled" });
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(reconcile).toBeFocused();
        const references = page.getByRole("region", { name: labels.reportUi.referenceTools, exact: true });
        await checkDialog(page, references.getByRole("button", { name: labels.statistical.snapshot.title, exact: true }));
        await expect(page.getByText(labels.statistical.snapshot.description, { exact: true })).toBeVisible();
        await page.keyboard.press("Escape");
        await checkDialog(page, references.getByRole("button", { name: labels.statistical.detail.title, exact: true }));
        await expect(page.getByRole("dialog").getByRole("table")).toBeVisible();
        await page.keyboard.press("Escape");
        expect(state.writes).toEqual([]);
        expect(state.errors).toEqual([]);
      });

      test(`${role} financial popups keep results, page and period at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const state = await setupReport(page, { language, role, dark: role === "Staff" });
        await page.goto(`/${role.toLowerCase()}/reports/bookings?${period}&tab=financials`);
        const row = page.getByRole("article", { name: "MV-FIN-1", exact: true });
        await expect(row).toBeVisible();
        await expect(row.locator("details")).toHaveCount(0);
        await fits(page);
        const money = row.getByRole("button", { name: language === "vi" ? "Xem dòng tiền của MV-FIN-1" : "View money details for MV-FIN-1", exact: true });
        const dialog = await checkDialog(page, money);
        await expect(dialog.getByText(labels.financial.fields.sponsorSubsidy, { exact: true })).toBeVisible();
        await expect(dialog.getByText(labels.financial.fields.surchargesOutstanding, { exact: true })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(money).toBeFocused();
        const record = row.getByRole("button", { name: labels.financial.openBooking, exact: true });
        await record.click();
        const recordDialog = page.getByRole("dialog");
        await expect(recordDialog.getByRole("heading", { name: /MV-FIN-1/ }).last()).toBeVisible();
        await expect(recordDialog.getByText("Toyota Vios", { exact: true })).toBeVisible();
        await fits(page);
        await page.screenshot({ path: info.outputPath("booking-record.png"), animations: "disabled" });
        await page.keyboard.press("Escape");
        await expect(recordDialog).toHaveCount(0);
        await expect(record).toBeFocused();
        await expect(row).toBeVisible();
        await page.getByRole("button", { name: language === "vi" ? "Trang 2" : "Page 2", exact: true }).click();
        await expect(page.getByRole("article", { name: "MV-FIN-2", exact: true })).toBeVisible();
        expect(state.requests.at(-1)?.searchParams.get("fromDate")).toBe("2026-11-01");
        expect(state.requests.at(-1)?.searchParams.get("page")).toBe("2");
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: info.outputPath("financial-list.png"), fullPage: true, animations: "disabled" });
        expect(state.writes).toEqual([]);
        expect(state.errors).toEqual([]);
      });
    }
  }
  test(`custom period validates, cancels drafts and keeps URL filters (${language})`, async ({ page }) => {
    const state = await setupReport(page, { language });
    await page.goto(`/admin/reports?${period}`);
    await expect(page.getByRole("heading", { name: labels.financial.title, exact: true })).toBeVisible();
    const customize = page.getByRole("button", { name: labels.reportUi.customPeriod, exact: true });
    const dialog = await checkDialog(page, customize);
    await dialog.getByLabel(labels.statistical.period.fromDate, { exact: true }).fill("2026-11-26");
    await dialog.getByLabel(labels.statistical.period.toDate, { exact: true }).fill("2026-11-02");
    await dialog.getByRole("button", { name: labels.statistical.apply, exact: true }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("toDate")).toBe("2026-11-27");
    await dialog.getByRole("button", { name: labels.reportUi.cancel, exact: true }).click();
    await customize.click();
    await expect(dialog.getByLabel(labels.statistical.period.fromDate, { exact: true })).toHaveValue("2026-11-01");
    await dialog.getByLabel(labels.statistical.period.toDate, { exact: true }).fill("2026-11-15");
    await chooseDropdown(dialog.getByLabel(labels.statistical.period.granularity, { exact: true }), labels.statistical.period.week);
    await dialog.getByRole("button", { name: labels.statistical.apply, exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/toDate=2026-11-15&granularity=week/);
    await expect.poll(() => state.statisticsRequests.at(-1)?.searchParams.get("granularity")).toBe("week");
    expect(state.writes).toEqual([]);
  });

  for (const role of ["Admin", "Staff"]) {
    for (const width of [320, 1024]) {
      test(`${role} vehicle, user and operations reports keep controls usable at ${width}px (${language})`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const state = await setupReport(page, { language, role, dark: role === "Staff" });
        for (const section of ["vehicles", "users", "operations"] as const) {
          await page.goto(`/${role.toLowerCase()}/reports/${section}?${period}`);
          await expect(page.locator("main h1")).toHaveText(labels.navigation[section].label);
          if (section === "vehicles") await expect(page.getByRole("cell", { name: "Toyota Vios", exact: true })).toBeVisible();
          if (section === "users") {
            await expect(page.getByRole("cell", { name: "Nguyễn An", exact: true })).toBeVisible();
            await checkDialog(page, page.getByRole("button", { name: labels.verification.aria, exact: true }));
            await expect(page.getByRole("dialog").getByRole("heading", { name: labels.verification.otpTitle, exact: true })).toBeVisible();
            await expect(page.getByRole("dialog").getByRole("heading", { name: labels.verification.nidTitle, exact: true })).toBeVisible();
            await page.keyboard.press("Escape");
            await checkDialog(page, page.getByRole("button", { name: labels.userReport.viewEventTypes, exact: true }));
            await expect(page.getByRole("dialog").getByRole("table")).toBeVisible();
            await page.keyboard.press("Escape");
          }
          if (section === "operations") await expect(page.getByText("Nhân viên hỗ trợ", { exact: true })).toBeVisible();
          await fits(page);
          if (width === 320) await page.screenshot({ path: info.outputPath(`${section}.png`), fullPage: true, animations: "disabled" });
        }
        expect(state.errors).toEqual([]);
        expect(state.writes).toEqual([]);
      });
    }
  }

  test(`export popup preserves the requested CSV period (${language})`, async ({ page }) => {
    const state = await setupReport(page, { language });
    await page.goto(`/admin/reports?${period}`);
    await expect(page.getByRole("heading", { name: labels.financial.title, exact: true })).toBeVisible();
    const dialog = await checkDialog(page, page.getByRole("button", { name: labels.reportUi.exportTitle, exact: true }));
    const excelUrl = new URL(await dialog.getByRole("link").getAttribute("href") ?? "", page.url());
    expect(excelUrl.searchParams.get("fromDate")).toBe("2026-11-01");
    expect(excelUrl.searchParams.get("toDate")).toBe("2026-11-27");
    const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: labels.statistical.exportCsv, exact: true }).click()]);
    expect(download.suggestedFilename()).toBe("movevn-report-2026-11-01-2026-11-27.csv");
    expect(state.explorerRequests.at(-1)?.pathname).toBe("/api/reports/statistics/export");
    expect(state.writes).toEqual([]);
  });
}

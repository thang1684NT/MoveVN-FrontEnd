import { test, expect } from "@playwright/test";
import { setupReport as setup } from "../fixtures/report-presentation";

test("financial report distinguishes planned amounts, verified money and every result page", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  await expect(page.getByText("MV-FIN-1 · Toyota Vios")).toBeVisible();
  await page.getByRole("button", { name: "Xem dòng tiền của MV-FIN-1", exact: true }).click();
  await expect(page.getByText("Cọc tài sản · theo đơn").last()).toBeVisible();
  await expect(page.getByText("Tài trợ voucher cho chủ xe").last()).toBeVisible();
  await expect(page.getByText(/Hệ thống chưa xác nhận chủ xe đã thu/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Trang 2", exact: true }).click();
  await expect(page.getByText("MV-FIN-2 · Toyota Vios")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("page")).toBe("2");
  await page.getByRole("textbox", { name: "Tìm booking", exact: true }).fill("empty");
  await page.getByRole("button", { name: "Áp dụng bộ lọc", exact: true }).last().click();
  await expect(page.getByText("Không có dữ liệu phù hợp bộ lọc.", { exact: true })).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("page")).toBe("1");
  expect(state.requests.at(-1)?.searchParams.get("keyword")).toBe("empty");
  expect(state.errors).toEqual([]);
});

test("mobile staff view remains readable with large amounts and dark theme", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const state = await setup(page, { role: "Staff", dark: true });
  await page.goto("/staff/reports/bookings?tab=financials");
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toBeVisible();
  await page.getByRole("button", { name: "Xem dòng tiền của MV-FIN-1", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
  await page.screenshot({ path: "test-results/report-financials-mobile.png", fullPage: true });
  expect(state.errors).toEqual([]);
});

test("overview opens the detailed money report and preserves the period", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/reports/bookings?fromDate=2026-11-01&toDate=2026-11-27&granularity=day");
  await page.getByRole("button", { name: "Xem dòng tiền và đối chiếu từng đơn" }).click();
  await expect(page).toHaveURL(/tab=financials/);
  await expect(page.getByText("MV-FIN-1 · Toyota Vios")).toBeVisible();
  expect(state.requests.at(-1)?.searchParams.get("fromDate")).toBe("2026-11-01");
  expect(state.requests.at(-1)?.searchParams.get("toDate")).toBe("2026-11-27");
  await page.screenshot({ path: "test-results/report-financials-desktop.png", fullPage: true });
});

test("loading failures are shown as errors rather than zero balances", async ({ page }) => {
  await setup(page, { fail: true });
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByRole("alert").filter({ hasText: "Không thể tải dòng tiền" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tổng quan dòng tiền đặt xe" })).toHaveCount(0);
});

test("English report explains direct collection and missing backend data", async ({ page }) => {
  const state = await setup(page, { language: "en", missing: true });
  await page.goto("/admin/reports/bookings?tab=financials");
  await expect(page.getByText("Money details are unavailable. Update the server and refresh the report.").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Money details by booking" })).toBeVisible();
  expect(state.errors).toEqual([]);
});

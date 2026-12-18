import { test, expect, type Page } from "@playwright/test";

test.use({ locale: "vi-VN" });

async function openBooking(page: Page, start: string, end: string) {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "turnaround-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Khách kiểm thử", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
  })));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/availability")) data = { vehicleId: 1, turnaroundMinutes: 60, busyPeriods: [{
      type: "booking", startDate: "2030-10-03", endDate: "2030-10-03",
      startAt: "2030-10-03T01:00:00Z", endAt: "2030-10-03T03:00:00Z",
      unavailableFrom: "2030-10-03T00:00:00Z", unavailableUntil: "2030-10-03T04:00:00Z",
    }] };
    else if (path.endsWith("/vehicles/1")) data = {
      id: 1, brandName: "Honda", modelName: "City", pricePerDay: 500000, currentPricePerDay: 500000,
      depositPercent: 20, platformFeeType: "Percent", platformFeeValue: 10, latitude: 10, longitude: 106,
      address: "TP HCM", images: [], features: [], status: "Approved",
    };
    else if (path.includes("pricing-quote")) data = { quoteId: "test", totalDynamicPrice: 500000, dailyPrices: [] };
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [], freeKm: 5, perKm: 10000, maxKm: 50 };
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto(`/customer/bookings/new?vehicleId=1&startDate=${start}&endDate=${end}`);
  await page.getByText("Thời gian thuê", { exact: true }).click();
  return page.getByRole("dialog", { name: "Chọn thời gian thuê" });
}

test("at 21:55 pickup starts at 23:00 even without another trip", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2030-10-05T21:55:00+07:00"));
  const dialog = await openBooking(page, "2030-10-05T22:00", "2030-10-06T22:00");
  const pickup = dialog.getByText("Giờ nhận xe", { exact: true }).locator("..");
  await pickup.getByRole("button").first().click();
  await expect(pickup.getByRole("button", { name: "22:00", exact: true }).last()).toBeDisabled();
  await pickup.getByRole("button", { name: "23:00", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Hoàn tất", exact: true })).toBeEnabled();
});

test("booking picker disables pickup during preparation and enables exactly 11:00", async ({ page }) => {
  const dialog = await openBooking(page, "2030-10-03T10:00", "2030-10-03T13:00");
  await expect(dialog.getByRole("button", { name: "3", exact: true })).toBeEnabled();
  const pickup = dialog.getByText("Giờ nhận xe", { exact: true }).locator("..");
  await pickup.getByRole("button").first().click();
  await expect(pickup.getByRole("button", { name: "10:00", exact: true }).last()).toBeDisabled();
  await expect(pickup.getByRole("button", { name: "11:00", exact: true })).toBeEnabled();
  await pickup.getByRole("button", { name: "11:00", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Hoàn tất", exact: true })).toBeEnabled();
});

test("booking picker disables return too close to a following 08:00 pickup", async ({ page }) => {
  const dialog = await openBooking(page, "2030-10-03T05:00", "2030-10-03T07:00");
  const returned = dialog.getByText("Giờ trả xe", { exact: true }).locator("..");
  await returned.getByRole("button").first().click();
  await expect(returned.getByRole("button", { name: "07:00", exact: true }).last()).toBeEnabled();
  await expect(returned.getByRole("button", { name: "08:00", exact: true })).toBeDisabled();
});

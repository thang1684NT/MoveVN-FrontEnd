import { expect, test, type Page } from "@playwright/test";

async function mockVehicle(page: Page, extra: Record<string, unknown> = {}, path = "/owner/vehicles/25") {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  const user = { userId: 902, fullName: "Mock Owner", roles: ["Owner"], status: "Active", isEmailVerified: true };
  await page.addInitScript(user => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_active_role", "Owner");
    localStorage.setItem("movevn_auth_session", JSON.stringify({ user, token: { accessToken: "mock-only", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" } }));
  }, user);
  const vehicle = { id: 25, ownerId: 902, brandId: 1, brandName: "Honda", modelId: 2, modelName: "City UI Fixture", variantId: 3, variantName: "RS",
    vehicleType: "Car", year: 2024, licensePlate: "UI-ONLY-25", transmission: "Automatic", fuelType: "Gasoline", seatCount: 5, bodyType: "Sedan",
    address: "Đà Nẵng", areaName: "Đà Nẵng - Hải Châu", latitude: null, longitude: null,
    status: "Approved", pricePerDay: 500000, depositPercent: 30, securityRequiresDeposit: false,
    images: [], features: [], documents: [], surchargePolicies: [], pricingMode: "Fixed", createdAt: "2026-06-01T00:00:00Z", ...extra };
  await page.routeWebSocket("**/*", socket => socket.close());
  // Fulfil all API calls locally, including writes, so no request can touch a real DB.
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/hubs/")) {
      let data: unknown = [];
      if (url.pathname === "/api/vehicles/25" || url.pathname === "/api/public/vehicles/25") data = vehicle;
      else if (url.pathname.endsWith("/availability")) data = { vehicleId: 25, busyPeriods: [] };
      else if (url.pathname.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
      else if (url.pathname.endsWith("/auth/me")) data = user;
      return route.fulfill({ json: { status: true, code: "OK", data } });
    }
    if (url.origin !== "http://localhost:5173") return route.abort();
    return route.continue();
  });
  await page.goto(path);
  return errors;
}

test("owner vehicle detail renders with no images, documents or surcharges", async ({ page }) => {
  const errors = await mockVehicle(page);
  await expect.poll(async () => errors[0] ?? (await page.getByRole("heading", { name: "Honda City UI Fixture", exact: true }).isVisible() ? "ready" : "loading")).toBe("ready");
  expect(errors).toEqual([]);
});

test("owner vehicle detail renders its document and surcharge data", async ({ page }) => {
  const errors = await mockVehicle(page, {
    documents: [{ id: 1, isCurrent: true, verificationStatus: "Verified", fileUrl: "/fixture-document.png", ocrConfidence: .96, ocrLicensePlate: "UI-ONLY-25", ocrBrand: "Honda", ocrModel: "City" }],
    surchargePolicies: [{ id: 1, feeType: "LateReturn", name: "Phí trả trễ", calculationMethod: "PerHour", unitPrice: 50000, lateGraceHours: 1, lateDayThresholdHours: 4, lateDailyRate: 500000, isActive: true }],
  });
  await expect.poll(async () => errors[0] ?? (await page.getByText("UI-ONLY-25", { exact: true }).first().isVisible() ? "ready" : "loading")).toBe("ready");
  expect(errors).toEqual([]);
});

test("owner vehicle detail renders when the vehicle has map coordinates", async ({ page }) => {
  const errors = await mockVehicle(page, { latitude: 16.0471, longitude: 108.2062 });
  await expect.poll(async () => errors[0] ?? (await page.locator(".leaflet-container").isVisible() ? "ready" : "loading")).toBe("ready");
  expect(errors).toEqual([]);
});

for (const path of ["/owner/vehicles/25", "/vehicle/25"]) {
  test(`${path} keeps rendering while the map expands and closes`, async ({ page }) => {
    const errors = await mockVehicle(page, { latitude: 16.0474535, longitude: 108.2093599 }, path);
    await expect.poll(async () => errors[0] ?? (await page.locator(".leaflet-container").isVisible() ? "ready" : "loading")).toBe("ready");
    await page.getByRole("button", { name: "Mở rộng bản đồ", exact: true }).click();
    await expect(page.locator(".leaflet-container")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Đóng", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect(page.getByRole("button", { name: "Đóng", exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

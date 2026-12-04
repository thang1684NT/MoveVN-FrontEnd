import { expect, test } from "@playwright/test";

for (const [pricingMode, savedMin, savedMax, expectedMin, expectedMax] of [
  ["Fixed", null, null, 136500, 178500],
  ["Auto", 140000, 170000, 140000, 170000],
] as const) {
  test(`edit vehicle automatic pricing uses the right range for ${pricingMode}`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("movevn-lang", "vi");
      localStorage.setItem("movevn_active_role", "Owner");
      localStorage.setItem("movevn_auth_session", JSON.stringify({
        token: { accessToken: "test-only", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
        user: { userId: 10, fullName: "Test Owner", roles: ["Owner"], status: "Active", isEmailVerified: true },
      }));
    });

    await page.route("**/api/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      let data: unknown = [];
      if (pathname === "/api/vehicles/42") {
        data = {
          id: 42, ownerId: 10, brandId: 1, brandName: "Honda", modelId: 2, modelName: "Air Blade",
          vehicleType: "Motorbike", year: 2024, licensePlate: "TEST-42", areaId: 1, address: "Test address",
          status: "Approved", features: [], images: [], documents: [], pricePerDay: 155000, depositPercent: 20,
        };
      } else if (pathname === "/api/vehicles/42/pricing") {
        data = {
          pricingMode, fixedPricePerDay: 155000, autoMinPrice: savedMin, autoMaxPrice: savedMax,
          suggestion: { hasSuggestion: true, suggestedMinPrice: 136500, suggestedMaxPrice: 178500 },
        };
      } else if (pathname.endsWith("/areas")) {
        data = [{ id: 1, province: "Đà Nẵng", district: "Hải Châu", pricingRegionCode: "DANANG" }];
      }
      await route.fulfill({ json: { status: true, data } });
    });

    await page.goto("/owner/vehicles/42/edit");
    await page.getByRole("button", { name: "Giá & địa chỉ" }).click();
    await page.getByRole("button", { name: "Giá tự động", exact: true }).click();
    await expect(page.getByLabel("Giá tối thiểu")).toHaveValue(String(expectedMin));
    await expect(page.getByLabel("Giá tối đa")).toHaveValue(String(expectedMax));
    await expect(page.getByRole("button", { name: "Lưu giá & địa chỉ" })).toBeEnabled();
  });
}

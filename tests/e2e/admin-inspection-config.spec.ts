import { test, expect } from "@playwright/test";

test("admin independently enables inspection reviews and saves waiting hours", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "test-admin", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Admin", email: "admin@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
  })));
  const definitions = [
    ["checkin_report_auto_confirm_enabled", "Tự duyệt biên bản nhận xe (check-in)", "bool", "false"],
    ["checkin_report_auto_confirm_hours", "Thời gian chờ tự duyệt check-in (giờ)", "int", "1"],
    ["checkout_report_auto_confirm_enabled", "Tự duyệt biên bản trả xe (check-out)", "bool", "false"],
    ["checkout_report_auto_confirm_hours", "Thời gian chờ tự duyệt check-out (giờ)", "int", "1"],
  ];
  let configs = definitions.map(([configKey, displayName, dataType, configValue], i) => ({
    id: i + 1, configKey, displayName, dataType, configValue, category: "Booking", description: "Tính từ phiên bản biên bản mới nhất.", updatedAt: new Date().toISOString(),
  }));
  let saved: { items: { configKey: string; configValue: string }[] } | undefined;
  await page.route("**/api/**", async route => {
    const request = route.request();
    let data: unknown = {};
    if (new URL(request.url()).pathname === "/api/admin/config") {
      if (request.method() === "PUT") {
        saved = request.postDataJSON();
        configs = configs.map(item => ({ ...item, configValue: saved!.items.find(v => v.configKey === item.configKey)?.configValue ?? item.configValue }));
      }
      data = configs;
    }
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/admin/system-config");
  await page.getByRole("button", { name: definitions[0][1], exact: true }).click();
  await page.getByRole("spinbutton", { name: definitions[1][1], exact: true }).fill("2");
  await page.getByRole("button", { name: definitions[2][1], exact: true }).click();
  await page.getByRole("spinbutton", { name: definitions[3][1], exact: true }).fill("1");
  await page.getByRole("button", { name: /Lưu thay đổi/ }).click();
  await expect.poll(() => saved?.items).toEqual(expect.arrayContaining([
    { configKey: definitions[0][0], configValue: "true" },
    { configKey: definitions[1][0], configValue: "2" },
    { configKey: definitions[2][0], configValue: "true" },
  ]));
});

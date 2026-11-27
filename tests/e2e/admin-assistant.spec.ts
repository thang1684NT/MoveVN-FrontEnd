import { test, expect } from "@playwright/test";

test.use({ locale: "vi-VN" });

test("admin selects chatbot model and key, saves priority and sees model test result", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "test-only", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 1, fullName: "Test Admin", email: "test@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
  })));
  const data = {
    providers: [{ id: 1, code: "groq", name: "Groq", isEnabled: true }],
    models: [
      { id: 1, providerId: 1, modelCode: "openai/gpt-oss-120b", modelType: "chat", isEnabled: true, supportsJson: true },
      { id: 2, providerId: 1, modelCode: "embedding-only", modelType: "embedding", isEnabled: true, supportsJson: false },
    ],
    providerKeys: [{ id: 1, providerId: 1, name: "Groq main", hasKey: true, isActive: true, priority: 1 },
      { id: 2, providerId: 1, name: "Disabled key", hasKey: true, isActive: false, priority: 0 }],
    tasks: [{ id: 1, code: "vehicle_chatbot", name: "Chatbot", taskType: "chat", isEnabled: true }],
    promptTemplates: [],
    taskConfigs: [{ id: 1, taskId: 1, providerId: 1, modelId: 1, providerKeyId: 1, temperature: 0.1,
      topP: 1, maxTokens: 4096, timeoutSeconds: 30, isActive: true, priority: 10 }],
  };
  let saved: Record<string, unknown> | undefined;
  let rolloutSaved: Record<string, unknown> | undefined;
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let response: unknown = {};
    if (path.endsWith("/assistant/admin/rollout")) {
      if (request.method() === "PUT") rolloutSaved = request.postDataJSON();
      response = rolloutSaved ?? { enabled: true, rolloutPercent: 5, killSwitch: false };
    } else if (path.endsWith("/assistant/admin/metrics")) response = { windowMinutes: 60, accepted: 12, completed: 10, failed: 0, queued: 2, projecting: 0, admissionRejected: 0, p95NormalMs: 12000, p95ComplexMs: null, p95SmallTalkMs: 1000 };
    else if (path.endsWith("/system-config")) response = data;
    else if (path.endsWith("/task-configs/1/test")) response = {
      ok: true, provider: "groq", model: "openai/gpt-oss-120b", latency_ms: 123, message: "Xin chao!", purpose: "vehicle_chatbot",
    };
    else if (path.endsWith("/task-configs/1") && request.method() === "PUT") {
      saved = request.postDataJSON(); Object.assign(data.taskConfigs[0], saved); response = data.taskConfigs[0];
    } else if (path.includes("notifications")) response = { items: [], totalCount: 0, unreadCount: 0 };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: true, data: response }) });
  });
  await page.goto("/admin/ai-system");
  await expect(page.getByRole("region", { name: "Triển khai chatbot V3" })).toContainText("12.0s");
  await page.getByRole("spinbutton", { name: "Tỷ lệ hội thoại V3 (%)" }).fill("25");
  await page.getByRole("button", { name: "Lưu triển khai chatbot", exact: true }).click();
  await expect(page.getByText("Đã lưu triển khai chatbot.", { exact: true })).toBeVisible();
  expect(rolloutSaved).toEqual({ enabled: true, rolloutPercent: 25, killSwitch: false });
  await page.getByRole("button", { name: "Xem định tuyến", exact: true }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  const models = page.getByRole("combobox", { name: /^Model hoàn tất/ });
  await expect(models).toHaveValue("1");
  await expect(models.locator("option")).toHaveText(["Chọn model", "openai/gpt-oss-120b"]);
  await expect(page.getByRole("combobox", { name: /^API key/ }).locator("option")).toHaveText(["Auto theo priority", "Groq main · p1"]);
  await page.getByRole("spinbutton", { name: "Priority (thấp = ưu tiên)" }).fill("1");
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByText("Đã lưu cấu hình AI.", { exact: true })).toBeVisible();
  expect(saved?.priority).toBe(1);
  expect(saved?.modelId).toBe(1);
  expect(saved?.providerKeyId).toBe(1);
  await page.getByRole("button", { name: "Test", exact: true }).click();
  await expect(page.getByText("OK · 123ms · groq/openai/gpt-oss-120b", { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("admin-chatbot-config.png"), fullPage: true });
});

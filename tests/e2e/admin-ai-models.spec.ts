import { test, expect, type Page } from "@playwright/test";

test.use({ locale: "vi-VN" });

function fixture() {
  return {
    providers: [{ id: 1, code: "gemini", name: "Gemini", isEnabled: true }],
    providerKeys: [{ id: 1, providerId: 1, name: "Main key", hasKey: true, isActive: true, priority: 1 }],
    models: [
      { id: 1, providerId: 1, modelCode: "expired-model", displayName: "Expired model", modelType: "chat", isEnabled: true, supportsJson: true },
      { id: 2, providerId: 1, modelCode: "healthy-model", displayName: "Healthy model", modelType: "chat", isEnabled: true, supportsJson: true },
    ],
    tasks: [{ id: 1, code: "query_parser", name: "Query parser", taskType: "chat", isEnabled: true }],
    promptTemplates: [],
    taskConfigs: [
      { id: 1, taskId: 1, providerId: 1, modelId: 1, providerKeyId: 1, stepModel: null as string | null, temperature: 0, topP: 1, isActive: true, priority: 1, fallbackOrder: 1, timeoutSeconds: 10 },
      { id: 2, taskId: 1, providerId: 1, modelId: 2, providerKeyId: 1, stepModel: "expired-model" as string | null, temperature: 0, topP: 1, isActive: true, priority: 2, fallbackOrder: 1, timeoutSeconds: 10 },
    ],
  };
}

async function authenticate(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "test-admin", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 1, fullName: "Admin", email: "admin@example.invalid", roles: ["Admin"], status: "Active", isEmailVerified: true },
    }));
  });
}

test("admin confirms removal, sees server errors, and retries without losing the backup model", async ({ page }, testInfo) => {
  await authenticate(page);
  const data = fixture();
  let deletions = 0;
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "DELETE" && path.endsWith("/models/1")) {
      deletions++;
      if (deletions === 1) return route.fulfill({ status: 500, json: { status: false, message: "Temporary delete failure" } });
      data.models = data.models.filter((model) => model.id !== 1);
      data.taskConfigs = data.taskConfigs.filter((config) => config.modelId !== 1).map((config) => ({ ...config, stepModel: null }));
    }
    await route.fulfill({ json: { status: true, data: path.endsWith("/system-config") ? data : {} } });
  });
  await page.goto("/admin/ai-system?section=models");
  const expiredRow = page.getByRole("row").filter({ hasText: "expired-model" });
  await expiredRow.getByRole("button", { name: "Gỡ model", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Gỡ model", exact: true });
  await expect(dialog).toContainText("Expired model");
  await expect(dialog).toContainText("1 cấu hình dùng model này sẽ bị gỡ");
  await expect(dialog).toContainText("1 cấu hình dùng model này để lập bước");
  await page.screenshot({ path: testInfo.outputPath("remove-model-confirmation.png"), fullPage: true });
  await dialog.getByRole("button", { name: "Hủy", exact: true }).click();
  expect(deletions).toBe(0);
  await expiredRow.getByRole("button", { name: "Gỡ model", exact: true }).click();
  await dialog.getByRole("button", { name: "Gỡ model", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Temporary delete failure");
  await expect(expiredRow).toHaveCount(1);
  await dialog.getByRole("button", { name: "Gỡ model", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(expiredRow).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: "healthy-model" })).toHaveCount(1);
  expect(deletions).toBe(2);
});

test("admin can test the primary query parser fallback from routing", async ({ page }) => {
  await authenticate(page);
  const data = fixture();
  let tested = false;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/task-configs/1/test-fallback")) tested = true;
    await route.fulfill({ json: { status: true, data: path.endsWith("/system-config") ? data :
      { ok: true, provider: "gemini", model: "healthy-model", latency_ms: 20, message: "Fallback -> config 2" } } });
  });
  await page.goto("/admin/ai-system?section=routing");
  await page.getByRole("button", { name: "Test fallback", exact: true }).click();
  await expect.poll(() => tested).toBe(true);
  await expect(page.getByTitle("Fallback -> config 2", { exact: true })).toBeVisible();
});

test("embedding fallback test requires a backup with the same vector model", async ({ page }) => {
  await authenticate(page);
  const data = fixture();
  data.tasks[0].code = "embedding";
  data.models.forEach((model) => { model.modelType = "embedding"; });
  await page.route("**/api/**", async (route) => route.fulfill({ json: { status: true, data:
    new URL(route.request().url()).pathname.endsWith("/system-config") ? data : {} } }));
  await page.goto("/admin/ai-system?section=routing");
  await expect(page.getByRole("heading", { name: "embedding", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Test fallback", exact: true })).toHaveCount(0);
  data.taskConfigs[1].modelId = 1;
  await page.reload();
  await expect(page.getByRole("button", { name: "Test fallback", exact: true })).toHaveCount(1);
});

test("admin saves and tests an OrcaRouter chatbot with its selected key and tool-capable model", async ({ page }) => {
  await authenticate(page);
  const base = fixture();
  const data = {
    ...base,
    providers: [{ ...base.providers[0], code: "orcarouter", name: "OrcaRouter", baseUrl: "https://orcarouter.invalid/v1" }],
    providerKeys: [{ ...base.providerKeys[0], name: "TestOcra" }],
    models: base.models.map((model) => ({ ...model, supportsTools: true })),
    tasks: [{ ...base.tasks[0], code: "vehicle_chatbot", name: "Chatbot xe" }],
  };
  let saved: Record<string, unknown> | undefined;
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let result: unknown = {};
    if (path.endsWith("/system-config")) result = data;
    else if (path.endsWith("/task-configs/1") && req.method() === "PUT") {
      saved = req.postDataJSON();
      Object.assign(data.taskConfigs[0], saved);
      result = data.taskConfigs[0];
    } else if (path.endsWith("/task-configs/1/test")) result = {
      ok: true, purpose: "vehicle_chatbot", provider: "orcarouter", model: "expired-model", latency_ms: 25, message: "Xin chào!",
    };
    await route.fulfill({ json: { status: true, data: result } });
  });
  await page.goto("/admin/ai-system?section=routing");
  await page.getByRole("button", { name: "Sửa", exact: true }).first().click();
  await expect(page.getByText("Hỗ trợ Groq, Gemini, OpenRouter, OrcaRouter và Cerebras. OrcaRouter/Cerebras cần Base URL và API key đang bật.", { exact: true })).toBeVisible();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("combobox", { name: /^Nhà cung cấp/ })).toHaveValue("1");
  await expect(drawer.getByRole("combobox", { name: /^Model hoàn tất/ }).locator("option:checked")).toHaveText("expired-model · Tools");
  await expect(drawer.getByRole("combobox", { name: /^API key/ }).locator("option:checked")).toHaveText("TestOcra · p1");
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByText("Đã lưu cấu hình AI.", { exact: true })).toBeVisible();
  expect(saved).toMatchObject({ providerId: 1, modelId: 1, providerKeyId: 1, stepModel: null });
  await page.getByRole("button", { name: "Test", exact: true }).first().click();
  await expect(page.getByText("OK · 25ms · orcarouter/expired-model", { exact: true })).toBeVisible();
});

test("OrcaRouter provider requires a Base URL before saving", async ({ page }) => {
  await authenticate(page);
  const base = fixture();
  const data = { ...base, providers: [{ ...base.providers[0], code: "orcarouter", name: "OrcaRouter", baseUrl: null as string | null }] };
  let saved: Record<string, unknown> | undefined;
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith("/providers/1") && req.method() === "PUT") {
      saved = req.postDataJSON();
      Object.assign(data.providers[0], saved);
    }
    await route.fulfill({ json: { status: true, data: path.endsWith("/system-config") ? data : data.providers[0] } });
  });
  await page.goto("/admin/ai-system?section=providers");
  await page.getByRole("button", { name: "Sửa", exact: true }).first().click();
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  expect(saved).toBeUndefined();
  await page.getByRole("textbox", { name: /^Base URL/ }).fill("https://orcarouter.invalid/v1");
  await expect(page.getByText("Nhập Base URL API OrcaRouter. Hệ thống tự thêm /chat/completions khi gọi chatbot.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByText("Đã lưu cấu hình AI.", { exact: true })).toBeVisible();
  expect(saved).toMatchObject({ code: "orcarouter", baseUrl: "https://orcarouter.invalid/v1" });
});

test("admin connects Cerebras and adds the Qwen and GPT OSS model presets", async ({ page }, testInfo) => {
  await authenticate(page);
  const data = fixture();
  let savedProvider: Record<string, unknown> | undefined;
  const savedModels: Record<string, unknown>[] = [];
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    let result: unknown = {};
    if (path.endsWith("/system-config")) result = data;
    else if (path.endsWith("/providers") && req.method() === "POST") {
      const provider = { ...req.postDataJSON(), id: 2 };
      savedProvider = provider;
      data.providers.push(provider);
      result = provider;
    } else if (path.endsWith("/models") && req.method() === "POST") {
      const model = { ...req.postDataJSON(), id: 3 + savedModels.length };
      savedModels.push(model);
      data.models.push(model);
      result = model;
    }
    await route.fulfill({ json: { status: true, data: result } });
  });
  await page.goto("/admin/ai-system?section=providers");
  await page.getByRole("button", { name: "Thêm Cerebras", exact: true }).click();
  let drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("textbox", { name: "Mã", exact: true })).toHaveValue("cerebras");
  await expect(drawer.getByRole("textbox", { name: /^Base URL/ })).toHaveValue("https://api.cerebras.ai/v1");
  await drawer.getByRole("button", { name: "Thêm mới", exact: true }).click();
  await expect(page.getByRole("button", { name: "Thêm Cerebras", exact: true })).toHaveCount(0);
  expect(savedProvider).toMatchObject({ code: "cerebras", baseUrl: "https://api.cerebras.ai/v1", isEnabled: true });

  await page.goto("/admin/ai-system?section=models");
  for (const preset of [
    { label: "Thêm Qwen 3.8 27B", code: "qwen-3.8-27b" },
    { label: "Thêm GPT OSS 120B", code: "gpt-oss-120b" },
  ]) {
    await page.getByRole("button", { name: preset.label, exact: true }).click();
    drawer = page.getByRole("dialog");
    await expect(drawer.getByRole("textbox", { name: "Mã model", exact: true })).toHaveValue(preset.code);
    await expect(drawer.getByRole("checkbox", { name: /^Hỗ trợ tool calling/ })).toBeChecked();
    await drawer.getByRole("button", { name: "Thêm mới", exact: true }).click();
    await expect(page.getByRole("button", { name: preset.label, exact: true })).toHaveCount(0);
  }
  expect(savedModels).toEqual(expect.arrayContaining([
    expect.objectContaining({ providerId: 2, modelCode: "qwen-3.8-27b", modelType: "chat", supportsJson: true, supportsTools: true, supportsStreaming: true }),
    expect.objectContaining({ providerId: 2, modelCode: "gpt-oss-120b", modelType: "chat", supportsJson: true, supportsTools: true, supportsStreaming: true }),
  ]));
  await page.screenshot({ path: testInfo.outputPath("cerebras-models.png"), fullPage: true });
});

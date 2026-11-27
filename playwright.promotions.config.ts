import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "admin-promotions.spec.ts",
  outputDir: "../.test-artifacts/promotions-ui",
  timeout: 30_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5287", timezoneId: "Asia/Ho_Chi_Minh", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5287 --strictPort",
    url: "http://127.0.0.1:5287", timeout: 60_000, reuseExistingServer: false,
  },
});

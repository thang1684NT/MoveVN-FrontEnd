import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e", testMatch: "turnaround-ui.spec.ts", timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:5273", channel: "chrome", timezoneId: "Asia/Ho_Chi_Minh" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 5273 --strictPort", url: "http://127.0.0.1:5273", timeout: 60_000, reuseExistingServer: false },
});

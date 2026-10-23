import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e", testMatch: "owner-calendar.spec.ts", timeout: 30000, workers: 2,
  use: { baseURL: "http://127.0.0.1:5294", channel: "chrome", timezoneId: "America/Los_Angeles", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium", channel: "chrome" } },
  ],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 5294 --strictPort", url: "http://127.0.0.1:5294", timeout: 60000, reuseExistingServer: false },
});

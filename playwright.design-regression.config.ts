import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["owner-analytics.spec.ts", "owner-calendar.spec.ts", "owner-support.spec.ts", "review-reply.spec.ts", "public-profile.spec.ts", "report-center.spec.ts", "violations.spec.ts", "booking-pricing.spec.ts", "checkout-revision-ui.spec.ts"],
  timeout: 30_000,
  workers: 2,
  outputDir: "test-results/design-regression",
  reporter: [["list"], ["json", { outputFile: "test-results/design-regression-results.json" }]],
  use: { baseURL: "http://127.0.0.1:5296", channel: "chrome", timezoneId: "Asia/Ho_Chi_Minh", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 960 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 5296 --strictPort", url: "http://127.0.0.1:5296", reuseExistingServer: true },
});

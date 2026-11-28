import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["report-center.spec.ts", "owner-analytics.spec.ts", "report-vehicle-details.spec.ts"],
  timeout: 40_000, expect: { timeout: 10_000 }, workers: 2, fullyParallel: true,
  outputDir: "test-results/report-redesign/extended-pages", reporter: "list",
  use: { baseURL: "http://127.0.0.1:5298", timezoneId: "Asia/Ho_Chi_Minh", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "chrome", use: { channel: "chrome", viewport: { width: 1440, height: 1000 } } },
    { name: "webkit", use: { browserName: "webkit", isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5298 --strictPort`, url: "http://127.0.0.1:5298", reuseExistingServer: true },
});

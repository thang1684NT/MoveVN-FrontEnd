import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["responsive-layout.spec.ts", "responsive-content.spec.ts"],
  timeout: 35_000,
  workers: 2,
  fullyParallel: true,
  outputDir: "test-results/responsive-layout/checks",
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5298", timezoneId: "Asia/Ho_Chi_Minh", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "chrome", use: { browserName: "chromium", channel: "chrome" } },
    { name: "webkit", use: { browserName: "webkit", isMobile: true, hasTouch: true } },
  ],
  webServer: { command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5298 --strictPort`, url: "http://127.0.0.1:5298", reuseExistingServer: true },
});

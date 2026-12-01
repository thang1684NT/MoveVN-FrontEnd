import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "responsive-routes.spec.ts",
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  outputDir: "test-results/responsive-sweep/checks",
  reporter: [["list"], ["json", { outputFile: "test-results/responsive-sweep/results.json" }]],
  use: { baseURL: "http://127.0.0.1:5298", channel: "chrome", timezoneId: "Asia/Ho_Chi_Minh", screenshot: "only-on-failure" },
  projects: [
    { name: "english", use: { locale: "en-US" } },
    { name: "vietnamese", use: { locale: "vi-VN" } },
  ],
  webServer: { command: `"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5298 --strictPort`, url: "http://127.0.0.1:5298", reuseExistingServer: true },
});

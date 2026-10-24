import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "design-system.spec.ts",
  timeout: 30_000,
  workers: 3,
  fullyParallel: true,
  outputDir: "test-results/design-system",
  reporter: [["list"], ["json", { outputFile: "test-results/design-system-results.json" }]],
  use: { baseURL: "http://127.0.0.1:5296", channel: "chrome", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop-light", use: { viewport: { width: 1440, height: 960 } } },
    { name: "mobile-dark", use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 5296 --strictPort", url: "http://127.0.0.1:5296", reuseExistingServer: true },
});

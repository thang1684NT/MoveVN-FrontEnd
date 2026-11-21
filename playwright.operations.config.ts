import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["operations-design.spec.ts", "live-operations-dashboard.spec.ts", "notifications-page.spec.ts", "admin-user-statistics-ui.spec.ts", "support-quality.spec.ts", "finance-ui.spec.ts", "audit-navigation-ui.spec.ts", "contract-audit-ui.spec.ts", "traffic-fine-ui.spec.ts", "admin-assistant.spec.ts"],
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  outputDir: "test-results/operations-design",
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5296", channel: "chrome", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop-light", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile-dark", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 5296 --strictPort", url: "http://127.0.0.1:5296", reuseExistingServer: true },
});

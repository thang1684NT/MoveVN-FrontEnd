import { defineConfig, devices } from "@playwright/test";

// Live E2E config: real backend (http://localhost:5171) + real PostgreSQL test DB.
// Uses the locally available Playwright browser build (chromium headless shell 1223)
// because chromium-1243 cannot be downloaded on this machine (disk constraint).
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:5173",
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath:
        "C:\\Users\\duyhu\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1223\\chrome-headless-shell-win64\\chrome-headless-shell.exe",
    },
  },
  projects: [
    { name: "live", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});

import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. By default Playwright starts `npm run dev` (or reuses a running server on port 3000).
 * Set E2E_BASE_URL to test a deployed or already-running server instead.
 * Set E2E_SUPABASE_READY=1 only when the Supabase development project, the auth email settings
 * and the E2E_USER_* accounts are configured. Otherwise the Supabase-dependent specs are skipped.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.E2E_BROWSER_CHANNEL || undefined,
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: process.env.E2E_PRODUCTION_BUILD === "1" ? "npm run start" : "npm run dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});

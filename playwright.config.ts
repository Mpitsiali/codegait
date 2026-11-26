import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: a real browser clicks through the app.
 *   npm run e2e            all flows
 *   npm run e2e:screens    screenshots of every screen into e2e/screens/ (for design review)
 * Reuses `npm run dev` on :3000 if it is already running.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:3000",
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

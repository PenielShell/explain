import {defineConfig, devices} from "@playwright/test";

// In CI we point at a deployed Vercel preview; locally we build and serve.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const servesItself = !process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Stops a stray `test.only` from silently green-lighting a pull request.
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [["github"], ["html", {open: "never"}]]
    : [["list"]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{name: "chromium", use: {...devices["Desktop Chrome"]}}],
  webServer: servesItself
    ? {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      }
    : undefined,
});

import { defineConfig, devices } from "@playwright/test";

// Runs against a local production build, or against E2E_BASE_URL (e.g. the live site).
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npx next start -p 3100", url: baseURL, reuseExistingServer: false },
});

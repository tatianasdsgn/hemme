import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: process.env.PLAYWRIGHT_BROWSER === "webkit"
    ? [{ name: "webkit", use: devices["Desktop Safari"] }]
    : [{
        name: "chromium",
        use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL },
      }],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: { COURSE_DEMO: "true", LLM_MODE: "fixture" },
  },
});

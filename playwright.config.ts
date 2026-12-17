import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3001",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "npm --prefix backend run start:test",
      url: "http://localhost:4001/api/health",
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        PORT: "4001",
        FRONTEND_ORIGIN: "http://localhost:3001",
      },
    },
    {
      command: "npx --prefix frontend next dev -p 3001",
      url: "http://localhost:3001/login",
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        BACKEND_URL: "http://localhost:4001",
      },
    },
  ],
});

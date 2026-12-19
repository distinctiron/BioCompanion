import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT || 3000);

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run check:serve",
    // Ready when the check sign-in answers: a route handler, not a page, makes the app first, as when
    // the factory opens /__check/sign-in before anything else (e2e/check-inbox.spec.ts relies on it).
    url: `http://localhost:${port}/__check/sign-in?role=Teacher`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { PORT: String(port) },
  },
});

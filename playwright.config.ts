import { defineConfig, devices } from "@playwright/test";

const port = 3100; // Not 3000, so tests can run beside a dev server.

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${port}`, trace: "on-first-retry" },
  // Uses the installed Google Chrome, so there is no browser to download.
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
  webServer: {
    command: `npm run db:migrate && npm run build && npm start -- -p ${port}`,
    port,
    timeout: 120_000,
    env: { DATABASE_PATH: "data/e2e.db" },
  },
});

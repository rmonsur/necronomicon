import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  webServer: {
    command: "node scripts/serve-out.mjs",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});

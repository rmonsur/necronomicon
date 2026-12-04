import { defineConfig } from "@playwright/test";

// PORT lets parallel worktrees run the suite without sharing a server.
const PORT = process.env.PORT ?? "3100";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: "node scripts/serve-out.mjs",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});

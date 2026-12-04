import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next compiles JSX with the automatic runtime; match it so components can be called in tests.
  esbuild: { jsx: "automatic" },
  test: { include: ["test/**/*.test.ts"], testTimeout: 60000 },
});

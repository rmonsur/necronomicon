import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.next/**",
      "**/out/**",
      "examples/**/legacy/**",
      ".kiro/skills/**",
      "docs/**",
      "scripts/**",
      "**/scripts/**",
      "**/next-env.d.ts",
      "**/src/generated/**",
      "tribunal/.work/**",
      "tribunal/worktrees/**",
      "examples/*/dropin/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-console": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "ExportDefaultDeclaration", message: "Use named exports." },
      ],
      "max-lines": ["warn", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // I/O adapters own console output; Next.js requires default exports for pages.
    files: ["packages/cli/**", "packages/mcp-server/**", "**/*.test.ts", "**/test/**"],
    rules: { "no-console": "off" },
  },
  {
    // describe() callbacks legitimately wrap many cases.
    files: ["**/*.test.ts", "**/test/**"],
    rules: { "max-lines-per-function": "off" },
  },
  {
    files: ["apps/viewer/src/app/**/{page,layout,not-found}.tsx", "**/*.config.{ts,js,mjs}"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    // Drop-in entries are CommonJS so they can replace a legacy package unchanged.
    files: ["**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        require: "readonly",
        module: "writable",
        exports: "writable",
        process: "readonly",
      },
    },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    // Build and tool config files run in Node.
    files: ["**/*.config.{js,mjs}", "tribunal/**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        URL: "readonly",
        fetch: "readonly",
        setTimeout: "readonly",
        AbortSignal: "readonly",
      },
    },
  },
  {
    // Each capability is a single file by design: the viewer evaluates it as one module.
    files: ["examples/**/modern/src/**", "examples/**/drafts/**"],
    // The ini rewrite keeps the legacy control-character markers and dynamic section removal.
    rules: {
      "max-lines": "off",
      "max-lines-per-function": "off",
      "no-control-regex": "off",
      "@typescript-eslint/no-dynamic-delete": "off",
    },
  },
  {
    // Rewrites are judged as committed. Their drop-in declarations may mirror DefinitelyTyped's
    // overload style (W6), so this style-only rule is off for them.
    files: ["examples/**/modern/**/*.d.ts"],
    rules: { "@typescript-eslint/unified-signatures": "off" },
  },
  {
    // Page components in the viewer are single-screen compositions.
    files: ["apps/viewer/src/app/**/*.tsx"],
    rules: { "max-lines-per-function": "off" },
  },
  {
    // The sandbox deliberately executes user-edited code in the browser.
    files: ["apps/viewer/src/sandbox/**"],
    rules: { "no-new-func": "off", "no-implied-eval": "off" },
  },
);

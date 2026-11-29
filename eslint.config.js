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
      "docs/**",
      "scripts/**",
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
    files: ["apps/viewer/src/app/**/{page,layout}.tsx", "**/*.config.{ts,js,mjs}"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    // Each capability is a single file by design: the viewer evaluates it as one module.
    files: ["examples/**/modern/src/**", "examples/**/drafts/**"],
    rules: { "max-lines": "off", "max-lines-per-function": "off" },
  },
  {
    // The sandbox deliberately executes user-edited code in the browser.
    files: ["apps/viewer/src/sandbox/**"],
    rules: { "no-new-func": "off", "no-implied-eval": "off" },
  },
);

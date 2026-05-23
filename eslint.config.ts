// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettierConfig from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import localPlugin from "./tools/eslint-rules/src/index.js";

// Custom rules from @local-first-finance/eslint-rules are wired in here.
// Importing the source `.js` (post-tsc, post-vitest) means the rule is
// always available without needing the package to be built first.

export default defineConfig([
  // Global ignores — never lint generated, vendored, or user-data dirs.
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/.turbo/**",
      "**/.vite/**",
      "**/.tsbuildinfo",
      "**/*.tsbuildinfo",
      "data/**",
      "exports/**",
      "fixtures/sanitized/**",
      "tools/eslint-rules/src/__tests__/fixtures/**",
      "pnpm-lock.yaml",
      "**/routeTree.gen.ts",
      "**/schema.gen.ts",
      "**/migrations/**/*.sql",
    ],
  },

  // Base JS recommended.
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,tsx}"],
    plugins: { js },
    extends: ["js/recommended"],
  },

  // TypeScript recommended (non type-checked tier).
  ...tseslint.configs.recommended,

  // Allow underscore-prefixed parameters/locals to signal "deliberately
  // unused" (e.g. Phase 0 stub signatures that ignore their args).
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
    },
  },

  // Project-local plugin: enforce branded money types over `number`.
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    plugins: {
      "local-first-finance": localPlugin,
    },
    rules: {
      "local-first-finance/no-number-money": "error",
    },
  },

  // Prettier compatibility — must come last so it disables conflicting
  // stylistic rules.
  prettierConfig,
]);

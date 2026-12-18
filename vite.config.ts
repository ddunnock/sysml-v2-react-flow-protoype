// SPDX-License-Identifier: MIT
// Copyright (c) 2026 David Dunnock <dunnoda@gmail.com>
/** Enforces the standalone project layers and STD-004-TS §17 checks. */

import { defineConfig } from "vite-plus";
function restrict(
  ...blocked: string[]
): ["error", { patterns: ({ group: string[] } | { regex: string })[] }] {
  return ["error", { patterns: [{ group: ["../**", ...blocked] }] }];
}
export default defineConfig({
  test: { setupFiles: ["./test/setup.ts"] },
  fmt: {
    printWidth: 100,
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    sortImports: { internalPattern: ["^#/"] },
    ignorePatterns: [
      "docs/**",
      "preview.html",
      "dist/**",
      "test-results/**",
      "*.md",
      "THIRD_PARTY_NOTICES.txt",
      "pnpm-lock.yaml",
      ".idea/**",
    ],
  },
  lint: {
    plugins: ["typescript", "react", "import", "unicorn", "oxc", "jsx-a11y"],
    options: {
      typeAware: true,
      typeCheck: false,
      denyWarnings: true,
      reportUnusedDisableDirectives: "error",
    },
    ignorePatterns: ["dist/**", "test-results/**", "preview.html", "scripts/**"],
    categories: { correctness: "error", suspicious: "error" },
    rules: {
      complexity: ["error", 15],
      "max-params": ["error", 3],
      curly: "error",
      "no-console": "error",
      "no-param-reassign": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/consistent-type-exports": "error",
      "typescript/consistent-type-definitions": ["error", "type"],
      "typescript/explicit-function-return-type": ["error", { allowExpressions: true }],
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "typescript/no-unsafe-type-assertion": "error",
      "typescript/no-unnecessary-condition": "error",
      "import/no-default-export": "error",
      "oxc/no-barrel-file": "error",
      "unicorn/filename-case": ["error", { cases: { kebabCase: true, pascalCase: true } }],
      "react/react-in-jsx-scope": "off",
      "react/no-array-index-key": "error",
      "react/exhaustive-deps": "error",
      "react/rules-of-hooks": "error",
      "react/no-danger": "error",
      "no-restricted-imports": restrict(),
    },
    overrides: [
      {
        files: ["src/main.tsx", "test/visual/gallery.tsx", "examples/host/main.tsx"],
        rules: { "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }] },
      },
      // SVG groups have no native HTML control equivalents.
      { files: ["src/svg/*.tsx"], rules: { "jsx-a11y/prefer-tag-over-role": "off" } },
      {
        files: ["vite.config.ts", "playwright.config.ts"],
        rules: { "import/no-default-export": "off" },
      },
      {
        files: ["src/model/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            { patterns: [{ regex: "^[^#.]" }, { group: ["../**", "#/**", "!#/model/**"] }] },
          ],
        },
      },
      {
        files: ["src/svg/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                { regex: "^(@xyflow/|react-dom|node:|sysml-v2-react-flow-prototype/)" },
                { group: ["../**", "#/**", "!#/model/**", "!#/svg/**"] },
              ],
            },
          ],
        },
      },
      {
        files: ["src/browser/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                { regex: "^[^#.]" },
                { group: ["../**", "#/**", "!#/model/**", "!#/browser/**"] },
              ],
            },
          ],
        },
      },
      {
        files: ["src/notation/**"],
        rules: {
          "no-restricted-imports": restrict(
            "#/demo/**",
            "#/main.tsx",
            "#/diagnostics/**",
            "#/browser/**",
            "sysml-v2-react-flow-prototype/**",
          ),
        },
      },
      {
        files: ["test/visual/gallery.tsx", "tools/render-example.tsx"],
        rules: { "no-restricted-imports": restrict("#/**", "@xyflow/**") },
      },
      { files: ["src/diagnostics/**"], rules: { "no-console": "off" } },
      { files: ["**/*.test.*", "**/*.test-d.ts"], rules: { "no-restricted-imports": restrict() } },
    ],
  },
});

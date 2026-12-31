import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {},
  test: { include: ["{apps,packages}/*/**/*.{test,spec}.{ts,tsx,js,jsx}"] },
  lint: {
    plugins: cloudflare.plugins,
    env: cloudflare.env,
    ignorePatterns: [...cloudflare.ignorePatterns, "**/worker-configuration.d.ts"],
    options: { typeCheck: true },
    jsPlugins: [
      ...(cloudflare.jsPlugins ?? []),
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
    ],
    rules: {
      "react/jsx-no-target-blank": "off",
      "typescript/no-non-null-assertion": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        files: ["apps/**"],
        rules: { ...cloudflare.rules, "no-console": ["error", { allow: ["error"] }] },
      },
      ...(cloudflare.overrides ?? []).map(({ files, rules }) => ({
        files: files.map((pattern) => "apps/" + pattern),
        rules,
      })),
      {
        files: ["packages/*/src/*.test.ts"],
        rules: { "vitest/valid-expect": ["warn", { maxArgs: 2 }] },
      },
      { files: ["**/*.astro"], globals: { Astro: "readonly" } },
      { files: ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"], env: { svelte: true } },
      { files: ["**/*.vue"], env: { vue: true } },
    ],
  },
  run: {
    cache: true,
  },
});

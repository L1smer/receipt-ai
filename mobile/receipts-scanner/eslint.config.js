// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

/** Blocks imports of other layers, both as "@/layer/..." and as relative paths (ADR-002). */
const forbid = (files, layers, message) => ({
  files: files.map((layer) => `src/${layer}/**/*.{ts,tsx}`),
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: layers.flatMap((l) => [`@/${l}`, `@/${l}/**`, `../**/${l}`, `../**/${l}/**`]),
            message,
          },
        ],
      },
    ],
  },
});

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", "android/*", "ios/*", ".expo/*"],
  },
  forbid(
    ["app", "components"],
    ["db", "repositories", "services"],
    "Views only use viewmodels and components (ADR-002).",
  ),
  forbid(
    ["viewmodels"],
    ["app", "components", "db"],
    "ViewModels only use repositories, services and models (ADR-002).",
  ),
  forbid(
    ["services"],
    ["app", "components", "viewmodels", "repositories", "db"],
    "Services only use models (ADR-002).",
  ),
  forbid(
    ["repositories"],
    ["app", "components", "viewmodels", "services"],
    "Repositories only use db and models (ADR-002).",
  ),
]);

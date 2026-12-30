import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import { configs as litConfigs } from "eslint-plugin-lit";
import { configs as wcConfigs } from "eslint-plugin-wc";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist/", "coverage/", "packages/api/src/schema.ts"]),
  js.configs.recommended,
  {
    files: ["**/*.ts"],
    extends: [
      tseslint.configs.recommendedTypeChecked,
      litConfigs["flat/recommended"],
      wcConfigs["flat/recommended"],
    ],
    languageOptions: { parserOptions: { projectService: true } },
  },
  // The dependency direction: app -> components -> api (types only).
  {
    files: ["packages/api/**/*.ts"],
    rules: forbidImports({
      folders: "components|app",
      message: "packages/api must not import from components or app.",
    }),
  },
  {
    files: ["packages/components/**/*.ts"],
    rules: forbidImports(
      {
        folders: "app",
        message: "packages/components must not import from app.",
      },
      {
        folders: "api",
        message: "packages/components may import only types from api.",
        allowTypeImports: true,
      },
    ),
  },
);

/**
 * Rules that forbid imports of the given workspace folders, by package name or by relative path.
 */
function forbidImports(...restrictions) {
  const patterns = restrictions.map(({ folders, ...options }) => ({
    regex: `^(@camera-assistant/|(\\./)*(\\.\\./)+(packages/)?)(${folders})(/|$)`,
    ...options,
  }));
  return {
    "@typescript-eslint/no-restricted-imports": ["error", { patterns }],
    // The rule above does not see import() expressions.
    "no-restricted-syntax": [
      "error",
      ...patterns.map(({ regex, message }) => ({
        selector: `ImportExpression[source.value=/${regex.replaceAll("/", "\\/")}/]`,
        message,
      })),
    ],
  };
}

import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      // Deno edge functions are not browser code: they use Deno globals, URL
      // imports and `// @ts-nocheck`, so the web config below reports nonsense
      // there. They are linted with `deno lint` instead (`pnpm lint:functions`,
      // rules in deno.json).
      "supabase/functions",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      // `any` is all over the legacy data layer (800+ sites); as an error it
      // made lint permanently red so nobody read it. Warn instead — the
      // errors that remain (unused vars, hooks rules) are the real bugs.
      "@typescript-eslint/no-explicit-any": "warn",
      // Dead code is a bug waiting to happen: enable it, but allow the
      // conventional `_`-prefixed "unused on purpose" names and rest siblings.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
);
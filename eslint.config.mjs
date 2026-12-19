import tseslint from "typescript-eslint";
export default [
  { ignores: ["dist/**", "node_modules/**", "test-results/**"] },
  ...tseslint.configs.recommended,
  { rules: { "no-debugger": "error", "no-eval": "error", "no-implied-eval": "error" } },
];

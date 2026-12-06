import { FlatCompat } from "@eslint/eslintrc";
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...new FlatCompat({ baseDirectory: import.meta.dirname }).extends(
    "next/core-web-vitals",
    "next/typescript",
  ),
];
export default config;

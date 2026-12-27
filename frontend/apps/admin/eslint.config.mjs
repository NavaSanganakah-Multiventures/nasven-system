import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  { ignores: [".open-next/**", ".wrangler/**", ".next/**"] },
  {
    extends: [...next],
    rules: {
      // Temporary warn while existing data-fetch effects across 12 admin views
      // are refactored cleanly with Playwright verification; all other ESLint
      // errors strictly fail CI and next build.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

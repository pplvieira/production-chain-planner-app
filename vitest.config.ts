import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    reporter: "verbose",
    projects: [
      "packages/schema/vitest.config.ts",
      "packages/engine/vitest.config.ts",
      "apps/cli/vitest.config.ts",
      "apps/web/vitest.config.ts",
    ],
  },
});

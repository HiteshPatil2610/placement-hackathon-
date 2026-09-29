import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/blob/**/*.test.ts"], environment: "node", testTimeout: 45_000 },
});

import { configDefaults, defineConfig } from "vitest/config";
import path from "path";

/** Real Neon test branch and real private Vercel Blob store, never production. */
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/live-files/**/*.integration.test.ts"],
    exclude: [...configDefaults.exclude],
    setupFiles: ["./vitest.setup.ts", "./vitest.live-files.setup.ts", "./vitest.integration.setup.ts"],
    fileParallelism: false,
    testTimeout: 90_000,
    hookTimeout: 90_000,
  },
  resolve: { alias: { "@": path.resolve(__dirname, "./") } },
});

import { configDefaults, defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    // Database integration tests run only via `npm run test:integration`.
    exclude: [...configDefaults.exclude, '.claude/**', 'tests/integration/**', 'tests/blob/**', 'tests/live-files/**'],
  },
  // tsconfig keeps JSX as-is for Next to compile; tests compile it themselves,
  // so component tests can render to markup.
  oxc: {
    jsx: { runtime: 'automatic' },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});

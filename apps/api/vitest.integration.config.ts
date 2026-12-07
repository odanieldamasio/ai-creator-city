import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/**
 * Integration and authorization tests (research R12): the API runs in-process against a
 * disposable PostgreSQL container started once per run by `tests/support/global-setup.ts`.
 * Files run one at a time because they share that database and truncate it between tests.
 */
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['tests/integration/**/*.test.ts', 'tests/authz/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/support/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
    passWithNoTests: true,
  },
});

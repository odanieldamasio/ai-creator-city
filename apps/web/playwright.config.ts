import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/**
 * End-to-end and accessibility tests (research R12). Journeys run against the whole workspace
 * (`pnpm dev` at the repository root starts the API and the web app). Axe checks live in
 * `tests/e2e/support/a11y.ts`.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: 1,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // The API and the web app are started as two direct processes (not through Turborepo) so
  // Playwright can stop both cleanly. `pnpm test:e2e` builds `packages/contracts` first.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: 'pnpm --dir ../api dev',
          port: 4000,
          reuseExistingServer: !isCI,
          timeout: 180_000,
        },
        {
          command: 'pnpm dev',
          port: 3000,
          reuseExistingServer: !isCI,
          timeout: 180_000,
        },
      ],
});

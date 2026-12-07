import { defineConfig, devices } from '@playwright/test';
import { E2E_OWNER, e2eDatabaseUrl } from './tests/e2e/support/e2e-env';

const isCI = Boolean(process.env.CI);
// Ports of their own, so the tests run next to a `pnpm dev` session (3000/4000) without touching it.
const E2E_WEB_PORT = 3100;
const E2E_API_PORT = 4100;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${E2E_WEB_PORT}`;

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
  // The API and the web app run as two direct processes (not through Turborepo) so Playwright can
  // stop both cleanly. The API uses the e2e database, recreated with a known owner first; the web
  // app is a production build (kept apart from the `next dev` output) that proxies to that API.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: 'pnpm --dir ../api e2e:prepare && pnpm --dir ../api start',
          port: E2E_API_PORT,
          reuseExistingServer: false,
          timeout: 240_000,
          env: {
            DATABASE_URL: e2eDatabaseUrl(),
            API_PORT: String(E2E_API_PORT),
            APP_ORIGIN: baseURL,
            LOG_LEVEL: 'warn',
            E2E_OWNER_EMAIL: E2E_OWNER.email,
            E2E_OWNER_PASSWORD: E2E_OWNER.password,
          },
        },
        {
          command: `pnpm exec next build && pnpm exec next start --port ${E2E_WEB_PORT}`,
          port: E2E_WEB_PORT,
          reuseExistingServer: false,
          timeout: 240_000,
          env: { API_INTERNAL_URL: `http://localhost:${E2E_API_PORT}` },
        },
      ],
});

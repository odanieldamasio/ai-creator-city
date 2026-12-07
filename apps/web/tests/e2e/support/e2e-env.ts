import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Settings shared by the Playwright config and the journeys. End-to-end tests never touch the
 * development database: they use a database of their own, named `<development name>_e2e` on the
 * same server, which is recreated and given a known owner before every run.
 */

const rootEnvFile = fileURLToPath(new URL('../../../../../.env', import.meta.url));
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/** Owner created in the e2e database only. Not a real credential. */
export const E2E_OWNER = {
  email: 'e2e-owner@example.com',
  password: 'E2E-Lantern-Orbit-Quartz-47',
} as const;

export function e2eDatabaseUrl(): string {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('Set DATABASE_URL (or E2E_DATABASE_URL) to run end-to-end tests.');
  const url = new URL(base);
  const name = url.pathname.replace(/^\//, '');
  url.pathname = `/${name}_e2e`;
  return url.toString();
}

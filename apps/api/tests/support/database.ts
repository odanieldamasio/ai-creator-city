import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';

/**
 * Disposable PostgreSQL for integration and authorization tests (research R12).
 *
 * - `startTestDatabase` starts a container and applies every Prisma migration.
 * - `truncateAllTables` empties all application tables between tests. `TRUNCATE` does not fire
 *   row-level `DELETE` triggers, so it also clears the append-only tables (audit entries,
 *   security events) without weakening the triggers that protect them.
 */

const POSTGRES_IMAGE = 'postgres:18-alpine';
const MIGRATIONS_TABLE = '_prisma_migrations';

const apiRoot = fileURLToPath(new URL('../../', import.meta.url));
const prismaBin = fileURLToPath(new URL('../../node_modules/.bin/prisma', import.meta.url));
const execFileAsync = promisify(execFile);

export interface TestDatabase {
  readonly url: string;
  stop(): Promise<void>;
}

export async function startTestDatabase(): Promise<TestDatabase> {
  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer(
    POSTGRES_IMAGE,
  ).start();
  const url = container.getConnectionUri();
  try {
    await applyMigrations(url);
  } catch (error) {
    await container.stop();
    throw error;
  }
  return {
    url,
    stop: async () => {
      await container.stop();
    },
  };
}

export async function applyMigrations(databaseUrl: string): Promise<void> {
  await execFileAsync(prismaBin, ['migrate', 'deploy'], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}

export async function truncateAllTables(databaseUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> $1`,
      [MIGRATIONS_TABLE],
    );
    if (rows.length === 0) return;
    const tables = rows.map(({ tablename }) => quoteIdentifier(tablename)).join(', ');
    await client.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
  } finally {
    await client.end();
  }
}

function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

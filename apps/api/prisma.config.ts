import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';

// Prisma does not read `.env` by itself. Load the repository-root `.env` for local commands
// when it exists; CI and tests pass `DATABASE_URL` through the environment instead.
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (!process.env.DATABASE_URL && existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Read lazily so commands that need no database (for example `prisma generate`) still run.
    url: process.env.DATABASE_URL ?? '',
  },
});

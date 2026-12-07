import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { PrismaService } from '../common/prisma/prisma.service.js';

/**
 * Database access for operator commands. They need only `DATABASE_URL`, read from the
 * environment or, in local development, from the repository-root `.env`.
 */
export async function connectForCommand(): Promise<PrismaService> {
  const rootEnvFile = fileURLToPath(new URL('../../../../.env', import.meta.url));
  if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
  const url = z.url({ protocol: /^postgres(ql)?$/ }).safeParse(process.env.DATABASE_URL);
  if (!url.success) throw new Error('DATABASE_URL is required (set it or add it to .env).');
  const prisma = new PrismaService(url.data);
  await prisma.$connect();
  return prisma;
}

/** Runs a command, printing only safe messages, and sets the exit code. */
export function runCommand(command: () => Promise<void>): void {
  command().catch((error: unknown) => {
    console.error(error instanceof Error ? `Error: ${error.message}` : 'Error: command failed.');
    process.exitCode = 1;
  });
}

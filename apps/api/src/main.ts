import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ConfigError, loadConfig } from './common/config/config.js';

// Local development reads the repository-root `.env` (same file as docker-compose.yml and
// prisma.config.ts). Variables already set in the environment win; production sets them all and
// has no such file.
const rootEnvFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const app = await NestFactory.create(AppModule.register(config), { bufferLogs: true });
  app.useLogger(app.get(Logger));
  // The web app proxies same-origin `/api/*` requests to this service (research R3).
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(config.apiPort);
}

bootstrap().catch((error: unknown) => {
  // A configuration error lists variable names only, never their values.
  console.error(error instanceof ConfigError ? error.message : error);
  process.exitCode = 1;
});

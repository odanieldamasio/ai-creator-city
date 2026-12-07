import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ConfigError, loadConfig } from './common/config/config.js';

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

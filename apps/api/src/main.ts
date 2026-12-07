import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const DEFAULT_API_PORT = 4000;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  // The web app proxies same-origin `/api/*` requests to this service (research R3).
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  // Zod-validated configuration replaces this direct read in T016.
  const port = Number(process.env.API_PORT ?? DEFAULT_API_PORT);
  await app.listen(port);
}

void bootstrap();

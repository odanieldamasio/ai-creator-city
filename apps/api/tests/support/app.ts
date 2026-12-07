import 'reflect-metadata';
import type { Server } from 'node:http';
import { Writable } from 'node:stream';
import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { inject } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { CLOCK, type Clock } from '../../src/common/clock/clock.js';
import type { AppConfig } from '../../src/common/config/config.js';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import { configureApp } from '../../src/configure-app.js';
import { testConfig } from './config.js';

export const TEST_APP_ORIGIN = 'http://localhost:3000';

export interface TestAppOptions {
  /** Replaces the system clock, for time-based rules. */
  readonly clock?: Clock;
  /** Overrides parts of the configuration (for example an unreachable object storage). */
  readonly config?: Partial<AppConfig>;
  /** Test-only modules mounted next to the application (for example probe controllers). */
  readonly extraModules?: readonly Type[];
  /** Keep log lines in `TestApp.logs` instead of discarding them. */
  readonly captureLogs?: boolean;
  /** Providers replaced by test doubles (for example to inject a failure). */
  readonly overrides?: readonly { readonly provide: unknown; readonly useValue: unknown }[];
}

export interface TestApp {
  readonly app: INestApplication;
  readonly prisma: PrismaService;
  /** HTTP server for supertest: `request(testApp.server)`. */
  readonly server: Server;
  /** Captured log lines (only with `captureLogs`). */
  readonly logs: string[];
  close(): Promise<void>;
}

/**
 * The real application module graph, served in-process against the run's PostgreSQL and MinIO
 * containers (research R12). Routes live under `/api`, as in production.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const config = testConfig({
    appOrigin: TEST_APP_ORIGIN,
    databaseUrl: inject('databaseUrl'),
    objectStorage: inject('objectStorage'),
    logLevel: options.captureLogs ? 'info' : 'silent',
    ...options.config,
  });
  const logs: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      if (options.captureLogs) logs.push(...chunk.toString('utf8').split('\n').filter(Boolean));
      callback();
    },
  });

  let builder = Test.createTestingModule({
    imports: [AppModule.register(config, { destination }), ...(options.extraModules ?? [])],
  });
  if (options.clock) builder = builder.overrideProvider(CLOCK).useValue(options.clock);
  for (const override of options.overrides ?? []) {
    builder = builder.overrideProvider(override.provide).useValue(override.useValue);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication({ bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await app.init();

  return {
    app,
    prisma: app.get(PrismaService),
    server: app.getHttpServer() as Server,
    logs,
    close: () => app.close(),
  };
}

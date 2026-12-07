import 'reflect-metadata';
import { Writable } from 'node:stream';
import { Body, Controller, type INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger, PinoLogger } from 'nestjs-pino';
import request from 'supertest';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigModule } from '../../../src/common/config/config.module.js';
import { LoggingModule } from '../../../src/common/logging/logging.module.js';
import { testConfig } from '../../support/config.js';

// Logs never contain cookies, Authorization headers, passwords, or session tokens (T017, R13).

const lines: string[] = [];
const capture = new Writable({
  write(chunk: Buffer, _encoding, callback) {
    lines.push(...chunk.toString('utf8').split('\n').filter(Boolean));
    callback();
  },
});

@Controller('probe')
class ProbeController {
  constructor(private readonly logger: PinoLogger) {}

  @Post()
  create(@Body() body: Record<string, unknown>): { ok: true } {
    this.logger.info({ credentials: body, password: 'plain-password' }, 'probe called');
    return { ok: true };
  }
}

let app: INestApplication;
const server = (): Server => app.getHttpServer() as Server;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot(testConfig({ logLevel: 'info' })),
      LoggingModule.forRoot({ destination: capture }),
    ],
    controllers: [ProbeController],
  }).compile();
  app = moduleRef.createNestApplication({ bufferLogs: true });
  app.useLogger(app.get(Logger));
  await app.init();
});

afterAll(async () => {
  await app.close();
});

describe('log redaction', () => {
  it('redacts secrets and keeps the correlation id', async () => {
    await request(server())
      .post('/probe')
      .set('Cookie', 'acc_session=raw-session-token-value')
      .set('Authorization', 'Bearer raw-bearer-value')
      .set('X-Request-Id', 'req-redaction')
      .send({ password: 'body-password-value', token: 'body-token-value' })
      .expect(201);

    const output = lines.join('\n');
    expect(output).not.toMatch(
      /raw-session-token-value|raw-bearer-value|body-password-value|body-token-value|plain-password/,
    );
    expect(output).toMatch(/\[Redacted\]/);

    const records = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(records.some((record) => record.correlationId === 'req-redaction')).toBe(true);
  });
});

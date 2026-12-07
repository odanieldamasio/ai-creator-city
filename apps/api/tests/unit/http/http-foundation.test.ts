import 'reflect-metadata';
import { Body, Controller, Get, type INestApplication, Post } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PROBLEM_TYPES, problemSchema, z } from '@ai-creator-city/contracts';
import request from 'supertest';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigModule } from '../../../src/common/config/config.module.js';
import { OriginGuard } from '../../../src/common/http/origin.guard.js';
import { ProblemDetailsFilter } from '../../../src/common/http/problem-details.filter.js';
import { ProblemException } from '../../../src/common/http/problem.js';
import { ZodValidationPipe } from '../../../src/common/http/zod-validation.pipe.js';
import { LoggingModule } from '../../../src/common/logging/logging.module.js';
import { testConfig } from '../../support/config.js';

// HTTP foundation (T017–T019) on a throwaway controller: correlation ids, problem+json errors,
// Zod validation, and the origin check. The full application is covered by T034.

const APP_ORIGIN = 'http://localhost:3000';
const itemSchema = z.object({ name: z.string().min(2), tags: z.array(z.string()).max(1) });

@Controller('probe')
class ProbeController {
  @Get()
  read(): { ok: true } {
    return { ok: true };
  }

  @Post()
  create(@Body(new ZodValidationPipe(itemSchema)) body: z.infer<typeof itemSchema>) {
    return body;
  }

  @Get('conflict')
  conflict(): never {
    throw ProblemException.conflict('Stale version.');
  }

  @Get('crash')
  crash(): never {
    throw new Error('database password=hunter2 leaked');
  }
}

let app: INestApplication;
const server = (): Server => app.getHttpServer() as Server;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot(testConfig({ appOrigin: APP_ORIGIN })), LoggingModule.forRoot()],
    controllers: [ProbeController],
    providers: [
      { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      { provide: APP_GUARD, useClass: OriginGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  await app.init();
});

afterAll(async () => {
  await app.close();
});

describe('correlation id', () => {
  it('echoes an acceptable X-Request-Id', async () => {
    const res = await request(server()).get('/api/probe').set('X-Request-Id', 'abc-123');
    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('abc-123');
  });

  it('replaces a missing or unsafe X-Request-Id with a new uuid', async () => {
    const missing = await request(server()).get('/api/probe');
    const unsafe = await request(server())
      .get('/api/probe')
      .set('X-Request-Id', 'evil value\twith spaces');
    for (const res of [missing, unsafe]) {
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});

describe('problem+json errors', () => {
  it('answers invalid bodies with 400 and field-level errors', async () => {
    const res = await request(server())
      .post('/api/probe')
      .set('Origin', APP_ORIGIN)
      .set('X-Request-Id', 'req-validation')
      .send({ name: 'x', tags: ['a', 'b'] });
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.body).toMatchObject({
      type: PROBLEM_TYPES.validation,
      status: 400,
      requestId: 'req-validation',
    });
    const problem = problemSchema.parse(res.body);
    expect(problem.errors?.map((error) => error.field)).toEqual(['name', 'tags']);
  });

  it('renders a ProblemException with its type and detail', async () => {
    const res = await request(server()).get('/api/probe/conflict');
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      type: PROBLEM_TYPES.conflict,
      title: 'Conflict',
      detail: 'Stale version.',
    });
  });

  it('answers unknown routes with a 404 problem', async () => {
    const res = await request(server()).get('/api/nowhere');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.notFound, status: 404 });
    expect(JSON.stringify(res.body)).not.toMatch(/nowhere/);
  });

  it('hides the cause of unexpected errors', async () => {
    const res = await request(server()).get('/api/probe/crash');
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.internal, status: 500 });
    expect(JSON.stringify(res.body)).not.toMatch(/hunter2|password/);
  });

  it('answers malformed JSON with a 400 problem', async () => {
    const res = await request(server())
      .post('/api/probe')
      .set('Origin', APP_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
  });
});

describe('origin guard', () => {
  it('allows safe methods without an Origin', async () => {
    await request(server()).get('/api/probe').expect(200);
  });

  it('allows state-changing requests from the app origin', async () => {
    await request(server())
      .post('/api/probe')
      .set('Origin', APP_ORIGIN)
      .send({ name: 'ok', tags: [] })
      .expect(201);
  });

  it.each([
    ['a foreign origin', 'https://evil.example'],
    ['a look-alike origin', 'http://localhost:3000.evil.example'],
    ['no origin', undefined],
  ])('rejects state-changing requests from %s with 403', async (_label, origin) => {
    const req = request(server()).post('/api/probe');
    if (origin) req.set('Origin', origin);
    const res = await req.send({ name: 'ok', tags: [] });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.forbidden, status: 403 });
  });
});

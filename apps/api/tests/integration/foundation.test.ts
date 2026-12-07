import { Body, Controller, Module, Post } from '@nestjs/common';
import { PROBLEM_TYPES, problemSchema } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { TEST_APP_ORIGIN, type TestApp, createTestApp } from '../support/app.js';
import { createFixtures, sessionCookieFor } from '../support/fixtures.js';

// Foundation of the API (T034) on the real module graph: health, append-only tables, origin
// guard, problem+json, correlation ids, and log redaction.

/** Test-only state-changing route: no production endpoint exists yet in this phase. */
@Controller('test-probe')
class ProbeController {
  @Post()
  create(@Body() _body: unknown): { ok: true } {
    return { ok: true };
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

const databaseUrl = inject('databaseUrl');
let testApp: TestApp;
let ownerCookie: string;
let ownerAccountId: string;
let ownerCompanyId: string;

beforeAll(async () => {
  testApp = await createTestApp({ extraModules: [ProbeModule], captureLogs: true });
});

afterAll(async () => {
  await testApp.close();
});

beforeEach(async () => {
  await truncateAllTables(databaseUrl);
  const fixtures = await createFixtures(testApp.prisma);
  ownerAccountId = fixtures.owner.accountId;
  ownerCompanyId = fixtures.owner.companies[0]?.id ?? '';
  ownerCookie = await sessionCookieFor(testApp.app.get(SessionService), ownerAccountId);
});

describe('GET /api/health', () => {
  it('reports 200 when the database and object storage are ready, without a session', async () => {
    const res = await request(testApp.server).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', checks: { database: 'up', objectStorage: 'up' } });
  });

  it('reports 503 naming the dependency that is down', async () => {
    const storage = inject('objectStorage');
    const degraded = await createTestApp({
      config: { objectStorage: { ...storage, endpoint: 'http://127.0.0.1:1' } },
    });
    try {
      const res = await request(degraded.server).get('/api/health');
      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        status: 'error',
        checks: { database: 'up', objectStorage: 'down' },
      });
    } finally {
      await degraded.close();
    }
  });
});

describe('append-only tables', () => {
  it('reject UPDATE and DELETE on audit entries', async () => {
    const entry = await testApp.prisma.auditEntry.create({
      data: {
        companyId: ownerCompanyId,
        actorAccountId: ownerAccountId,
        action: 'COMPANY_CREATED',
        correlationId: 'req-foundation',
      },
    });
    await expect(
      testApp.prisma.auditEntry.update({ where: { id: entry.id }, data: { correlationId: 'x' } }),
    ).rejects.toThrow(/append-only/);
    await expect(testApp.prisma.auditEntry.delete({ where: { id: entry.id } })).rejects.toThrow(
      /append-only/,
    );
  });

  it('reject UPDATE and DELETE on security events', async () => {
    const event = await testApp.prisma.securityEvent.create({
      data: { type: 'SIGN_IN_SUCCEEDED', accountId: ownerAccountId },
    });
    await expect(
      testApp.prisma.securityEvent.update({ where: { id: event.id }, data: { ipAddress: 'x' } }),
    ).rejects.toThrow(/append-only/);
    await expect(testApp.prisma.securityEvent.delete({ where: { id: event.id } })).rejects.toThrow(
      /append-only/,
    );
  });
});

describe('origin guard', () => {
  it('accepts a state-changing request from the app origin', async () => {
    await request(testApp.server)
      .post('/api/test-probe')
      .set('Origin', TEST_APP_ORIGIN)
      .set('Cookie', ownerCookie)
      .send({})
      .expect(201);
  });

  it('answers 403 for another origin, even with a valid session', async () => {
    const res = await request(testApp.server)
      .post('/api/test-probe')
      .set('Origin', 'https://evil.example')
      .set('Cookie', ownerCookie)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.forbidden });
  });
});

describe('sessions', () => {
  it('answers 401 problem+json to a protected route without a session', async () => {
    const res = await request(testApp.server)
      .post('/api/test-probe')
      .set('Origin', TEST_APP_ORIGIN)
      .send({});
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.unauthorized, status: 401 });
  });
});

describe('errors and correlation ids', () => {
  it('answers with the problem+json shape and echoes the correlation id', async () => {
    const res = await request(testApp.server)
      .get('/api/does-not-exist')
      .set('Cookie', ownerCookie)
      .set('X-Request-Id', 'req-foundation-404');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(res.headers['x-request-id']).toBe('req-foundation-404');
    const problem = problemSchema.parse(res.body);
    expect(problem).toMatchObject({ status: 404, requestId: 'req-foundation-404' });
  });
});

describe('log redaction', () => {
  it('never writes the session cookie or Authorization header to the logs', async () => {
    const token = ownerCookie.split('=')[1] ?? '';
    await request(testApp.server)
      .post('/api/test-probe')
      .set('Origin', TEST_APP_ORIGIN)
      .set('Cookie', ownerCookie)
      .set('Authorization', 'Bearer raw-bearer-value')
      .set('X-Request-Id', 'req-foundation-redaction')
      .send({ password: 'body-password-value' })
      .expect(201);
    const output = testApp.logs.join('\n');
    expect(output).toContain('req-foundation-redaction');
    expect(token.length).toBeGreaterThan(0);
    expect(output).not.toContain(token);
    expect(output).not.toMatch(/raw-bearer-value|body-password-value/);
  });
});

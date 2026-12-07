import { PROBLEM_TYPES } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_MAX_LIFETIME_MS,
} from '../../src/modules/auth/domain/session-policy.js';
import { SESSION_COOKIE_NAME } from '../../src/modules/auth/session-cookie.js';
import { truncateAllTables } from '../support/database.js';
import { TEST_APP_ORIGIN, type TestApp, createTestApp } from '../support/app.js';
import { FixedClock } from '../support/fixed-clock.js';
import { type Fixtures, OWNER_EMAIL, OWNER_PASSWORD, createFixtures } from '../support/fixtures.js';

// Sign-in, sign-out, sessions, blocking, and security events (T039; FR-005, FR-040, FR-041).

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const clock = new FixedClock();
let testApp: TestApp;
let fixtures: Fixtures;

beforeAll(async () => {
  testApp = await createTestApp({ clock });
});

afterAll(async () => {
  await testApp.close();
});

beforeEach(async () => {
  await truncateAllTables(inject('databaseUrl'));
  fixtures = await createFixtures(testApp.prisma);
});

function login(email: string, password: string) {
  return request(testApp.server)
    .post('/api/auth/login')
    .set('Origin', TEST_APP_ORIGIN)
    .set('X-Forwarded-For', '203.0.113.9')
    .send({ email, password });
}

function sessionCookie(res: request.Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!cookie) throw new Error('no session cookie in the response');
  return cookie.split(';')[0] ?? '';
}

function withoutRequestId(body: unknown) {
  const { requestId: _ignored, ...rest } = body as Record<string, unknown>;
  return rest;
}

describe('POST /api/auth/login', () => {
  it('signs in, sets the session cookie, and records SIGN_IN_SUCCEEDED', async () => {
    const res = await login(OWNER_EMAIL, OWNER_PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      account: { id: fixtures.owner.accountId, email: OWNER_EMAIL, displayName: 'Owner' },
    });
    const header = String(res.headers['set-cookie']);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/Secure/);
    expect(header).toMatch(/SameSite=Lax/);

    const session = await request(testApp.server)
      .get('/api/auth/session')
      .set('Cookie', sessionCookie(res));
    expect(session.status).toBe(200);
    expect(session.body).toEqual(res.body);

    const events = await testApp.prisma.securityEvent.findMany();
    expect(events).toEqual([
      expect.objectContaining({
        type: 'SIGN_IN_SUCCEEDED',
        accountId: fixtures.owner.accountId,
        ipAddress: '203.0.113.9',
      }),
    ]);
  });

  it('accepts the email in any letter case, but not with surrounding spaces', async () => {
    const res = await login('  OWNER@Example.com ', OWNER_PASSWORD);
    expect(res.status).toBe(400); // `email` must be a valid address: spaces are invalid input
    const res2 = await login('OWNER@Example.com', OWNER_PASSWORD);
    expect(res2.status).toBe(200);
  });

  it('answers wrong email and wrong password with the same 401', async () => {
    const wrongPassword = await login(OWNER_EMAIL, 'not-the-password-123');
    const unknownEmail = await login('nobody@example.com', OWNER_PASSWORD);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(withoutRequestId(wrongPassword.body)).toEqual(withoutRequestId(unknownEmail.body));
    expect(wrongPassword.body).toMatchObject({ type: PROBLEM_TYPES.unauthorized });
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();
  });

  it('records failures with the attempted email and never the password', async () => {
    await login('Nobody@Example.com', 'secret-attempt-value-1');
    const events = await testApp.prisma.securityEvent.findMany();
    expect(events).toEqual([
      expect.objectContaining({
        type: 'SIGN_IN_FAILED',
        emailKey: 'nobody@example.com',
        accountId: null,
      }),
    ]);
    expect(JSON.stringify(events)).not.toContain('secret-attempt-value-1');
  });

  it.each([
    ['an existing account', OWNER_EMAIL],
    ['an email with no account', 'nobody@example.com'],
  ])('blocks %s with 429 and Retry-After after 5 failures in 15 minutes', async (_label, email) => {
    for (let i = 0; i < 5; i += 1) {
      expect((await login(email, `wrong-password-${i}`)).status).toBe(401);
      clock.advance(MINUTE);
    }
    const blocked = await login(email, OWNER_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ type: PROBLEM_TYPES.tooManyRequests, status: 429 });
    // The fifth failure was one minute ago: 14 minutes remain.
    expect(blocked.headers['retry-after']).toBe(String(14 * 60));

    const types = (await testApp.prisma.securityEvent.findMany()).map((event) => event.type);
    expect(types.filter((type) => type === 'SIGN_IN_FAILED')).toHaveLength(5);
    expect(types.at(-1)).toBe('SIGN_IN_BLOCKED');

    clock.advance(14 * MINUTE);
    const after = await login(email, email === OWNER_EMAIL ? OWNER_PASSWORD : 'whatever-password');
    expect(after.status).toBe(email === OWNER_EMAIL ? 200 : 401);
  });

  it('gives a blocked existing email and a blocked unknown email the same response', async () => {
    for (const email of [OWNER_EMAIL, 'nobody@example.com']) {
      for (let i = 0; i < 5; i += 1) await login(email, `wrong-password-${i}`);
    }
    const existing = await login(OWNER_EMAIL, OWNER_PASSWORD);
    const unknown = await login('nobody@example.com', OWNER_PASSWORD);
    expect(existing.status).toBe(429);
    expect(withoutRequestId(existing.body)).toEqual(withoutRequestId(unknown.body));
  });

  it('rejects malformed bodies with 400 and records nothing', async () => {
    const res = await request(testApp.server)
      .post('/api/auth/login')
      .set('Origin', TEST_APP_ORIGIN)
      .send({ email: 'not-an-email', password: '', extra: true });
    expect(res.status).toBe(400);
    await expect(testApp.prisma.securityEvent.count()).resolves.toBe(0);
  });

  it('rejects sign-in from another origin', async () => {
    const res = await request(testApp.server)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: OWNER_EMAIL, password: OWNER_PASSWORD });
    expect(res.status).toBe(403);
  });
});

describe('sessions', () => {
  it('signs out: deletes the session, clears the cookie, records SIGNED_OUT', async () => {
    const cookie = sessionCookie(await login(OWNER_EMAIL, OWNER_PASSWORD));
    const res = await request(testApp.server)
      .post('/api/auth/logout')
      .set('Origin', TEST_APP_ORIGIN)
      .set('X-Forwarded-For', '203.0.113.9')
      .set('Cookie', cookie);
    expect(res.status).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/Expires=Thu, 01 Jan 1970/);
    await expect(testApp.prisma.session.count()).resolves.toBe(0);
    await request(testApp.server).get('/api/auth/session').set('Cookie', cookie).expect(401);
    const signedOut = await testApp.prisma.securityEvent.findMany({
      where: { type: 'SIGNED_OUT' },
    });
    expect(signedOut).toEqual([
      expect.objectContaining({ accountId: fixtures.owner.accountId, ipAddress: '203.0.113.9' }),
    ]);
  });

  it('ends a session idle for 12 hours', async () => {
    const cookie = sessionCookie(await login(OWNER_EMAIL, OWNER_PASSWORD));
    clock.advance(SESSION_IDLE_TIMEOUT_MS);
    await request(testApp.server).get('/api/auth/session').set('Cookie', cookie).expect(401);
  });

  it('ends a session 30 days after sign-in even when used', async () => {
    const cookie = sessionCookie(await login(OWNER_EMAIL, OWNER_PASSWORD));
    for (let elapsed = 0; elapsed + 11 * HOUR < SESSION_MAX_LIFETIME_MS; elapsed += 11 * HOUR) {
      clock.advance(11 * HOUR);
      await request(testApp.server).get('/api/auth/session').set('Cookie', cookie).expect(200);
    }
    clock.advance(11 * HOUR);
    await request(testApp.server).get('/api/auth/session').set('Cookie', cookie).expect(401);
  });

  it('answers 401 to logout and session without a cookie', async () => {
    await request(testApp.server).get('/api/auth/session').expect(401);
    await request(testApp.server)
      .post('/api/auth/logout')
      .set('Origin', TEST_APP_ORIGIN)
      .expect(401);
  });
});

describe('no account creation (FR-005)', () => {
  it.each(['/api/auth/register', '/api/auth/signup', '/api/accounts', '/api/users'])(
    'POST %s does not exist',
    async (path) => {
      const res = await request(testApp.server)
        .post(path)
        .set('Origin', TEST_APP_ORIGIN)
        .send({ email: 'new@example.com', password: 'Some-Long-Password-1' });
      expect(res.status).toBe(404);
      await expect(testApp.prisma.account.count()).resolves.toBe(2);
    },
  );
});

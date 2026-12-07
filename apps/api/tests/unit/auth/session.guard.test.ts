import 'reflect-metadata';
import type { Server } from 'node:http';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PROBLEM_TYPES } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ProblemDetailsFilter } from '../../../src/common/http/problem-details.filter.js';
import { CurrentAccount, Public } from '../../../src/modules/auth/decorators.js';
import { SESSION_COOKIE_NAME } from '../../../src/modules/auth/session-cookie.js';
import { SessionGuard } from '../../../src/modules/auth/session.guard.js';
import { type AuthContext, SessionService } from '../../../src/modules/auth/session.service.js';
import { CompanyNotFoundError } from '../../../src/modules/companies/domain/company-access.policy.js';

// SessionGuard and decorators (T025) with a stubbed SessionService; the database-backed flow is
// covered by the integration suite.

const VALID_TOKEN = 'valid-token';
const AUTH: AuthContext = { accountId: 'account-1', sessionId: 'session-1' };

@Controller('probe')
class ProbeController {
  @Public()
  @Get('public')
  open(): { ok: true } {
    return { ok: true };
  }

  @Get('me')
  me(@CurrentAccount() auth: AuthContext): AuthContext {
    return auth;
  }

  @Get('company')
  company(): never {
    throw new CompanyNotFoundError();
  }
}

let app: INestApplication;
const server = (): Server => app.getHttpServer() as Server;

beforeAll(async () => {
  const sessions = {
    validate: (token: string) => Promise.resolve(token === VALID_TOKEN ? AUTH : null),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [ProbeController],
    providers: [
      { provide: SessionService, useValue: sessions },
      SessionGuard,
      { provide: APP_GUARD, useExisting: SessionGuard },
      { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.init();
});

afterAll(async () => {
  await app.close();
});

describe('SessionGuard', () => {
  it('lets anyone reach @Public() routes', async () => {
    await request(server()).get('/probe/public').expect(200);
  });

  it('answers 401 without a session cookie', async () => {
    const res = await request(server()).get('/probe/me');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ type: PROBLEM_TYPES.unauthorized, status: 401 });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('answers 401 and clears the cookie when the session ended', async () => {
    const res = await request(server())
      .get('/probe/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=ended-token`);
    expect(res.status).toBe(401);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE_NAME}=;`));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('passes the signed-in account to @CurrentAccount()', async () => {
    const res = await request(server())
      .get('/probe/me')
      .set('Cookie', `other=1; ${SESSION_COOKIE_NAME}=${VALID_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(AUTH);
  });
});

describe('domain errors', () => {
  it('renders CompanyNotFoundError as the shared 404 problem', async () => {
    const res = await request(server())
      .get('/probe/company')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${VALID_TOKEN}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      type: PROBLEM_TYPES.notFound,
      title: 'Not found',
      status: 404,
      detail: 'Company not found.',
    });
  });
});

import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import request from 'supertest';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { TEST_APP_ORIGIN, type TestApp, createTestApp } from '../support/app.js';
import { type Fixtures, createFixtures, sessionCookieFor } from '../support/fixtures.js';
import { COMPANY_ENDPOINTS, type CompanyEndpoint } from './company-endpoints.js';

/**
 * Tenant isolation (SC-005, research R6): for every company endpoint, the test-only foreign
 * account gets the same `404` for the owner's company as for a company that does not exist, and
 * an anonymous caller gets `401`. No call may succeed or change data.
 */

const MISSING_COMPANY_ID = '0193e5a4-7b6c-7d2e-9f10-000000000000';

let testApp: TestApp;
let fixtures: Fixtures;
let foreignCookie: string;

beforeAll(async () => {
  testApp = await createTestApp();
  await truncateAllTables(inject('databaseUrl'));
  fixtures = await createFixtures(testApp.prisma);
  foreignCookie = await sessionCookieFor(
    testApp.app.get(SessionService),
    fixtures.foreign.accountId,
  );
});

afterAll(async () => {
  await testApp.close();
});

function call(endpoint: CompanyEndpoint, companyId: string, cookie?: string) {
  const req = request(testApp.server)[endpoint.method](`/api${endpoint.path(companyId)}`);
  req.set('Origin', TEST_APP_ORIGIN);
  if (cookie) req.set('Cookie', cookie);
  return endpoint.body ? req.send(endpoint.body) : req;
}

/** A response without its per-request correlation id, for comparing two responses. */
function comparable(res: request.Response) {
  const { requestId, ...body } = res.body as Record<string, unknown>;
  expect(typeof requestId).toBe('string');
  return { status: res.status, body };
}

describe('fixtures', () => {
  it('give the foreign account its own city and companies', () => {
    expect(fixtures.foreign.cityId).not.toBe(fixtures.owner.cityId);
    expect(fixtures.foreign.companies.length).toBeGreaterThan(0);
    expect(fixtures.owner.companies.length).toBeGreaterThan(0);
  });
});

describe('GET /api/city', () => {
  it('never shows the owner’s companies to the foreign account', async () => {
    const res = await request(testApp.server).get('/api/city').set('Cookie', foreignCookie);
    expect(res.status).toBe(200);
    const ids = (res.body as { buildings: { companyId: string }[] }).buildings.map(
      (building) => building.companyId,
    );
    expect(ids.sort()).toEqual(fixtures.foreign.companies.map((company) => company.id).sort());
    for (const company of fixtures.owner.companies) expect(ids).not.toContain(company.id);
  });

  it('answers 401 to an anonymous caller', async () => {
    await request(testApp.server).get('/api/city').expect(401);
  });
});

describe('/api/companies', () => {
  it('never lists the owner’s companies to the foreign account, in any status', async () => {
    const res = await request(testApp.server)
      .get('/api/companies?status=ACTIVE,PAUSED,ARCHIVED')
      .set('Cookie', foreignCookie);
    expect(res.status).toBe(200);
    const ids = (res.body as { items: { id: string }[] }).items.map((item) => item.id);
    for (const company of fixtures.owner.companies) expect(ids).not.toContain(company.id);
  });

  it('creates in the caller’s own city only', async () => {
    const res = await request(testApp.server)
      .post('/api/companies')
      .set('Origin', TEST_APP_ORIGIN)
      .set('Cookie', foreignCookie)
      .send({ name: 'Criada Pelo Estrangeiro' });
    expect(res.status).toBe(201);
    const created = await testApp.prisma.company.findUniqueOrThrow({
      where: { id: (res.body as { id: string }).id },
    });
    expect(created.cityId).toBe(fixtures.foreign.cityId);
    const ownerList = await testApp.prisma.company.count({
      where: { cityId: fixtures.owner.cityId, name: 'Criada Pelo Estrangeiro' },
    });
    expect(ownerList).toBe(0);
  });

  it('answers 401 to anonymous list and create', async () => {
    await request(testApp.server).get('/api/companies').expect(401);
    await request(testApp.server)
      .post('/api/companies')
      .set('Origin', TEST_APP_ORIGIN)
      .send({ name: 'Anônima' })
      .expect(401);
  });
});

describe.runIf(COMPANY_ENDPOINTS.length > 0)('company endpoints', () => {
  it.each(COMPANY_ENDPOINTS)(
    '$name: a foreign account gets the same 404 as for a missing company',
    async (endpoint) => {
      const ownerCompanyId = fixtures.owner.companies[0]?.id ?? '';
      const before = await testApp.prisma.company.findUniqueOrThrow({
        where: { id: ownerCompanyId },
      });

      const foreignTarget = await call(endpoint, ownerCompanyId, foreignCookie);
      const missingTarget = await call(endpoint, MISSING_COMPANY_ID, foreignCookie);
      expect(foreignTarget.status).toBe(404);
      expect(comparable(foreignTarget)).toEqual(comparable(missingTarget));

      const after = await testApp.prisma.company.findUniqueOrThrow({
        where: { id: ownerCompanyId },
      });
      expect(after).toEqual(before);
    },
  );

  it.each(COMPANY_ENDPOINTS)('$name: an anonymous caller gets 401', async (endpoint) => {
    const res = await call(endpoint, fixtures.owner.companies[0]?.id ?? MISSING_COMPANY_ID);
    expect(res.status).toBe(401);
  });
});

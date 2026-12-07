import { PROBLEM_TYPES, companyPageSchema } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { type TestApp, createTestApp } from '../support/app.js';
import { postCompany } from '../support/companies.js';
import { type Fixtures, createFixtures, sessionCookieFor } from '../support/fixtures.js';

// GET /api/companies (T060; FR-012, FR-027).

let testApp: TestApp;
let fixtures: Fixtures;
let cookie: string;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp.close();
});

beforeEach(async () => {
  await truncateAllTables(inject('databaseUrl'));
  fixtures = await createFixtures(testApp.prisma);
  cookie = await sessionCookieFor(testApp.app.get(SessionService), fixtures.owner.accountId);
  // The owner has "Owner Studio"; add more, in non-alphabetical order.
  for (const name of ['zebra', 'Alfa', 'beta', 'Gama Pausada']) {
    await postCompany(testApp, cookie, {
      name,
      ...(name.includes('Pausada') ? { initialStatus: 'PAUSED' } : {}),
    }).expect(201);
  }
  await testApp.prisma.company.updateMany({
    where: { cityId: fixtures.owner.cityId, nameKey: 'zebra' },
    data: { status: 'ARCHIVED', archivedAt: new Date() },
  });
});

async function list(query = '') {
  const res = await request(testApp.server).get(`/api/companies${query}`).set('Cookie', cookie);
  expect(res.status).toBe(200);
  return companyPageSchema.parse(res.body);
}

describe('GET /api/companies', () => {
  it('lists active and paused companies by default, ordered by name ignoring case', async () => {
    const page = await list();
    expect(page.items.map((item) => item.name)).toEqual([
      'Alfa',
      'beta',
      'Gama Pausada',
      'Owner Studio',
    ]);
    expect(page.nextCursor).toBeNull();
    expect(page.items[2]).toMatchObject({ status: 'PAUSED', hasLogo: false });
  });

  it('lists archived companies on request', async () => {
    const page = await list('?status=ARCHIVED');
    expect(page.items.map((item) => item.name)).toEqual(['zebra']);
  });

  it('pages with a cursor without repeating or skipping companies', async () => {
    const first = await list('?limit=2&status=ACTIVE,PAUSED,ARCHIVED');
    expect(first.items.map((item) => item.name)).toEqual(['Alfa', 'beta']);
    const second = await list(
      `?limit=2&status=ACTIVE,PAUSED,ARCHIVED&cursor=${first.nextCursor ?? ''}`,
    );
    expect(second.items.map((item) => item.name)).toEqual(['Gama Pausada', 'Owner Studio']);
    const third = await list(
      `?limit=2&status=ACTIVE,PAUSED,ARCHIVED&cursor=${second.nextCursor ?? ''}`,
    );
    expect(third.items.map((item) => item.name)).toEqual(['zebra']);
    expect(third.nextCursor).toBeNull();
  });

  it('never lists another account’s companies', async () => {
    const page = await list('?status=ACTIVE,PAUSED,ARCHIVED');
    const foreignIds = new Set(fixtures.foreign.companies.map((company) => company.id));
    expect(page.items.some((item) => foreignIds.has(item.id))).toBe(false);
  });

  it.each(['?status=DELETED', '?limit=0', '?limit=101', '?cursor=not-a-cursor'])(
    'answers 400 to %s',
    async (query) => {
      const res = await request(testApp.server).get(`/api/companies${query}`).set('Cookie', cookie);
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ type: PROBLEM_TYPES.validation });
    },
  );
});

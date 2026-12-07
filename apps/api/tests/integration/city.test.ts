import { citySchema } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { type TestApp, createTestApp } from '../support/app.js';
import { type Fixtures, createFixtures, sessionCookieFor } from '../support/fixtures.js';

// GET /api/city (T041; FR-007, FR-031, FR-032).

let testApp: TestApp;
let fixtures: Fixtures;
let ownerCookie: string;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp.close();
});

beforeEach(async () => {
  await truncateAllTables(inject('databaseUrl'));
  fixtures = await createFixtures(testApp.prisma);
  ownerCookie = await sessionCookieFor(testApp.app.get(SessionService), fixtures.owner.accountId);
});

async function getCity(cookie = ownerCookie) {
  const res = await request(testApp.server).get('/api/city').set('Cookie', cookie);
  expect(res.status).toBe(200);
  return citySchema.parse(res.body);
}

async function addCompany(
  name: string,
  status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED',
  plotIndex: number,
) {
  const { owner } = fixtures;
  return testApp.prisma.company.create({
    data: {
      cityId: owner.cityId,
      name,
      nameKey: name.toLowerCase(),
      brandThemeId: 'default',
      status,
      archivedAt: status === 'ARCHIVED' ? new Date() : null,
      permissions: { create: { accountId: owner.accountId, role: 'OWNER' } },
      building: { create: { cityId: owner.cityId, plotIndex, variantId: 'tower' } },
    },
  });
}

describe('GET /api/city', () => {
  it('answers 401 without a session', async () => {
    await request(testApp.server).get('/api/city').expect(401);
  });

  it('returns an empty city for a new owner', async () => {
    await truncateAllTables(inject('databaseUrl'));
    const account = await testApp.prisma.account.create({
      data: { email: 'new@example.com', passwordHash: 'x', displayName: 'New' },
    });
    await testApp.prisma.city.create({ data: { ownerAccountId: account.id } });
    const cookie = await sessionCookieFor(testApp.app.get(SessionService), account.id);
    const city = await getCity(cookie);
    expect(city).toEqual({
      layout: { version: 1, columns: 10 },
      buildings: [],
      overview: {
        companies: { active: 0, paused: 0, archived: 0 },
        production: { status: 'unavailable' },
      },
    });
  });

  it('returns active and paused companies as buildings ordered by plot, never archived ones', async () => {
    const paused = await addCompany('Paused Co', 'PAUSED', 2);
    await addCompany('Archived Co', 'ARCHIVED', 3);
    const city = await getCity();
    expect(city.buildings).toEqual([
      {
        companyId: fixtures.owner.companies[0]?.id,
        name: 'Owner Studio',
        status: 'ACTIVE',
        plotIndex: 0,
        variantId: 'default',
      },
      {
        companyId: paused.id,
        name: 'Paused Co',
        status: 'PAUSED',
        plotIndex: 2,
        variantId: 'tower',
      },
    ]);
  });

  it('counts companies per status from the stored records, foreign ones excluded', async () => {
    await addCompany('Paused Co', 'PAUSED', 2);
    await addCompany('Archived Co', 'ARCHIVED', 3);
    await addCompany('Archived Two', 'ARCHIVED', 4);
    const city = await getCity();
    expect(city.overview).toEqual({
      companies: { active: 1, paused: 1, archived: 2 },
      production: { status: 'unavailable' },
    });
  });

  it('never includes another account’s companies', async () => {
    const city = await getCity();
    const foreignIds = fixtures.foreign.companies.map((company) => company.id);
    expect(city.buildings.map((building) => building.companyId)).not.toEqual(
      expect.arrayContaining(foreignIds.slice(0, 1)),
    );
    expect(JSON.stringify(city)).not.toMatch(/Foreign/);
  });
});

import { PROBLEM_TYPES, companySchema, problemSchema } from '@ai-creator-city/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { AuditWriter } from '../../src/modules/audit/audit.writer.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { type TestApp, createTestApp } from '../support/app.js';
import { postCompany } from '../support/companies.js';
import { type Fixtures, createFixtures, sessionCookieFor } from '../support/fixtures.js';

// POST /api/companies (T059; FR-011, FR-013–FR-017, FR-020, FR-022, D4, SC-004).

const databaseUrl = inject('databaseUrl');
let testApp: TestApp;
let fixtures: Fixtures;
let cookie: string;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp.close();
});

/** The owner starts with no companies here, so plots start at 0. */
beforeEach(async () => {
  await truncateAllTables(databaseUrl);
  fixtures = await createFixtures(testApp.prisma);
  await testApp.prisma.building.deleteMany({ where: { cityId: fixtures.owner.cityId } });
  await testApp.prisma.companyPermission.deleteMany({
    where: { accountId: fixtures.owner.accountId },
  });
  await testApp.prisma.company.deleteMany({ where: { cityId: fixtures.owner.cityId } });
  cookie = await sessionCookieFor(testApp.app.get(SessionService), fixtures.owner.accountId);
});

async function companyRows() {
  return testApp.prisma.company.findMany({
    where: { cityId: fixtures.owner.cityId },
    include: { building: true, permissions: true },
  });
}

describe('POST /api/companies', () => {
  it('creates a company from a name only, with building, OWNER permission, and audit entry', async () => {
    const res = await postCompany(testApp, cookie, { name: '  Histórias Sombrias ' });
    expect(res.status).toBe(201);
    const company = companySchema.parse(res.body);
    expect(res.headers.location).toBe(`/api/companies/${company.id}`);
    expect(company).toMatchObject({
      name: 'Histórias Sombrias',
      status: 'ACTIVE',
      version: 1,
      locale: 'pt-BR',
      contentFormats: [],
      hasLogo: false,
      brand: { displayName: null, themeId: 'default' },
      building: { plotIndex: 0, variantId: 'default' },
      publicationObjectives: { targetFrequency: null, notes: null },
      archivedAt: null,
    });

    const [row] = await companyRows();
    expect(row?.nameKey).toBe('histórias sombrias');
    expect(row?.permissions).toEqual([
      expect.objectContaining({ accountId: fixtures.owner.accountId, role: 'OWNER' }),
    ]);
    const audit = await testApp.prisma.auditEntry.findMany({ where: { companyId: company.id } });
    expect(audit).toEqual([
      expect.objectContaining({
        action: 'COMPANY_CREATED',
        actorAccountId: fixtures.owner.accountId,
      }),
    ]);
    expect(audit[0]?.changes).toMatchObject({
      name: { before: null, after: 'Histórias Sombrias' },
      plotIndex: { before: null, after: 0 },
    });
  });

  it('stores every field', async () => {
    const res = await postCompany(testApp, cookie, {
      name: 'Canal Completo',
      description: 'Descrição',
      brand: { displayName: 'Completo', themeId: 'ocean' },
      contentNiche: 'Fé',
      targetAudience: 'Adultos',
      locale: 'en-us',
      primaryPlatform: 'YOUTUBE',
      contentFormats: ['YouTube Shorts', 'Reels', 'reels'],
      publicationObjectives: { targetFrequency: { count: 3, period: 'WEEK' }, notes: 'Terças' },
      buildingVariantId: 'studio',
      initialStatus: 'PAUSED',
    });
    expect(res.status).toBe(201);
    expect(companySchema.parse(res.body)).toMatchObject({
      description: 'Descrição',
      brand: { displayName: 'Completo', themeId: 'ocean' },
      locale: 'en-US',
      primaryPlatform: 'YOUTUBE',
      contentFormats: ['YouTube Shorts', 'Reels'],
      publicationObjectives: { targetFrequency: { count: 3, period: 'WEEK' }, notes: 'Terças' },
      building: { plotIndex: 0, variantId: 'studio' },
      status: 'PAUSED',
    });
  });

  it('answers invalid input with 400 field errors and creates nothing', async () => {
    const res = await postCompany(testApp, cookie, {
      name: ' a ',
      contentFormats: Array.from({ length: 11 }, (_, i) => `F${i}`),
      publicationObjectives: { targetFrequency: { count: 0, period: 'YEAR' } },
    });
    expect(res.status).toBe(400);
    const problem = problemSchema.parse(res.body);
    expect(problem.errors?.map((error) => error.field).sort()).toEqual([
      'contentFormats',
      'name',
      'publicationObjectives.targetFrequency.count',
      'publicationObjectives.targetFrequency.period',
    ]);
    expect(await companyRows()).toHaveLength(0);
  });

  it('answers 409 to a name that differs only in spaces or letter case, archived included', async () => {
    await postCompany(testApp, cookie, { name: 'My Channel' }).expect(201);
    const duplicate = await postCompany(testApp, cookie, { name: '  my channel ' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ type: PROBLEM_TYPES.conflict });

    await testApp.prisma.company.updateMany({
      where: { cityId: fixtures.owner.cityId },
      data: { status: 'ARCHIVED', archivedAt: new Date() },
    });
    await postCompany(testApp, cookie, { name: 'MY CHANNEL' }).expect(409);
    expect(await companyRows()).toHaveLength(1);
  });

  it('allows the same name in another account’s city', async () => {
    await postCompany(testApp, cookie, { name: 'Foreign Media' }).expect(201);
  });

  it('places buildings on the lowest free plot, keeping archived plots reserved', async () => {
    const first = companySchema.parse((await postCompany(testApp, cookie, { name: 'Um' })).body);
    await postCompany(testApp, cookie, { name: 'Dois' }).expect(201);
    await testApp.prisma.company.update({
      where: { id: first.id },
      data: { status: 'ARCHIVED', archivedAt: new Date() },
    });
    const third = companySchema.parse((await postCompany(testApp, cookie, { name: 'Três' })).body);
    expect(third.building.plotIndex).toBe(2);
  });

  it('leaves no trace when a failure happens after the company insert', async () => {
    const failing = await createTestApp({
      overrides: [
        {
          provide: AuditWriter,
          useValue: { write: () => Promise.reject(new Error('audit storage failed')) },
        },
      ],
    });
    try {
      const res = await postCompany(failing, cookie, { name: 'Sem Rastro' });
      expect(res.status).toBe(500);
    } finally {
      await failing.close();
    }
    expect(await companyRows()).toHaveLength(0);
    await expect(
      testApp.prisma.building.count({ where: { cityId: fixtures.owner.cityId } }),
    ).resolves.toBe(0);
    await expect(
      testApp.prisma.companyPermission.count({ where: { accountId: fixtures.owner.accountId } }),
    ).resolves.toBe(0);
  });

  it('gives concurrent creations distinct plots', async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, i) => postCompany(testApp, cookie, { name: `Canal ${i}` })),
    );
    expect(responses.map((res) => res.status)).toEqual(Array(8).fill(201));
    const plots = (await companyRows())
      .map((row) => row.building?.plotIndex)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(plots).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('lets only one of two concurrent creations with the same name succeed', async () => {
    const responses = await Promise.all([
      postCompany(testApp, cookie, { name: 'Gêmeo' }),
      postCompany(testApp, cookie, { name: 'gêmeo' }),
    ]);
    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  it('has no maximum: the 101st company is created', async () => {
    const { owner } = fixtures;
    for (let plotIndex = 0; plotIndex < 100; plotIndex += 1) {
      await testApp.prisma.company.create({
        data: {
          cityId: owner.cityId,
          name: `Empresa ${plotIndex}`,
          nameKey: `empresa ${plotIndex}`,
          brandThemeId: 'default',
          permissions: { create: { accountId: owner.accountId, role: 'OWNER' } },
          building: { create: { cityId: owner.cityId, plotIndex, variantId: 'default' } },
        },
      });
    }
    const res = await postCompany(testApp, cookie, { name: 'Empresa 101' });
    expect(res.status).toBe(201);
    expect(companySchema.parse(res.body).building.plotIndex).toBe(100);
  });

  it('keeps companies unchanged after the application restarts', async () => {
    const created = companySchema.parse(
      (await postCompany(testApp, cookie, { name: 'Persistente', contentFormats: ['Reels'] })).body,
    );
    const restarted = await createTestApp();
    try {
      const res = await request(restarted.server).get('/api/companies').set('Cookie', cookie);
      expect(res.status).toBe(200);
      const items = (res.body as { items: { id: string; building: unknown; version: number }[] })
        .items;
      expect(items).toEqual([
        expect.objectContaining({ id: created.id, building: created.building, version: 1 }),
      ]);
    } finally {
      await restarted.close();
    }
  });
});

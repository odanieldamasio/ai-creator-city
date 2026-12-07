import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { PrismaService } from '../../../src/common/prisma/prisma.service.js';
import { truncateAllTables } from '../../support/database.js';

// Persistence foundation (T008, T011–T015): migrations apply to a fresh database, the schema
// enforces its constraints, audit tables are append-only, and transactions roll back.

const databaseUrl = inject('databaseUrl');
const prisma = new PrismaService(databaseUrl);

async function createOwner(email = 'owner@example.com') {
  const account = await prisma.account.create({
    data: { email, passwordHash: 'argon2id-hash-placeholder', displayName: 'Owner' },
  });
  const city = await prisma.city.create({ data: { ownerAccountId: account.id } });
  return { account, city };
}

async function createCompany(cityId: string, accountId: string, name = 'Acme Studio') {
  return prisma.company.create({
    data: {
      cityId,
      name,
      nameKey: name.trim().toLowerCase(),
      brandThemeId: 'default',
      permissions: { create: { accountId, role: 'OWNER' } },
    },
  });
}

beforeAll(async () => {
  await prisma.onModuleInit();
});

afterAll(async () => {
  await prisma.onModuleDestroy();
});

beforeEach(async () => {
  await truncateAllTables(databaseUrl);
});

describe('schema constraints', () => {
  it('rejects a second account with the same normalized email', async () => {
    await createOwner('owner@example.com');
    await expect(
      prisma.account.create({
        data: { email: 'owner@example.com', passwordHash: 'x', displayName: 'Other' },
      }),
    ).rejects.toThrow();
  });

  it('rejects an untrimmed email', async () => {
    await expect(createOwner(' owner@example.com')).rejects.toThrow();
  });

  it('rejects two companies whose names normalize to the same key in one city', async () => {
    const { account, city } = await createOwner();
    await createCompany(city.id, account.id, 'Acme Studio');
    await expect(createCompany(city.id, account.id, 'ACME Studio')).rejects.toThrow();
  });

  it('rejects two buildings on the same plot of a city', async () => {
    const { account, city } = await createOwner();
    const first = await createCompany(city.id, account.id, 'First');
    const second = await createCompany(city.id, account.id, 'Second');
    await prisma.building.create({
      data: { companyId: first.id, cityId: city.id, plotIndex: 0, variantId: 'default' },
    });
    await expect(
      prisma.building.create({
        data: { companyId: second.id, cityId: city.id, plotIndex: 0, variantId: 'default' },
      }),
    ).rejects.toThrow();
  });

  it('requires archivedAt exactly while a company is archived', async () => {
    const { account, city } = await createOwner();
    const company = await createCompany(city.id, account.id);
    await expect(
      prisma.company.update({ where: { id: company.id }, data: { status: 'ARCHIVED' } }),
    ).rejects.toThrow();
    const archived = await prisma.company.update({
      where: { id: company.id },
      data: { status: 'ARCHIVED', archivedAt: new Date() },
    });
    expect(archived.status).toBe('ARCHIVED');
  });

  it('requires the frequency period when a frequency count is set', async () => {
    const { account, city } = await createOwner();
    const company = await createCompany(city.id, account.id);
    await expect(
      prisma.company.update({ where: { id: company.id }, data: { targetFrequencyCount: 3 } }),
    ).rejects.toThrow();
  });

  it('requires the attempted email on failed sign-in events', async () => {
    await expect(
      prisma.securityEvent.create({ data: { type: 'SIGN_IN_FAILED' } }),
    ).rejects.toThrow();
  });
});

describe('append-only tables', () => {
  it('rejects UPDATE and DELETE on audit entries', async () => {
    const { account, city } = await createOwner();
    const company = await createCompany(city.id, account.id);
    const entry = await prisma.auditEntry.create({
      data: {
        companyId: company.id,
        actorAccountId: account.id,
        action: 'COMPANY_CREATED',
        correlationId: 'test-correlation-id',
      },
    });
    await expect(
      prisma.auditEntry.update({ where: { id: entry.id }, data: { correlationId: 'changed' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.auditEntry.delete({ where: { id: entry.id } })).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.auditEntry.count()).resolves.toBe(1);
  });

  it('rejects UPDATE and DELETE on security events', async () => {
    const event = await prisma.securityEvent.create({
      data: { type: 'SIGN_IN_FAILED', emailKey: 'owner@example.com' },
    });
    await expect(
      prisma.securityEvent.update({ where: { id: event.id }, data: { emailKey: 'x' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.securityEvent.delete({ where: { id: event.id } })).rejects.toThrow(
      /append-only/,
    );
  });

  it('is still cleared by the test helper between tests', async () => {
    await prisma.securityEvent.create({ data: { type: 'SIGNED_OUT' } });
    await truncateAllTables(databaseUrl);
    await expect(prisma.securityEvent.count()).resolves.toBe(0);
  });
});

describe('PrismaService.transaction', () => {
  it('commits every write when the work succeeds', async () => {
    const { account, city } = await createOwner();
    await prisma.transaction(async (tx) => {
      const company = await tx.company.create({
        data: { cityId: city.id, name: 'Acme', nameKey: 'acme', brandThemeId: 'default' },
      });
      await tx.auditEntry.create({
        data: {
          companyId: company.id,
          actorAccountId: account.id,
          action: 'COMPANY_CREATED',
          correlationId: 'test-correlation-id',
        },
      });
    });
    await expect(prisma.company.count()).resolves.toBe(1);
    await expect(prisma.auditEntry.count()).resolves.toBe(1);
  });

  it('rolls back every write when the work fails', async () => {
    const { city } = await createOwner();
    await expect(
      prisma.transaction(async (tx) => {
        await tx.company.create({
          data: { cityId: city.id, name: 'Acme', nameKey: 'acme', brandThemeId: 'default' },
        });
        throw new Error('audit write failed');
      }),
    ).rejects.toThrow('audit write failed');
    await expect(prisma.company.count()).resolves.toBe(0);
  });
});

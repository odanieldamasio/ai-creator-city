import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { PrismaService } from '../../../src/common/prisma/prisma.service.js';
import { AuditWriter, EmptyAuditChangeError } from '../../../src/modules/audit/audit.writer.js';
import { hashSessionToken } from '../../../src/modules/auth/domain/session-policy.js';
import { SecurityEventWriter } from '../../../src/modules/auth/security-event.writer.js';
import { SessionService } from '../../../src/modules/auth/session.service.js';
import { CompanyAccessService } from '../../../src/modules/companies/company-access.service.js';
import { CompanyNotFoundError } from '../../../src/modules/companies/domain/company-access.policy.js';
import { truncateAllTables } from '../../support/database.js';
import { FixedClock } from '../../support/fixed-clock.js';

// Authentication and authorization core (T024, T027–T029) against PostgreSQL.

const databaseUrl = inject('databaseUrl');
const prisma = new PrismaService(databaseUrl);
const clock = new FixedClock();
const sessions = new SessionService(prisma, clock);
const securityEvents = new SecurityEventWriter(prisma, clock);
const access = new CompanyAccessService(prisma);
const audit = new AuditWriter();

async function createOwnerWithCompany(email: string, companyName: string) {
  const account = await prisma.account.create({
    data: { email, passwordHash: 'argon2id-hash-placeholder', displayName: 'Owner' },
  });
  const city = await prisma.city.create({ data: { ownerAccountId: account.id } });
  const company = await prisma.company.create({
    data: {
      cityId: city.id,
      name: companyName,
      nameKey: companyName.toLowerCase(),
      brandThemeId: 'default',
      permissions: { create: { accountId: account.id, role: 'OWNER' } },
    },
  });
  return { account, company };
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

describe('SessionService', () => {
  it('stores only the token hash and validates the token', async () => {
    const { account } = await createOwnerWithCompany('owner@example.com', 'Acme');
    const created = await sessions.create(account.id);
    const row = await prisma.session.findUniqueOrThrow({ where: { id: created.sessionId } });
    expect(row.tokenHash).toBe(hashSessionToken(created.token));
    expect(JSON.stringify(row)).not.toContain(created.token);
    await expect(sessions.validate(created.token)).resolves.toEqual({
      accountId: account.id,
      sessionId: created.sessionId,
    });
  });

  it('deletes every session of the account on password reset', async () => {
    const { account } = await createOwnerWithCompany('owner@example.com', 'Acme');
    await sessions.create(account.id);
    await sessions.create(account.id);
    await expect(sessions.deleteAllForAccount(account.id)).resolves.toBe(2);
    await expect(prisma.session.count()).resolves.toBe(0);
  });
});

describe('CompanyAccessService', () => {
  it('allows the owner and hides other accounts’ and missing companies alike', async () => {
    const owner = await createOwnerWithCompany('owner@example.com', 'Acme');
    const foreign = await createOwnerWithCompany('foreign@example.com', 'Foreign Co');

    await expect(
      access.assertCan(owner.account.id, owner.company.id, 'company.update'),
    ).resolves.toBeUndefined();
    await expect(
      access.assertCan(owner.account.id, foreign.company.id, 'company.read'),
    ).rejects.toThrow(CompanyNotFoundError);
    await expect(
      access.assertCan(owner.account.id, '0193e5a4-7b6c-7d2e-9f10-123456789abc', 'company.read'),
    ).rejects.toThrow(CompanyNotFoundError);
  });
});

describe('AuditWriter', () => {
  it('writes the entry in the transaction of the change', async () => {
    const { account, company } = await createOwnerWithCompany('owner@example.com', 'Acme');
    await prisma.transaction(async (tx) => {
      const updated = await tx.company.update({
        where: { id: company.id },
        data: { description: 'New description', version: { increment: 1 } },
      });
      await audit.write(tx, {
        actorAccountId: account.id,
        companyId: company.id,
        action: 'COMPANY_UPDATED',
        before: company,
        after: updated,
        correlationId: 'req-audit',
      });
    });
    const entries = await prisma.auditEntry.findMany();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.changes).toEqual({
      description: { before: null, after: 'New description' },
    });
  });

  it('leaves neither the change nor the entry when the transaction fails', async () => {
    const { account, company } = await createOwnerWithCompany('owner@example.com', 'Acme');
    await expect(
      prisma.transaction(async (tx) => {
        await tx.company.update({ where: { id: company.id }, data: { description: 'Changed' } });
        await audit.write(tx, {
          actorAccountId: account.id,
          companyId: company.id,
          action: 'COMPANY_UPDATED',
          before: company,
          after: company,
          correlationId: 'req-audit',
        });
      }),
    ).rejects.toThrow(EmptyAuditChangeError);
    await expect(prisma.auditEntry.count()).resolves.toBe(0);
    const unchanged = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
    expect(unchanged.description).toBeNull();
  });
});

describe('SecurityEventWriter', () => {
  it('records failures and blocks the fifth within 15 minutes', async () => {
    for (let i = 0; i < 5; i += 1) {
      await securityEvents.record('SIGN_IN_FAILED', {
        email: 'Owner@Example.com',
        ipAddress: '203.0.113.7',
        correlationId: `req-${i}`,
      });
      clock.advance(60_000);
    }
    await expect(securityEvents.countRecentFailures('owner@example.com')).resolves.toBe(5);
    await expect(securityEvents.signInBlockedUntil('owner@example.com')).resolves.toBeInstanceOf(
      Date,
    );
    await expect(securityEvents.signInBlockedUntil('someone@example.com')).resolves.toBeNull();
  });
});

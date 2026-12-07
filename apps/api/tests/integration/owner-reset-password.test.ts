import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import { verifyPassword } from '../../src/modules/auth/domain/password.js';
import {
  OwnerInputError,
  OwnerNotFoundError,
  createOwner,
  resetOwnerPassword,
} from '../../src/modules/auth/owner-accounts.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { truncateAllTables } from '../support/database.js';
import { FixedClock } from '../support/fixed-clock.js';

// `owner:reset-password` (T047; FR-005, FR-039, FR-041).

const databaseUrl = inject('databaseUrl');
const prisma = new PrismaService(databaseUrl);
const clock = new FixedClock();
const sessions = new SessionService(prisma, clock);
const NEW_PASSWORD = 'Harbor-Violet-Engine-58';

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await truncateAllTables(databaseUrl);
});

async function owner() {
  return createOwner(prisma, {
    email: 'owner@example.com',
    displayName: 'Dona',
    password: 'Lantern-Orbit-Quartz-47',
  });
}

describe('resetOwnerPassword', () => {
  it('changes the password, ends every session, and records PASSWORD_RESET', async () => {
    const { accountId } = await owner();
    const first = await sessions.create(accountId);
    await sessions.create(accountId);

    const result = await resetOwnerPassword(prisma, clock, {
      email: 'OWNER@example.com',
      password: NEW_PASSWORD,
    });
    expect(result).toEqual({ accountId, endedSessions: 2 });

    const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    await expect(verifyPassword(account.passwordHash, NEW_PASSWORD)).resolves.toBe(true);
    await expect(verifyPassword(account.passwordHash, 'Lantern-Orbit-Quartz-47')).resolves.toBe(
      false,
    );
    await expect(sessions.validate(first.token)).resolves.toBeNull();

    const events = await prisma.securityEvent.findMany();
    expect(events).toEqual([
      expect.objectContaining({ type: 'PASSWORD_RESET', accountId, ipAddress: null }),
    ]);
    expect(JSON.stringify(events)).not.toContain(NEW_PASSWORD);
  });

  it.each([
    ['short', 'Short-Pass1'],
    ['common', 'passwordpassword'],
  ])('enforces the policy (%s password) and changes nothing', async (_label, password) => {
    const { accountId } = await owner();
    const before = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    const session = await sessions.create(accountId);
    await expect(
      resetOwnerPassword(prisma, clock, { email: 'owner@example.com', password }),
    ).rejects.toBeInstanceOf(OwnerInputError);
    const after = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
    expect(after.passwordHash).toBe(before.passwordHash);
    await expect(sessions.validate(session.token)).resolves.not.toBeNull();
    await expect(prisma.securityEvent.count()).resolves.toBe(0);
  });

  it('refuses an unknown email', async () => {
    await owner();
    await expect(
      resetOwnerPassword(prisma, clock, { email: 'other@example.com', password: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(OwnerNotFoundError);
  });
});

import { beforeEach, describe, expect, inject, it } from 'vitest';
import { afterAll } from 'vitest';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import { verifyPassword } from '../../src/modules/auth/domain/password.js';
import {
  OwnerAlreadyExistsError,
  OwnerInputError,
  createOwner,
} from '../../src/modules/auth/owner-accounts.js';
import { truncateAllTables } from '../support/database.js';

// `owner:create` (T040; FR-005, FR-039).

const databaseUrl = inject('databaseUrl');
const prisma = new PrismaService(databaseUrl);
const valid = {
  email: 'Owner@Example.com',
  displayName: 'Dona',
  password: 'Lantern-Orbit-Quartz-47',
};

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await truncateAllTables(databaseUrl);
});

describe('createOwner', () => {
  it('creates the account and its city together', async () => {
    const owner = await createOwner(prisma, valid);
    const account = await prisma.account.findUniqueOrThrow({ where: { id: owner.accountId } });
    expect(account).toMatchObject({ email: 'owner@example.com', displayName: 'Dona' });
    expect(account.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(account.passwordHash, valid.password)).resolves.toBe(true);
    const city = await prisma.city.findUniqueOrThrow({
      where: { ownerAccountId: owner.accountId },
    });
    expect(city).toMatchObject({ id: owner.cityId, layoutVersion: 1 });
  });

  it.each([
    ['an invalid email', { email: 'not-an-email' }, /valid address/],
    ['an empty display name', { displayName: '   ' }, /Display name/],
    ['a short password', { password: 'Short-Pass1' }, /12 characters/],
    ['a common password', { password: 'PasswordPassword' }, /commonly used/],
  ])('rejects %s and creates nothing', async (_label, override, message) => {
    await expect(createOwner(prisma, { ...valid, ...override })).rejects.toThrow(message);
    await expect(createOwner(prisma, { ...valid, ...override })).rejects.toBeInstanceOf(
      OwnerInputError,
    );
    await expect(prisma.account.count()).resolves.toBe(0);
    await expect(prisma.city.count()).resolves.toBe(0);
  });

  it('refuses a second owner', async () => {
    await createOwner(prisma, valid);
    await expect(
      createOwner(prisma, { ...valid, email: 'second@example.com' }),
    ).rejects.toBeInstanceOf(OwnerAlreadyExistsError);
    await expect(prisma.account.count()).resolves.toBe(1);
  });

  it('lets only one of two simultaneous commands create the owner', async () => {
    const results = await Promise.allSettled([
      createOwner(prisma, valid),
      createOwner(prisma, { ...valid, email: 'second@example.com' }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    await expect(prisma.account.count()).resolves.toBe(1);
    await expect(prisma.city.count()).resolves.toBe(1);
  });
});

import type { PrismaService } from '../../src/common/prisma/prisma.service.js';
import type { Company } from '../../src/generated/prisma/client.js';
import { hashPassword } from '../../src/modules/auth/domain/password.js';
import { SESSION_COOKIE_NAME } from '../../src/modules/auth/session-cookie.js';
import type { SessionService } from '../../src/modules/auth/session.service.js';

/**
 * Test data. The application has exactly one owner and no way to create other accounts
 * (FR-005); the "foreign" account below exists only in tests, to prove that one account can
 * never reach another's companies (SC-005, checklists/security.md CHK015).
 */

export const OWNER_EMAIL = 'owner@example.com';
export const OWNER_PASSWORD = 'Lantern-Orbit-Quartz-47';
export const FOREIGN_EMAIL = 'foreign@example.com';
export const FOREIGN_PASSWORD = 'Copper-Meadow-Signal-83';

export interface AccountFixture {
  readonly accountId: string;
  readonly cityId: string;
  readonly email: string;
  readonly password: string;
  readonly companies: readonly Company[];
}

export interface Fixtures {
  readonly owner: AccountFixture;
  /** Test-only second account with its own city and companies. */
  readonly foreign: AccountFixture;
}

async function createAccountWithCity(
  prisma: PrismaService,
  input: { email: string; password: string; displayName: string; companyNames: readonly string[] },
): Promise<AccountFixture> {
  const account = await prisma.account.create({
    data: {
      email: input.email,
      passwordHash: await hashPassword(input.password),
      displayName: input.displayName,
    },
  });
  const city = await prisma.city.create({ data: { ownerAccountId: account.id } });
  const companies: Company[] = [];
  for (const [plotIndex, name] of input.companyNames.entries()) {
    companies.push(
      await prisma.company.create({
        data: {
          cityId: city.id,
          name,
          nameKey: name.trim().toLowerCase(),
          brandThemeId: 'default',
          permissions: { create: { accountId: account.id, role: 'OWNER' } },
          building: { create: { cityId: city.id, plotIndex, variantId: 'default' } },
        },
      }),
    );
  }
  return {
    accountId: account.id,
    cityId: city.id,
    email: input.email,
    password: input.password,
    companies,
  };
}

/** The owner with a city and one company, plus the test-only foreign account with two. */
export async function createFixtures(prisma: PrismaService): Promise<Fixtures> {
  const owner = await createAccountWithCity(prisma, {
    email: OWNER_EMAIL,
    password: OWNER_PASSWORD,
    displayName: 'Owner',
    companyNames: ['Owner Studio'],
  });
  const foreign = await createAccountWithCity(prisma, {
    email: FOREIGN_EMAIL,
    password: FOREIGN_PASSWORD,
    displayName: 'Foreign',
    companyNames: ['Foreign Media', 'Foreign Shorts'],
  });
  return { owner, foreign };
}

/**
 * A `Cookie` header for a fresh session of the account. Until the sign-in endpoint exists
 * (T046), sessions are created directly through `SessionService`.
 */
export async function sessionCookieFor(
  sessions: SessionService,
  accountId: string,
): Promise<string> {
  const { token } = await sessions.create(accountId);
  return `${SESSION_COOKIE_NAME}=${token}`;
}

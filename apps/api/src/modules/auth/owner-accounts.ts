import { z } from 'zod';
import { DomainError } from '../../common/domain/domain-error.js';
import type { Clock } from '../../common/clock/clock.js';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { CURRENT_LAYOUT_VERSION } from '../city/domain/layout.js';
import { checkPasswordPolicy, hashPassword } from './domain/password.js';
import { toEmailKey } from './domain/sign-in-throttle.js';

/**
 * Operator actions on the owner account (spec FR-004, FR-005, FR-039). The application exposes no
 * endpoint for them: they run only through the `owner:create` and `owner:reset-password`
 * commands, which call these functions.
 */

export class OwnerInputError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(problems.join('\n'));
    this.name = 'OwnerInputError';
  }
}

export class OwnerAlreadyExistsError extends DomainError {
  readonly kind = 'conflict';

  constructor() {
    super('An owner account already exists; this instance has a single owner.');
  }
}

export class OwnerNotFoundError extends DomainError {
  readonly kind = 'not-found';

  constructor() {
    super('No account has this email.');
  }
}

const PASSWORD_PROBLEMS = {
  TOO_SHORT: 'Password must have at least 12 characters.',
  COMMON: 'Password is on the list of commonly used passwords; choose another one.',
} as const;

const emailSchema = z.email('Email is not a valid address.').max(254, 'Email is too long.');
const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required.')
  .max(80, 'Display name must have at most 80 characters.');

function assertPasswordAllowed(password: string, problems: string[]): void {
  const policy = checkPasswordPolicy(password);
  if (!policy.ok) problems.push(PASSWORD_PROBLEMS[policy.reason]);
}

export interface CreateOwnerInput {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
}

export interface CreatedOwner {
  readonly accountId: string;
  readonly cityId: string;
  readonly email: string;
}

/** Creates the owner account and their city in one transaction (`owner:create`). */
export async function createOwner(
  prisma: PrismaService,
  input: CreateOwnerInput,
): Promise<CreatedOwner> {
  const problems: string[] = [];
  const email = emailSchema.safeParse(toEmailKey(input.email));
  if (!email.success) problems.push(...email.error.issues.map((issue) => issue.message));
  const displayName = displayNameSchema.safeParse(input.displayName);
  if (!displayName.success)
    problems.push(...displayName.error.issues.map((issue) => issue.message));
  assertPasswordAllowed(input.password, problems);
  if (problems.length > 0 || !email.success || !displayName.success) {
    throw new OwnerInputError(problems);
  }

  const passwordHash = await hashPassword(input.password);
  // Serializable, so two commands run at the same time cannot both create an owner.
  return prisma.transaction(
    async (tx) => {
      if ((await tx.account.count()) > 0) throw new OwnerAlreadyExistsError();
      const account = await tx.account.create({
        data: { email: email.data, displayName: displayName.data, passwordHash },
      });
      const city = await tx.city.create({
        data: { ownerAccountId: account.id, layoutVersion: CURRENT_LAYOUT_VERSION },
      });
      return { accountId: account.id, cityId: city.id, email: account.email };
    },
    { isolationLevel: 'Serializable' },
  );
}

export interface ResetOwnerPasswordInput {
  readonly email: string;
  readonly password: string;
}

/**
 * Sets a new password (`owner:reset-password`), ends every session of the account, and records a
 * `PASSWORD_RESET` security event, all in one transaction (FR-005, FR-041).
 */
export async function resetOwnerPassword(
  prisma: PrismaService,
  clock: Clock,
  input: ResetOwnerPasswordInput,
): Promise<{ readonly accountId: string; readonly endedSessions: number }> {
  const problems: string[] = [];
  assertPasswordAllowed(input.password, problems);
  if (problems.length > 0) throw new OwnerInputError(problems);

  const passwordHash = await hashPassword(input.password);
  return prisma.transaction(async (tx) => {
    const account = await tx.account.findUnique({ where: { email: toEmailKey(input.email) } });
    if (!account) throw new OwnerNotFoundError();
    await tx.account.update({ where: { id: account.id }, data: { passwordHash } });
    const { count } = await tx.session.deleteMany({ where: { accountId: account.id } });
    await tx.securityEvent.create({
      data: { type: 'PASSWORD_RESET', accountId: account.id, createdAt: clock.now() },
    });
    return { accountId: account.id, endedSessions: count };
  });
}

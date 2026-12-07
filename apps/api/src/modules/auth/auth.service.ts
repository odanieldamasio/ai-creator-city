import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { SessionInfo } from '@ai-creator-city/contracts';
import { CLOCK, type Clock } from '../../common/clock/clock.js';
import { DomainError } from '../../common/domain/domain-error.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './domain/password.js';
import { toEmailKey } from './domain/sign-in-throttle.js';
import { SecurityEventWriter } from './security-event.writer.js';
import { type AuthContext, SessionService } from './session.service.js';

/** Where a sign-in request came from, for its security event (FR-041). */
export interface RequestOrigin {
  readonly ipAddress?: string;
  readonly correlationId?: string;
}

/** Wrong email and wrong password are the same error, so neither reveals the other (FR-040). */
export class InvalidCredentialsError extends DomainError {
  readonly kind = 'unauthorized';

  constructor() {
    super('Invalid email or password.');
  }
}

/** Sign-in for this email is blocked after repeated failures (FR-040). */
export class SignInBlockedError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Sign-in is temporarily blocked.');
    this.name = 'SignInBlockedError';
  }
}

export interface SignedIn {
  readonly session: SessionInfo;
  readonly token: string;
  readonly expiresAt: Date;
}

/**
 * Owner sign-in and sign-out (research R5, spec FR-040, FR-041). Every outcome is recorded as a
 * security event. Responses never reveal whether an email belongs to an account.
 */
@Injectable()
export class AuthService {
  /** Hash compared against when the email is unknown, so both failures take as long. */
  private dummyHash: Promise<string> | undefined;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SecurityEventWriter) private readonly securityEvents: SecurityEventWriter,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async signIn(email: string, password: string, origin: RequestOrigin): Promise<SignedIn> {
    const details = { email, ...origin };

    const blockedUntil = await this.securityEvents.signInBlockedUntil(email);
    if (blockedUntil) {
      await this.securityEvents.record('SIGN_IN_BLOCKED', details);
      const seconds = Math.ceil((blockedUntil.getTime() - this.clock.now().getTime()) / 1000);
      throw new SignInBlockedError(Math.max(1, seconds));
    }

    const account = await this.prisma.account.findUnique({ where: { email: toEmailKey(email) } });
    const passwordMatches = await verifyPassword(
      account?.passwordHash ?? (await this.getDummyHash()),
      password,
    );
    if (!account || !passwordMatches) {
      await this.securityEvents.record('SIGN_IN_FAILED', {
        ...details,
        ...(account ? { accountId: account.id } : {}),
      });
      throw new InvalidCredentialsError();
    }

    const created = await this.sessions.create(account.id);
    await this.securityEvents.record('SIGN_IN_SUCCEEDED', { accountId: account.id, ...origin });
    return {
      session: {
        account: { id: account.id, email: account.email, displayName: account.displayName },
      },
      token: created.token,
      expiresAt: created.expiresAt,
    };
  }

  async signOut(auth: AuthContext, origin: RequestOrigin): Promise<void> {
    await this.sessions.delete(auth.sessionId);
    await this.securityEvents.record('SIGNED_OUT', { accountId: auth.accountId, ...origin });
  }

  async sessionInfo(auth: AuthContext): Promise<SessionInfo> {
    const account = await this.prisma.account.findUniqueOrThrow({
      where: { id: auth.accountId },
      select: { id: true, email: true, displayName: true },
    });
    return { account };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword(randomBytes(32).toString('base64url'));
    return this.dummyHash;
  }
}

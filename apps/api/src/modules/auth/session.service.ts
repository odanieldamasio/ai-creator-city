import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock/clock.js';
import { PrismaService, type TransactionClient } from '../../common/prisma/prisma.service.js';
import {
  generateSessionToken,
  hashSessionToken,
  isSessionActive,
  sessionExpiresAt,
  shouldTouchSession,
} from './domain/session-policy.js';

/** The signed-in account behind a request. */
export interface AuthContext {
  readonly accountId: string;
  readonly sessionId: string;
}

export interface CreatedSession extends AuthContext {
  /** Raw token for the cookie. Returned once and never stored. */
  readonly token: string;
  readonly expiresAt: Date;
}

/** The session operations this service needs from the database client. */
type SessionStore = Pick<PrismaService, 'session'>;

/**
 * Server-side sessions referenced by an opaque cookie token (research R5, spec FR-040). The
 * database stores only a hash of the token, so a database leak does not expose live sessions.
 */
@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: SessionStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(accountId: string, tx?: TransactionClient): Promise<CreatedSession> {
    const now = this.clock.now();
    const token = generateSessionToken();
    const expiresAt = sessionExpiresAt(now);
    const session = await (tx ?? this.prisma).session.create({
      data: {
        accountId,
        tokenHash: hashSessionToken(token),
        createdAt: now,
        lastSeenAt: now,
        expiresAt,
      },
    });
    return { token, accountId, sessionId: session.id, expiresAt };
  }

  /**
   * Returns who the token belongs to, or `null` when it is unknown, expired, or idle for too
   * long. Ended sessions are deleted; active ones have their last use recorded.
   */
  async validate(token: string): Promise<AuthContext | null> {
    if (token.length === 0) return null;
    const now = this.clock.now();
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
    });
    if (!session) return null;
    if (!isSessionActive(session, now)) {
      await this.prisma.session.deleteMany({ where: { id: session.id } });
      return null;
    }
    if (shouldTouchSession(session, now)) {
      await this.prisma.session.updateMany({
        where: { id: session.id },
        data: { lastSeenAt: now },
      });
    }
    return { accountId: session.accountId, sessionId: session.id };
  }

  /** Ends one session (sign-out). Deleting an already ended session is not an error. */
  async delete(sessionId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
  }

  /** Ends every session of an account (password reset, spec FR-005). Returns how many ended. */
  async deleteAllForAccount(accountId: string, tx?: TransactionClient): Promise<number> {
    const { count } = await (tx ?? this.prisma).session.deleteMany({ where: { accountId } });
    return count;
  }
}

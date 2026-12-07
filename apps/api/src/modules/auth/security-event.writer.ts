import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CLOCK, type Clock } from '../../common/clock/clock.js';
import { PrismaService, type TransactionClient } from '../../common/prisma/prisma.service.js';
import type { SecurityEvent, SecurityEventType } from '../../generated/prisma/client.js';
import {
  SIGN_IN_FAILURE_LIMIT,
  SIGN_IN_FAILURE_WINDOW_MS,
  signInBlockedUntil,
  toEmailKey,
} from './domain/sign-in-throttle.js';

/**
 * Everything a security event may carry. The schema is strict: a password, token, or any other
 * unlisted field is rejected instead of stored (spec FR-041).
 */
const eventDetailsSchema = z.strictObject({
  accountId: z.uuid().optional(),
  /** Attempted email; normalized to the email key before storage. */
  email: z.string().max(254).optional(),
  ipAddress: z.string().max(45).optional(),
  correlationId: z.string().max(128).optional(),
});
export type SecurityEventDetails = z.input<typeof eventDetailsSchema>;

export class InvalidSecurityEventError extends Error {
  constructor(fields: readonly string[]) {
    super(`Security event rejected; invalid or forbidden fields: ${fields.join(', ')}`);
    this.name = 'InvalidSecurityEventError';
  }
}

/** The security event operations this writer needs from the database client. */
type SecurityEventStore = Pick<PrismaService, 'securityEvent'>;

/**
 * Records sign-in activity in the append-only security events table (research R16) and answers
 * the sign-in block question from it (FR-040), so no extra store is needed.
 */
@Injectable()
export class SecurityEventWriter {
  constructor(
    @Inject(PrismaService) private readonly prisma: SecurityEventStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async record(
    type: SecurityEventType,
    details: SecurityEventDetails = {},
    tx?: TransactionClient,
  ): Promise<SecurityEvent> {
    const parsed = eventDetailsSchema.safeParse(details);
    if (!parsed.success) {
      // Field names only: the rejected values may be secrets and must not reach the logs.
      throw new InvalidSecurityEventError(
        parsed.error.issues.flatMap((issue) =>
          issue.code === 'unrecognized_keys' ? issue.keys : [issue.path.join('.')],
        ),
      );
    }
    const { accountId, email, ipAddress, correlationId } = parsed.data;
    return (tx ?? this.prisma).securityEvent.create({
      data: {
        type,
        createdAt: this.clock.now(),
        accountId: accountId ?? null,
        emailKey: email === undefined ? null : toEmailKey(email),
        ipAddress: ipAddress ?? null,
        correlationId: correlationId ?? null,
      },
    });
  }

  /** Failed sign-ins for the email in the last 15 minutes. */
  countRecentFailures(email: string): Promise<number> {
    const since = new Date(this.clock.now().getTime() - SIGN_IN_FAILURE_WINDOW_MS);
    return this.prisma.securityEvent.count({
      where: { emailKey: toEmailKey(email), type: 'SIGN_IN_FAILED', createdAt: { gt: since } },
    });
  }

  /** When sign-in for the email is blocked, the time it unblocks; otherwise `null`. */
  async signInBlockedUntil(email: string): Promise<Date | null> {
    const failures = await this.prisma.securityEvent.findMany({
      where: { emailKey: toEmailKey(email), type: 'SIGN_IN_FAILED' },
      orderBy: { createdAt: 'desc' },
      take: SIGN_IN_FAILURE_LIMIT,
      select: { createdAt: true },
    });
    return signInBlockedUntil(
      failures.map((failure) => failure.createdAt),
      this.clock.now(),
    );
  }
}

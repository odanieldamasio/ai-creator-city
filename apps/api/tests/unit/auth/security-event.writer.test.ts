import { describe, expect, it } from 'vitest';
import {
  SIGN_IN_BLOCK_DURATION_MS,
  SIGN_IN_FAILURE_LIMIT,
  SIGN_IN_FAILURE_WINDOW_MS,
  signInBlockedUntil,
} from '../../../src/modules/auth/domain/sign-in-throttle.js';
import {
  InvalidSecurityEventError,
  SecurityEventWriter,
} from '../../../src/modules/auth/security-event.writer.js';
import { FixedClock } from '../../support/fixed-clock.js';

const MINUTE = 60 * 1000;
const ACCOUNT_ID = '0193e5a4-7b6c-7d2e-9f10-123456789abc';

interface StoredEvent {
  type: string;
  createdAt: Date;
  accountId: string | null;
  emailKey: string | null;
  ipAddress: string | null;
  correlationId: string | null;
}

/** In-memory stand-in for the `securityEvent` table, implementing only what the writer calls. */
function setup() {
  const clock = new FixedClock();
  const rows: StoredEvent[] = [];
  const failuresFor = (emailKey: string) =>
    rows
      .filter((row) => row.emailKey === emailKey && row.type === 'SIGN_IN_FAILED')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const securityEvent = {
    create: ({ data }: { data: StoredEvent }) => {
      rows.push(data);
      return Promise.resolve(data);
    },
    count: ({ where }: { where: { emailKey: string; createdAt: { gt: Date } } }) =>
      Promise.resolve(
        failuresFor(where.emailKey).filter((row) => row.createdAt > where.createdAt.gt).length,
      ),
    findMany: ({ where, take }: { where: { emailKey: string }; take: number }) =>
      Promise.resolve(failuresFor(where.emailKey).slice(0, take)),
  };
  const writer = new SecurityEventWriter({ securityEvent } as never, clock);
  return { clock, rows, writer };
}

describe('SecurityEventWriter.record', () => {
  it('records the event with the normalized email key and request details', async () => {
    const { rows, writer } = setup();
    await writer.record('SIGN_IN_FAILED', {
      email: '  Owner@Example.com ',
      ipAddress: '203.0.113.7',
      correlationId: 'req-1',
    });
    expect(rows).toEqual([
      expect.objectContaining({
        type: 'SIGN_IN_FAILED',
        emailKey: 'owner@example.com',
        ipAddress: '203.0.113.7',
        correlationId: 'req-1',
        accountId: null,
      }),
    ]);
  });

  it('records operator events without request details', async () => {
    const { rows, writer } = setup();
    await writer.record('PASSWORD_RESET', { accountId: ACCOUNT_ID });
    expect(rows[0]).toMatchObject({ accountId: ACCOUNT_ID, ipAddress: null, correlationId: null });
  });

  it.each([
    ['password', { password: 'hunter2-secret' }],
    ['token', { token: 'raw-session-token' }],
    ['sessionToken', { sessionToken: 'raw-session-token' }],
  ])('rejects a %s without storing or echoing it', async (_field, details) => {
    const { rows, writer } = setup();
    const attempt = writer.record('SIGN_IN_FAILED', { email: 'a@b.c', ...details });
    await expect(attempt).rejects.toThrow(InvalidSecurityEventError);
    await attempt.catch((error: Error) => {
      expect(error.message).not.toMatch(/hunter2|raw-session-token/);
    });
    expect(rows).toHaveLength(0);
  });
});

describe('sign-in failures and blocking', () => {
  async function fail(writer: SecurityEventWriter, clock: FixedClock, times: number) {
    for (let i = 0; i < times; i += 1) {
      await writer.record('SIGN_IN_FAILED', { email: 'owner@example.com' });
      clock.advance(MINUTE);
    }
  }

  it('counts failures for an email in the last 15 minutes only', async () => {
    const { clock, writer } = setup();
    await fail(writer, clock, 3);
    await writer.record('SIGN_IN_FAILED', { email: 'other@example.com' });
    await expect(writer.countRecentFailures('OWNER@example.com')).resolves.toBe(3);
    clock.advance(SIGN_IN_FAILURE_WINDOW_MS);
    await expect(writer.countRecentFailures('owner@example.com')).resolves.toBe(0);
  });

  it('is not blocked after 4 failures', async () => {
    const { clock, writer } = setup();
    await fail(writer, clock, SIGN_IN_FAILURE_LIMIT - 1);
    await expect(writer.signInBlockedUntil('owner@example.com')).resolves.toBeNull();
  });

  it('blocks for 15 minutes after the fifth failure within 15 minutes', async () => {
    const { clock, writer } = setup();
    await fail(writer, clock, SIGN_IN_FAILURE_LIMIT);
    const fifthFailureAt = new Date(clock.now().getTime() - MINUTE);
    const until = await writer.signInBlockedUntil('owner@example.com');
    expect(until).toEqual(new Date(fifthFailureAt.getTime() + SIGN_IN_BLOCK_DURATION_MS));
    await expect(writer.signInBlockedUntil('other@example.com')).resolves.toBeNull();

    clock.advance(SIGN_IN_BLOCK_DURATION_MS - 2 * MINUTE);
    await expect(writer.signInBlockedUntil('owner@example.com')).resolves.not.toBeNull();
    clock.advance(MINUTE);
    await expect(writer.signInBlockedUntil('owner@example.com')).resolves.toBeNull();
  });

  it('does not block when the five failures span more than 15 minutes', () => {
    const now = new Date('2026-12-06T12:00:00.000Z');
    const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * MINUTE);
    expect(signInBlockedUntil([at(0), at(4), at(8), at(12), at(16)], now)).toBeNull();
    expect(signInBlockedUntil([at(0), at(3), at(6), at(9), at(12)], now)).toEqual(
      new Date(now.getTime() + SIGN_IN_BLOCK_DURATION_MS),
    );
  });
});

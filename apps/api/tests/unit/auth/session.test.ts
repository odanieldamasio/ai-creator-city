import { describe, expect, it } from 'vitest';
import {
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_MAX_LIFETIME_MS,
  SESSION_TOUCH_INTERVAL_MS,
  hashSessionToken,
} from '../../../src/modules/auth/domain/session-policy.js';
import { SessionService } from '../../../src/modules/auth/session.service.js';
import { FixedClock } from '../../support/fixed-clock.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

interface StoredSession {
  id: string;
  accountId: string;
  tokenHash: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

/** In-memory stand-in for the `session` table, implementing only what SessionService calls. */
function fakeSessionStore() {
  const rows = new Map<string, StoredSession>();
  let nextId = 1;
  const matches = (row: StoredSession, where: { id?: string; accountId?: string }) =>
    (where.id === undefined || row.id === where.id) &&
    (where.accountId === undefined || row.accountId === where.accountId);
  const session = {
    create: ({ data }: { data: Omit<StoredSession, 'id'> }) => {
      const row = { ...data, id: `session-${nextId++}` };
      rows.set(row.id, row);
      return Promise.resolve(row);
    },
    findUnique: ({ where }: { where: { tokenHash: string } }) =>
      Promise.resolve([...rows.values()].find((row) => row.tokenHash === where.tokenHash) ?? null),
    updateMany: ({ where, data }: { where: { id: string }; data: Partial<StoredSession> }) => {
      const row = rows.get(where.id);
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: { id?: string; accountId?: string } }) => {
      let count = 0;
      for (const row of [...rows.values()]) {
        if (matches(row, where)) {
          rows.delete(row.id);
          count += 1;
        }
      }
      return Promise.resolve({ count });
    },
  };
  return { rows, store: { session } };
}

function setup() {
  const clock = new FixedClock();
  const { rows, store } = fakeSessionStore();
  // The fake implements the subset of the Prisma delegate that the service uses.
  const service = new SessionService(store as never, clock);
  return { clock, rows, service };
}

describe('session policy constants', () => {
  it('match FR-040', () => {
    expect(SESSION_IDLE_TIMEOUT_MS).toBe(12 * HOUR);
    expect(SESSION_MAX_LIFETIME_MS).toBe(30 * DAY);
  });
});

describe('SessionService', () => {
  it('creates a valid session for the account', async () => {
    const { service } = setup();
    const created = await service.create('account-1');
    await expect(service.validate(created.token)).resolves.toEqual({
      accountId: 'account-1',
      sessionId: created.sessionId,
    });
  });

  it('never stores the raw token, only its hash', async () => {
    const { rows, service } = setup();
    const { token } = await service.create('account-1');
    const stored = JSON.stringify([...rows.values()]);
    expect(stored).not.toContain(token);
    expect(stored).toContain(hashSessionToken(token));
  });

  it('issues unpredictable tokens', async () => {
    const { service } = setup();
    const tokens = new Set<string>();
    for (let i = 0; i < 20; i += 1) tokens.add((await service.create('account-1')).token);
    expect(tokens.size).toBe(20);
    for (const token of tokens) expect(token.length).toBeGreaterThanOrEqual(43);
  });

  it('rejects unknown and empty tokens', async () => {
    const { service } = setup();
    await expect(service.validate('unknown-token')).resolves.toBeNull();
    await expect(service.validate('')).resolves.toBeNull();
  });

  it('ends a session after 12 hours without use', async () => {
    const { clock, rows, service } = setup();
    const { token } = await service.create('account-1');
    clock.advance(12 * HOUR - 1);
    await expect(service.validate(token)).resolves.not.toBeNull();
    clock.advance(12 * HOUR);
    await expect(service.validate(token)).resolves.toBeNull();
    expect(rows.size).toBe(0);
  });

  it('keeps a session alive while it is used', async () => {
    const { clock, service } = setup();
    const { token } = await service.create('account-1');
    for (let i = 0; i < 4; i += 1) {
      clock.advance(11 * HOUR);
      await expect(service.validate(token)).resolves.not.toBeNull();
    }
  });

  it('ends a session 30 days after sign-in even when it is in use', async () => {
    const { clock, service } = setup();
    const { token, expiresAt } = await service.create('account-1');
    expect(expiresAt.getTime() - clock.now().getTime()).toBe(30 * DAY);
    for (let elapsed = 0; elapsed < 30 * DAY - 11 * HOUR; elapsed += 11 * HOUR) {
      clock.advance(11 * HOUR);
      await expect(service.validate(token)).resolves.not.toBeNull();
    }
    clock.advance(11 * HOUR);
    await expect(service.validate(token)).resolves.toBeNull();
  });

  it('records use at most once per touch interval', async () => {
    const { clock, rows, service } = setup();
    const { token, sessionId } = await service.create('account-1');
    const createdAt = rows.get(sessionId)?.lastSeenAt;
    clock.advance(SESSION_TOUCH_INTERVAL_MS - 1);
    await service.validate(token);
    expect(rows.get(sessionId)?.lastSeenAt).toEqual(createdAt);
    clock.advance(1);
    await service.validate(token);
    expect(rows.get(sessionId)?.lastSeenAt).toEqual(clock.now());
  });

  it('ends a revoked session (sign-out)', async () => {
    const { service } = setup();
    const { token, sessionId } = await service.create('account-1');
    await service.delete(sessionId);
    await expect(service.validate(token)).resolves.toBeNull();
  });

  it('ends every session of an account and no other (password reset)', async () => {
    const { service } = setup();
    const first = await service.create('account-1');
    const second = await service.create('account-1');
    const other = await service.create('account-2');
    await expect(service.deleteAllForAccount('account-1')).resolves.toBe(2);
    await expect(service.validate(first.token)).resolves.toBeNull();
    await expect(service.validate(second.token)).resolves.toBeNull();
    await expect(service.validate(other.token)).resolves.not.toBeNull();
  });
});

describe('session cookie', () => {
  it('is HttpOnly, Secure, SameSite=Lax, and expires with the session', async () => {
    const { sessionSetCookie } = await import('../../../src/modules/auth/session-cookie.js');
    const cookie = sessionSetCookie('token-value', new Date('2027-01-05T12:00:00.000Z'));
    expect(cookie).toMatch(/^acc_session=token-value;/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/; SameSite=Lax/);
    expect(cookie).toMatch(/; Path=\//);
    expect(cookie).toMatch(/; Expires=Tue, 05 Jan 2027 12:00:00 GMT/);
  });
});

import { isDeepStrictEqual } from 'node:util';

/**
 * Builds the `changes` of an audit entry (data-model.md `AuditEntry.changes`): only fields whose
 * value changed, as `{ field: { before, after } }`. Pure, so the rules are unit-tested.
 */

export type AuditValue =
  string | number | boolean | null | AuditValue[] | { [key: string]: AuditValue };
export type AuditChanges = Record<string, { before: AuditValue; after: AuditValue }>;
export type AuditSnapshot = Readonly<Record<string, unknown>>;

/** Fields never written to the audit trail, whatever the caller passes. */
const EXCLUDED_FIELDS = new Set([
  'passwordHash',
  'password',
  'tokenHash',
  'token',
  // Bookkeeping that changes on every write and says nothing about what the owner changed.
  'version',
  'updatedAt',
]);

/** Object storage keys are recorded as whether a logo exists, never the key or the file. */
const LOGO_KEY_FIELD = 'logoObjectKey';
const LOGO_FIELD = 'logo';

export class AuditValueError extends Error {
  constructor(field: string) {
    super(`Audit value for "${field}" is binary data; file contents are never audited.`);
    this.name = 'AuditValueError';
  }
}

export function computeAuditChanges(
  before: AuditSnapshot | null,
  after: AuditSnapshot | null,
): AuditChanges {
  const changes: AuditChanges = {};
  const fields = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  for (const field of fields) {
    if (EXCLUDED_FIELDS.has(field)) continue;
    const from = toAuditValue(field, before?.[field]);
    const to = toAuditValue(field, after?.[field]);
    if (field === LOGO_KEY_FIELD) {
      const hadLogo = from !== null;
      const hasLogo = to !== null;
      if (hadLogo !== hasLogo || from !== to)
        changes[LOGO_FIELD] = { before: hadLogo, after: hasLogo };
      continue;
    }
    if (!isDeepStrictEqual(from, to)) changes[field] = { before: from, after: to };
  }
  return changes;
}

/** Plain JSON for storage: dates become ISO strings, `undefined` becomes `null`. */
function toAuditValue(field: string, value: unknown): AuditValue {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) throw new AuditValueError(field);
  if (Array.isArray(value)) return value.map((item) => toAuditValue(field, item));
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toAuditValue(field, item)]),
    );
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  throw new AuditValueError(field);
}

import { describe, expect, it } from 'vitest';
import { AuditValueError, computeAuditChanges } from '../../../src/modules/audit/audit-changes.js';

describe('computeAuditChanges', () => {
  it('records only the fields that changed', () => {
    expect(
      computeAuditChanges(
        { name: 'Acme', description: 'Old', locale: 'pt-BR', contentFormats: ['Reels'] },
        { name: 'Acme', description: 'New', locale: 'pt-BR', contentFormats: ['Reels'] },
      ),
    ).toEqual({ description: { before: 'Old', after: 'New' } });
  });

  it('records every field of a created company with a null before', () => {
    expect(computeAuditChanges(null, { name: 'Acme', status: 'ACTIVE' })).toEqual({
      name: { before: null, after: 'Acme' },
      status: { before: null, after: 'ACTIVE' },
    });
  });

  it('compares arrays and dates by value', () => {
    const at = new Date('2026-12-06T12:00:00.000Z');
    expect(
      computeAuditChanges(
        { contentFormats: ['Reels'], archivedAt: null },
        { contentFormats: ['Reels', 'Shorts'], archivedAt: at },
      ),
    ).toEqual({
      contentFormats: { before: ['Reels'], after: ['Reels', 'Shorts'] },
      archivedAt: { before: null, after: '2026-12-06T12:00:00.000Z' },
    });
  });

  it('never records credentials or bookkeeping fields', () => {
    expect(
      computeAuditChanges(
        { passwordHash: 'a', tokenHash: 'b', version: 1, updatedAt: new Date(0) },
        { passwordHash: 'c', tokenHash: 'd', version: 2, updatedAt: new Date(1) },
      ),
    ).toEqual({});
  });

  it('records a logo change as the fact only, never the storage key', () => {
    const changes = computeAuditChanges(
      { logoObjectKey: null },
      { logoObjectKey: 'companies/123/logo-abc.png' },
    );
    expect(changes).toEqual({ logo: { before: false, after: true } });
    expect(JSON.stringify(changes)).not.toContain('logo-abc');
    expect(computeAuditChanges({ logoObjectKey: 'old.png' }, { logoObjectKey: 'new.png' })).toEqual(
      { logo: { before: true, after: true } },
    );
  });

  it('refuses binary data', () => {
    expect(() => computeAuditChanges(null, { logo: Buffer.from('png') })).toThrow(AuditValueError);
  });
});

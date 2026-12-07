import { Injectable } from '@nestjs/common';
import type { AuditAction, AuditEntry } from '../../generated/prisma/client.js';
import type { TransactionClient } from '../../common/prisma/prisma.service.js';
import { type AuditSnapshot, computeAuditChanges } from './audit-changes.js';

export interface AuditRecord {
  readonly actorAccountId: string;
  readonly companyId: string;
  readonly action: AuditAction;
  /** Company values before the change; `null` when the company is being created. */
  readonly before: AuditSnapshot | null;
  readonly after: AuditSnapshot;
  readonly correlationId: string;
}

/** An update that changes nothing must not produce an entry (SC-006). */
export class EmptyAuditChangeError extends Error {
  constructor() {
    super('An audit entry needs at least one changed field.');
    this.name = 'EmptyAuditChangeError';
  }
}

/**
 * Writes company audit entries (research R9, spec FR-033/FR-034). It takes the transaction client
 * of the change it records, so the change and its entry commit or roll back together: there is
 * no change without an entry and no entry without a change.
 */
@Injectable()
export class AuditWriter {
  async write(tx: TransactionClient, record: AuditRecord): Promise<AuditEntry> {
    const changes = computeAuditChanges(record.before, record.after);
    if (Object.keys(changes).length === 0) throw new EmptyAuditChangeError();
    return tx.auditEntry.create({
      data: {
        companyId: record.companyId,
        actorAccountId: record.actorAccountId,
        action: record.action,
        changes,
        correlationId: record.correlationId,
      },
    });
  }
}

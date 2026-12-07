import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';

/** Injection token for the PostgreSQL connection URL given to `PrismaModule.forRoot`. */
export const DATABASE_URL = Symbol('DATABASE_URL');

/** Client handed to a transaction callback: every query runs inside that transaction. */
export type TransactionClient = Prisma.TransactionClient;

export interface TransactionOptions {
  readonly isolationLevel?: Prisma.TransactionIsolationLevel;
  /** Maximum time the transaction may run, in milliseconds. */
  readonly timeoutMs?: number;
}

const DEFAULT_TRANSACTION_TIMEOUT_MS = 10_000;

/**
 * The single database client of the API (Prisma 7 with the `pg` driver adapter).
 *
 * Business changes and the audit entry that records them must be written in one transaction
 * (research R9), so services use `transaction` rather than separate calls.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(DATABASE_URL) databaseUrl: string) {
    super({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Runs `work` in one database transaction: it commits when `work` resolves and rolls back,
   * rethrowing the error, when it rejects.
   */
  transaction<T>(
    work: (tx: TransactionClient) => Promise<T>,
    options: TransactionOptions = {},
  ): Promise<T> {
    return this.$transaction(work, {
      isolationLevel: options.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: options.timeoutMs ?? DEFAULT_TRANSACTION_TIMEOUT_MS,
    });
  }
}

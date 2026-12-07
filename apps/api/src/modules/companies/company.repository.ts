import { Inject, Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@ai-creator-city/contracts';
import { z } from 'zod';
import { PrismaService, type TransactionClient } from '../../common/prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CompanyWithBuilding } from './company.mapper.js';

export interface CompanyListOptions {
  readonly statuses: readonly CompanyStatus[];
  readonly cursor?: string;
  readonly limit: number;
}

/** The cursor could not be read (tampered with or from another list). */
export class InvalidCursorError extends Error {
  constructor() {
    super('Invalid cursor');
    this.name = 'InvalidCursorError';
  }
}

const cursorSchema = z.tuple([z.string(), z.uuid()]);

function encodeCursor(company: { nameKey: string; id: string }): string {
  return Buffer.from(JSON.stringify([company.nameKey, company.id]), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): { nameKey: string; id: string } {
  try {
    const [nameKey, id] = cursorSchema.parse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
    return { nameKey, id };
  } catch {
    throw new InvalidCursorError();
  }
}

/**
 * Company data access, always on behalf of an account (research R6). Every query that returns
 * companies filters through the account's permission rows; there is deliberately no lookup by id
 * alone, so a caller cannot forget the access check.
 */
@Injectable()
export class CompanyRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private db(tx?: TransactionClient): TransactionClient | PrismaService {
    return tx ?? this.prisma;
  }

  private static accessibleBy(accountId: string): Prisma.CompanyWhereInput {
    return { permissions: { some: { accountId } } };
  }

  /** The company if the account may access it; otherwise `null`, whether or not it exists. */
  findAccessible(
    accountId: string,
    companyId: string,
    tx?: TransactionClient,
  ): Promise<CompanyWithBuilding | null> {
    return this.db(tx).company.findFirst({
      where: { id: companyId, ...CompanyRepository.accessibleBy(accountId) },
      include: { building: true },
    });
  }

  /** A page of the account's companies with the given statuses, ordered by name. */
  async list(
    accountId: string,
    options: CompanyListOptions,
  ): Promise<{ items: CompanyWithBuilding[]; nextCursor: string | null }> {
    const after = options.cursor ? decodeCursor(options.cursor) : undefined;
    const rows = await this.prisma.company.findMany({
      where: {
        ...CompanyRepository.accessibleBy(accountId),
        status: { in: [...options.statuses] },
        ...(after
          ? {
              OR: [
                { nameKey: { gt: after.nameKey } },
                { nameKey: after.nameKey, id: { gt: after.id } },
              ],
            }
          : {}),
      },
      include: { building: true },
      orderBy: [{ nameKey: 'asc' }, { id: 'asc' }],
      take: options.limit + 1,
    });
    const items = rows.slice(0, options.limit);
    const last = items.at(-1);
    return {
      items,
      nextCursor: rows.length > options.limit && last ? encodeCursor(last) : null,
    };
  }

  /** The city the account owns (one per owner in this feature). */
  findOwnedCity(accountId: string, tx?: TransactionClient) {
    return this.db(tx).city.findUnique({ where: { ownerAccountId: accountId } });
  }

  isNameTaken(cityId: string, nameKey: string, tx?: TransactionClient): Promise<boolean> {
    return this.db(tx)
      .company.count({ where: { cityId, nameKey } })
      .then((count) => count > 0);
  }

  async usedPlots(cityId: string, tx?: TransactionClient): Promise<number[]> {
    const buildings = await this.db(tx).building.findMany({
      where: { cityId },
      select: { plotIndex: true },
    });
    return buildings.map((building) => building.plotIndex);
  }

  /**
   * Serializes company creation within one city until the transaction ends, so the name check
   * and plot choice of concurrent requests cannot interleave (research R10).
   */
  async lockCityForCreation(cityId: string, tx: TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${cityId}::text, 0))`;
  }
}

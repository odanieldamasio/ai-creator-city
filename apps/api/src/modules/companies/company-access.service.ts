import { Inject, Injectable } from '@nestjs/common';
import { PrismaService, type TransactionClient } from '../../common/prisma/prisma.service.js';
import { type CompanyAction, assertAllowed } from './domain/company-access.policy.js';

/** Loads the acting account's permission on a company and applies `CompanyAccessPolicy`. */
@Injectable()
export class CompanyAccessService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Resolves when `accountId` may perform `action` on `companyId`; otherwise rejects with
   * `CompanyNotFoundError`, whether or not the company exists. Pass `tx` to check inside the
   * transaction that performs the change.
   */
  async assertCan(
    accountId: string,
    companyId: string,
    action: CompanyAction,
    tx?: TransactionClient,
  ): Promise<void> {
    const grant = await (tx ?? this.prisma).companyPermission.findUnique({
      where: { accountId_companyId: { accountId, companyId } },
      select: { role: true },
    });
    assertAllowed(grant, action);
  }
}

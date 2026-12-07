import { Inject, Injectable } from '@nestjs/common';
import {
  type CompanyCreate,
  type CompanyListQuery,
  DEFAULT_BRAND_THEME_ID,
  automaticBuildingVariant,
} from '@ai-creator-city/contracts';
import { DomainError } from '../../common/domain/domain-error.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { AuditWriter } from '../audit/audit.writer.js';
import { lowestFreePlot } from '../city/domain/plot-assignment.js';
import { type CompanyWithBuilding, companyAuditSnapshot } from './company.mapper.js';
import { CompanyRepository } from './company.repository.js';
import { companyNameKey } from './domain/company-name.js';

export class CompanyNameTakenError extends DomainError {
  readonly kind = 'conflict';

  constructor() {
    super('A company with this name already exists in the city.');
  }
}

/** The acting account and request, for authorization and the audit trail. */
export interface Actor {
  readonly accountId: string;
  readonly correlationId: string;
}

@Injectable()
export class CompaniesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CompanyRepository) private readonly companies: CompanyRepository,
    @Inject(AuditWriter) private readonly audit: AuditWriter,
  ) {}

  /**
   * Creates a company with its `OWNER` permission, its building on the lowest free plot, and its
   * `COMPANY_CREATED` audit entry, all in one transaction: either everything exists afterwards or
   * nothing does (FR-011, FR-017, FR-022).
   */
  async create(actor: Actor, input: CompanyCreate): Promise<CompanyWithBuilding> {
    return this.prisma.transaction(async (tx) => {
      const city = await this.companies.findOwnedCity(actor.accountId, tx);
      if (!city) throw new Error(`Account ${actor.accountId} has no city`);
      await this.companies.lockCityForCreation(city.id, tx);

      const nameKey = companyNameKey(input.name);
      if (await this.companies.isNameTaken(city.id, nameKey, tx)) throw new CompanyNameTakenError();

      const plotIndex = lowestFreePlot(await this.companies.usedPlots(city.id, tx));
      const frequency = input.publicationObjectives?.targetFrequency ?? null;
      const company = await tx.company.create({
        data: {
          cityId: city.id,
          name: input.name,
          nameKey,
          description: input.description ?? null,
          brandDisplayName: input.brand?.displayName ?? null,
          brandThemeId: input.brand?.themeId ?? DEFAULT_BRAND_THEME_ID,
          contentNiche: input.contentNiche ?? null,
          targetAudience: input.targetAudience ?? null,
          ...(input.locale ? { locale: input.locale } : {}),
          primaryPlatform: input.primaryPlatform ?? null,
          contentFormats: input.contentFormats ?? [],
          targetFrequencyCount: frequency?.count ?? null,
          targetFrequencyPeriod: frequency?.period ?? null,
          publicationNotes: input.publicationObjectives?.notes ?? null,
          status: input.initialStatus,
          version: 1,
          permissions: { create: { accountId: actor.accountId, role: 'OWNER' } },
          building: {
            create: {
              cityId: city.id,
              plotIndex,
              variantId: input.buildingVariantId ?? automaticBuildingVariant(plotIndex),
            },
          },
        },
        include: { building: true },
      });

      await this.audit.write(tx, {
        actorAccountId: actor.accountId,
        companyId: company.id,
        action: 'COMPANY_CREATED',
        before: null,
        after: companyAuditSnapshot(company),
        correlationId: actor.correlationId,
      });
      return company;
    });
  }

  list(accountId: string, query: CompanyListQuery) {
    return this.companies.list(accountId, {
      statuses: query.status,
      limit: query.limit,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    });
  }
}

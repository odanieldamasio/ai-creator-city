import type { Company as CompanyResponse, CompanySummary } from '@ai-creator-city/contracts';
import type { Building, Company } from '../../generated/prisma/client.js';
import type { AuditSnapshot } from '../audit/audit-changes.js';

export type CompanyWithBuilding = Company & { building: Building | null };

function buildingOf(company: CompanyWithBuilding) {
  // Every company is created with its building in the same transaction (FR-017).
  if (!company.building) throw new Error(`Company ${company.id} has no building`);
  return { plotIndex: company.building.plotIndex, variantId: company.building.variantId };
}

/** API representation (contracts/openapi.yaml `Company`). Storage keys are never exposed. */
export function toCompanyResponse(company: CompanyWithBuilding): CompanyResponse {
  return {
    id: company.id,
    name: company.name,
    description: company.description,
    brand: { displayName: company.brandDisplayName, themeId: company.brandThemeId },
    hasLogo: company.logoObjectKey !== null,
    contentNiche: company.contentNiche,
    targetAudience: company.targetAudience,
    locale: company.locale,
    primaryPlatform: company.primaryPlatform,
    contentFormats: company.contentFormats,
    publicationObjectives: {
      targetFrequency:
        company.targetFrequencyCount !== null && company.targetFrequencyPeriod !== null
          ? { count: company.targetFrequencyCount, period: company.targetFrequencyPeriod }
          : null,
      notes: company.publicationNotes,
    },
    status: company.status,
    building: buildingOf(company),
    version: company.version,
    createdAt: company.createdAt.toISOString(),
    updatedAt: company.updatedAt.toISOString(),
    archivedAt: company.archivedAt?.toISOString() ?? null,
  };
}

export function toCompanySummary(company: CompanyWithBuilding): CompanySummary {
  return {
    id: company.id,
    name: company.name,
    brandDisplayName: company.brandDisplayName,
    status: company.status,
    hasLogo: company.logoObjectKey !== null,
    building: buildingOf(company),
    version: company.version,
    updatedAt: company.updatedAt.toISOString(),
  };
}

/** The values an audit entry compares: what the owner sees and can change. */
export function companyAuditSnapshot(company: CompanyWithBuilding): AuditSnapshot {
  return {
    name: company.name,
    description: company.description,
    brandDisplayName: company.brandDisplayName,
    brandThemeId: company.brandThemeId,
    logoObjectKey: company.logoObjectKey,
    contentNiche: company.contentNiche,
    targetAudience: company.targetAudience,
    locale: company.locale,
    primaryPlatform: company.primaryPlatform,
    contentFormats: company.contentFormats,
    targetFrequencyCount: company.targetFrequencyCount,
    targetFrequencyPeriod: company.targetFrequencyPeriod,
    publicationNotes: company.publicationNotes,
    status: company.status,
    archivedAt: company.archivedAt,
    buildingVariantId: company.building?.variantId ?? null,
    plotIndex: company.building?.plotIndex ?? null,
  };
}

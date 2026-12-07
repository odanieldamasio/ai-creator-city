import { Inject, Injectable } from '@nestjs/common';
import type { City, CityBuilding } from '@ai-creator-city/contracts';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { CURRENT_LAYOUT_VERSION, layoutColumns } from './domain/layout.js';

/**
 * The city view (contracts/openapi.yaml `GET /city`): buildings of the active and paused
 * companies the account may read, plus per-status counts. Companies are selected through the
 * account's permission rows only (research R6), so another account's companies never appear.
 */
@Injectable()
export class CityService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getCity(accountId: string): Promise<City> {
    const accessible = { permissions: { some: { accountId } } };
    const [city, companies, counts] = await Promise.all([
      this.prisma.city.findUnique({ where: { ownerAccountId: accountId } }),
      this.prisma.company.findMany({
        where: { ...accessible, status: { in: ['ACTIVE', 'PAUSED'] } },
        select: { id: true, name: true, status: true, building: true },
      }),
      this.prisma.company.groupBy({ by: ['status'], where: accessible, _count: { _all: true } }),
    ]);

    const buildings: CityBuilding[] = [];
    for (const company of companies) {
      // Every company is created with its building (US2); one without is skipped, not guessed.
      if (!company.building || company.status === 'ARCHIVED') continue;
      buildings.push({
        companyId: company.id,
        name: company.name,
        status: company.status,
        plotIndex: company.building.plotIndex,
        variantId: company.building.variantId,
      });
    }
    buildings.sort((a, b) => a.plotIndex - b.plotIndex);

    const countOf = (status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') =>
      counts.find((row) => row.status === status)?._count._all ?? 0;
    const layoutVersion = city?.layoutVersion ?? CURRENT_LAYOUT_VERSION;

    return {
      layout: { version: layoutVersion, columns: layoutColumns(layoutVersion) },
      buildings,
      overview: {
        companies: {
          active: countOf('ACTIVE'),
          paused: countOf('PAUSED'),
          archived: countOf('ARCHIVED'),
        },
        production: { status: 'unavailable' },
      },
    };
  }
}

import type { ServerResponse } from 'node:http';
import { Body, Controller, Get, Inject, Post, Query, Req, Res } from '@nestjs/common';
import {
  type Company,
  type CompanyCreate,
  type CompanyListQuery,
  type CompanyPage,
  companyCreateSchema,
  companyListQuerySchema,
} from '@ai-creator-city/contracts';
import { ProblemException } from '../../common/http/problem.js';
import { ZodValidationPipe } from '../../common/http/zod-validation.pipe.js';
import type { RequestWithCorrelationId } from '../../common/logging/correlation-id.js';
import { CurrentAccount } from '../auth/decorators.js';
import type { AuthContext } from '../auth/session.service.js';
import { CompaniesService } from './companies.service.js';
import { toCompanyResponse, toCompanySummary } from './company.mapper.js';
import { InvalidCursorError } from './company.repository.js';

/** `/api/companies` (contracts/openapi.yaml). */
@Controller('companies')
export class CompaniesController {
  constructor(@Inject(CompaniesService) private readonly companies: CompaniesService) {}

  @Post()
  async create(
    @CurrentAccount() auth: AuthContext,
    @Body(new ZodValidationPipe(companyCreateSchema)) body: CompanyCreate,
    @Req() req: RequestWithCorrelationId,
    @Res({ passthrough: true }) res: ServerResponse,
  ): Promise<Company> {
    const company = await this.companies.create(
      { accountId: auth.accountId, correlationId: req.correlationId ?? 'unknown' },
      body,
    );
    res.setHeader('Location', `/api/companies/${company.id}`);
    return toCompanyResponse(company);
  }

  @Get()
  async list(
    @CurrentAccount() auth: AuthContext,
    @Query(new ZodValidationPipe(companyListQuerySchema)) query: CompanyListQuery,
  ): Promise<CompanyPage> {
    try {
      const page = await this.companies.list(auth.accountId, query);
      return { items: page.items.map(toCompanySummary), nextCursor: page.nextCursor };
    } catch (error) {
      if (error instanceof InvalidCursorError) {
        throw ProblemException.validation([{ field: 'cursor', message: 'Invalid cursor' }]);
      }
      throw error;
    }
  }
}

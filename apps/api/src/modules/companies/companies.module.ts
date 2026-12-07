import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { CompaniesController } from './companies.controller.js';
import { CompaniesService } from './companies.service.js';
import { CompanyAccessService } from './company-access.service.js';
import { CompanyRepository } from './company.repository.js';

/** Company management (US2–US4). */
@Module({
  imports: [AuditModule],
  controllers: [CompaniesController],
  providers: [CompaniesService, CompanyRepository, CompanyAccessService],
  exports: [CompanyAccessService, CompanyRepository],
})
export class CompaniesModule {}

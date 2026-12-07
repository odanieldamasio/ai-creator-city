import { Module } from '@nestjs/common';
import { CompanyAccessService } from './company-access.service.js';

/** Company management. Controllers and services are added by the user story tasks. */
@Module({
  providers: [CompanyAccessService],
  exports: [CompanyAccessService],
})
export class CompaniesModule {}

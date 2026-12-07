import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ClockModule } from './common/clock/clock.module.js';
import { ConfigModule } from './common/config/config.module.js';
import type { AppConfig } from './common/config/config.js';
import { OriginGuard } from './common/http/origin.guard.js';
import { ProblemDetailsFilter } from './common/http/problem-details.filter.js';
import { LoggingModule, type LoggingModuleOptions } from './common/logging/logging.module.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { SessionGuard } from './modules/auth/session.guard.js';
import { CityModule } from './modules/city/city.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { StorageModule } from './modules/storage/storage.module.js';

/**
 * Root module of the modular monolith (plan: Project Structure). Built from the validated
 * configuration so tests can start the same module graph with their own values.
 */
@Module({})
export class AppModule {
  static register(config: AppConfig, logging: LoggingModuleOptions = {}): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        ClockModule,
        LoggingModule.forRoot(logging),
        PrismaModule.forRoot({ databaseUrl: config.databaseUrl }),
        AuthModule,
        AuditModule,
        CompaniesModule,
        CityModule,
        StorageModule,
        HealthModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        // Global guards run in this order: reject foreign origins first, then require a session.
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useExisting: SessionGuard },
      ],
    };
  }
}

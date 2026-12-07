import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule } from './common/config/config.module.js';
import type { AppConfig } from './common/config/config.js';
import { OriginGuard } from './common/http/origin.guard.js';
import { ProblemDetailsFilter } from './common/http/problem-details.filter.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { PrismaModule } from './common/prisma/prisma.module.js';

/**
 * Root module of the modular monolith (plan: Project Structure). Built from the validated
 * configuration so tests can start the same module graph with their own values. Domain modules
 * (`auth`, `companies`, `city`, `audit`, `storage`, `health`) are added by later tasks.
 */
@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        LoggingModule.forRoot(),
        PrismaModule.forRoot({ databaseUrl: config.databaseUrl }),
      ],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        { provide: APP_GUARD, useClass: OriginGuard },
      ],
    };
  }
}

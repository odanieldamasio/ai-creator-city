import { type DynamicModule, Global, Module } from '@nestjs/common';
import { DATABASE_URL, PrismaService } from './prisma.service.js';

export interface PrismaModuleOptions {
  /** PostgreSQL connection URL; comes from the validated configuration (T016). */
  readonly databaseUrl: string;
}

/** Provides one `PrismaService` to the whole application. */
@Global()
@Module({})
export class PrismaModule {
  static forRoot(options: PrismaModuleOptions): DynamicModule {
    return {
      module: PrismaModule,
      providers: [{ provide: DATABASE_URL, useValue: options.databaseUrl }, PrismaService],
      exports: [PrismaService],
    };
  }
}

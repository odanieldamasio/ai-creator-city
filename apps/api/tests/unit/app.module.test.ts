import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { PrismaService } from '../../src/common/prisma/prisma.service.js';
import { testConfig } from '../support/config.js';

// Proves the SWC-compiled NestJS module graph boots under Vitest. The database client is
// replaced so the unit suite needs no PostgreSQL.
describe('AppModule', () => {
  it('compiles the application module', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register(testConfig())],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(moduleRef.get(AppModule)).toBeInstanceOf(AppModule);
    await moduleRef.close();
  });
});

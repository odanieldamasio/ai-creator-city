import type { ServerResponse } from 'node:http';
import { Controller, Get, HttpStatus, Inject, Logger, Res } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { Public } from '../auth/decorators.js';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage.port.js';

type CheckStatus = 'up' | 'down';

export interface HealthReport {
  readonly status: 'ok' | 'error';
  readonly checks: { readonly database: CheckStatus; readonly objectStorage: CheckStatus };
}

/** Each check gives up after this long, so the health endpoint always answers quickly. */
const CHECK_TIMEOUT_MS = 3_000;

/**
 * `GET /api/health` (contracts/openapi.yaml `/health`): `200` when the database and object
 * storage are ready, `503` otherwise. The body names only which dependency is down, never why.
 */
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  @Public()
  @Get()
  async check(@Res({ passthrough: true }) res: ServerResponse): Promise<HealthReport> {
    const [database, objectStorage] = await Promise.all([
      this.probe('database', () => this.prisma.$queryRaw`SELECT 1`),
      this.probe('objectStorage', () => this.storage.checkReady()),
    ]);
    const ok = database === 'up' && objectStorage === 'up';
    res.statusCode = ok ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
    return { status: ok ? 'ok' : 'error', checks: { database, objectStorage } };
  }

  private async probe(name: string, check: () => Promise<unknown>): Promise<CheckStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('timed out')), CHECK_TIMEOUT_MS);
    });
    try {
      await Promise.race([check(), timeout]);
      return 'up';
    } catch (error) {
      this.logger.warn(
        { check: name, reason: error instanceof Error ? error.message : 'unknown' },
        'Health check failed',
      );
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}

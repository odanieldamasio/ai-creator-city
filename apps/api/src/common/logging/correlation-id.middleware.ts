import type { ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { type RequestWithCorrelationId, resolveCorrelationId } from './correlation-id.js';

/** Assigns every request a correlation id and returns it in `X-Request-Id` (research R13). */
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: RequestWithCorrelationId, res: ServerResponse, next: () => void): void {
    resolveCorrelationId(req, res);
    next();
  }
}

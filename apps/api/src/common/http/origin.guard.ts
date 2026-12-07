import type { IncomingMessage } from 'node:http';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { ProblemException } from './problem.js';

/** Methods that never change state; every other method needs a matching `Origin`. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defense in addition to `SameSite=Lax` cookies (research R5): a state-changing request is
 * accepted only when its `Origin` header equals the web app's origin (`APP_ORIGIN`). A missing
 * `Origin` is rejected too; browsers send it on every non-GET `fetch`.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<IncomingMessage>();
    if (SAFE_METHODS.has((req.method ?? 'GET').toUpperCase())) return true;
    if (req.headers.origin === this.config.appOrigin) return true;
    throw ProblemException.forbidden('The request did not come from the application origin.');
  }
}

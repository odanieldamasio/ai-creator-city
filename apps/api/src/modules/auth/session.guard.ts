import type { ServerResponse } from 'node:http';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProblemException } from '../../common/http/problem.js';
import { type AuthenticatedRequest, IS_PUBLIC_KEY } from './decorators.js';
import { clearedSessionSetCookie, readSessionToken } from './session-cookie.js';
import { SessionService } from './session.service.js';

/**
 * Global guard: every route needs a valid session unless marked `@Public()` (contracts/openapi.yaml
 * conventions). Without one the response is `401`, and a stale cookie is cleared.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const http = context.switchToHttp();
    const req = http.getRequest<AuthenticatedRequest>();
    const token = readSessionToken(req);
    const auth = token ? await this.sessions.validate(token) : null;
    if (!auth) {
      if (token)
        http.getResponse<ServerResponse>().setHeader('Set-Cookie', clearedSessionSetCookie());
      throw ProblemException.unauthorized('Sign in to continue.');
    }
    req.auth = auth;
    return true;
  }
}

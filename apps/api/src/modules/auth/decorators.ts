import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import type { AuthContext } from './session.service.js';

export const IS_PUBLIC_KEY = 'auth:isPublic';

/**
 * Marks a route (or controller) as reachable without a session. Only sign-in and the health
 * check are public (contracts/openapi.yaml conventions).
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** A request that passed `SessionGuard`. */
export interface AuthenticatedRequest extends IncomingMessage {
  auth?: AuthContext;
}

/**
 * The signed-in account of the request, set by `SessionGuard`. Using it on a public route is a
 * programming error, so it throws instead of returning `undefined`.
 */
export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext => {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.auth) throw new Error('@CurrentAccount() used on a route without a session');
    return req.auth;
  },
);

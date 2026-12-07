import type { ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  type LoginRequest,
  type SessionInfo,
  loginRequestSchema,
} from '@ai-creator-city/contracts';
import { ProblemException } from '../../common/http/problem.js';
import { ZodValidationPipe } from '../../common/http/zod-validation.pipe.js';
import type { RequestWithCorrelationId } from '../../common/logging/correlation-id.js';
import { type RequestOrigin, AuthService, SignInBlockedError } from './auth.service.js';
import { CurrentAccount, Public } from './decorators.js';
import { clearedSessionSetCookie, sessionSetCookie } from './session-cookie.js';
import type { AuthContext } from './session.service.js';

/** Express sets `ip` from the socket, or from X-Forwarded-For behind the trusted proxy. */
type HttpRequest = RequestWithCorrelationId & { readonly ip?: string };

function originOf(req: HttpRequest): RequestOrigin {
  return {
    ...(req.ip ? { ipAddress: req.ip } : {}),
    ...(req.correlationId ? { correlationId: req.correlationId } : {}),
  };
}

/** `/api/auth/*` (contracts/openapi.yaml). There is no endpoint that creates accounts (FR-005). */
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginRequestSchema)) body: LoginRequest,
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: ServerResponse,
  ): Promise<SessionInfo> {
    try {
      const signedIn = await this.auth.signIn(body.email, body.password, originOf(req));
      res.setHeader('Set-Cookie', sessionSetCookie(signedIn.token, signedIn.expiresAt));
      return signedIn.session;
    } catch (error) {
      if (error instanceof SignInBlockedError) {
        throw ProblemException.tooManyRequests(
          error.retryAfterSeconds,
          'Too many failed sign-in attempts. Try again later.',
        );
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentAccount() auth: AuthContext,
    @Req() req: HttpRequest,
    @Res({ passthrough: true }) res: ServerResponse,
  ): Promise<void> {
    await this.auth.signOut(auth, originOf(req));
    res.setHeader('Set-Cookie', clearedSessionSetCookie());
  }

  @Get('session')
  session(@CurrentAccount() auth: AuthContext): Promise<SessionInfo> {
    return this.auth.sessionInfo(auth);
  }
}

import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SecurityEventWriter } from './security-event.writer.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';

/** Owner authentication: sign-in, sessions, the global session guard, and security events. */
@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionService, SessionGuard, SecurityEventWriter],
  exports: [SessionService, SessionGuard, SecurityEventWriter],
})
export class AuthModule {}

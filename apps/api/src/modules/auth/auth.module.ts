import { Module } from '@nestjs/common';
import { SecurityEventWriter } from './security-event.writer.js';
import { SessionGuard } from './session.guard.js';
import { SessionService } from './session.service.js';

/** Owner authentication: sessions, the global session guard, and security events. */
@Module({
  providers: [SessionService, SessionGuard, SecurityEventWriter],
  exports: [SessionService, SessionGuard, SecurityEventWriter],
})
export class AuthModule {}

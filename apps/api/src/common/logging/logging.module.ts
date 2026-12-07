import {
  type DynamicModule,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import type { DestinationStream } from 'pino';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { type RequestWithCorrelationId, resolveCorrelationId } from './correlation-id.js';
import { CorrelationIdMiddleware } from './correlation-id.middleware.js';

/**
 * Log paths whose values are replaced by `[Redacted]` (research R13): cookies, `Authorization`,
 * passwords, and session tokens must never reach the logs.
 */
export const REDACTED_LOG_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  'password',
  'passwordHash',
  'token',
  'sessionToken',
  'secretAccessKey',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.tokenHash',
  '*.sessionToken',
  '*.secretAccessKey',
];

export interface LoggingModuleOptions {
  /** Where log lines go; standard output when omitted. Tests pass a capturing stream. */
  readonly destination?: DestinationStream;
}

/** Structured JSON request and application logs through pino (research R13). */
@Module({})
export class LoggingModule implements NestModule {
  static forRoot(options: LoggingModuleOptions = {}): DynamicModule {
    return {
      module: LoggingModule,
      imports: [
        LoggerModule.forRootAsync({
          inject: [APP_CONFIG],
          useFactory: (config: AppConfig) => {
            const pinoOptions = {
              level: config.logLevel,
              genReqId: resolveCorrelationId,
              // Top-level field on every request-scoped line, for searching logs by request.
              customProps: (req: RequestWithCorrelationId) => ({
                correlationId: req.correlationId,
              }),
              redact: { paths: REDACTED_LOG_PATHS, censor: '[Redacted]' },
            };
            return {
              pinoHttp: options.destination ? [pinoOptions, options.destination] : pinoOptions,
            };
          },
        }),
      ],
    };
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*path');
  }
}

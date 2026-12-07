import type { ServerResponse } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { PROBLEM_TYPES, type Problem, type ProblemType } from '@ai-creator-city/contracts';
import { DomainError, type DomainErrorKind } from '../domain/domain-error.js';
import type { RequestWithCorrelationId } from '../logging/correlation-id.js';
import { ProblemException } from './problem.js';

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

/** Problem types for plain `HttpException`s thrown by NestJS itself (routing, body parsing). */
const TYPE_BY_STATUS: Partial<Record<number, ProblemType>> = {
  [HttpStatus.BAD_REQUEST]: PROBLEM_TYPES.validation,
  [HttpStatus.UNAUTHORIZED]: PROBLEM_TYPES.unauthorized,
  [HttpStatus.FORBIDDEN]: PROBLEM_TYPES.forbidden,
  [HttpStatus.NOT_FOUND]: PROBLEM_TYPES.notFound,
  [HttpStatus.CONFLICT]: PROBLEM_TYPES.conflict,
  [HttpStatus.PAYLOAD_TOO_LARGE]: PROBLEM_TYPES.payloadTooLarge,
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: PROBLEM_TYPES.unsupportedMediaType,
  [HttpStatus.TOO_MANY_REQUESTS]: PROBLEM_TYPES.tooManyRequests,
};

/** Problem responses for expected business-rule failures (`DomainError`). */
const PROBLEM_BY_DOMAIN_KIND: Record<DomainErrorKind, (detail: string) => ProblemException> = {
  'not-found': (detail) => ProblemException.notFound(detail),
  conflict: (detail) => ProblemException.conflict(detail),
  forbidden: (detail) => ProblemException.forbidden(detail),
  unauthorized: (detail) => ProblemException.unauthorized(detail),
};

/**
 * Renders every error as `application/problem+json` with the request's correlation id
 * (contracts/openapi.yaml `Problem`). Unexpected errors become a generic `500` whose body reveals
 * nothing about the failure; the details go to the log only.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<RequestWithCorrelationId>();
    const res = http.getResponse<ServerResponse>();

    const problem = this.toProblem(exception);
    const headers = exception instanceof ProblemException ? exception.problem.headers : undefined;
    if (req.correlationId) problem.requestId = req.correlationId;
    if (problem.status >= 500) {
      this.logger.error({ err: exception, correlationId: req.correlationId }, 'Unhandled error');
    }

    if (res.headersSent) return;
    res.statusCode = problem.status;
    for (const [name, value] of Object.entries(headers ?? {})) res.setHeader(name, value);
    res.setHeader('Content-Type', `${PROBLEM_CONTENT_TYPE}; charset=utf-8`);
    res.end(JSON.stringify(problem));
  }

  private toProblem(exception: unknown): Problem {
    if (exception instanceof DomainError) {
      return this.toProblem(PROBLEM_BY_DOMAIN_KIND[exception.kind](exception.message));
    }
    if (exception instanceof ProblemException) {
      const { status, type, title, detail, errors } = exception.problem;
      return {
        type,
        title,
        status,
        ...(detail === undefined ? {} : { detail }),
        ...(errors === undefined ? {} : { errors: [...errors] }),
      };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status < 500) {
        return {
          type: TYPE_BY_STATUS[status] ?? PROBLEM_TYPES.generic,
          title: titleFor(exception),
          status,
        };
      }
    }
    return {
      type: PROBLEM_TYPES.internal,
      title: 'Internal server error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    };
  }
}

/** The short NestJS reason phrase (for example "Not Found"), never a request-derived message. */
function titleFor(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === 'object' && 'error' in response && typeof response.error === 'string') {
    return response.error;
  }
  return exception.name.replace(/Exception$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
}

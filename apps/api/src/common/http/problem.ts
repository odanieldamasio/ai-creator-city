import { HttpException, HttpStatus } from '@nestjs/common';
import { type FieldError, PROBLEM_TYPES, type ProblemType } from '@ai-creator-city/contracts';

export interface ProblemInit {
  readonly status: number;
  readonly type: ProblemType;
  readonly title: string;
  readonly detail?: string;
  readonly errors?: readonly FieldError[];
  /** Extra response headers, for example `Retry-After`. */
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * An error answered with an `application/problem+json` body (RFC 9457, contracts/openapi.yaml
 * `Problem`). Domain and HTTP code throws it; `ProblemDetailsFilter` renders it.
 */
export class ProblemException extends HttpException {
  constructor(readonly problem: ProblemInit) {
    super(problem.title, problem.status);
  }

  static validation(errors: readonly FieldError[]): ProblemException {
    return new ProblemException({
      status: HttpStatus.BAD_REQUEST,
      type: PROBLEM_TYPES.validation,
      title: 'Invalid input',
      detail: 'One or more fields are invalid.',
      errors,
    });
  }

  static unauthorized(detail?: string): ProblemException {
    return new ProblemException({
      status: HttpStatus.UNAUTHORIZED,
      type: PROBLEM_TYPES.unauthorized,
      title: 'Unauthorized',
      ...(detail === undefined ? {} : { detail }),
    });
  }

  static tooManyRequests(retryAfterSeconds: number, detail?: string): ProblemException {
    return new ProblemException({
      status: HttpStatus.TOO_MANY_REQUESTS,
      type: PROBLEM_TYPES.tooManyRequests,
      title: 'Too many requests',
      ...(detail === undefined ? {} : { detail }),
      headers: { 'Retry-After': String(retryAfterSeconds) },
    });
  }

  static forbidden(detail?: string): ProblemException {
    return new ProblemException({
      status: HttpStatus.FORBIDDEN,
      type: PROBLEM_TYPES.forbidden,
      title: 'Forbidden',
      ...(detail === undefined ? {} : { detail }),
    });
  }

  static notFound(detail?: string): ProblemException {
    return new ProblemException({
      status: HttpStatus.NOT_FOUND,
      type: PROBLEM_TYPES.notFound,
      title: 'Not found',
      ...(detail === undefined ? {} : { detail }),
    });
  }

  static conflict(detail?: string): ProblemException {
    return new ProblemException({
      status: HttpStatus.CONFLICT,
      type: PROBLEM_TYPES.conflict,
      title: 'Conflict',
      ...(detail === undefined ? {} : { detail }),
    });
  }
}

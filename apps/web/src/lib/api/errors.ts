import { PROBLEM_TYPES, type Problem } from '@ai-creator-city/contracts';
import { messages } from '@/i18n/messages';

/** Type of an `ApiError` raised because the server could not be reached at all. */
export const NETWORK_ERROR_TYPE = 'urn:ai-creator-city:client/network';

/**
 * A failed API call, carrying the server's `application/problem+json` body (or an equivalent
 * built by the client when the server sent none). Components branch on `type` and `status`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem;
  /** Seconds from the `Retry-After` header of a `429`, when present. */
  readonly retryAfterSeconds: number | undefined;

  constructor(problem: Problem, retryAfterSeconds?: number) {
    super(problem.title);
    this.name = 'ApiError';
    this.status = problem.status;
    this.problem = problem;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  get type(): string {
    return this.problem.type;
  }

  /** Field-level validation errors, keyed by dot path. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries((this.problem.errors ?? []).map((e) => [e.field, e.message]));
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

const MESSAGE_BY_TYPE: Record<string, string> = {
  [PROBLEM_TYPES.validation]: messages.errors.validation,
  [PROBLEM_TYPES.unauthorized]: messages.errors.unauthorized,
  [PROBLEM_TYPES.forbidden]: messages.errors.forbidden,
  [PROBLEM_TYPES.notFound]: messages.errors.notFound,
  [PROBLEM_TYPES.conflict]: messages.errors.conflict,
  [PROBLEM_TYPES.tooManyRequests]: messages.errors.tooManyRequests,
  [PROBLEM_TYPES.payloadTooLarge]: messages.errors.payloadTooLarge,
  [PROBLEM_TYPES.unsupportedMediaType]: messages.errors.unsupportedMediaType,
  [NETWORK_ERROR_TYPE]: messages.errors.network,
};

/**
 * pt-BR text for any error. Server `title`/`detail` are English and meant for developers, so the
 * interface shows its own message for the problem type instead.
 */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return MESSAGE_BY_TYPE[error.type] ?? messages.errors.unexpected;
  return messages.errors.unexpected;
}

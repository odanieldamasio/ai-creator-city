import { PROBLEM_TYPES, problemSchema, type z } from '@ai-creator-city/contracts';
import { ROUTES } from '../routes';
import { ApiError, NETWORK_ERROR_TYPE } from './errors';
import { rememberUnsavedChange } from './unsaved-change-notice';

/**
 * Typed client for the API (research R3, R7). The browser calls the API on its own origin under
 * `/api`, which Next.js forwards to the NestJS service, so the session cookie stays first-party.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions<Schema extends z.ZodType | undefined = undefined> {
  readonly method?: HttpMethod;
  /** Sent as JSON, or as-is when it is `FormData` (file uploads). */
  readonly body?: unknown;
  /** Validates the response body; the result is typed by the schema. */
  readonly schema?: Schema;
  readonly signal?: AbortSignal;
  /**
   * Whether a `401` sends the browser to the sign-in page. Off for the sign-in call itself,
   * whose `401` means wrong credentials.
   */
  readonly redirectOnUnauthorized?: boolean;
}

export interface ApiClientDeps {
  readonly fetch: typeof fetch;
  /** Called on a `401`, with the path to come back to after signing in. */
  readonly onUnauthorized: (returnTo: string) => void;
  /** Current path and query, used as the return address. */
  readonly currentLocation: () => string;
  readonly rememberUnsavedChange: () => void;
}

type ResponseOf<Schema> = Schema extends z.ZodType ? z.output<Schema> : unknown;

const SAFE_METHODS: ReadonlySet<HttpMethod> = new Set(['GET']);

export function createApiClient(deps: ApiClientDeps) {
  async function request<Schema extends z.ZodType | undefined = undefined>(
    path: string,
    options: RequestOptions<Schema> = {},
  ): Promise<ResponseOf<Schema>> {
    const method = options.method ?? 'GET';
    const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await deps.fetch(`/api${path}`, {
        method,
        headers,
        credentials: 'same-origin',
        ...(options.body === undefined
          ? {}
          : { body: isForm ? options.body : JSON.stringify(options.body) }),
        ...(options.signal ? { signal: options.signal } : {}),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new ApiError({ type: NETWORK_ERROR_TYPE, title: 'Network error', status: 503 });
    }

    if (!response.ok) {
      const error = new ApiError(await readProblem(response), retryAfterOf(response));
      if (response.status === 401 && options.redirectOnUnauthorized !== false) {
        // A change interrupted by the end of the session was not applied (spec Edge Cases).
        if (!SAFE_METHODS.has(method)) deps.rememberUnsavedChange();
        deps.onUnauthorized(deps.currentLocation());
      }
      throw error;
    }

    if (response.status === 204) return undefined as ResponseOf<Schema>;
    const body: unknown = await response.json();
    return (options.schema ? options.schema.parse(body) : body) as ResponseOf<Schema>;
  }

  return { request };
}

/** The server's problem body, or one built from the status when the body is not a problem. */
async function readProblem(response: Response) {
  try {
    const parsed = problemSchema.safeParse(await response.json());
    if (parsed.success) return parsed.data;
  } catch {
    // Not JSON (for example a proxy error page): fall through to a generic problem.
  }
  return {
    type: response.status === 401 ? PROBLEM_TYPES.unauthorized : PROBLEM_TYPES.generic,
    title: response.statusText || 'Request failed',
    status: response.status,
  };
}

function retryAfterOf(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'));
  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}

/** Sends the browser to sign-in, returning to `returnTo` afterwards (unless already there). */
function redirectToSignIn(returnTo: string): void {
  if (window.location.pathname === ROUTES.signIn) return;
  const target = new URL(ROUTES.signIn, window.location.origin);
  target.searchParams.set('next', returnTo);
  window.location.assign(target.toString());
}

/** The client used by the app. */
export const api = createApiClient({
  fetch: (...args) => fetch(...args),
  onUnauthorized: redirectToSignIn,
  currentLocation: () => `${window.location.pathname}${window.location.search}`,
  rememberUnsavedChange,
});

import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Request and response header carrying the correlation id (research R13). */
export const CORRELATION_ID_HEADER = 'X-Request-Id';

/**
 * Accepted incoming ids: short and free of spaces or control characters, so a client cannot
 * inject content into logs or response headers. Anything else is replaced by a new id.
 */
const ACCEPTED_ID = /^[A-Za-z0-9._:-]{1,128}$/;

export interface RequestWithCorrelationId extends IncomingMessage {
  correlationId?: string;
}

/**
 * Returns the request's correlation id, assigning it on first use: the incoming `X-Request-Id`
 * when acceptable, otherwise a new UUID. The id is echoed in the response header. Idempotent,
 * so the middleware and the request logger can both call it in either order.
 */
export function resolveCorrelationId(req: RequestWithCorrelationId, res: ServerResponse): string {
  if (req.correlationId) return req.correlationId;
  const incoming = req.headers[CORRELATION_ID_HEADER.toLowerCase()];
  const id = typeof incoming === 'string' && ACCEPTED_ID.test(incoming) ? incoming : randomUUID();
  req.correlationId = id;
  if (!res.headersSent) res.setHeader(CORRELATION_ID_HEADER, id);
  return id;
}

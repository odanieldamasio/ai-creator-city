import type { IncomingMessage } from 'node:http';
import { parseCookie, stringifySetCookie } from 'cookie';

/** Name of the session cookie (contracts/openapi.yaml `securitySchemes.session`). */
export const SESSION_COOKIE_NAME = 'acc_session';

/** Reads the raw session token from the request cookies, if any. */
export function readSessionToken(req: IncomingMessage): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const token = parseCookie(header)[SESSION_COOKIE_NAME];
  return token && token.length > 0 ? token : undefined;
}

/**
 * `Set-Cookie` value carrying a session token (research R5): `HttpOnly` so scripts cannot read
 * it, `Secure` so it travels only over HTTPS (browsers also accept it on `http://localhost`),
 * and `SameSite=Lax` against cross-site requests.
 */
export function sessionSetCookie(token: string, expiresAt: Date): string {
  return stringifySetCookie({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

/** `Set-Cookie` value that removes the session cookie (sign-out, ended session). */
export function clearedSessionSetCookie(): string {
  return stringifySetCookie({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
}

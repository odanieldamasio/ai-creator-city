import { type NextRequest, NextResponse } from 'next/server';
import { ROUTES } from '@/lib/routes';

/** Name of the API's session cookie (contracts/openapi.yaml `securitySchemes.session`). */
const SESSION_COOKIE_NAME = 'acc_session';

/**
 * Optimistic check only (Next.js Proxy guidance): a visitor without a session cookie is sent to
 * sign-in before any page renders. Whether the session is valid is decided by the API on every
 * call; an ended session gets `401` there and the API client redirects to sign-in.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE_NAME)) return NextResponse.next();
  const target = new URL(ROUTES.signIn, request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== '/') target.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(target);
}

export const config = {
  // Every page except sign-in; never the API, Next.js internals, or public files (with a dot).
  matcher: ['/((?!api|sign-in|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};

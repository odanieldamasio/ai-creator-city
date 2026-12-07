/** App routes and the safe handling of the "return to" address after sign-in. */

export const ROUTES = {
  signIn: '/sign-in',
  city: '/city',
  /** The city with focus on a building, e.g. the company just created. */
  cityFocus: (companyId: string) => `/city?focus=${encodeURIComponent(companyId)}`,
  companies: '/companies',
  newCompany: '/companies/new',
  company: (companyId: string) => `/companies/${encodeURIComponent(companyId)}`,
} as const;

/**
 * The page to open after sign-in. Only same-site paths are accepted (`/x`, not `//host` or a full
 * URL), so the `next` parameter cannot send the owner to another site.
 */
export function safeReturnPath(next: string | null | undefined): string {
  if (!next?.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return ROUTES.city;
  if (next === ROUTES.signIn || next.startsWith(`${ROUTES.signIn}?`)) return ROUTES.city;
  return next;
}

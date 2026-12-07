import { DomainError } from '../../../common/domain/domain-error.js';

/**
 * Company authorization (research R6, spec FR-002–FR-004). Every company read or write is a
 * permission of an account on one company; there is no other way in. Adding roles later means
 * adding values and rules here, not changing how callers check access.
 */

/** Everything an account can do to a company in this feature. */
export const COMPANY_ACTIONS = [
  'company.read',
  'company.update',
  'company.changeStatus',
  'company.manageLogo',
  'company.readAudit',
] as const;
export type CompanyAction = (typeof COMPANY_ACTIONS)[number];

/** Mirrors the database `company_role` enum. */
export type CompanyRole = 'OWNER';

const ALLOWED_ACTIONS: Record<CompanyRole, ReadonlySet<CompanyAction>> = {
  OWNER: new Set(COMPANY_ACTIONS),
};

/** What the policy needs to know: the acting account's permission row, if one exists. */
export interface CompanyPermissionGrant {
  readonly role: CompanyRole;
}

/**
 * The company does not exist or the account cannot access it. Both cases are the same error with
 * the same message, so a response never reveals that another account's company exists (FR-003).
 */
export class CompanyNotFoundError extends DomainError {
  readonly kind = 'not-found';

  constructor() {
    super('Company not found.');
  }
}

export function isAllowed(grant: CompanyPermissionGrant | null, action: CompanyAction): boolean {
  return grant !== null && ALLOWED_ACTIONS[grant.role].has(action);
}

/** Throws `CompanyNotFoundError` unless the grant allows the action. */
export function assertAllowed(grant: CompanyPermissionGrant | null, action: CompanyAction): void {
  if (!isAllowed(grant, action)) throw new CompanyNotFoundError();
}

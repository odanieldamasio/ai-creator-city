/**
 * Every company-scoped endpoint (SC-005). Each user story adds its endpoints here, so the
 * isolation suite proves that no other account and no anonymous caller can reach them.
 */
export interface CompanyEndpoint {
  /** Readable name used in test titles, for example `GET /companies/:companyId`. */
  readonly name: string;
  readonly method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Path under `/api` for the target company. */
  readonly path: (companyId: string) => string;
  /** A body that would be valid for the company's own owner. */
  readonly body?: Record<string, unknown>;
}

export const COMPANY_ENDPOINTS: readonly CompanyEndpoint[] = [];

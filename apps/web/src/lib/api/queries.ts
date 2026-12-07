import {
  type City,
  type Company,
  type CompanyCreateInput,
  type CompanyPage,
  type LoginRequest,
  type SessionInfo,
  citySchema,
  companyPageSchema,
  companySchema,
  sessionInfoSchema,
} from '@ai-creator-city/contracts';
import { api } from './client';

/** Query keys and calls of the app, one place per resource (research R3). */

export const queryKeys = {
  session: ['session'] as const,
  city: ['city'] as const,
  companies: ['companies'] as const,
};

export function fetchCity(signal?: AbortSignal): Promise<City> {
  return api.request('/city', { schema: citySchema, ...(signal ? { signal } : {}) });
}

export function signIn(credentials: LoginRequest): Promise<SessionInfo> {
  return api.request('/auth/login', {
    method: 'POST',
    body: credentials,
    schema: sessionInfoSchema,
    // A 401 here means wrong credentials, not an ended session.
    redirectOnUnauthorized: false,
  });
}

export async function signOut(): Promise<void> {
  await api.request('/auth/logout', { method: 'POST', redirectOnUnauthorized: false });
}

export function createCompany(body: CompanyCreateInput): Promise<Company> {
  return api.request('/companies', { method: 'POST', body, schema: companySchema });
}

/** One page of the non-visual company list (active and paused, by name). */
export function fetchCompanies(cursor: string | null, signal?: AbortSignal): Promise<CompanyPage> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return api.request(`/companies${query}`, {
    schema: companyPageSchema,
    ...(signal ? { signal } : {}),
  });
}

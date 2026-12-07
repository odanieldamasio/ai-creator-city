import {
  type City,
  type LoginRequest,
  type SessionInfo,
  citySchema,
  sessionInfoSchema,
} from '@ai-creator-city/contracts';
import { api } from './client';

/** Query keys and calls of the app, one place per resource (research R3). */

export const queryKeys = {
  session: ['session'] as const,
  city: ['city'] as const,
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

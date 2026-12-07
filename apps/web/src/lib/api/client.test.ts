import { PROBLEM_TYPES, z } from '@ai-creator-city/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/i18n/messages';
import { createApiClient } from './client';
import { ApiError, NETWORK_ERROR_TYPE, errorMessage } from './errors';
import {
  dismissUnsavedChangeNotice,
  hasUnsavedChangeNotice,
  rememberUnsavedChange,
  subscribeUnsavedChangeNotice,
} from './unsaved-change-notice';

function jsonResponse(status: number, body: unknown, contentType = 'application/json') {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } });
}

const problem401 = {
  type: PROBLEM_TYPES.unauthorized,
  title: 'Unauthorized',
  status: 401,
  requestId: 'req-1',
};

function setup(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  const onUnauthorized = vi.fn<(returnTo: string) => void>();
  const remember = vi.fn<() => void>();
  const client = createApiClient({
    fetch: fetchMock,
    onUnauthorized,
    currentLocation: () => '/companies/123?tab=history',
    rememberUnsavedChange: remember,
  });
  return { client, fetchMock, onUnauthorized, remember };
}

describe('api client', () => {
  it('calls the same-origin /api path with JSON and the session cookie', async () => {
    const { client, fetchMock } = setup(jsonResponse(201, { id: 'c1' }));
    await client.request('/companies', { method: 'POST', body: { name: 'Acme' } });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/companies');
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({ name: 'Acme' }),
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('validates and types the response with the given schema', async () => {
    const { client } = setup(jsonResponse(200, { id: 'c1', extra: true }));
    const result = await client.request('/x', { schema: z.object({ id: z.string() }) });
    expect(result).toEqual({ id: 'c1' });
  });

  it('returns undefined for 204 responses', async () => {
    const { client } = setup(new Response(null, { status: 204 }));
    await expect(client.request('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('turns problem+json responses into typed errors', async () => {
    const body = {
      type: PROBLEM_TYPES.validation,
      title: 'Invalid input',
      status: 400,
      errors: [{ field: 'name', message: 'Too short' }],
    };
    const { client } = setup(jsonResponse(400, body, 'application/problem+json'));
    const error = await client
      .request('/companies', { method: 'POST', body: {} })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).type).toBe(PROBLEM_TYPES.validation);
    expect((error as ApiError).fieldErrors()).toEqual({ name: 'Too short' });
    expect(errorMessage(error)).toBe(messages.errors.validation);
  });

  it('builds a problem when the error body is not one', async () => {
    const { client } = setup(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = (await client.request('/x').catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect(errorMessage(error)).toBe(messages.errors.unexpected);
  });

  it('reports a network failure as its own error', async () => {
    const { client } = setup(new TypeError('Failed to fetch'));
    const error = (await client.request('/x').catch((e: unknown) => e)) as ApiError;
    expect(error.type).toBe(NETWORK_ERROR_TYPE);
    expect(errorMessage(error)).toBe(messages.errors.network);
  });

  it('sends a reader to sign-in on 401 without an unsaved-change notice', async () => {
    const { client, onUnauthorized, remember } = setup(jsonResponse(401, problem401));
    await expect(client.request('/city')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledWith('/companies/123?tab=history');
    expect(remember).not.toHaveBeenCalled();
  });

  it('remembers that a change was not saved when a 401 interrupts it', async () => {
    const { client, onUnauthorized, remember } = setup(jsonResponse(401, problem401));
    await expect(
      client.request('/companies/123', { method: 'PATCH', body: { version: 1 } }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(remember).toHaveBeenCalledOnce();
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not redirect when the sign-in call itself answers 401', async () => {
    const { client, onUnauthorized, remember } = setup(jsonResponse(401, problem401));
    await expect(
      client.request('/auth/login', { method: 'POST', body: {}, redirectOnUnauthorized: false }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(remember).not.toHaveBeenCalled();
  });
});

describe('unsaved change notice', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('stays until dismissed and notifies subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeUnsavedChangeNotice(listener);
    expect(hasUnsavedChangeNotice()).toBe(false);
    rememberUnsavedChange();
    expect(hasUnsavedChangeNotice()).toBe(true);
    expect(hasUnsavedChangeNotice()).toBe(true);
    dismissUnsavedChangeNotice();
    expect(hasUnsavedChangeNotice()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});

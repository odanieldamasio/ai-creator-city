import { describe, expect, it } from 'vitest';
import { ROUTES, safeReturnPath } from './routes';

describe('safeReturnPath', () => {
  it('keeps same-site paths with their query', () => {
    expect(safeReturnPath('/companies/1?tab=history')).toBe('/companies/1?tab=history');
  });

  it.each([
    null,
    undefined,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'city',
  ])('falls back to the city for %s', (next) => {
    expect(safeReturnPath(next)).toBe(ROUTES.city);
  });

  it('never returns to the sign-in page itself', () => {
    expect(safeReturnPath('/sign-in?next=/city')).toBe(ROUTES.city);
  });
});

import { describe, expect, it } from 'vitest';
import {
  COMPANY_ACTIONS,
  CompanyNotFoundError,
  assertAllowed,
  isAllowed,
} from '../../../src/modules/companies/domain/company-access.policy.js';

describe('CompanyAccessPolicy', () => {
  it.each(COMPANY_ACTIONS)('denies %s without a permission row', (action) => {
    expect(isAllowed(null, action)).toBe(false);
    expect(() => assertAllowed(null, action)).toThrow(CompanyNotFoundError);
  });

  it.each(COMPANY_ACTIONS)('allows OWNER to %s', (action) => {
    expect(isAllowed({ role: 'OWNER' }, action)).toBe(true);
    expect(() => assertAllowed({ role: 'OWNER' }, action)).not.toThrow();
  });

  it('gives a missing company and a forbidden one the same error', () => {
    const errorFor = (fn: () => void) => {
      try {
        fn();
      } catch (error) {
        return error;
      }
      throw new Error('expected an error');
    };
    // No permission row: the company may not exist, or may belong to someone else.
    const missing = errorFor(() => assertAllowed(null, 'company.read'));
    const forbidden = errorFor(() => assertAllowed(null, 'company.update'));
    expect(missing).toBeInstanceOf(CompanyNotFoundError);
    expect(forbidden).toBeInstanceOf(CompanyNotFoundError);
    expect((missing as Error).message).toBe((forbidden as Error).message);
    expect((missing as CompanyNotFoundError).kind).toBe('not-found');
  });
});

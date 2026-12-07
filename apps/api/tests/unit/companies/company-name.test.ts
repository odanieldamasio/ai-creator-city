import { describe, expect, it } from 'vitest';
import { companyNameKey } from '../../../src/modules/companies/domain/company-name.js';

describe('companyNameKey', () => {
  it('ignores surrounding spaces and letter case', () => {
    expect(companyNameKey('  My Channel')).toBe('my channel');
    expect(companyNameKey('MY CHANNEL ')).toBe(companyNameKey('my channel'));
  });

  it('keeps inner spaces and accents, which make names different', () => {
    expect(companyNameKey('My  Channel')).not.toBe(companyNameKey('My Channel'));
    expect(companyNameKey('Canal Fé')).toBe('canal fé');
    expect(companyNameKey('Canal Fé')).not.toBe(companyNameKey('Canal Fe'));
  });
});

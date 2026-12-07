import { PROBLEM_TYPES } from '@ai-creator-city/contracts';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import {
  errorsFromServer,
  fieldOfPath,
  firstErrorField,
  readCompanyForm,
  validateCompanyForm,
} from './company-form-values';

function formOf(values: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
}

describe('readCompanyForm', () => {
  it('sends only the name when nothing else is filled', () => {
    expect(
      readCompanyForm(formOf({ name: '  Canal ', description: ' ', frequencyCount: '' })),
    ).toEqual({
      name: 'Canal',
    });
  });

  it('builds nested values and splits formats by comma', () => {
    expect(
      readCompanyForm(
        formOf({
          name: 'Canal',
          brandDisplayName: 'Marca',
          brandTheme: 'ocean',
          contentFormats: 'Reels, YouTube Shorts, ,',
          frequencyCount: '3',
          frequencyPeriod: 'WEEK',
          publicationNotes: 'Terças',
          buildingVariant: 'tower',
          initialStatus: 'PAUSED',
          primaryPlatform: 'YOUTUBE',
        }),
      ),
    ).toEqual({
      name: 'Canal',
      brand: { displayName: 'Marca', themeId: 'ocean' },
      contentFormats: ['Reels', 'YouTube Shorts'],
      publicationObjectives: { targetFrequency: { count: 3, period: 'WEEK' }, notes: 'Terças' },
      buildingVariantId: 'tower',
      initialStatus: 'PAUSED',
      primaryPlatform: 'YOUTUBE',
    });
  });
});

describe('validateCompanyForm', () => {
  it('accepts a name only', () => {
    expect(validateCompanyForm({ name: 'Canal' })).toEqual({});
  });

  it('maps schema issues to form fields', () => {
    const errors = validateCompanyForm(
      readCompanyForm(formOf({ name: 'a', frequencyCount: '3', locale: 'not a tag!' })),
    );
    expect(errors).toEqual({ name: 'invalid', frequencyPeriod: 'invalid', locale: 'invalid' });
    expect(firstErrorField(errors)).toBe('name');
  });

  it('reports a too-long format on the formats field', () => {
    expect(validateCompanyForm({ name: 'Canal', contentFormats: ['x'.repeat(41)] })).toEqual({
      contentFormats: 'invalid',
    });
  });
});

describe('errorsFromServer', () => {
  it('maps a 409 to a taken name', () => {
    const conflict = new ApiError({ type: PROBLEM_TYPES.conflict, title: 'Conflict', status: 409 });
    expect(errorsFromServer(conflict)).toEqual({ name: 'nameTaken' });
  });

  it('maps 400 field errors and ignores unknown paths', () => {
    const invalid = new ApiError({
      type: PROBLEM_TYPES.validation,
      title: 'Invalid',
      status: 400,
      errors: [
        { field: 'brand.themeId', message: 'x' },
        { field: 'contentFormats.2', message: 'x' },
        { field: 'somethingElse', message: 'x' },
      ],
    });
    expect(errorsFromServer(invalid)).toEqual({ brandTheme: 'invalid', contentFormats: 'invalid' });
  });

  it('knows nested paths', () => {
    expect(fieldOfPath('publicationObjectives.targetFrequency.count')).toBe('frequencyCount');
    expect(fieldOfPath('unknown')).toBeUndefined();
  });
});

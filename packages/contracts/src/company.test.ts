import { describe, expect, it } from 'vitest';
import { automaticBuildingVariant } from './catalog.js';
import { companyCreateSchema, companyListQuerySchema, companyUpdateSchema } from './company.js';

const fields = (input: Record<string, unknown>) => companyCreateSchema.safeParse(input);
const issuePaths = (input: Record<string, unknown>) => {
  const result = fields(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('company name', () => {
  it('is trimmed before the length check', () => {
    expect(companyCreateSchema.parse({ name: '  Meu Canal  ' }).name).toBe('Meu Canal');
    expect(issuePaths({ name: '  a  ' })).toEqual(['name']);
  });

  it('accepts 2 to 80 characters', () => {
    expect(fields({ name: 'ab' }).success).toBe(true);
    expect(fields({ name: 'a'.repeat(80) }).success).toBe(true);
    expect(issuePaths({ name: 'a' })).toEqual(['name']);
    expect(issuePaths({ name: 'a'.repeat(81) })).toEqual(['name']);
    expect(issuePaths({})).toEqual(['name']);
  });
});

describe('company create defaults', () => {
  it('needs only a name and starts ACTIVE', () => {
    expect(companyCreateSchema.parse({ name: 'Canal' })).toEqual({
      name: 'Canal',
      initialStatus: 'ACTIVE',
    });
  });

  it('accepts PAUSED as the initial status, nothing else', () => {
    expect(
      companyCreateSchema.parse({ name: 'Canal', initialStatus: 'PAUSED' }).initialStatus,
    ).toBe('PAUSED');
    expect(issuePaths({ name: 'Canal', initialStatus: 'ARCHIVED' })).toEqual(['initialStatus']);
  });

  it('rejects unknown fields', () => {
    expect(fields({ name: 'Canal', ownerId: 'x' }).success).toBe(false);
  });
});

describe('optional text', () => {
  it('stores blank text as null and enforces maximum lengths', () => {
    const parsed = companyCreateSchema.parse({
      name: 'Canal',
      description: '   ',
      contentNiche: ' Histórias bíblicas ',
    });
    expect(parsed.description).toBeNull();
    expect(parsed.contentNiche).toBe('Histórias bíblicas');
    expect(issuePaths({ name: 'Canal', description: 'x'.repeat(1001) })).toEqual(['description']);
    expect(issuePaths({ name: 'Canal', brand: { displayName: 'x'.repeat(81) } })).toEqual([
      'brand.displayName',
    ]);
  });
});

describe('content formats', () => {
  it('trims, drops blanks, and removes duplicates regardless of letter case', () => {
    const parsed = companyCreateSchema.parse({
      name: 'Canal',
      contentFormats: [' Reels', 'reels', 'YouTube Shorts', '', 'REELS '],
    });
    expect(parsed.contentFormats).toEqual(['Reels', 'YouTube Shorts']);
  });

  it('allows at most 10 distinct formats of up to 40 characters', () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `Formato ${i}`);
    expect(issuePaths({ name: 'Canal', contentFormats: eleven })).toEqual(['contentFormats']);
    expect(
      fields({ name: 'Canal', contentFormats: [...eleven.slice(0, 10), 'formato 0'] }).success,
    ).toBe(true);
    expect(issuePaths({ name: 'Canal', contentFormats: ['x'.repeat(41)] })).toEqual([
      'contentFormats.0',
    ]);
  });
});

describe('publication objectives', () => {
  it('pairs the frequency count with a period', () => {
    expect(
      fields({
        name: 'Canal',
        publicationObjectives: { targetFrequency: { count: 3, period: 'WEEK' } },
      }).success,
    ).toBe(true);
    expect(
      issuePaths({ name: 'Canal', publicationObjectives: { targetFrequency: { count: 3 } } }),
    ).toEqual(['publicationObjectives.targetFrequency.period']);
    expect(
      issuePaths({
        name: 'Canal',
        publicationObjectives: { targetFrequency: { count: 101, period: 'DAY' } },
      }),
    ).toEqual(['publicationObjectives.targetFrequency.count']);
  });
});

describe('locale', () => {
  it('canonicalizes valid tags and rejects invalid ones', () => {
    expect(companyCreateSchema.parse({ name: 'Canal', locale: 'pt-br' }).locale).toBe('pt-BR');
    expect(issuePaths({ name: 'Canal', locale: 'not a tag!' })).toEqual(['locale']);
  });
});

describe('catalog ids', () => {
  it('accepts only predefined themes and variants', () => {
    expect(
      fields({ name: 'Canal', brand: { themeId: 'ocean' }, buildingVariantId: 'tower' }).success,
    ).toBe(true);
    expect(issuePaths({ name: 'Canal', brand: { themeId: 'neon' } })).toEqual(['brand.themeId']);
    expect(issuePaths({ name: 'Canal', buildingVariantId: 'castle' })).toEqual([
      'buildingVariantId',
    ]);
  });

  it('assigns automatic variants in turn by plot', () => {
    expect([0, 1, 2, 3].map(automaticBuildingVariant)).toEqual([
      'default',
      'tower',
      'studio',
      'default',
    ]);
  });
});

describe('company update', () => {
  it('requires the version and accepts partial changes', () => {
    expect(companyUpdateSchema.parse({ version: 2, description: 'Nova' })).toEqual({
      version: 2,
      description: 'Nova',
    });
    expect(companyUpdateSchema.safeParse({ description: 'Nova' }).success).toBe(false);
    expect(companyUpdateSchema.safeParse({ version: 1, initialStatus: 'PAUSED' }).success).toBe(
      false,
    );
  });
});

describe('company list query', () => {
  it('defaults to active and paused companies', () => {
    expect(companyListQuerySchema.parse({})).toEqual({ status: ['ACTIVE', 'PAUSED'], limit: 50 });
    expect(companyListQuerySchema.parse({ status: 'ARCHIVED' }).status).toEqual(['ARCHIVED']);
    expect(companyListQuerySchema.safeParse({ status: 'ACTIVE,DELETED' }).success).toBe(false);
  });
});

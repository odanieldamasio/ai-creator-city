import { describe, expect, it } from 'vitest';
import {
  PAGE_LIMIT_DEFAULT,
  companyIdParamsSchema,
  cursorPageQuerySchema,
  cursorPageSchema,
  problemSchema,
  z,
} from '../src/index.js';

describe('cursorPageQuerySchema', () => {
  it('defaults the limit and coerces query strings', () => {
    expect(cursorPageQuerySchema.parse({})).toEqual({ limit: PAGE_LIMIT_DEFAULT });
    expect(cursorPageQuerySchema.parse({ limit: '10', cursor: 'abc' })).toEqual({
      limit: 10,
      cursor: 'abc',
    });
  });

  it.each(['0', '101', '1.5', 'ten'])('rejects limit %s', (limit) => {
    expect(cursorPageQuerySchema.safeParse({ limit }).success).toBe(false);
  });
});

describe('cursorPageSchema', () => {
  it('requires nextCursor, null on the last page', () => {
    const schema = cursorPageSchema(z.object({ id: z.string() }));
    expect(schema.safeParse({ items: [{ id: 'a' }], nextCursor: null }).success).toBe(true);
    expect(schema.safeParse({ items: [] }).success).toBe(false);
  });
});

describe('companyIdParamsSchema', () => {
  it('accepts only uuids', () => {
    expect(
      companyIdParamsSchema.safeParse({ companyId: '0193e5a4-7b6c-7d2e-9f10-123456789abc' })
        .success,
    ).toBe(true);
    expect(companyIdParamsSchema.safeParse({ companyId: '42' }).success).toBe(false);
  });
});

describe('problemSchema', () => {
  it('accepts a problem with field errors', () => {
    expect(
      problemSchema.safeParse({
        type: 'urn:ai-creator-city:problem/validation',
        title: 'Invalid input',
        status: 400,
        requestId: 'req-1',
        errors: [{ field: 'name', message: 'Required' }],
      }).success,
    ).toBe(true);
  });
});

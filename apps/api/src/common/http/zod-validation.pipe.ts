import { Injectable, type PipeTransform } from '@nestjs/common';
import type { FieldError } from '@ai-creator-city/contracts';
import type { z } from 'zod';
import { ProblemException } from './problem.js';

/**
 * Validates a request body, query, or params object with a shared Zod schema (research R7) and
 * returns the parsed value. Invalid input is answered with `400` and one field error per issue.
 *
 * Usage: `@Body(new ZodValidationPipe(createCompanySchema)) body: CreateCompany`.
 */
@Injectable()
export class ZodValidationPipe<Schema extends z.ZodType> implements PipeTransform<
  unknown,
  z.output<Schema>
> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.output<Schema> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw ProblemException.validation(toFieldErrors(result.error));
  }
}

/** One error per Zod issue; the field is the dot path, or `(root)` for the object itself. */
export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join('.') : '(root)',
    message: issue.message,
  }));
}

import {
  type CompanyCreateInput,
  PROBLEM_TYPES,
  companyCreateSchema,
} from '@ai-creator-city/contracts';
import { isApiError } from '@/lib/api/errors';

/**
 * Pure helpers of the company form (T070): reading the form, validating with the shared contract
 * schema (FR-014), and mapping client issues and server field errors to form fields.
 */

/** Form fields that can show an error, in the order they appear on the page. */
export const COMPANY_FORM_FIELDS = [
  'name',
  'description',
  'brandDisplayName',
  'brandTheme',
  'contentNiche',
  'targetAudience',
  'locale',
  'primaryPlatform',
  'contentFormats',
  'frequencyCount',
  'frequencyPeriod',
  'publicationNotes',
  'buildingVariant',
  'initialStatus',
] as const;
export type CompanyFormField = (typeof COMPANY_FORM_FIELDS)[number];

/** Which error a field shows: its rule, or (for `name`) that the name is already used. */
export type CompanyFormErrors = Partial<Record<CompanyFormField, 'invalid' | 'nameTaken'>>;

const FIELD_BY_PATH: Record<string, CompanyFormField> = {
  name: 'name',
  description: 'description',
  'brand.displayName': 'brandDisplayName',
  'brand.themeId': 'brandTheme',
  contentNiche: 'contentNiche',
  targetAudience: 'targetAudience',
  locale: 'locale',
  primaryPlatform: 'primaryPlatform',
  contentFormats: 'contentFormats',
  'publicationObjectives.targetFrequency.count': 'frequencyCount',
  'publicationObjectives.targetFrequency.period': 'frequencyPeriod',
  'publicationObjectives.targetFrequency': 'frequencyCount',
  'publicationObjectives.notes': 'publicationNotes',
  buildingVariantId: 'buildingVariant',
  initialStatus: 'initialStatus',
};

/** Form field of an API/contract path (`contentFormats.3` belongs to `contentFormats`). */
export function fieldOfPath(path: string): CompanyFormField | undefined {
  const exact = FIELD_BY_PATH[path];
  if (exact) return exact;
  const withoutIndex = path.replace(/\.\d+$/, '');
  return FIELD_BY_PATH[withoutIndex];
}

function errorsFromPaths(paths: readonly string[]): CompanyFormErrors {
  const errors: CompanyFormErrors = {};
  for (const path of paths) {
    const field = fieldOfPath(path);
    if (field) errors[field] = 'invalid';
  }
  return errors;
}

/**
 * The request body for the form's values. Blank optional inputs are left out, so the server
 * applies its defaults. A frequency is sent when either of its inputs is filled, so a count
 * without a period is reported instead of being dropped.
 */
export function readCompanyForm(form: FormData): CompanyCreateInput {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const body: Record<string, unknown> = { name: text('name') };
  const optional = (key: string, value: string) => {
    if (value !== '') body[key] = value;
  };
  optional('description', text('description'));
  optional('contentNiche', text('contentNiche'));
  optional('targetAudience', text('targetAudience'));
  optional('locale', text('locale'));
  optional('primaryPlatform', text('primaryPlatform'));
  optional('buildingVariantId', text('buildingVariant'));
  optional('initialStatus', text('initialStatus'));

  const brand: Record<string, string> = {};
  if (text('brandDisplayName') !== '') brand.displayName = text('brandDisplayName');
  if (text('brandTheme') !== '') brand.themeId = text('brandTheme');
  if (Object.keys(brand).length > 0) body.brand = brand;

  const formats = text('contentFormats')
    .split(',')
    .map((format) => format.trim())
    .filter((format) => format !== '');
  if (formats.length > 0) body.contentFormats = formats;

  const objectives: Record<string, unknown> = {};
  const count = text('frequencyCount');
  const period = text('frequencyPeriod');
  if (count !== '' || period !== '') {
    const frequency: Record<string, unknown> = {};
    if (count !== '') frequency.count = Number(count);
    if (period !== '') frequency.period = period;
    objectives.targetFrequency = frequency;
  }
  if (text('publicationNotes') !== '') objectives.notes = text('publicationNotes');
  if (Object.keys(objectives).length > 0) body.publicationObjectives = objectives;

  return body as CompanyCreateInput;
}

/** Client-side check with the same schema the API uses. */
export function validateCompanyForm(body: CompanyCreateInput): CompanyFormErrors {
  const result = companyCreateSchema.safeParse(body);
  if (result.success) return {};
  return errorsFromPaths(result.error.issues.map((issue) => issue.path.join('.')));
}

/** Field errors of a failed save: `400` field errors, or a `409` duplicate name. */
export function errorsFromServer(error: unknown): CompanyFormErrors {
  if (!isApiError(error)) return {};
  if (error.type === PROBLEM_TYPES.conflict) return { name: 'nameTaken' };
  if (error.type === PROBLEM_TYPES.validation) {
    return errorsFromPaths((error.problem.errors ?? []).map((fieldError) => fieldError.field));
  }
  return {};
}

/** The first field with an error, in page order, to move focus to. */
export function firstErrorField(errors: CompanyFormErrors): CompanyFormField | undefined {
  return COMPANY_FORM_FIELDS.find((field) => errors[field] !== undefined);
}

import { normalizeCompanyName } from '@ai-creator-city/contracts';

/**
 * Uniqueness key of a company name (data-model.md `Company.nameKey`, spec FR-015): surrounding
 * spaces and letter case are ignored, so "  My Channel" and "my channel" collide. Stored with a
 * unique constraint per city, archived companies included.
 */
export function companyNameKey(name: string): string {
  return normalizeCompanyName(name).toLowerCase();
}

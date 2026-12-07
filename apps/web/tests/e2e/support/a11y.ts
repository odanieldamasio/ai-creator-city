import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/**
 * Rule sets checked on every page. WCAG 2.2 level AA is the working target until the
 * reviewer settles the conformance level (checklists/ux.md CHK003).
 */
export const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

export interface A11yScope {
  /** CSS selector limiting the scan to one region. */
  include?: string;
  /** CSS selectors excluded from the scan. */
  exclude?: readonly string[];
}

/** Fails the test with a readable list when axe finds any violation on the current page. */
export async function expectNoA11yViolations(page: Page, scope: A11yScope = {}): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags([...A11Y_TAGS]);
  if (scope.include) builder = builder.include(scope.include);
  for (const selector of scope.exclude ?? []) builder = builder.exclude(selector);

  const { violations } = await builder.analyze();
  expect(violations, formatViolations(violations)).toEqual([]);
}

function formatViolations(violations: readonly Violation[]): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}\n` +
        violation.nodes.map((node) => `  - ${node.target.join(' ')}`).join('\n'),
    )
    .join('\n');
}

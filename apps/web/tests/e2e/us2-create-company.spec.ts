import { expect, test } from '@playwright/test';
import { messages } from '../../src/i18n/messages';
import { expectNoA11yViolations } from './support/a11y';
import { signInAsOwner } from './support/sign-in';

// US2: create a company that appears in the city (T061; FR-013, FR-014, FR-012, SC-001).
// Runs after US1 (one worker, file order), against the e2e database without companies.

const form = messages.companyForm;
const NAME_LABEL = `${form.name} ${form.required}`;

test('create a company with only a name; it appears in the city and the list', async ({ page }) => {
  await signInAsOwner(page);
  await page.getByRole('link', { name: messages.companies.newCompany }).click();
  await expect(page).toHaveURL(/\/companies\/new$/);
  await expect(
    page.getByRole('heading', { level: 1, name: messages.companies.createTitle }),
  ).toBeVisible();
  await expectNoA11yViolations(page);

  // Client validation, in pt-BR, with focus on the first invalid input.
  await page.getByLabel(NAME_LABEL, { exact: true }).fill('a');
  await page.getByLabel(form.frequencyCount).fill('3');
  await page.getByRole('button', { name: form.submit }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(form.summary(2));
  await expect(page.getByText(form.errors.name)).toBeVisible();
  await expect(page.getByText(form.errors.frequencyPeriod)).toBeVisible();
  await expect(page.getByLabel(NAME_LABEL, { exact: true })).toBeFocused();
  await expect(page.getByLabel(NAME_LABEL, { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expectNoA11yViolations(page);

  // Fix: only the name.
  await page.getByLabel(NAME_LABEL, { exact: true }).fill('Histórias Sombrias');
  await page.getByLabel(form.frequencyCount).fill('');
  await page.getByRole('button', { name: form.submit }).click();

  // Back in the city without a page reload, with focus on the new building.
  await expect(page).toHaveURL(/\/city\?focus=/);
  const building = page.getByRole('button', { name: 'Histórias Sombrias, Ativa' });
  await expect(building).toBeVisible();
  await expect(building).toBeFocused();
  await expectNoA11yViolations(page);

  // The non-visual list shows it too.
  await page.getByRole('navigation').getByRole('link', { name: messages.shell.companies }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: messages.companies.listTitle }),
  ).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Histórias Sombrias' })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('a duplicate name is reported on the name field and the input is kept', async ({ page }) => {
  await signInAsOwner(page);
  await page.goto('/companies/new');
  await page.getByLabel(NAME_LABEL, { exact: true }).fill('  histórias sombrias ');
  await page.getByLabel(form.description).fill('Texto que não deve se perder');
  await page.getByRole('button', { name: form.submit }).click();
  await expect(page.getByText(form.errors.nameTaken)).toBeVisible();
  await expect(page.getByLabel(NAME_LABEL, { exact: true })).toBeFocused();
  await expect(page.getByLabel(form.description)).toHaveValue('Texto que não deve se perder');
  await expect(page).toHaveURL(/\/companies\/new$/);
});

test('a company can be created with the keyboard only, starting paused', async ({ page }) => {
  await signInAsOwner(page);
  await page.goto('/companies/new');
  await page.getByLabel(NAME_LABEL, { exact: true }).focus();
  await page.keyboard.type('Canal do Teclado');
  // Move to the status radios and choose "Pausada" with the arrow keys.
  await page.getByRole('radio', { name: messages.companies.status.ACTIVE }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: messages.companies.status.PAUSED })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: form.submit })).toBeFocused();
  await page.keyboard.press('Enter');

  const building = page.getByRole('button', { name: 'Canal do Teclado, Pausada' });
  await expect(building).toBeFocused();
});

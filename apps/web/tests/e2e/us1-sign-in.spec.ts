import { expect, test } from '@playwright/test';
import { messages } from '../../src/i18n/messages';
import { expectNoA11yViolations } from './support/a11y';
import { E2E_OWNER } from './support/e2e-env';

// US1: sign in and view my city (T043). The e2e database starts with the owner and no companies.

test('signed-out visitors are sent to sign-in, sign in, see the empty city, and sign out', async ({
  page,
}) => {
  await page.goto('/city');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fcity$/);
  await expect(page.getByRole('heading', { level: 1, name: messages.app.name })).toBeVisible();
  await expectNoA11yViolations(page);

  // Wrong password: generic message, still on sign-in.
  await page.getByLabel(messages.signIn.email).fill(E2E_OWNER.email);
  await page.getByLabel(messages.signIn.password).fill('not-the-password-123');
  await page.getByRole('button', { name: messages.signIn.submit }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    messages.signIn.invalidCredentials,
  );

  await page.getByLabel(messages.signIn.password).fill(E2E_OWNER.password);
  await page.getByRole('button', { name: messages.signIn.submit }).click();
  await expect(page).toHaveURL(/\/city$/);
  await expect(page.getByRole('heading', { name: messages.city.empty.title })).toBeVisible();
  await expect(page.getByText(messages.city.empty.description)).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('button', { name: messages.shell.signOut }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  // The session is gone: the city is unreachable again.
  await page.goto('/city');
  await expect(page).toHaveURL(/\/sign-in/);
  const response = await page.request.get('/api/city');
  expect(response.status()).toBe(401);
});

test('the sign-in form works with the keyboard only', async ({ page }) => {
  await page.goto('/sign-in');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel(messages.signIn.email)).toBeFocused();
  await page.keyboard.type(E2E_OWNER.email);
  await page.keyboard.press('Tab');
  await expect(page.getByLabel(messages.signIn.password)).toBeFocused();
  await page.keyboard.type(E2E_OWNER.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/city$/);
});

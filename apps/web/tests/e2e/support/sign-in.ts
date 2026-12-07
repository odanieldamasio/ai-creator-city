import { expect, type Page } from '@playwright/test';
import { messages } from '../../../src/i18n/messages';
import { E2E_OWNER } from './e2e-env';

/** Signs in as the e2e owner and waits for the city. */
export async function signInAsOwner(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel(messages.signIn.email).fill(E2E_OWNER.email);
  await page.getByLabel(messages.signIn.password).fill(E2E_OWNER.password);
  await page.getByRole('button', { name: messages.signIn.submit }).click();
  await expect(page).toHaveURL(/\/city$/);
}

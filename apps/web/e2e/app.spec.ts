import { expect, test } from '@playwright/test';

test('menu opens and filters to senators', async ({ page }) => {
  await page.goto('/next');
  const drawer = page.locator('.drawer');
  const senators = drawer.getByText('Senators');
  const selected = page.locator('.scopes [aria-pressed=true]');
  // The preview app can replace its initial markup while it finishes loading.
  await expect(async () => {
    if (await selected.count() && await selected.first().textContent() === 'Senate') return;
    if (!(await senators.isVisible())) await page.locator('.hamb').first().click({ timeout: 2000 });
    await expect(senators).toBeVisible({ timeout: 2000 });
    await senators.click({ timeout: 2000 });
    await expect(selected).toHaveText('Senate', { timeout: 2000 });
  }).toPass({ timeout: 15000 });
});

test('following someone asks you to sign in first', async ({ page }) => {
  await page.goto('/next?m=P000197');
  await page.getByRole('button', { name: /follow/i }).first().click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('sign-up form checks the email and password before sending', async ({ page }) => {
  await page.goto('/next?m=P000197');
  await page.getByRole('button', { name: /follow/i }).first().click();
  await page.getByText('Create a free account').click();
  await page.locator('input[name=em]').fill('not-an-email');
  await page.locator('input[name=pw]').fill('longenough1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'valid email' })).toBeVisible();
});

test('Pro page shows both plans and the trial button', async ({ page }) => {
  await page.goto('/next?m=pro:page');
  await expect(page.getByRole('radio', { name: /Yearly/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start your free trial' })).toBeVisible();
});

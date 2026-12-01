import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

test('phrases: category filter, search, large view, Arabic RTL, offline', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/frasa');
  await page.getByRole('button', { name: 'Transportasi', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Daftar frasa' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Semua', exact: true }).click();
  await page.getByLabel('Cari frasa').fill('toilet');
  const item = page.locator('#phrase-arah-toilet');
  await expect(item.locator('[lang="ar"]')).toHaveAttribute('dir', 'rtl');
  await item.getByRole('link', { name: 'Tampilkan besar' }).click();
  await expect(page.locator('.phrase__huge')).toBeVisible();
  await ctx.close();
});

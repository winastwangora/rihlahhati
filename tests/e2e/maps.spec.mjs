import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

test('unverified plans are not shown; landmark list is the alternative', async ({ page }) => {
  await page.goto('./#/peta');
  await expect(page.getByText('Lokasi Anda tidak ditampilkan.')).toBeVisible();
  await page.getByRole('link', { name: /Masjidil Haram/ }).click();
  await expect(page.locator('#map-missing')).toContainText('belum tersedia');
  await expect(page.locator('#map-landmarks li')).toHaveCount(3);
});

test('floor plan viewer: zoom, keyboard pan, source/version shown, no external requests', async ({ page }) => {
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173/')) external.push(r.url()); });
  await page.goto('./#/peta/demo-denah');
  const vp = page.locator('#map-viewport');
  await expect(vp).toBeVisible();
  await expect(page.locator('#map-meta')).toContainText('Versi 2026-12-01');
  await page.locator('#map-zoom-in').click();
  await expect(page.locator('#map-zoom')).toHaveText('125%');
  await vp.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('0');
  await expect(page.locator('#map-zoom')).toHaveText('100%');
  await expect(page.locator('.map__marker')).toHaveCount(2);
  expect(external).toEqual([]);
});

test('T18: offline without map package → text alternative; after download → plan works offline', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/peta/demo-denah');
  await expect(page.locator('#map-missing')).toContainText('belum diunduh');
  await expect(page.locator('#map-landmarks li')).toHaveCount(2);
  await ctx.setOffline(false);
  await page.goto('./#/offline');
  await page.locator('#pkg-peta-install').click();
  await expect(page.locator('[data-pkg="peta"] .pkg__state')).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
  await ctx.setOffline(true);
  await page.goto('./#/peta/demo-denah');
  await expect(page.locator('#map-viewport')).toBeVisible();
  await ctx.close();
});

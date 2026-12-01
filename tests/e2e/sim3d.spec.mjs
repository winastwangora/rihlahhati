import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

test('3D package is not loaded on core startup', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('./');
  await expect(page.locator('main h1')).toBeVisible();
  await page.goto('./#/simulasi');
  await expect(page.locator('#open-3d')).toBeVisible();
  expect(urls.some((u) => /three-bundle|\.glb/.test(u))).toBe(false);
});

test('3D explorer: model loads, hotspot info via accessible list, reduced-motion walkthrough, reset', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/simulasi/3d');
  await expect(page.locator('#sim3d-status')).toHaveText('Model siap.', { timeout: 20000 });
  await page.locator('#hs-marwah').click();
  await expect(page.locator('#sim3d-info')).toContainText('berakhir di Marwah');
  await expect(page.locator('#sim3d-play')).toHaveText('Langkah walkthrough');
  for (let i = 0; i < 8; i++) await page.locator('#sim3d-play').click();
  await expect(page.locator('#sim3d-walk')).toHaveText('Walkthrough selesai.');
  await page.locator('#sim3d-reset').click();
  await expect(page.locator('#sim3d-walk')).toHaveText('');
});

test('T18: no WebGL → 2D fallback without crash', async ({ browser }) => {
  const ctx = await newCtx(browser);
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/i.test(type) ? null : orig.call(this, type, ...a); };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/simulasi/3d');
  await expect(page.locator('#sim3d-fallback')).toContainText('tidak mendukung WebGL');
  await page.getByRole('link', { name: 'Buka simulasi 2D' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Simulasi manasik' })).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('offline without the 3D package → clear message; after download → works offline', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/simulasi/3d');
  await expect(page.locator('#sim3d-missing')).toContainText('Paket 3D belum diunduh');
  await ctx.setOffline(false);
  await page.goto('./#/offline');
  await page.locator('#pkg-model-3d-install').click();
  await expect(page.locator('[data-pkg="model-3d"] .pkg__state')).toHaveAttribute('data-state', 'ready', { timeout: 20000 });
  await ctx.setOffline(true);
  const cold = await ctx.newPage();
  await cold.goto('./#/simulasi/3d');
  await expect(cold.locator('#sim3d-status')).toHaveText('Model siap.', { timeout: 20000 });
  await ctx.close();
});

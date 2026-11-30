import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady, startSession, goToStep, tap } from './helpers.mjs';

const card = (page) => page.locator('[data-pkg="demo"]');
const state = (page) => card(page).locator('.pkg__state');

test('install optional package → verified, ready, served offline', async ({ browser }) => {
  const context = await newCtx(browser);
  const page = await context.newPage();
  await waitForReady(page);
  await page.goto('./#/offline');
  await page.locator('#pkg-demo-install').click();
  await expect(state(page)).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
  await page.locator('#run-readiness').click();
  await expect(page.locator('#readiness-result')).toContainText('Paket contoh (pengujian): Siap');
  await context.setOffline(true);
  const text = await page.evaluate(() => fetch('./assets/demo/demo-2.txt').then((r) => r.text()));
  expect(text).toContain('Berkas contoh kedua');
  await page.reload();
  await expect(state(page)).toHaveAttribute('data-state', 'ready');
  await context.close();
});

test('T03: interrupted download → not ready, retry succeeds', async ({ page }) => {
  await waitForReady(page);
  await page.context().route('**/assets/demo/demo-3.txt', (r) => r.abort('internetdisconnected'));
  await page.goto('./#/offline');
  await page.locator('#pkg-demo-install').click();
  await expect(state(page)).toHaveAttribute('data-state', /partial|failed/, { timeout: 15000 });
  await expect(card(page).getByRole('alert')).toContainText('Koneksi terputus');
  await expect(page.locator('#pkg-demo-retry')).toBeVisible();

  await page.context().unroute('**/assets/demo/demo-3.txt');
  await page.locator('#pkg-demo-retry').click();
  await expect(state(page)).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
});

test('checksum mismatch never reaches ready', async ({ page }) => {
  await waitForReady(page);
  await page.context().route('**/assets/demo/demo-1.json', (r) => r.fulfill({ status: 200, body: '{"tampered":true}', contentType: 'application/json' }));
  await page.goto('./#/offline');
  await page.locator('#pkg-demo-install').click();
  await expect(state(page)).toHaveAttribute('data-state', /partial|failed/, { timeout: 15000 });
  await expect(card(page).getByRole('alert')).toContainText('checksum');
});

test('deleting a package keeps user data (ritual session)', async ({ page }) => {
  await waitForReady(page);
  const id = await startSession(page);
  await goToStep(page, 'Tawaf');
  await tap(page, '#tawaf-inc', 2);
  await page.goto('./#/offline');
  await page.locator('#pkg-demo-install').click();
  await expect(state(page)).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
  await page.locator('#pkg-demo-remove').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus paket' }).click();
  await expect(state(page)).toHaveAttribute('data-state', 'not_installed');
  const caches = await page.evaluate(() => caches.keys());
  expect(caches.some((c) => c.startsWith('rh-pkg-demo'))).toBe(false);
  await page.goto(`./#/ibadah/sesi/${id}`);
  await expect(page.locator('#tawaf-value')).toHaveAttribute('data-count', '2');
});

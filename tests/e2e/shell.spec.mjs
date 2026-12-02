import { test, expect, newCtx } from './fixtures.mjs';
import { execFileSync } from 'node:child_process';

async function waitForReady(page) {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(page.getByRole('heading', { name: /Siap offline/ })).toBeVisible({ timeout: 15000 });
}

test('app shell renders with navigation and no console errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: /Assalamu/ })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
  await expect(nav.getByRole('link')).toHaveCount(5);
  await expect(nav.getByRole('link', { name: 'Beranda' })).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('link', { name: 'Belajar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Umrah Academy' })).toBeFocused();
  await expect(page.getByRole('list', { name: 'Daftar modul' }).getByRole('listitem')).toHaveCount(16);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: /Assalamu/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('pre-loader shows on first paint and is removed after the first view renders', async ({ page }) => {
  await page.route('**/js/app.js', async (route) => { await new Promise((r) => setTimeout(r, 400)); await route.continue(); });
  await page.goto('./');
  await expect(page.locator('#preloader')).toBeVisible();
  await expect(page.locator('#preloader')).toContainText('Rihlah Hati');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('#preloader')).toHaveCount(0);
});

test('personal-learning build shows no review/DRAFT labels', async ({ page }) => {
  for (const r of ['#/', '#/belajar', '#/belajar/m10/lesson-m10-01', '#/doa/talbiyah', '#/frasa', '#/sirah/kabah', '#/program', '#/simulasi']) {
    await page.goto('./' + r);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/DRAFT|PLACEHOLDER/);
    await expect(page.locator('.badge--draft')).toHaveCount(0);
  }
});

test('T02: offline cold start after core package is ready', async ({ browser }) => {
  const context = await newCtx(browser);
  const page = await context.newPage();
  await waitForReady(page);
  await page.close();

  await context.setOffline(true);
  const cold = await context.newPage();
  await cold.goto('./#/belajar');
  await expect(cold.getByRole('heading', { level: 1, name: 'Umrah Academy' })).toBeVisible();
  await expect(cold.getByText('Offline', { exact: true })).toBeVisible();
  await cold.goto('./#/belajar/m10');
  await expect(cold.getByRole('heading', { level: 1, name: "Sa'i" })).toBeVisible();
  await cold.goto('./#/sumber');
  await expect(cold.getByRole('heading', { level: 1, name: 'Sumber & rujukan' })).toBeVisible();
  await context.close();
});

test('no false "ready" when a precached file fails checksum', async ({ browser }) => {
  const context = await newCtx(browser);
  await context.route('**/css/base.css', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '/* tampered */' }));
  const page = await context.newPage();
  await page.goto('./');
  // Install must fail → no active worker, status never "Siap offline".
  await page.waitForTimeout(3000);
  const state = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { active: !!reg?.active, cacheNames: await caches.keys() };
  });
  expect(state.active).toBe(false);
  expect(state.cacheNames.filter((n) => n.startsWith('rh-shell-'))).toEqual([]);
  await expect(page.getByRole('heading', { name: /Siap offline/ })).toHaveCount(0);
  await context.close();
});

for (const route of ['#/', '#/belajar', '#/belajar/m01', '#/belajar/hakikat', '#/belajar/m10/lesson-m10-01', '#/ibadah', '#/doa', '#/doa/talbiyah', '#/tasbih', '#/jurnal', '#/jurnal/baru', '#/bantuan', '#/bantuan/kartu/hotel', '#/bantuan/kartu/tolong', '#/persiapan', '#/agenda', '#/perjalanan', '#/perjalanan/baru', '#/mulai', '#/cari', '#/tanda', '#/cadangan', '#/lainnya', '#/pengaturan', '#/offline', '#/sumber', '#/tentang', '#/frasa', '#/frasa/tersesat', '#/program', '#/salat', '#/kiblat', '#/sirah', '#/sirah/kabah', '#/fikih', '#/simulasi', '#/peta', '#/peta/masjidil-haram', '#/peta/demo-denah', '#/jurnal/brankas', '#/simulasi/3d']) {
  test(`320px has no horizontal scroll: ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./' + route);
    await expect(page.locator('main h1')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator('main')).not.toContainText(/\bnull\b|\bundefined\b|\bfalse\b|\[object /);
  });
}

test('help card with partial journey data renders no stray values', async ({ page }) => {
  await page.goto('./#/perjalanan/baru');
  await page.getByLabel('Nama hotel', { exact: true }).first().fill('Hotel A');
  await page.locator('#journey-save').click();
  await expect(page.locator('#home-phase')).toBeVisible();
  for (const r of ['#/bantuan/kartu/hotel', '#/bantuan/kartu/tolong', '#/bantuan', '#/']) {
    await page.goto('./' + r);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/\bnull\b|\bundefined\b|\bfalse\b|\[object /);
  }
});

test('keyboard: first Tab reaches skip link, which moves focus to main', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('main h1')).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Langsung ke konten' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page.locator('main h1')).toHaveText(/Assalamu/); // route unchanged
  expect(new URL(page.url()).hash).not.toBe('#main');
});

test('preferences persist after reload; Senior Mode simplifies home', async ({ page }) => {
  await page.goto('./#/pengaturan');
  await page.getByRole('switch', { name: /Mode Lansia/ }).check();
  await expect(page.getByRole('status').filter({ hasText: 'Tersimpan.' })).toBeVisible();
  await page.getByLabel('Sangat besar').check();
  await expect(page.locator('html')).toHaveAttribute('data-text-scale', '1.5');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-senior', 'true');
  await expect(page.getByRole('switch', { name: /Mode Lansia/ })).toBeChecked();
  await page.goto('./#/');
  for (const name of ['Belajar', 'Panduan Ibadah', 'Doa', 'Bantuan']) {
    await expect(page.getByRole('main').getByRole('link', { name })).toBeVisible();
  }
});

test('T09: update is deferred while a ritual session is active', async ({ page }) => {
  await waitForReady(page);
  const v1 = await page.evaluate(() => fetch('./build-info.json').then((r) => r.json()).then((j) => j.version));

  // Active ritual session in IndexedDB
  await page.evaluate(() => new Promise((resolve, reject) => {
    const r = indexedDB.open('rihlah-hati');
    r.onsuccess = () => {
      const tx = r.result.transaction('ritualSessions', 'readwrite');
      tx.objectStore('ritualSessions').put({ id: 'e2e-s1', status: 'active', tawafCount: 3, saiCount: 0, revision: 3 });
      tx.oncomplete = () => { r.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    r.onerror = () => reject(r.error);
  }));

  try {
    execFileSync('node', ['scripts/build.mjs'], { env: { ...process.env, BUILD_STAMP: 'e2e-update' }, stdio: 'ignore' });
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    const bar = page.getByRole('region', { name: 'Pembaruan aplikasi' });
    await expect(bar).toBeVisible({ timeout: 15000 });
    await bar.getByRole('button', { name: 'Perbarui' }).click();
    await expect(bar.getByText('Pembaruan ditunda sampai sesi ibadah selesai.')).toBeVisible();
    await page.waitForTimeout(1000);
    const still = await page.evaluate(() => fetch('./build-info.json').then((r) => r.json()).then((j) => j.version));
    expect(still).toBe(v1); // old version keeps serving
  } finally {
    execFileSync('node', ['scripts/build.mjs'], { stdio: 'ignore' });
  }
});

test('update applies after user consent when no ritual session is active', async ({ page }) => {
  await waitForReady(page);
  const v1 = await page.evaluate(() => fetch('./build-info.json').then((r) => r.json()).then((j) => j.version));
  try {
    execFileSync('node', ['scripts/build.mjs'], { env: { ...process.env, BUILD_STAMP: 'e2e-update-2' }, stdio: 'ignore' });
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    const bar = page.getByRole('region', { name: 'Pembaruan aplikasi' });
    await expect(bar).toBeVisible({ timeout: 15000 });
    await Promise.all([page.waitForEvent('load'), bar.getByRole('button', { name: 'Perbarui' }).click()]);
    const v2 = await page.evaluate(() => fetch('./build-info.json').then((r) => r.json()).then((j) => j.version));
    expect(v2).not.toBe(v1);
    const shells = await page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('rh-shell-')));
    expect(shells).toEqual([`rh-shell-${v2}`]); // old cache cleaned after activation
  } finally {
    execFileSync('node', ['scripts/build.mjs'], { stdio: 'ignore' });
  }
});

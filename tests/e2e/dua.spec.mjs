import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

test('dua catalog: filter by context, search, detail shows status, source and missing-audio notice', async ({ page }) => {
  await page.goto('./#/doa');
  await expect(page.getByText('tidak menyatakan adanya doa wajib khusus')).toBeVisible();
  await page.getByRole('button', { name: 'Tawaf', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Daftar doa' }).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Semua', exact: true }).click();
  await page.getByLabel('Cari doa').fill('talbiyah');
  await page.getByRole('link', { name: /Talbiyah/ }).click();
  await expect(page.locator('#dua-status')).toHaveText('Status belum ditetapkan');
  await expect(page.getByText('Menunggu kurasi dari sumber yang sah')).toBeVisible();
  await expect(page.locator('#dua-audio-status')).toHaveText('Audio belum tersedia untuk doa ini.');
  await page.locator('#ar-larger').click();
  await expect(page.locator('html')).toHaveAttribute('data-arabic-scale', '1.25');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-arabic-scale', '1.25');
});

test('tasbih: count, correct, target announcement, cancelled reset keeps value, persists', async ({ page }) => {
  await page.goto('./#/tasbih');
  for (let i = 0; i < 3; i++) { await page.locator('#tasbih-inc').click(); await page.waitForTimeout(170); }
  await expect(page.locator('#tasbih-value')).toContainText('3 kali dari target 33');
  await page.locator('#tasbih-undo').click();
  await expect(page.locator('#tasbih-value')).toContainText('2 kali');
  await page.getByLabel('Target (opsional)').selectOption('0');
  await expect(page.locator('#tasbih-value')).toContainText('2 kali');
  await page.locator('#tasbih-reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  await page.reload();
  await expect(page.locator('#tasbih-value')).toContainText('2 kali');
  await expect(page.getByText('Tanpa target', { exact: true }).first()).toBeVisible();
});

async function playFromPage(page, item) {
  await page.evaluate((it) => {
    const b = document.createElement('button');
    b.id = 'test-play';
    b.textContent = 'test play';
    Object.assign(b.style, { position: 'fixed', top: '0', left: '0', zIndex: '9999' });
    b.addEventListener('click', () => import('./js/features/audio.js').then((m) => m.playAudio(it)));
    document.body.append(b);
  }, item);
  await page.locator('#test-play').click();
  await page.evaluate(() => document.getElementById('test-play').remove());
}

test('T13: mini-player — play/pause, speed, repeat, transcript, survives navigation, close', async ({ page }) => {
  await page.goto('./#/doa');
  await expect(page.getByRole('region', { name: 'Pemutar audio' })).toBeHidden();
  await playFromPage(page, { src: './assets/demo/demo-tone.wav', title: 'Nada uji', transcript: 'Transkrip uji' });
  const player = page.getByRole('region', { name: 'Pemutar audio' });
  await expect(player).toBeVisible();
  await expect(player.getByText('Nada uji')).toBeVisible();
  await player.getByLabel('Kecepatan').selectOption('1.5');
  expect(await page.evaluate(() => import('./js/features/audio.js').then((m) => m.getState().speed))).toBe(1.5);
  await player.getByRole('button', { name: 'Ulangi' }).click();
  await expect(player.getByRole('button', { name: 'Ulangi' })).toHaveAttribute('aria-pressed', 'true');
  await player.getByRole('button', { name: 'Teks' }).click();
  await expect(player.locator('#audio-transcript')).toHaveText('Transkrip uji');
  await page.locator('#audio-toggle').click();
  await expect(page.locator('#audio-toggle')).toHaveAttribute('aria-label', /Putar audio|Jeda audio/);

  await page.goto('./#/belajar');
  await expect(player).toBeVisible(); // controls persist across pages

  // one active audio at a time: a second item replaces the first
  await playFromPage(page, { src: './assets/demo/demo-tone.wav?b', title: 'Nada kedua' });
  await expect(player.getByText('Nada kedua')).toBeVisible();
  await expect(player.getByText('Nada uji')).toHaveCount(0);

  await page.locator('#audio-close').click();
  await expect(player).toBeHidden();
});

test('missing audio offline shows a clear message', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await playFromPage(page, { src: './assets/audio/tidak-ada.mp3', title: 'Audio hilang' });
  await expect(page.getByRole('region', { name: 'Pemutar audio' }).getByRole('alert')).toContainText('belum tersedia offline');
  await ctx.close();
});

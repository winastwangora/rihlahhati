import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

async function setupJourney(page) {
  await page.goto('./#/perjalanan/baru');
  await page.getByLabel('Nama panggilan atau nama perjalanan').fill('Pak Ahmad');
  await page.getByLabel('Nama hotel', { exact: true }).first().fill('Hotel Contoh Makkah');
  await page.getByLabel('Nama hotel dalam huruf Arab').first().fill('فندق مثال مكة المكرمة للضيافة');
  await page.getByLabel('Nama hotel', { exact: true }).nth(1).fill('Hotel Contoh Madinah');
  await page.getByLabel('Nama', { exact: true }).fill('Ustaz Budi');
  await page.getByLabel('Nomor telepon').fill('+62 812 0000 0000');
  await page.locator('#journey-save').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Pak Ahmad' })).toBeVisible();
}

test('hotel card within two taps from Home; Arabic is RTL and fits 320px; fields selectable', async ({ page }) => {
  await setupJourney(page);
  // private journal content must never appear on help cards
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan').fill('RAHASIA-JURNAL');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');

  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./#/');
  await page.getByRole('link', { name: 'Bantuan' }).first().click();   // tap 1
  await page.locator('#card-hotel').click();                             // tap 2
  await expect(page.getByRole('heading', { level: 1, name: 'Kartu hotel' })).toBeVisible();
  const ar = page.locator('.help-card__ar', { hasText: 'فندق مثال' });
  await expect(ar).toHaveAttribute('lang', 'ar');
  await expect(ar).toHaveAttribute('dir', 'rtl');
  const box = await ar.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByText('Hotel Contoh Madinah')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('RAHASIA-JURNAL');
  await expect(page.locator('main')).not.toContainText(/paspor/i);

  await page.goto('./#/bantuan');
  await page.getByLabel('Hotel di Madinah').uncheck();
  await expect(page.locator('#card-fields').getByRole('status')).toHaveText('Tersimpan.');
  await page.goto('./#/bantuan/kartu/hotel');
  await expect(page.getByText('Hotel Contoh Makkah')).toBeVisible();
  await expect(page.getByText('Hotel Contoh Madinah')).toHaveCount(0);
});

test('call button is a tel: link; unverified emergency numbers are never shown', async ({ page }) => {
  await setupJourney(page);
  await page.goto('./#/bantuan');
  await expect(page.locator('#call-guide')).toHaveAttribute('href', 'tel:+6281200000000');
  await expect(page.locator('#em-darurat-saudi')).toContainText('belum diverifikasi');
  await expect(page.locator('#em-darurat-saudi a[href^="tel:"]')).toHaveCount(0);
  await expect(page.getByText('tidak mengirim SOS atau lokasi')).toBeVisible();
});

test('help card works offline', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/bantuan/kartu/tolong');
  await expect(page.getByRole('heading', { level: 1, name: 'Saya butuh bantuan' })).toBeVisible();
  await expect(page.locator('[lang="ar"]').first()).toBeVisible();
  await ctx.close();
});

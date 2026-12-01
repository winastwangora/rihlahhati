import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady } from './helpers.mjs';

test('prayer times: calculated label, method & zone shown, city switch, works offline', async ({ browser }) => {
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/salat');
  await expect(page.locator('#prayer-disclaimer')).toContainText('bukan jadwal resmi');
  await page.getByLabel('Tanggal').fill('2026-06-21');
  await expect(page.locator('#prayer-method')).toContainText('Umm al-Qura');
  await expect(page.getByText('Zona: Waktu Saudi (UTC+3)')).toBeVisible();
  await expect(page.locator('#pt-dhuhr td')).toHaveText(/^12:2\d$/);
  await page.getByLabel('Kota').selectOption('jakarta');
  await expect(page.locator('#prayer-method')).toContainText('Kemenag');
  await expect(page.getByText('Zona: WIB (UTC+7)')).toBeVisible();
  await page.getByLabel('Perhitungan Asar').selectOption('2');
  await expect(page.locator('#prayer-method')).toContainText('Asar Hanafi');
  await page.reload();
  await expect(page.getByLabel('Kota')).toHaveValue('jakarta');
  await ctx.close();
});

test('T17: qibla — denied location and missing sensor fall back to numeric bearing', async ({ browser }) => {
  const ctx = await newCtx(browser, { permissions: [] });
  const page = await ctx.newPage();
  await page.goto('./#/kiblat');
  await page.locator('#qibla-geo').click();
  await expect(page.locator('#qibla-geo-status')).toContainText(/ditolak|tidak tersedia/, { timeout: 20000 });
  await page.getByLabel('Kota').selectOption('jakarta');
  await expect(page.locator('#qibla-bearing')).toHaveText(/^295\.\d°$/);
  await page.locator('#qibla-sensor').click();
  await expect(page.locator('#qibla-sensor-status')).toContainText(/ditolak|tidak|Kompas aktif/);
  await expect(page.locator('#qibla-sensor-status')).toContainText(/derajat|penanda/, { timeout: 5000 });
  await ctx.close();
});

test('qibla with granted location uses it once and does not store it', async ({ browser }) => {
  const ctx = await newCtx(browser, { permissions: ['geolocation'], geolocation: { latitude: 24.4672, longitude: 39.6111, accuracy: 30 } });
  const page = await ctx.newPage();
  await page.goto('./#/kiblat');
  await page.locator('#qibla-geo').click();
  await expect(page.locator('#qibla-out')).toContainText('Lokasi Anda');
  await expect(page.locator('#qibla-geo-status')).toContainText('tidak disimpan');
  const stored = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('rihlah-hati');
    r.onsuccess = () => { const q = r.result.transaction('settings').objectStore('settings').getAll(); q.onsuccess = () => res(JSON.stringify(q.result)); };
  }));
  expect(stored).not.toContain('24.46');
  await ctx.close();
});

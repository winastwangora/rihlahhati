import { test, expect } from './fixtures.mjs';

test('fiqh assistant: navigate, back keeps trail, referral leaf, nothing stored', async ({ page }) => {
  await page.goto('./#/belajar');
  await page.getByRole('navigation', { name: 'Jelajah' }).getByRole('link', { name: 'Fikih' }).click();
  await expect(page.getByText('Pilihan Anda tidak disimpan.')).toBeVisible();
  await page.getByRole('button', { name: 'Sakit atau tidak kuat berjalan' }).click();
  await expect(page.locator('#fiqh-focus')).toBeFocused();
  await page.getByRole('button', { name: 'Ya, gawat' }).click();
  await expect(page.locator('#fiqh-answer')).toContainText('layanan medis resmi');
  await expect(page.getByRole('link', { name: 'Buka Bantuan' })).toBeVisible();
  await page.locator('#fiqh-back').click();
  await expect(page.getByRole('list', { name: 'Pilihan Anda' })).toHaveText('Sakit atau tidak kuat berjalan');
  await page.getByRole('button', { name: /hanya lelah/ }).click();
  await expect(page.locator('#fiqh-answer')).toContainText('pembimbing');
  await expect(page.locator('#fiqh-answer')).not.toContainText(/dam (wajib|sebesar)/i);
  const stored = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('rihlah-hati');
    r.onsuccess = () => { const q = r.result.transaction('settings').objectStore('settings').getAll(); q.onsuccess = () => res(JSON.stringify(q.result)); };
  }));
  expect(stored).not.toContain('gawat');
});

test('sirah: manasik vs optional ziarah labelled; risky climbs not recommended; city filter', async ({ page }) => {
  await page.goto('./#/sirah');
  await expect(page.getByRole('list', { name: 'Daftar lokasi' }).getByRole('listitem')).toHaveCount(9);
  await page.getByRole('button', { name: 'Madinah', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Daftar lokasi' }).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('link', { name: /Masjid Nabawi/ }).click();
  await expect(page.locator('#site-visit')).toContainText('bukan bagian manasik umrah');
  await page.goto('./#/sirah/gua-hira');
  await expect(page.locator('#site-visit')).toContainText('tidak menyarankan pendakian');
  await page.goto('./#/sirah/kabah');
  await expect(page.locator('#site-visit')).toContainText('Bagian manasik');
  await expect(page.locator('[lang="ar"]').first()).toHaveAttribute('dir', 'rtl');
});

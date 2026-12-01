import { test, expect } from './fixtures.mjs';

test('tawaf simulation: step through one lap, play, reset; text alternative present', async ({ page }) => {
  await page.goto('./#/simulasi');
  await expect(page.getByRole('img', { name: /Diagram tawaf/ })).toBeVisible();
  for (let i = 0; i < 8; i++) await page.locator('#tawaf-sim-step').click();
  await expect(page.locator('#tawaf-sim-status')).toContainText('Putaran selesai: 1 dari 7');
  await page.locator('#tawaf-sim-reset').click();
  await expect(page.locator('#tawaf-sim-status')).toContainText('Putaran selesai: 0 dari 7');
  await page.locator('#tawaf-sim-play').click();
  await expect(page.locator('#tawaf-sim-status')).toContainText('Putaran selesai: 1 dari 7', { timeout: 10000 });
  await page.getByText('Penjelasan teks').first().click();
  await expect(page.getByText('Ka\'bah berada di sebelah kiri.')).toBeVisible();
});

test('reduced motion: no animation, sa\'i reaches Marwah after 7 trips; scenario feedback without score', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/simulasi');
  for (let i = 0; i < 7; i++) await page.locator('#sai-sim-next').click();
  await expect(page.locator('#sai-sim-status')).toHaveText('Tujuh perjalanan selesai. Berakhir di Marwah.');
  await expect(page.locator('#sai-sim-next')).toBeDisabled();
  await page.locator('#case-lupa-hitungan-0').click();
  await expect(page.locator('#fb-lupa-hitungan')).toContainText('Mari pertimbangkan lagi.');
  await page.locator('#case-lupa-hitungan-1').click();
  await expect(page.locator('#fb-lupa-hitungan')).toContainText('Pilihan yang baik.');
  await expect(page.locator('main')).not.toContainText(/skor|poin|nilai Anda/i);
  for (let i = 0; i < 3; i++) await page.locator('#order-next').click();
  await expect(page.locator('#order-list li')).toHaveCount(4);
});

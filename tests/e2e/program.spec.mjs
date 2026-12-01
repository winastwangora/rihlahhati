import { test, expect } from './fixtures.mjs';

test('30-day program: start, done, skip, adjust, pause/resume, stop; Home reminder', async ({ page }) => {
  await page.goto('./#/program');
  await expect(page.getByText('Tanpa skor, tanpa peringkat')).toBeVisible();
  await page.locator('#program-start').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Hari ini: hari ke-1' })).toBeVisible();

  await page.locator('#day-1-done').click();
  await expect(page.locator('#program-summary')).toHaveText('1 selesai · 0 dilewati · 29 belum ditandai');
  await page.locator('#day-1-clear').click();
  await expect(page.locator('#program-summary')).toHaveText('0 selesai · 0 dilewati · 30 belum ditandai');

  await page.locator('summary', { hasText: 'Minggu 2: Perbaikan diri' }).click();
  await page.locator('#day-8-skip').click();
  await expect(page.locator('#program-summary')).toContainText('1 dilewati');

  await page.locator('#day-1-edit').click();
  await page.getByRole('dialog').getByRole('textbox').fill('Membaca satu ayat bersama keluarga');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('#day-1')).toContainText('Membaca satu ayat bersama keluarga');

  await page.goto('./#/');
  await expect(page.getByText('Program 30 hari · hari ke-1')).toBeVisible();
  await expect(page.getByText('Membaca satu ayat bersama keluarga')).toBeVisible();

  await page.goto('./#/program');
  await page.locator('#program-pause').click();
  await expect(page.getByText('Program dijeda.').first()).toBeVisible();
  await expect(page.locator('#day-1-done')).toHaveCount(0);
  await page.locator('#program-resume').click();
  await page.locator('#program-stop').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hentikan' }).click();
  await expect(page.locator('#program-start')).toHaveText('Mulai ulang program');
});

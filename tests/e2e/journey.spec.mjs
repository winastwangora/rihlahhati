import { test as base, expect } from '@playwright/test';
import { test } from './fixtures.mjs';

base('first launch shows onboarding; skip goes home and is remembered', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Rihlah Hati' })).toBeVisible();
  await expect(page.getByText('Batasan')).toBeVisible();
  await page.locator('#onboarding-skip').click();
  await expect(page.getByRole('heading', { level: 1, name: /Assalamu/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: /Assalamu/ })).toBeVisible();
});

base('onboarding: enable Senior Mode, then set up a journey', async ({ page }) => {
  await page.goto('./');
  await page.locator('#ob-senior').check();
  await expect(page.locator('html')).toHaveAttribute('data-senior', 'true');
  await page.locator('#ob-journey').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Perjalanan baru' })).toBeVisible();
});

base('deep link on first launch is not hijacked by onboarding', async ({ page }) => {
  await page.goto('./#/belajar');
  await expect(page.getByRole('heading', { level: 1, name: 'Umrah Academy' })).toBeVisible();
});

test('create, validate, edit phase, persist and delete a journey', async ({ page }) => {
  await page.goto('./#/perjalanan/baru');
  await page.getByLabel('Nama panggilan atau nama perjalanan').fill('Umrah Keluarga');
  await page.getByLabel('Berangkat').fill('2027-01-10');
  await page.getByLabel('Pulang').fill('2027-01-01');
  await page.locator('#journey-save').click();
  await expect(page.getByText('Tanggal pulang tidak boleh sebelum tanggal berangkat.')).toBeVisible();
  await expect(page.getByLabel('Pulang')).toBeFocused();
  await page.getByLabel('Pulang').fill('2027-01-20');
  await page.locator('#journey-save').click();

  await expect(page.getByRole('heading', { level: 2, name: 'Umrah Keluarga' })).toBeVisible();
  // countdown digits stay on one line (regression: "39" wrapped into "3 / 9")
  await page.setViewportSize({ width: 320, height: 700 });
  const num = page.locator('.countdown__num');
  if (await num.count()) {
    const box = await num.boundingBox();
    const lh = await num.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(box.height).toBeLessThan(lh * 1.6);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByLabel('Tahap perjalanan').selectOption('makkah');
  await expect(page.locator('#home-phase-status')).toHaveText('Tersimpan.');
  await page.reload();
  await expect(page.getByLabel('Tahap perjalanan')).toHaveValue('makkah');

  await page.goto('./#/perjalanan');
  await page.getByRole('link', { name: /Umrah Keluarga/ }).click();
  await page.locator('#journey-delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.getByText('Belum ada perjalanan.')).toBeVisible();
});

import { expect } from '@playwright/test';

export async function waitForReady(page) {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(page.getByRole('heading', { name: /Siap offline/ })).toBeVisible({ timeout: 15000 });
}

export async function startSession(page) {
  await page.goto('./#/ibadah');
  await page.locator('#start-session').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mode Ibadah' })).toBeVisible();
  return new URL(page.url()).hash.split('/').pop();
}

export async function goToStep(page, title) {
  await page.getByRole('navigation', { name: 'Tahapan umrah' }).getByRole('button', { name: new RegExp(`^${title}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pindah', exact: true }).click();
  await expect(page.locator('.ritual-step h2')).toHaveText(title);
}

/** Tap respecting the 300 ms double-tap guard. */
export async function tap(page, selector, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.locator(selector).click();
    await page.waitForTimeout(330);
  }
}

export const count = (page, kind) => page.locator(`#${kind}-value`).getAttribute('data-count');

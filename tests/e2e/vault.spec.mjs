import { test, expect } from './fixtures.mjs';

const rawJournals = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('rihlah-hati');
  r.onsuccess = () => { const q = r.result.transaction('journals').objectStore('journals').getAll(); q.onsuccess = () => res(JSON.stringify(q.result)); };
}));

test('vault: enable, ciphertext at rest, locked after reload, unlock, lock, disable', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan', { exact: true }).fill('RAHASIA-BRANKAS');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');

  await page.goto('./#/jurnal');
  await expect(page.locator('#journal-privacy')).toContainText('belum dienkripsi');
  await page.locator('#vault-link').click();
  await page.getByLabel('Kata sandi baru (min. 8 karakter)').fill('sandi uji 123');
  await page.getByLabel('Ulangi kata sandi').fill('sandi uji 123');
  await page.locator('#vault-enable-btn').click();
  await expect(page.locator('#vault-status')).toContainText('Centang pernyataan risiko');
  await page.locator('#vault-ack').check();
  await page.locator('#vault-enable-btn').click();
  await expect(page.locator('#vault-on')).toBeVisible({ timeout: 20000 });
  expect(await rawJournals(page)).not.toContain('RAHASIA-BRANKAS');

  await page.reload();
  await page.goto('./#/jurnal');
  await expect(page.getByRole('heading', { level: 1, name: 'Jurnal terkunci' })).toBeVisible();
  await page.getByLabel('Kata sandi brankas').fill('salah sandi');
  await page.locator('#vault-unlock-btn').click();
  await expect(page.locator('#vault-error')).toHaveText('Kata sandi salah.', { timeout: 20000 });
  await page.getByLabel('Kata sandi brankas').fill('sandi uji 123');
  await page.locator('#vault-unlock-btn').click();
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('RAHASIA-BRANKAS', { timeout: 20000 });
  await expect(page.locator('#journal-privacy')).toContainText('dienkripsi dengan kata sandi');

  // new entries are encrypted too
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan', { exact: true }).fill('KEDUA-TERENKRIPSI');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');
  expect(await rawJournals(page)).not.toContain('KEDUA-TERENKRIPSI');

  await page.goto('./#/jurnal');
  await page.locator('#vault-lock').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Jurnal terkunci' })).toBeVisible();

  // help card never needs or shows the journal
  await page.goto('./#/bantuan/kartu/tolong');
  await expect(page.locator('main')).not.toContainText('RAHASIA');

  await page.goto('./#/jurnal/brankas');
  await page.getByLabel('Kata sandi brankas').fill('sandi uji 123');
  await page.locator('#vault-unlock-btn').click();
  await page.locator('#vault-disable').click({ timeout: 20000 });
  await page.getByRole('dialog').getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('KEDUA-TERENKRIPSI', { timeout: 20000 });
  expect(await rawJournals(page)).toContain('RAHASIA-BRANKAS');
});

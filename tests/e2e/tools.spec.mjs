import { test, expect } from './fixtures.mjs';
import { readFile } from 'node:fs/promises';

test('search from header finds modules and duas offline-capable index; result opens target', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Cari' }).click();
  await expect(page.locator('#search-input')).toBeFocused();
  await page.locator('#search-input').fill("sa'i");
  const results = page.getByRole('list', { name: 'Hasil pencarian' });
  await expect(results).toContainText("M10 · Sa'i");
  await expect(results).toContainText("Sa'i: Ikhtiar dan Tawakal");
  await page.locator('#search-input').fill('talbiyah');
  await results.getByRole('link', { name: /Talbiyah/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Talbiyah' })).toBeVisible();
});

test('bookmarks list shows and removes items', async ({ page }) => {
  await page.goto('./#/doa/talbiyah');
  await page.locator('#bm-dua-talbiyah').click();
  await page.goto('./#/tanda');
  await expect(page.getByRole('list', { name: 'Daftar tanda' })).toContainText('Talbiyah');
  await page.getByRole('button', { name: 'Hapus tanda: Talbiyah' }).click();
  await expect(page.getByText('Belum ada yang ditandai.')).toBeVisible();
});

test('export: journal excluded by default, included only after explicit confirmation', async ({ page }) => {
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan').fill('isi pribadi');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');

  await page.goto('./#/cadangan');
  const [d1] = await Promise.all([page.waitForEvent('download'), page.locator('#export-btn').click()]);
  expect(d1.suggestedFilename()).toMatch(/^rihlah-hati-cadangan-\d{4}-\d{2}-\d{2}\.json$/);
  const b1 = JSON.parse(await readFile(await d1.path(), 'utf8'));
  expect(b1.data.journals).toBeUndefined();

  await page.locator('#export-journal').check();
  await page.locator('#export-btn').click();
  await expect(page.getByRole('dialog')).toContainText('tanpa enkripsi');
  const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('dialog').getByRole('button', { name: 'Ya, sertakan jurnal' }).click()]);
  const b2 = JSON.parse(await readFile(await d2.path(), 'utf8'));
  expect(b2.data.journals[0].body).toBe('isi pribadi');
});

test('T11/T19: corrupt file rejected; malicious text imported stays inert; replace downloads a safety backup first', async ({ page }) => {
  await page.goto('./#/cadangan');
  await page.locator('#import-file').setInputFiles({ name: 'rusak.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await expect(page.locator('#import-result').getByRole('alert')).toContainText('rusak');

  const evil = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>';
  const backup = {
    format: 'rihlah-hati-backup', schemaVersion: 1, appVersion: 't', exportedAt: '2026-11-30T00:00:00.000Z',
    data: { journals: [{ id: '11111111-1111-4111-8111-111111111111', category: 'refleksi', title: evil, body: evil, promptId: null, journeyId: null, createdAt: '2026-11-30T00:00:00.000Z', updatedAt: '2026-11-30T00:00:00.000Z' }] },
  };
  await page.locator('#import-file').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('#import-preview')).toContainText('Jurnal: 1');
  await page.getByLabel('Ganti (data saat ini diganti isi cadangan)').check();
  await page.locator('#import-apply').click();
  const [safety] = await Promise.all([page.waitForEvent('download'), page.getByRole('dialog').getByRole('button', { name: 'Unduh cadangan lalu ganti' }).click()]);
  expect(safety.suggestedFilename()).toMatch(/^sebelum-pulih-/);
  await expect(page.locator('#import-result')).toContainText('Pemulihan selesai');

  await page.goto('./#/jurnal');
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('<img src=x');
  await page.getByRole('list', { name: 'Daftar catatan' }).getByRole('link').click();
  await expect(page.locator('#journal-form')).toBeVisible();
  await expect(page.getByLabel('Catatan', { exact: true })).toHaveValue(evil);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(await page.locator('main img, main script').count()).toBe(0);
});

test('delete all data requires confirmation and returns to onboarding', async ({ page }) => {
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan').fill('akan dihapus');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');
  await page.goto('./#/cadangan');
  await page.locator('#wipe-all').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  await page.goto('./#/jurnal');
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('akan dihapus');
  await page.goto('./#/cadangan');
  await page.locator('#wipe-all').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus semua data' }).click();
  await page.waitForLoadState('load');
  await expect(page.getByRole('heading', { level: 1, name: 'Rihlah Hati' })).toBeVisible();
  await page.goto('./#/jurnal');
  await expect(page.getByText('Belum ada catatan.')).toBeVisible();
});

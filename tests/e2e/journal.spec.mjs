import { test, expect } from './fixtures.mjs';

test('T10: journal CRUD offline-capable, draft restored after reload, no outgoing requests', async ({ page }) => {
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173/') || r.method() !== 'GET') external.push(`${r.method()} ${r.url()}`); });

  await page.goto('./#/jurnal/baru?prompt=tawaf');
  await expect(page.locator('#journal-prompt')).toHaveText('Apa yang menjadi pusat perhatian hidup saya?');

  // empty save is rejected
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toHaveText('Catatan masih kosong.');

  await page.getByLabel('Catatan').fill('Draf pertama tentang tawaf');
  await expect(page.locator('#journal-save-state')).toContainText('Draf tersimpan otomatis');
  await page.reload();
  await expect(page.getByLabel('Catatan')).toHaveValue('Draf pertama tentang tawaf');
  await expect(page.locator('#journal-save-state')).toContainText('Draf dipulihkan');

  await page.getByLabel('Judul (opsional)').fill('Pusat perhatian');
  await page.locator('#journal-save').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pusat perhatian' })).toBeVisible();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');

  // edit
  await page.getByLabel('Catatan').fill('Versi yang diperbarui');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');
  await page.reload();
  await expect(page.getByLabel('Catatan')).toHaveValue('Versi yang diperbarui');

  // second entry + search/filter
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Kategori').selectOption('syukur');
  await page.getByLabel('Catatan').fill('Syukur atas kesehatan');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');
  await page.goto('./#/jurnal');
  await expect(page.getByRole('list', { name: 'Daftar catatan' }).getByRole('listitem')).toHaveCount(2);
  await page.locator('#j-search').fill('kesehatan');
  await expect(page.getByRole('list', { name: 'Daftar catatan' }).getByRole('listitem')).toHaveCount(1);
  await page.locator('#j-search').fill('');
  await page.getByLabel('Kategori').selectOption('refleksi');
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('Pusat perhatian');

  // delete one
  await page.getByRole('link', { name: /Pusat perhatian/ }).click();
  await page.locator('#journal-delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.getByRole('list', { name: 'Daftar catatan' }).getByRole('listitem')).toHaveCount(1);

  // delete all needs confirmation
  await page.locator('#journal-delete-all').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByRole('list', { name: 'Daftar catatan' }).getByRole('listitem')).toHaveCount(1);
  await page.locator('#journal-delete-all').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus semua' }).click();
  await expect(page.getByText('Belum ada catatan.')).toBeVisible();

  expect(external).toEqual([]);
});

test('journal works in airplane mode', async ({ browser }) => {
  const { newCtx } = await import('./fixtures.mjs');
  const { waitForReady } = await import('./helpers.mjs');
  const ctx = await newCtx(browser);
  const page = await ctx.newPage();
  await waitForReady(page);
  await ctx.setOffline(true);
  await page.goto('./#/jurnal/baru');
  await page.getByLabel('Catatan').fill('Ditulis tanpa internet');
  await page.locator('#journal-save').click();
  await expect(page.locator('#journal-save-state')).toContainText('Tersimpan');
  await page.goto('./#/jurnal');
  await expect(page.getByRole('list', { name: 'Daftar catatan' })).toContainText('Ditulis tanpa internet');
  await ctx.close();
});

test('ritual reflection links to a prefilled journal prompt', async ({ page }) => {
  const { startSession, goToStep } = await import('./helpers.mjs');
  await startSession(page);
  await goToStep(page, "Sa'i");
  await page.getByText('Sesudahnya: refleksi (opsional)').click();
  await page.getByRole('link', { name: 'Tulis di jurnal' }).click();
  await expect(page.locator('#journal-prompt')).toHaveText('Sudahkah saya berusaha dengan sungguh-sungguh?');
});

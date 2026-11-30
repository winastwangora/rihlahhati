import { test, expect } from './fixtures.mjs';

async function createJourney(page, name = 'Uji') {
  await page.goto('./#/perjalanan/baru');
  await page.getByLabel('Nama panggilan atau nama perjalanan').fill(name);
  await page.locator('#journey-save').click();
  await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
}

test('checklist needs a journey first', async ({ page }) => {
  await page.goto('./#/persiapan');
  await expect(page.getByText('Buat perjalanan terlebih dahulu.')).toBeVisible();
});

test('checklist: seeded, toggle, add, edit, delete, reset; persists after reload', async ({ page }) => {
  await createJourney(page);
  await page.goto('./#/persiapan');
  const summary = page.locator('#checklist-summary');
  await expect(summary).toContainText('0 dari 19');

  await page.getByLabel('Botol minum', { exact: true }).check();
  await expect(summary).toContainText('1 dari 19');

  await page.locator('#checklist-add').getByLabel('Isi item').fill('Payung lipat');
  await page.locator('#checklist-add').getByRole('button', { name: 'Tambah' }).click();
  await expect(summary).toContainText('1 dari 20');

  await page.getByRole('button', { name: 'Ubah: Payung lipat' }).click();
  await page.getByRole('dialog').getByLabel('Isi item').fill('Payung lipat kecil');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByLabel('Payung lipat kecil', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ubah: Payung lipat kecil' })).toBeFocused();

  await page.getByRole('button', { name: 'Hapus: Payung lipat kecil' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(summary).toContainText('1 dari 19');

  await page.reload();
  await expect(page.getByLabel('Botol minum', { exact: true })).toBeChecked();

  await page.locator('#checklist-reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByLabel('Botol minum', { exact: true })).toBeChecked();
  await page.locator('#checklist-reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByLabel('Botol minum', { exact: true })).not.toBeChecked();
  await expect(page.getByText('bukan ukuran kesiapan spiritual')).toBeVisible();
});

test('agenda: validation, chronological order, zone label, edit and delete', async ({ page }) => {
  await createJourney(page);
  await page.goto('./#/agenda/baru');
  await page.locator('#agenda-save').click();
  await expect(page.getByText('Judul agenda wajib diisi.')).toBeVisible();

  const add = async (title, date, time) => {
    await page.goto('./#/agenda/baru');
    await page.getByLabel('Judul').fill(title);
    await page.getByLabel('Tanggal').fill(date);
    if (time) await page.getByLabel('Jam (opsional)').fill(time);
    await page.locator('#agenda-save').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Agenda', exact: true })).toBeVisible();
  };
  await add('Ziarah Quba', '2027-01-12', '07:00');
  await add('Tiba di Madinah', '2027-01-11', '15:30');
  await add('Kajian manasik', '2027-01-11', '09:00');

  const titles = await page.locator('.list-item__title').allTextContents();
  expect(titles).toEqual(['Kajian manasik', 'Tiba di Madinah', 'Ziarah Quba']);
  await expect(page.getByRole('link', { name: /Kajian manasik/ })).toContainText('09:00 · Waktu Saudi (UTC+3)');

  await page.getByRole('link', { name: /Ziarah Quba/ }).click();
  await page.getByLabel('Zona waktu').selectOption('Asia/Jakarta');
  await page.locator('#agenda-save').click();
  await expect(page.getByRole('link', { name: /Ziarah Quba/ })).toContainText('WIB (UTC+7)');

  await page.getByRole('link', { name: /Ziarah Quba/ }).click();
  await page.locator('#agenda-delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.locator('.list-item__title')).toHaveCount(2);
});

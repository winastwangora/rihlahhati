import { test, expect } from './fixtures.mjs';

test('lesson reader: labels, references, quiz feedback, explicit completion, progress persists', async ({ page }) => {
  await page.goto('./#/belajar/m10');
  await page.getByRole('link', { name: /Sa'i: Ikhtiar dan Tawakal/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: "Sa'i: Ikhtiar dan Tawakal" })).toBeVisible();
  for (const label of ['TUJUAN', 'PRAKTIS', 'DALIL', 'REFLEKSI']) await expect(page.locator('.label-tag', { hasText: label }).first()).toBeVisible();

  // quiz feedback explains the answer
  const q1 = page.locator('.quiz__q[data-q="q1"]');
  await q1.getByLabel('Safa', { exact: true }).check();
  await page.locator('#quiz-check').click();
  await expect(page.locator('#fb-q1')).toContainText('Belum tepat.');
  await expect(page.locator('#fb-q2')).toHaveText('Belum dijawab.');
  await q1.getByLabel('Marwah', { exact: true }).check();
  await page.locator('#quiz-check').click();
  await expect(page.locator('#fb-q1')).toContainText('Tepat.');
  await expect(page.locator('#quiz-result')).toHaveText('1 dari 3 jawaban tepat.');

  // verse shown with full Uthmani Arabic (lang/dir) and the official Kemenag translation
  const dalil = page.locator('.lesson-section').filter({ hasText: 'Terjemahan Kemenag' }).first();
  await expect(dalil.locator('[lang="ar"]')).toHaveAttribute('dir', 'rtl');
  await expect(dalil).toContainText('Sesungguhnya Safa dan Marwah merupakan sebagian syiar');
  // radio buttons keep their size when an option label wraps (phone width)
  await page.setViewportSize({ width: 360, height: 740 });
  const sizes = await page.locator('#quiz input[type="radio"]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(new Set(sizes).size).toBe(1);
  await page.setViewportSize({ width: 1280, height: 720 });
  // illustration with alt text
  await expect(page.locator('.lesson-figure img')).toHaveAttribute('alt', /Safa/);

  // explicit completion
  await page.locator('#lesson-complete').click();
  await expect(page.locator('#lesson-complete')).toHaveText('Batalkan tanda selesai');
  await page.goto('./#/belajar');
  await expect(page.getByRole('link', { name: /M10 · Sa'i/ })).toContainText('1/1 pelajaran selesai');
  await page.getByRole('button', { name: 'Selesai', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Daftar modul' }).getByRole('listitem')).toHaveCount(1);

  // reference opens the sources page at that entry
  await page.goto('./#/belajar/m10/lesson-m10-01');
  await page.locator('.lesson-section').getByRole('link', { name: /Al-Baqarah: 158/ }).first().click();
  await expect(page.locator('#ref-quran-2-158')).toBeFocused();
});

test('catalog search filters modules; Home offers continue learning', async ({ page }) => {
  await page.goto('./#/belajar');
  await page.getByLabel('Cari modul').fill('madinah');
  await expect(page.getByRole('list', { name: 'Daftar modul' }).getByRole('listitem')).toHaveCount(1);
  await page.goto('./#/belajar/m10/lesson-m10-01');
  await expect(page.getByRole('heading', { level: 1, name: "Sa'i: Ikhtiar dan Tawakal" })).toBeVisible();
  await page.goto('./#/');
  await page.locator('#continue-learning').click();
  await expect(page.getByRole('heading', { level: 1, name: "Sa'i: Ikhtiar dan Tawakal" })).toBeVisible();
});

test('bookmark toggles and persists', async ({ page }) => {
  await page.goto('./#/belajar/m10/lesson-m10-01');
  const bm = page.locator('#bm-lesson-lesson-m10-01');
  await expect(bm).toHaveAttribute('aria-pressed', 'false');
  await bm.click();
  await expect(bm).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#bm-lesson-lesson-m10-01')).toHaveAttribute('aria-pressed', 'true');
});

test('hakikat path is labelled as reflection and links to journal', async ({ page }) => {
  await page.goto('./#/belajar/hakikat');
  await expect(page.getByText('bukan makna syar\'i yang mutlak')).toBeVisible();
  await expect(page.locator('#hakikat-tawaf')).toContainText('Apa yang menjadi pusat perhatian hidup saya?');
  await expect(page.locator('#hakikat-tawaf').getByRole('link', { name: 'Tulis refleksi' })).toHaveAttribute('href', '#/jurnal/baru?prompt=tawaf');
});

test('unknown lesson id is a not-found page, not a crash', async ({ page }) => {
  await page.goto('./#/belajar/m10/..%2F..%2Fsw');
  await expect(page.getByRole('heading', { level: 1, name: 'Halaman tidak ditemukan' })).toBeVisible();
});

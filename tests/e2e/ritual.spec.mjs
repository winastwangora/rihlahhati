import { test, expect, newCtx } from './fixtures.mjs';
import { waitForReady, startSession, goToStep, tap, count } from './helpers.mjs';

test('T04/T06: tawaf counter — 7/7 cap, undo, cancelled and confirmed reset', async ({ page }) => {
  await startSession(page);
  await goToStep(page, 'Tawaf');
  await tap(page, '#tawaf-inc', 7);
  expect(await count(page, 'tawaf')).toBe('7');
  await expect(page.locator('#tawaf-inc')).toBeDisabled();
  await expect(page.locator('#tawaf-value')).toContainText('7 dari 7 putaran tawaf selesai');
  await expect(page.locator('#save-status')).toHaveText('Tersimpan.');

  // Steps never move automatically
  await expect(page.locator('.ritual-step h2')).toHaveText('Tawaf');

  await page.locator('#tawaf-undo').click();
  expect(await count(page, 'tawaf')).toBe('6');

  await page.locator('#tawaf-reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  expect(await count(page, 'tawaf')).toBe('6');
  await expect(page.locator('#tawaf-reset')).toBeFocused(); // focus restored after dialog

  await page.locator('#tawaf-reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset ke 0' }).click();
  await expect(page.locator('#tawaf-value')).toHaveAttribute('data-count', '0');
});

test('accidental double tap counts once', async ({ page }) => {
  await startSession(page);
  await goToStep(page, 'Tawaf');
  await page.locator('#tawaf-inc').dblclick();
  await page.waitForTimeout(400);
  expect(await count(page, 'tawaf')).toBe('1');
});

test('T05: sa\'i direction for every trip, ends at Marwah', async ({ page }) => {
  await startSession(page);
  await goToStep(page, "Sa'i");
  const dir = page.locator('#sai-direction');
  const expected = ['Safa → Marwah', 'Marwah → Safa', 'Safa → Marwah', 'Marwah → Safa', 'Safa → Marwah', 'Marwah → Safa', 'Safa → Marwah'];
  for (let i = 0; i < 7; i++) {
    await expect(dir).toContainText(`Perjalanan ke-${i + 1}: ${expected[i]}`);
    await tap(page, '#sai-inc');
  }
  await expect(dir).toContainText('Berakhir di Marwah');
  await expect(dir).toContainText('Posisi sekarang: Marwah');
  await expect(page.locator('#sai-inc')).toBeDisabled();
});

test('T07: reload restores step and counters; Home offers resume', async ({ page }) => {
  await startSession(page);
  await goToStep(page, 'Tawaf');
  await tap(page, '#tawaf-inc', 3);
  await page.reload();
  await expect(page.locator('.ritual-step h2')).toHaveText('Tawaf');
  expect(await count(page, 'tawaf')).toBe('3');

  await page.goto('./#/');
  const resume = page.getByRole('link', { name: 'Lanjutkan sesi' });
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.locator('.ritual-step h2')).toHaveText('Tawaf');
});

test('step change needs confirmation; cancel keeps step', async ({ page }) => {
  await startSession(page);
  await page.locator('#step-next').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();
  await expect(page.locator('.ritual-step h2')).toHaveText('Miqat & niat ihram');
  await page.locator('#step-next').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pindah', exact: true }).click();
  await expect(page.locator('.ritual-step h2')).toHaveText('Tawaf');
  await page.locator('#step-prev').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pindah', exact: true }).click();
  await expect(page.locator('.ritual-step h2')).toHaveText('Miqat & niat ihram');
});

test('pause locks counters; resume unlocks', async ({ page }) => {
  await startSession(page);
  await goToStep(page, 'Tawaf');
  await tap(page, '#tawaf-inc');
  await page.locator('#pause').click();
  await expect(page.locator('#tawaf-inc')).toBeDisabled();
  await page.locator('#resume').click();
  await expect(page.locator('#tawaf-inc')).toBeEnabled();
  expect(await count(page, 'tawaf')).toBe('1');
});

test('opening Doa and going back keeps the position', async ({ page }) => {
  await startSession(page);
  await goToStep(page, "Sa'i");
  await tap(page, '#sai-inc', 2);
  await page.locator('.tools').getByRole('link', { name: 'Doa' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Doa & Zikir' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.ritual-step h2')).toHaveText("Sa'i");
  expect(await count(page, 'sai')).toBe('2');
});

test('T08: two tabs on one session never lose an update', async ({ context }) => {
  const a = await context.newPage();
  const id = await startSession(a);
  await goToStep(a, 'Tawaf');
  const b = await context.newPage();
  await b.goto(`./#/ibadah/sesi/${id}`);
  await expect(b.locator('.ritual-step h2')).toHaveText('Tawaf');

  await tap(a, '#tawaf-inc');          // A: 1
  await tap(b, '#tawaf-inc');          // B: either refreshed to 1 then 2, or conflict
  await tap(a, '#tawaf-inc');

  // Reload both from storage: what is stored must equal the number of accepted taps
  const stored = await a.evaluate((sid) => new Promise((res) => {
    const r = indexedDB.open('rihlah-hati');
    r.onsuccess = () => {
      const tx = r.result.transaction(['ritualSessions', 'ritualEvents'], 'readonly');
      const s = tx.objectStore('ritualSessions').get(sid);
      const e = tx.objectStore('ritualEvents').index('sessionId').getAll(sid);
      tx.oncomplete = () => res({ count: s.result.tawafCount, incs: e.result.filter((x) => x.action === 'counter/inc').length });
    };
  }), id);
  expect(stored.count).toBe(stored.incs); // every accepted +1 is in the count, none silently lost
  await a.reload();
  await b.reload();
  expect(await count(a, 'tawaf')).toBe(String(stored.count));
  expect(await count(b, 'tawaf')).toBe(String(stored.count));
});

test('ritual mode works in airplane mode (cold start)', async ({ browser }) => {
  const context = await newCtx(browser);
  const page = await context.newPage();
  await waitForReady(page);
  await page.close();
  await context.setOffline(true);
  const p = await context.newPage();
  await startSession(p);
  await goToStep(p, 'Tawaf');
  await tap(p, '#tawaf-inc', 2);
  await p.reload();
  expect(await count(p, 'tawaf')).toBe('2');
  await context.close();
});

test('new session pauses the active one (sessions never overwrite each other)', async ({ page }) => {
  const first = await startSession(page);
  await goToStep(page, 'Tawaf');
  await tap(page, '#tawaf-inc', 2);
  await page.goto('./#/ibadah');
  await page.locator('#start-session').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mulai sesi baru' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mode Ibadah' })).toBeVisible();
  await expect(page.locator('#tawaf-value')).toHaveCount(0); // new session starts at ihram (no counter)
  expect(new URL(page.url()).hash).not.toContain(first);
  await page.goto(`./#/ibadah/sesi/${first}`);
  await expect(page.getByText('Sesi dijeda.')).toBeVisible();
  expect(await count(page, 'tawaf')).toBe('2');
});

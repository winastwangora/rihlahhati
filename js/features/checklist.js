// Preparation checklist (FR-04). Per journey. Progress = administrative readiness only.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';

export const CATEGORIES = [
  ['dokumen', 'Dokumen'], ['kesehatan', 'Kesehatan'], ['fisik', 'Fisik'], ['perlengkapan', 'Perlengkapan'],
  ['keluarga', 'Keluarga'], ['spiritual', 'Spiritual'], ['digital', 'Kesiapan digital'],
];
const CAT_IDS = new Set(CATEGORIES.map(([k]) => k));
const cleanText = (t) => String(t ?? '').trim().slice(0, 200);

/** Seed from template once per journey (deleting all items later does not re-seed). */
export async function ensureChecklist(journeyId, template) {
  const db = await getDB();
  return withTx(db, ['checklistItems', 'settings'], 'readwrite', async (s) => {
    const key = `checklistSeeded:${journeyId}`;
    const items = await s.checklistItems.getAllByIndex('journeyId', journeyId);
    if (items.length || (await s.settings.get(key))) return sortItems(items);
    const now = nowISO();
    const seeded = [];
    let order = 0;
    for (const c of template.categories) {
      for (const it of c.items) {
        const rec = { id: uuid(), journeyId, category: c.id, text: it.text, done: false, templateId: it.id, order: order++, createdAt: now, updatedAt: now };
        await s.checklistItems.put(rec);
        seeded.push(rec);
      }
    }
    await s.settings.put({ key, value: true, updatedAt: now });
    return seeded;
  });
}

export function sortItems(items) {
  const catIndex = Object.fromEntries(CATEGORIES.map(([k], i) => [k, i]));
  return [...items].sort((a, b) => (catIndex[a.category] - catIndex[b.category]) || (a.order - b.order));
}

export async function listItems(journeyId) {
  const db = await getDB();
  return sortItems(await withTx(db, 'checklistItems', 'readonly', (s) => s.checklistItems.getAllByIndex('journeyId', journeyId)));
}

export async function addItem(journeyId, category, text) {
  const t = cleanText(text);
  if (!t) throw Object.assign(new Error('Isi item tidak boleh kosong.'), { code: 'invalid' });
  if (!CAT_IDS.has(category)) throw Object.assign(new Error('Kategori tidak dikenal.'), { code: 'invalid' });
  const db = await getDB();
  const now = nowISO();
  const rec = { id: uuid(), journeyId, category, text: t, done: false, order: Date.now(), createdAt: now, updatedAt: now };
  await withTx(db, 'checklistItems', 'readwrite', (s) => s.checklistItems.put(rec));
  return rec;
}

async function patch(id, fn) {
  const db = await getDB();
  return withTx(db, 'checklistItems', 'readwrite', async (s) => {
    const cur = await s.checklistItems.get(id);
    if (!cur) throw Object.assign(new Error('Item tidak ditemukan.'), { code: 'not_found' });
    const next = { ...cur, ...fn(cur), updatedAt: nowISO() };
    await s.checklistItems.put(next);
    return next;
  });
}

export const toggleItem = (id) => patch(id, (c) => ({ done: !c.done }));
export function renameItem(id, text) {
  const t = cleanText(text);
  if (!t) return Promise.reject(Object.assign(new Error('Isi item tidak boleh kosong.'), { code: 'invalid' }));
  return patch(id, () => ({ text: t }));
}

export async function deleteItem(id) {
  const db = await getDB();
  await withTx(db, 'checklistItems', 'readwrite', (s) => s.checklistItems.delete(id));
}

/** Unchecks everything for this journey (items are kept). */
export async function resetChecklist(journeyId) {
  const db = await getDB();
  await withTx(db, 'checklistItems', 'readwrite', async (s) => {
    const now = nowISO();
    for (const it of await s.checklistItems.getAllByIndex('journeyId', journeyId)) {
      if (it.done) await s.checklistItems.put({ ...it, done: false, updatedAt: now });
    }
  });
}

export function summary(items) {
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, percent: items.length ? Math.round((done / items.length) * 100) : 0 };
}

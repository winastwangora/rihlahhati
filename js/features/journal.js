// Muhasabah journal (FR-08). Local only; never transmitted; NOT encrypted.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';

export const CATEGORIES = [['refleksi', 'Refleksi'], ['syukur', 'Syukur'], ['doa', 'Doa pribadi'], ['komitmen', 'Komitmen']];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
const MAX_BODY = 20000;

export function normalizeEntry(input) {
  const body = String(input.body ?? '').slice(0, MAX_BODY);
  const errors = {};
  if (!body.trim()) errors.body = 'Catatan masih kosong.';
  return {
    value: {
      category: CATEGORY_LABEL[input.category] ? input.category : 'refleksi',
      title: String(input.title ?? '').trim().slice(0, 120),
      body,
      promptId: typeof input.promptId === 'string' && /^[a-z0-9-]{1,64}$/.test(input.promptId) ? input.promptId : null,
    },
    errors,
  };
}

export async function listEntries() {
  const db = await getDB();
  const all = await withTx(db, 'journals', 'readonly', (s) => s.journals.getAll());
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getEntry(id) {
  const db = await getDB();
  return withTx(db, 'journals', 'readonly', (s) => s.journals.get(id));
}

/** Save entry and clear its draft in ONE transaction. */
export async function saveEntry(input, { id = null, journeyId = null, draftKey } = {}) {
  const { value, errors } = normalizeEntry(input);
  if (Object.keys(errors).length) throw Object.assign(new Error(errors.body), { code: 'invalid', errors });
  const db = await getDB();
  return withTx(db, ['journals', 'settings'], 'readwrite', async (s) => {
    const now = nowISO();
    const existing = id ? await s.journals.get(id) : null;
    const rec = { ...value, id: existing?.id || uuid(), journeyId: existing ? existing.journeyId : journeyId, createdAt: existing?.createdAt || now, updatedAt: now };
    await s.journals.put(rec);
    if (draftKey) await s.settings.delete(draftKey);
    return rec;
  });
}

export async function deleteEntry(id) {
  const db = await getDB();
  await withTx(db, ['journals', 'settings'], 'readwrite', async (s) => {
    await s.journals.delete(id);
    await s.settings.delete(draftKeyFor(id));
  });
}

export async function deleteAllEntries() {
  const db = await getDB();
  await withTx(db, ['journals', 'settings'], 'readwrite', async (s) => {
    await s.journals.clear();
    for (const row of await s.settings.getAll()) if (row.key.startsWith('journalDraft:')) await s.settings.delete(row.key);
  });
}

/* ---- drafts (autosave) ---- */
export const draftKeyFor = (id) => `journalDraft:${id || 'new'}`;

export async function saveDraft(key, draft) {
  const db = await getDB();
  await withTx(db, 'settings', 'readwrite', (s) => s.settings.put({ key, value: { ...draft, savedAt: nowISO() }, updatedAt: nowISO() }));
}

export async function loadDraft(key) {
  const db = await getDB();
  return (await withTx(db, 'settings', 'readonly', (s) => s.settings.get(key)))?.value || null;
}

export async function discardDraft(key) {
  const db = await getDB();
  await withTx(db, 'settings', 'readwrite', (s) => s.settings.delete(key));
}

/** Local search + filters. Pure. dates are 'YYYY-MM-DD' (inclusive, local). */
export function filterEntries(entries, { text = '', category = 'all', journeyId = 'all', from = '', to = '' } = {}) {
  const t = text.trim().toLowerCase();
  return entries.filter((e) => {
    if (category !== 'all' && e.category !== category) return false;
    if (journeyId !== 'all' && (e.journeyId || 'none') !== journeyId) return false;
    const day = localDay(e.createdAt);
    if (from && day < from) return false;
    if (to && day > to) return false;
    if (t && !`${e.title} ${e.body}`.toLowerCase().includes(t)) return false;
    return true;
  });
}

export function localDay(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

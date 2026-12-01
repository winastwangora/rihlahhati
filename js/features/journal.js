// Muhasabah journal (FR-08). Local only; never transmitted.
// Plain text by default. With the optional vault (P2) title + body are stored as
// AES-GCM ciphertext; category and dates stay in plain text for listing/filtering.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';
import { encryptJSON, decryptJSON } from './vault.js';
import { getVaultMeta, requireKey, setSessionKey } from './vault-session.js';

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

/** Decrypt a stored record if needed. Throws VaultLockedError when locked. */
async function reveal(rec) {
  if (!rec?.encrypted) return rec;
  const key = requireKey();
  try {
    const { title, body } = await decryptJSON(key, rec.encrypted);
    const { encrypted, ...rest } = rec;
    return { ...rest, title, body };
  } catch {
    return { ...rec, title: '', body: '', decryptError: true };
  }
}

async function conceal(rec) {
  if (!(await getVaultMeta())) return rec;
  const key = requireKey();
  const { title, body, ...rest } = rec;
  return { ...rest, encrypted: await encryptJSON(key, { title, body }) };
}

export async function listEntries() {
  const db = await getDB();
  const all = await withTx(db, 'journals', 'readonly', (s) => s.journals.getAll());
  const shown = await Promise.all(all.map(reveal));
  return shown.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getEntry(id) {
  const db = await getDB();
  return reveal(await withTx(db, 'journals', 'readonly', (s) => s.journals.get(id)));
}

/** Save entry and clear its draft in ONE transaction. */
export async function saveEntry(input, { id = null, journeyId = null, draftKey } = {}) {
  const { value, errors } = normalizeEntry(input);
  if (Object.keys(errors).length) throw Object.assign(new Error(errors.body), { code: 'invalid', errors });
  const db = await getDB();
  const existing = id ? await withTx(db, 'journals', 'readonly', (s) => s.journals.get(id)) : null;
  const now = nowISO();
  const plain = { ...value, id: existing?.id || uuid(), journeyId: existing ? existing.journeyId : journeyId, createdAt: existing?.createdAt || now, updatedAt: now };
  const stored = await conceal(plain); // crypto happens BEFORE the transaction (IDB tx can't span awaits)
  await withTx(db, ['journals', 'settings'], 'readwrite', async (s) => {
    await s.journals.put(stored);
    if (draftKey) await s.settings.delete(draftKey);
  });
  return plain;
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
  let value = { ...draft, savedAt: nowISO() };
  if (await getVaultMeta()) value = { encrypted: await encryptJSON(requireKey(), value), savedAt: value.savedAt };
  await withTx(db, 'settings', 'readwrite', (s) => s.settings.put({ key, value, updatedAt: nowISO() }));
}

export async function loadDraft(key) {
  const db = await getDB();
  const v = (await withTx(db, 'settings', 'readonly', (s) => s.settings.get(key)))?.value || null;
  if (!v?.encrypted) return v;
  try { return await decryptJSON(requireKey(), v.encrypted); } catch (e) { if (e.code === 'locked') throw e; return null; }
}

/* ---- vault enable / disable / change passphrase (all-or-nothing writes) ---- */
async function rewriteAll(transform, settingsOp) {
  const db = await getDB();
  const [journals, settings] = await withTx(db, ['journals', 'settings'], 'readonly', async (s) => [await s.journals.getAll(), await s.settings.getAll()]);
  const drafts = settings.filter((r) => r.key.startsWith('journalDraft:'));
  const outJ = [];
  for (const j of journals) outJ.push(await transform.entry(j));
  const outD = [];
  for (const d of drafts) outD.push({ ...d, value: await transform.draft(d.value) });
  await withTx(db, ['journals', 'settings'], 'readwrite', async (s) => {
    for (const j of outJ) await s.journals.put(j);
    for (const d of outD) await s.settings.put(d);
    await settingsOp(s);
  });
}

const plainOf = async (key, rec) => {
  if (!rec.encrypted) return rec;
  const { title, body } = await decryptJSON(key, rec.encrypted);
  const { encrypted, ...rest } = rec;
  return { ...rest, title, body };
};
const cipherOf = async (key, rec) => {
  const { title, body, encrypted, ...rest } = rec;
  return { ...rest, encrypted: await encryptJSON(key, { title: title ?? '', body: body ?? '' }) };
};
const draftPlain = async (key, v) => (v?.encrypted ? decryptJSON(key, v.encrypted) : v);
const draftCipher = async (key, v) => ({ encrypted: await encryptJSON(key, v), savedAt: v?.savedAt });

/** Encrypt every entry and draft with a new key, then store vault meta — atomically. */
export async function enableVault({ key, meta }) {
  if (await getVaultMeta()) throw new Error('Brankas sudah aktif.');
  await rewriteAll(
    { entry: (j) => cipherOf(key, j), draft: (v) => draftCipher(key, v) },
    (s) => s.settings.put({ key: 'vault', value: meta, updatedAt: nowISO() }),
  );
  setSessionKey(key);
}

/** Decrypt everything back to plain text and remove the vault (requires unlocked). */
export async function disableVault() {
  const key = requireKey();
  await rewriteAll(
    { entry: (j) => plainOf(key, j), draft: (v) => draftPlain(key, v) },
    (s) => s.settings.delete('vault'),
  );
}

/** Re-encrypt with a new passphrase-derived key (requires unlocked). */
export async function changeVaultKey({ key: newKey, meta }) {
  const old = requireKey();
  await rewriteAll(
    { entry: async (j) => cipherOf(newKey, await plainOf(old, j)), draft: async (v) => draftCipher(newKey, await draftPlain(old, v)) },
    (s) => s.settings.put({ key: 'vault', value: meta, updatedAt: nowISO() }),
  );
  setSessionKey(newKey);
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

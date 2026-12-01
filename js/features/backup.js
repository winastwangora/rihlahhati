// Backup export/import (FR-20). Data is JSON only — never HTML/JS — and is
// rendered with textContent everywhere. Import is validated strictly before any write.
import { getDB, withTx, nowISO } from '../core/db.js';
import { STEPS, SESSION_STATUSES } from './ritual-model.js';
import { TYPES as BOOKMARK_TYPES } from './bookmarks.js';

export const FORMAT = 'rihlah-hati-backup';
export const SCHEMA_VERSION = 1;
export const MAX_BYTES = 5 * 1024 * 1024;
export const STORES = ['settings', 'journeys', 'learningProgress', 'ritualSessions', 'ritualEvents', 'checklistItems', 'itinerary', 'journals', 'bookmarks', 'commitments'];
const KEY = {
  settings: (r) => r.key, learningProgress: (r) => [r.journeyId, r.lessonId], bookmarks: (r) => [r.type, r.contentId],
};
const keyOf = (store, r) => (KEY[store] ? KEY[store](r) : r.id);

/* ------------------------------------------------------------------ export */
export async function exportData({ includeJournal = false, appVersion = 'unknown' } = {}) {
  const db = await getDB();
  const data = await withTx(db, STORES, 'readonly', async (s) => {
    const out = {};
    for (const st of STORES) out[st] = await s[st].getAll();
    return out;
  });
  if (!includeJournal) {
    delete data.journals;
    data.settings = data.settings.filter((r) => !r.key.startsWith('journalDraft:'));
  }
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, appVersion, exportedAt: nowISO(), includes: { journals: includeJournal }, data };
}

export function backupFileName(date = new Date()) {
  const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return `rihlah-hati-cadangan-${d}.json`;
}

/* -------------------------------------------------------------- validation */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z?$/;
const isStr = (v, max = 50000) => typeof v === 'string' && v.length <= max;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const optStr = (v, max) => v === undefined || v === null || isStr(v, max);

function depthOk(v, depth = 0) {
  if (depth > 6) return false;
  if (Array.isArray(v)) return v.length <= 1000 && v.every((x) => depthOk(x, depth + 1));
  if (isObj(v)) return Object.keys(v).length <= 200 && Object.values(v).every((x) => depthOk(x, depth + 1));
  return v === null || ['string', 'number', 'boolean'].includes(typeof v) && (typeof v !== 'string' || v.length <= 50000);
}

const RULES = {
  settings: (r) => isStr(r.key, 200) && /^[A-Za-z0-9:_.-]+$/.test(r.key) && depthOk(r.value),
  journeys: (r) => UUID.test(r.id) && optStr(r.nickname, 60) && isStr(r.phase, 20) && isObj(r.dates) && isObj(r.hotel) && isObj(r.contact) && depthOk(r),
  learningProgress: (r) => isStr(r.journeyId, 64) && SAFE_ID.test(r.lessonId) && ['in_progress', 'completed'].includes(r.status) && depthOk(r),
  ritualSessions: (r) => UUID.test(r.id) && SESSION_STATUSES.includes(r.status) && STEPS.includes(r.activeStep)
    && isInt(r.tawafCount, 0, 7) && isInt(r.saiCount, 0, 7) && isInt(r.revision, 0, 1e7) && isObj(r.steps) && depthOk(r),
  ritualEvents: (r) => UUID.test(r.id) && UUID.test(r.sessionId) && isStr(r.action, 40) && depthOk(r),
  checklistItems: (r) => UUID.test(r.id) && isStr(r.journeyId, 64) && isStr(r.category, 30) && isStr(r.text, 200) && typeof r.done === 'boolean',
  itinerary: (r) => UUID.test(r.id) && isStr(r.journeyId, 64) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.localDateTime) && isStr(r.timeZone, 64) && isStr(r.title, 120) && depthOk(r),
  journals: (r) => UUID.test(r.id) && isStr(r.category, 20) && ISO.test(r.createdAt) && depthOk(r)
    && ((isStr(r.body, 20000) && optStr(r.title, 120) && r.encrypted === undefined)
      || (r.body === undefined && isObj(r.encrypted) && isStr(r.encrypted.iv, 64) && isStr(r.encrypted.ct, 60000))),
  bookmarks: (r) => Object.hasOwn(BOOKMARK_TYPES, r.type) && SAFE_ID.test(r.contentId) && isStr(r.title, 200) && isStr(r.href, 300) && /^#\/[A-Za-z0-9/_?=&%.-]*$/.test(r.href),
  commitments: (r) => UUID.test(r.id) && isStr(r.journeyId, 64) && depthOk(r),
};

/**
 * Strict structural validation. Pure. Returns { ok, errors, counts }.
 * Unknown stores, unknown format/version and malformed records are rejected.
 */
export function validateBackup(obj) {
  const errors = [];
  if (!isObj(obj) || obj.format !== FORMAT) return { ok: false, errors: ['Berkas bukan cadangan Rihlah Hati.'], counts: {} };
  if (obj.schemaVersion !== SCHEMA_VERSION) return { ok: false, errors: [`Versi cadangan ${obj.schemaVersion} tidak didukung.`], counts: {} };
  if (!isObj(obj.data)) return { ok: false, errors: ['Struktur data tidak valid.'], counts: {} };
  const counts = {};
  for (const [store, rows] of Object.entries(obj.data)) {
    if (!STORES.includes(store)) { errors.push(`Bagian tidak dikenal: ${store}`); continue; }
    if (!Array.isArray(rows) || rows.length > 20000) { errors.push(`${store}: harus berupa daftar (maks 20000).`); continue; }
    const bad = rows.findIndex((r) => !isObj(r) || !RULES[store](r));
    if (bad >= 0) errors.push(`${store}: data ke-${bad + 1} tidak valid.`);
    counts[store] = rows.length;
  }
  return { ok: errors.length === 0, errors, counts };
}

/** Parse a File/Blob text safely. */
export async function readBackupFile(file) {
  if (file.size > MAX_BYTES) return { ok: false, errors: [`Berkas terlalu besar (maks ${MAX_BYTES / 1024 / 1024} MB).`], counts: {} };
  if (file.type && !/json|text\/plain|octet-stream/.test(file.type)) return { ok: false, errors: ['Hanya berkas JSON yang diterima.'], counts: {} };
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { return { ok: false, errors: ['Berkas rusak atau bukan JSON.'], counts: {} }; }
  return { ...validateBackup(obj), backup: obj };
}

/**
 * Vault compatibility (P2). Returns an error message or null.
 * - merge is only allowed when both sides use the same vault (same salt) or neither has one.
 * - replace is always allowed (the backup's vault settings travel with its encrypted entries).
 */
export function vaultCompat(backup, localMeta, mode) {
  const settings = backup.data.settings || [];
  const theirMeta = settings.find((r) => r.key === 'vault')?.value || null;
  const hasCipher = (backup.data.journals || []).some((j) => j.encrypted);
  const hasPlain = (backup.data.journals || []).some((j) => !j.encrypted);
  if (hasCipher && !theirMeta) return 'Cadangan berisi jurnal terenkripsi tanpa data brankas. Berkas tidak lengkap.';
  if (mode === 'replace') {
    if (hasCipher && !backup.data.settings) return 'Cadangan terenkripsi harus menyertakan pengaturan.';
    return null;
  }
  if (localMeta && hasPlain) return 'Brankas jurnal aktif di perangkat ini. Gabungkan hanya cadangan dari brankas yang sama, atau pilih "Ganti".';
  if (hasCipher && (!localMeta || localMeta.salt !== theirMeta.salt)) return 'Jurnal di cadangan dienkripsi dengan brankas lain. Pilih "Ganti" untuk memulihkannya.';
  return null;
}

/* ------------------------------------------------------------------- apply */
/**
 * mode 'replace': clears the stores present in the backup, then writes them.
 * mode 'merge': adds missing records; replaces existing ones only when the
 * imported record has a newer updatedAt. One transaction: all or nothing.
 */
export async function applyBackup(backup, mode) {
  const v = validateBackup(backup);
  if (!v.ok) throw Object.assign(new Error(v.errors.join(' ')), { code: 'invalid' });
  if (!['merge', 'replace'].includes(mode)) throw new Error('Mode impor tidak dikenal.');
  const stores = Object.keys(backup.data);
  const db0 = await getDB();
  const localMeta = (await withTx(db0, 'settings', 'readonly', (s) => s.settings.get('vault')))?.value || null;
  const problem = vaultCompat(backup, localMeta, mode);
  if (problem) throw Object.assign(new Error(problem), { code: 'vault' });
  const db = await getDB();
  return withTx(db, stores, 'readwrite', async (s) => {
    const result = {};
    for (const st of stores) {
      let written = 0;
      if (mode === 'replace') await s[st].clear();
      for (const r of backup.data[st]) {
        if (mode === 'merge') {
          const cur = await s[st].get(keyOf(st, r));
          if (cur && !(r.updatedAt && cur.updatedAt && r.updatedAt > cur.updatedAt)) continue;
        }
        await s[st].put(r);
        written++;
      }
      result[st] = written;
    }
    return result;
  });
}

/** Delete every piece of user data (IndexedDB). Content packages stay cached. */
export async function wipeAllUserData() {
  const db = await getDB();
  await withTx(db, STORES, 'readwrite', async (s) => {
    for (const st of STORES) await s[st].clear();
  });
}

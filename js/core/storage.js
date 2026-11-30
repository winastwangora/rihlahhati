// Settings & preferences. IndexedDB is the source of truth; a localStorage mirror
// only exists to apply display prefs before first paint (avoid flash).
import { getDB, withTx, nowISO } from './db.js';

export const PREF_DEFAULTS = Object.freeze({
  theme: 'system',        // 'system' | 'light' | 'dark'
  contrast: 'normal',     // 'normal' | 'high'
  textScale: '1',         // '1' | '1.15' | '1.3' | '1.5'
  senior: false,
  reducedMotion: false,
  vibrate: false,         // optional haptic feedback on counter (FR-06)
  arabicScale: '1',       // Arabic text size (FR-07)
});

const ALLOWED = {
  theme: ['system', 'light', 'dark'],
  contrast: ['normal', 'high'],
  textScale: ['1', '1.15', '1.3', '1.5'],
  senior: [true, false],
  reducedMotion: [true, false],
  vibrate: [true, false],
  arabicScale: ['1', '1.25', '1.5', '2'],
};

const MIRROR_KEY = 'rh.prefs';

/** Drop unknown keys / invalid values. Pure; unit-tested. */
export function sanitizePrefs(input) {
  const out = { ...PREF_DEFAULTS };
  if (input && typeof input === 'object') {
    for (const k of Object.keys(PREF_DEFAULTS)) {
      if (ALLOWED[k].includes(input[k])) out[k] = input[k];
    }
  }
  return out;
}

export function applyPrefs(prefs, root = document.documentElement) {
  const p = sanitizePrefs(prefs);
  if (p.theme === 'system') root.removeAttribute('data-theme'); else root.dataset.theme = p.theme;
  root.dataset.contrast = p.contrast;
  root.dataset.textScale = p.textScale;
  root.dataset.senior = String(p.senior);
  root.dataset.reducedMotion = String(p.reducedMotion);
  root.dataset.arabicScale = p.arabicScale;
}

export function readMirror() {
  try { return sanitizePrefs(JSON.parse(localStorage.getItem(MIRROR_KEY) || 'null')); } catch { return { ...PREF_DEFAULTS }; }
}

function writeMirror(p) {
  try { localStorage.setItem(MIRROR_KEY, JSON.stringify(p)); } catch { /* storage blocked: IDB still authoritative */ }
}

export async function getSetting(key, fallback) {
  const db = await getDB();
  const row = await withTx(db, 'settings', 'readonly', (s) => s.settings.get(key));
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  const db = await getDB();
  await withTx(db, 'settings', 'readwrite', (s) => s.settings.put({ key, value, updatedAt: nowISO() }));
}

export async function loadPrefs() {
  const p = sanitizePrefs(await getSetting('prefs', PREF_DEFAULTS));
  writeMirror(p);
  return p;
}

export async function savePrefs(patch) {
  const current = await loadPrefs();
  const next = sanitizePrefs({ ...current, ...patch });
  await setSetting('prefs', next);
  writeMirror(next);
  applyPrefs(next);
  return next;
}

/** Storage info for the offline/settings screens. Persistence is never guaranteed. */
export async function storageInfo() {
  const sm = navigator.storage;
  const info = { persisted: null, usage: null, quota: null };
  try {
    if (sm?.persisted) info.persisted = await sm.persisted();
    if (sm?.estimate) Object.assign(info, await sm.estimate());
  } catch { /* unsupported */ }
  return info;
}

export async function requestPersistence() {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

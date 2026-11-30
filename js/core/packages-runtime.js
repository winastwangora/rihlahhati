// Browser wiring for the package manager (FR-09): IndexedDB records + Cache Storage.
import { getDB, withTx } from './db.js';
import { createPackageManager } from '../features/packages.js';

let manager = null;

const records = {
  async get(id) { const db = await getDB(); return withTx(db, 'packages', 'readonly', (s) => s.packages.get(id)); },
  async put(rec) { const db = await getDB(); await withTx(db, 'packages', 'readwrite', (s) => s.packages.put(rec)); },
  async delete(id) { const db = await getDB(); await withTx(db, 'packages', 'readwrite', (s) => s.packages.delete(id)); },
};

export function packageManager() {
  if (!manager) {
    manager = createPackageManager({
      caches: globalThis.caches,
      fetch: (...a) => globalThis.fetch(...a),
      subtle: globalThis.crypto.subtle,
      records,
      base: new URL('./', location.href).href,
    });
  }
  return manager;
}

export const getRecord = (id) => records.get(id);

export async function getAssetManifest() {
  try {
    const r = await fetch('./asset-manifest.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

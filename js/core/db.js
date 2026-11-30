// IndexedDB wrapper — PRD §7.4. No vendor dependency.
// Works in browsers and in Node tests via fake-indexeddb (uses globalThis.indexedDB).

export const DB_NAME = 'rihlah-hati';

export class StorageError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'StorageError';
    this.code = code; // 'quota' | 'blocked' | 'unavailable' | 'conflict' | 'unknown'
    this.cause = cause;
  }
}

/** Map a raw IDB/DOM error to a user-facing StorageError (Indonesian message). */
export function toStorageError(err) {
  if (err instanceof StorageError) return err;
  const name = err?.name || '';
  if (name === 'QuotaExceededError' || (err?.inner && err.inner.name === 'QuotaExceededError')) {
    return new StorageError('quota', 'Ruang penyimpanan perangkat penuh. Hapus paket opsional atau kosongkan ruang, lalu coba lagi. Data lama tidak dihapus.', err);
  }
  if (name === 'InvalidStateError' || name === 'UnknownError') {
    return new StorageError('unavailable', 'Penyimpanan lokal tidak tersedia (mungkin mode pribadi atau dibatasi browser).', err);
  }
  return new StorageError('unknown', 'Gagal menyimpan data lokal.', err);
}

/**
 * Ordered migrations. Index i upgrades schema from version i to i+1.
 * NEVER edit a shipped migration; append a new one.
 */
export const MIGRATIONS = [
  // v0 -> v1: initial schema (PRD §7.4)
  (db) => {
    db.createObjectStore('settings', { keyPath: 'key' });

    db.createObjectStore('journeys', { keyPath: 'id' });

    const lp = db.createObjectStore('learningProgress', { keyPath: ['journeyId', 'lessonId'] });
    lp.createIndex('journeyId', 'journeyId');

    const rs = db.createObjectStore('ritualSessions', { keyPath: 'id' });
    rs.createIndex('journeyId', 'journeyId');
    rs.createIndex('status', 'status');

    const re = db.createObjectStore('ritualEvents', { keyPath: 'id' });
    re.createIndex('sessionId', 'sessionId');

    const ci = db.createObjectStore('checklistItems', { keyPath: 'id' });
    ci.createIndex('journeyId', 'journeyId');

    const it = db.createObjectStore('itinerary', { keyPath: 'id' });
    it.createIndex('journeyId', 'journeyId');

    const jn = db.createObjectStore('journals', { keyPath: 'id' });
    jn.createIndex('journeyId', 'journeyId');
    jn.createIndex('createdAt', 'createdAt');

    db.createObjectStore('bookmarks', { keyPath: ['type', 'contentId'] });

    db.createObjectStore('packages', { keyPath: 'id' });

    const cm = db.createObjectStore('commitments', { keyPath: 'id' });
    cm.createIndex('journeyId', 'journeyId');
  },
];

export const DB_VERSION = MIGRATIONS.length;

function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/**
 * Open the database, running pending migrations inside the versionchange transaction
 * (atomic: if one throws, the whole upgrade aborts and the old version stays).
 */
export function openDB({ name = DB_NAME, migrations = MIGRATIONS, onVersionChange } = {}) {
  const idb = globalThis.indexedDB;
  if (!idb) return Promise.reject(new StorageError('unavailable', 'Browser tidak mendukung IndexedDB.'));
  return new Promise((resolve, reject) => {
    let r;
    try {
      r = idb.open(name, migrations.length);
    } catch (e) {
      reject(toStorageError(e));
      return;
    }
    r.onupgradeneeded = (ev) => {
      const db = r.result;
      const tx = r.transaction;
      try {
        for (let v = ev.oldVersion; v < migrations.length; v++) migrations[v](db, tx);
      } catch (e) {
        tx.abort();
        reject(toStorageError(e));
      }
    };
    r.onblocked = () => reject(new StorageError('blocked', 'Tutup tab Rihlah Hati lain lalu muat ulang untuk memperbarui penyimpanan.'));
    r.onerror = () => reject(toStorageError(r.error));
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => {
        db.close();
        onVersionChange?.();
      };
      resolve(db);
    };
  });
}

/**
 * Run fn inside one transaction. Resolves with fn's return value only after the
 * transaction COMMITS (oncomplete). Any throw/reject aborts the whole transaction.
 * fn receives an object of stores plus helpers that return promises.
 */
export function withTx(db, storeNames, mode, fn) {
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(names, mode);
    } catch (e) {
      reject(toStorageError(e));
      return;
    }
    let result;
    let failed = null;
    const stores = Object.fromEntries(names.map((n) => [n, wrapStore(tx.objectStore(n))]));
    tx.oncomplete = () => (failed ? reject(failed) : resolve(result));
    tx.onerror = (ev) => { ev.preventDefault?.(); failed = failed || toStorageError(tx.error || ev.target?.error); };
    tx.onabort = () => reject(failed || toStorageError(tx.error || new Error('Transaction aborted')));
    Promise.resolve()
      .then(() => fn(stores, tx))
      .then((v) => { result = v; })
      .catch((e) => {
        // Keep app-level errors (e.g. revision conflict) as-is; map storage errors.
        failed = IDB_ERROR_NAMES.has(e?.name) ? toStorageError(e) : e;
        try { tx.abort(); } catch { /* already finished */ }
      });
  });
}

const IDB_ERROR_NAMES = new Set([
  'QuotaExceededError', 'ConstraintError', 'InvalidStateError', 'TransactionInactiveError',
  'DataError', 'DataCloneError', 'AbortError', 'UnknownError', 'ReadOnlyError', 'NotFoundError',
]);

function wrapStore(store) {
  return {
    raw: store,
    get: (key) => req(store.get(key)),
    getAll: (query) => req(store.getAll(query)),
    getAllByIndex: (index, value) => req(store.index(index).getAll(value)),
    put: (value) => req(store.put(value)),
    add: (value) => req(store.add(value)),
    delete: (key) => req(store.delete(key)),
    clear: () => req(store.clear()),
    count: () => req(store.count()),
  };
}

// Convenience single-op helpers
export const get = (db, store, key) => withTx(db, store, 'readonly', (s) => s[store].get(key));
export const getAll = (db, store) => withTx(db, store, 'readonly', (s) => s[store].getAll());
export const put = (db, store, value) => withTx(db, store, 'readwrite', (s) => s[store].put(value));
export const del = (db, store, key) => withTx(db, store, 'readwrite', (s) => s[store].delete(key));

export function uuid() {
  return globalThis.crypto.randomUUID();
}

export function nowISO() {
  return new Date().toISOString();
}

let shared = null;
/** App-wide singleton connection. */
export function getDB(opts) {
  if (!shared) shared = openDB(opts).catch((e) => { shared = null; throw e; });
  return shared;
}

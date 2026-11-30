// Optional content packages (audio, maps, 3D …) — PRD FR-09.
// Download → staging cache → sha256 verify every file → promote to active cache
// → delete old versions. A failure never touches the active version.
// Dependencies are injectable so the logic is unit-testable in Node.

export const STATES = ['not_installed', 'downloading', 'ready', 'partial', 'failed', 'update_available'];

const activeName = (id, v) => `rh-pkg-${id}-${v}`;
const stagingName = (id, v) => `rh-staging-${id}-${v}`;

export class PackageError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'PackageError';
    this.code = code; // 'network' | 'http' | 'checksum' | 'quota' | 'unknown'
    this.cause = cause;
  }
}

function classify(e) {
  if (e instanceof PackageError) return e;
  if (e?.name === 'QuotaExceededError') {
    return new PackageError('quota', 'Ruang penyimpanan tidak cukup. Hapus paket lain atau kosongkan ruang perangkat, lalu coba lagi. Data Anda tidak dihapus.', e);
  }
  if (e instanceof TypeError) return new PackageError('network', 'Koneksi terputus. Coba lagi saat online.', e);
  return new PackageError('unknown', 'Unduhan gagal.', e);
}

async function sha256Hex(subtle, buf) {
  const d = await subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Derive the display state from the manifest entry and the stored record.
 * record: { id, version, status, bytes, verifiedAt, lastError, downloaded }
 */
export function deriveState(pkg, record) {
  if (!record) return 'not_installed';
  if (record.status === 'downloading') return 'downloading';
  if (record.status === 'partial' || record.status === 'failed') return record.status;
  if (pkg && record.version !== pkg.version) return 'update_available';
  return 'ready';
}

/**
 * @param deps.caches   CacheStorage
 * @param deps.fetch    fetch
 * @param deps.subtle   SubtleCrypto
 * @param deps.records  { get(id), put(rec), delete(id) }  (IndexedDB 'packages' store)
 * @param deps.base     base URL for package paths
 * @param deps.now      () => ISO string
 */
export function createPackageManager({ caches, fetch, subtle, records, base, now = () => new Date().toISOString() }) {
  const running = new Map();

  async function install(pkg, { onProgress } = {}) {
    if (running.has(pkg.id)) return running.get(pkg.id);
    const p = doInstall(pkg, onProgress).finally(() => running.delete(pkg.id));
    running.set(pkg.id, p);
    return p;
  }

  async function doInstall(pkg, onProgress) {
    const prev = await records.get(pkg.id);
    const oldVersion = prev?.version ?? null; // `version` is always the verified, active version
    const base0 = { id: pkg.id, version: oldVersion, bytes: prev?.bytes ?? 0, verifiedAt: prev?.verifiedAt ?? null };
    await records.put({ ...base0, status: 'downloading', targetVersion: pkg.version, lastError: null, downloaded: 0 });

    const total = pkg.files.length;
    let done = 0;
    let staging;
    try {
      staging = await caches.open(stagingName(pkg.id, pkg.version));
      for (const f of pkg.files) {
        const url = new URL(f.path, base).href;
        if (!(await staging.match(url))) {
          let res;
          try { res = await fetch(url, { cache: 'reload' }); } catch (e) { throw classify(e); }
          if (!res.ok) throw new PackageError('http', `Server mengembalikan ${res.status} untuk ${f.path}.`);
          const buf = await res.arrayBuffer();
          if ((await sha256Hex(subtle, buf)) !== f.sha256) {
            throw new PackageError('checksum', `Berkas ${f.path} tidak cocok dengan checksum. Coba lagi.`);
          }
          await staging.put(url, new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } }));
        }
        done++;
        onProgress?.({ done, total });
      }

      // Promote: copy verified files into the new active cache.
      const activeKey = activeName(pkg.id, pkg.version);
      try {
        const active = await caches.open(activeKey);
        for (const f of pkg.files) {
          const url = new URL(f.path, base).href;
          await active.put(url, await staging.match(url));
        }
      } catch (e) {
        if (oldVersion !== pkg.version) await caches.delete(activeKey);
        throw e;
      }
      await caches.delete(stagingName(pkg.id, pkg.version));
      for (const k of await caches.keys()) {
        if ((k.startsWith(`rh-pkg-${pkg.id}-`) && k !== activeKey) || (k.startsWith(`rh-staging-${pkg.id}-`))) await caches.delete(k);
      }
      const rec = { id: pkg.id, version: pkg.version, status: 'ready', bytes: pkg.bytes, verifiedAt: now(), lastError: null, downloaded: total };
      await records.put(rec);
      return rec;
    } catch (e) {
      const err = classify(e);
      if (err.code === 'quota') await caches.delete(stagingName(pkg.id, pkg.version)); // free space
      const keptOld = oldVersion && oldVersion !== pkg.version;
      const rec = {
        ...base0,
        version: keptOld ? oldVersion : null,
        status: done > 0 && err.code !== 'quota' ? 'partial' : 'failed',
        targetVersion: pkg.version,
        lastError: err.message,
        errorCode: err.code,
        downloaded: err.code === 'quota' ? 0 : done,
      };
      await records.put(rec);
      throw err;
    }
  }

  /** Delete one package's caches and record. Never touches user data stores. */
  async function remove(id) {
    for (const k of await caches.keys()) {
      if (k.startsWith(`rh-pkg-${id}-`) || k.startsWith(`rh-staging-${id}-`)) await caches.delete(k);
    }
    await records.delete(id);
  }

  /**
   * Readiness check: every file of the installed version must be present.
   * Detects eviction. Returns { id, ok, missing }.
   */
  async function verify(pkg, record) {
    if (!record?.version) return { id: pkg.id, ok: false, missing: pkg.files.length };
    const files = record.version === pkg.version ? pkg.files : null;
    const cache = (await caches.keys()).includes(activeName(pkg.id, record.version))
      ? await caches.open(activeName(pkg.id, record.version))
      : null;
    if (!cache) return { id: pkg.id, ok: false, missing: files ? files.length : 1 };
    if (!files) return { id: pkg.id, ok: true, missing: 0 }; // older version, cannot list; cache exists
    let missing = 0;
    for (const f of files) if (!(await cache.match(new URL(f.path, base).href))) missing++;
    return { id: pkg.id, ok: missing === 0, missing };
  }

  return { install, remove, verify, isRunning: (id) => running.has(id) };
}

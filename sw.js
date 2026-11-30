/* Rihlah Hati service worker — PRD §7.3, FR-09.
 * - Precache the app shell + core content listed in sw-version.js (generated at build),
 *   verifying every file against its sha256. If any file fails, install fails and the
 *   previous version stays active (no false "ready").
 * - Cache-first for shell assets and navigations (one consistent version at a time).
 * - Never caches third-party requests or non-GET requests. Journal data lives in
 *   IndexedDB and is never fetched over the network.
 * - Never calls skipWaiting on its own: the page asks for it only after the user
 *   agrees and no ritual session is active.
 */
importScripts('./sw-version.js');

const { version: VERSION, files: FILES } = self.__RH_PRECACHE;
const PREFIX = 'rh-shell-';
const SHELL_CACHE = PREFIX + VERSION;
const scopeURL = (p) => new URL(p, self.registration.scope).href;
const INDEX_URL = scopeURL('./index.html');

async function sha256Hex(buf) {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function fetchVerified(file) {
  const res = await fetch(new Request(scopeURL(file.path), { cache: 'reload', credentials: 'same-origin' }));
  if (!res.ok) throw new Error(`HTTP ${res.status} ${file.path}`);
  const buf = await res.clone().arrayBuffer();
  const hash = await sha256Hex(buf);
  if (hash !== file.sha256) throw new Error(`Checksum mismatch ${file.path}`);
  return res;
}

async function precache() {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const queue = [...FILES];
    const worker = async () => {
      while (queue.length) {
        const file = queue.shift();
        const url = scopeURL(file.path);
        if (await cache.match(url)) continue; // resumed install
        await cache.put(url, await fetchVerified(file));
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    // Package metadata for the Offline Manager, kept with the shell version it
    // belongs to (served cache-first like the rest of the shell).
    const meta = await fetch(new Request(scopeURL('./asset-manifest.json'), { cache: 'reload' }));
    if (meta.ok) await cache.put(scopeURL('./asset-manifest.json'), meta);
  } catch (err) {
    // Controlled cleanup of the partial download; old version untouched.
    await caches.delete(SHELL_CACHE);
    throw err;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== SHELL_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // third-party: not handled, not cached

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match(INDEX_URL, { cacheName: SHELL_CACHE });
      if (cached) return cached;
      try { return await fetch(req); } catch { return offlineFallback(); }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req, { cacheName: SHELL_CACHE });
    if (cached) return cached;
    // Verified optional packages (never staging caches).
    for (const name of await caches.keys()) {
      if (!name.startsWith('rh-pkg-')) continue;
      const hit = await caches.match(req, { cacheName: name });
      if (hit) return hit;
    }
    return fetch(req); // not cached on purpose (only verified files are stored)
  })());
});

function offlineFallback() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><title>Rihlah Hati</title><p>Aplikasi belum siap offline. Sambungkan internet sekali untuk menyiapkan paket inti.</p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (msg.type === 'GET_STATUS' && event.ports[0]) {
    event.waitUntil((async () => {
      const cache = await caches.open(SHELL_CACHE);
      let cached = 0;
      for (const f of FILES) if (await cache.match(scopeURL(f.path))) cached++;
      event.ports[0].postMessage({ version: VERSION, total: FILES.length, cached });
    })());
  }
});

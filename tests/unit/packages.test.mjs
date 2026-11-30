import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { createPackageManager, deriveState, PackageError } from '../../js/features/packages.js';

// ---- fakes ----
class FakeCache {
  constructor(store, quota) { this.map = new Map(); this.store = store; }
  async match(url) { const r = this.map.get(url); return r ? r.clone() : undefined; }
  async put(url, res) {
    const buf = Buffer.from(await res.clone().arrayBuffer());
    if (this.store.usedBytes() + buf.length > this.store.quota) throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    this.map.set(url, res);
    this.sizes ||= new Map();
    this.sizes.set(url, buf.length);
  }
}
class FakeCaches {
  constructor(quota = Infinity) { this.caches = new Map(); this.quota = quota; }
  usedBytes() { let n = 0; for (const c of this.caches.values()) for (const v of (c.sizes || new Map()).values()) n += v; return n; }
  async open(name) { if (!this.caches.has(name)) this.caches.set(name, new FakeCache(this)); return this.caches.get(name); }
  async keys() { return [...this.caches.keys()]; }
  async delete(name) { return this.caches.delete(name); }
}
function fakeRecords() {
  const m = new Map();
  return { m, get: async (id) => m.get(id), put: async (r) => { m.set(r.id, structuredClone(r)); }, delete: async (id) => { m.delete(id); } };
}
const BASE = 'https://app.test/';
const sha = (s) => createHash('sha256').update(s).digest('hex');

function makePkg(version, contents) {
  const files = Object.entries(contents).map(([path, body]) => ({ path, bytes: Buffer.byteLength(body), sha256: sha(body) }));
  return { id: 'audio', version, required: false, bytes: files.reduce((n, f) => n + f.bytes, 0), files };
}

function makeServer(contents, { failAfter = Infinity, offline = false, tamper = null } = {}) {
  let calls = 0;
  const f = async (url) => {
    if (offline) throw new TypeError('Failed to fetch');
    if (calls++ >= failAfter) throw new TypeError('Failed to fetch');
    const path = url.replace(BASE, '');
    if (!(path in contents)) return new Response('nope', { status: 404 });
    return new Response(path === tamper ? 'TAMPERED' : contents[path], { headers: { 'Content-Type': 'audio/mpeg' } });
  };
  return f;
}

const V1 = { 'assets/audio/a.mp3': 'aaaa', 'assets/audio/b.mp3': 'bbbb', 'assets/audio/c.mp3': 'cccc' };
const V2 = { 'assets/audio/a.mp3': 'AAAA2', 'assets/audio/b.mp3': 'BBBB2', 'assets/audio/c.mp3': 'CCCC2' };

function setup({ quota, server } = {}) {
  const caches = new FakeCaches(quota);
  const records = fakeRecords();
  const deps = { caches, records, subtle: webcrypto.subtle, base: BASE, fetch: server, now: () => '2026-11-30T00:00:00.000Z' };
  return { caches, records, deps };
}

test('deriveState', () => {
  const pkg = { version: '2' };
  assert.equal(deriveState(pkg, undefined), 'not_installed');
  assert.equal(deriveState(pkg, { version: '2', status: 'ready' }), 'ready');
  assert.equal(deriveState(pkg, { version: '1', status: 'ready' }), 'update_available');
  assert.equal(deriveState(pkg, { version: null, status: 'partial' }), 'partial');
  assert.equal(deriveState(pkg, { version: '1', status: 'failed' }), 'failed');
});

test('install verifies, promotes and marks ready', async () => {
  const { caches, records, deps } = setup();
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1) });
  const progress = [];
  const rec = await pm.install(makePkg('1', V1), { onProgress: (p) => progress.push(p.done) });
  assert.equal(rec.status, 'ready');
  assert.deepEqual(progress, [1, 2, 3]);
  assert.deepEqual(await caches.keys(), ['rh-pkg-audio-1']);
  assert.equal(await (await (await caches.open('rh-pkg-audio-1')).match(BASE + 'assets/audio/b.mp3')).text(), 'bbbb');
  assert.deepEqual(await pm.verify(makePkg('1', V1), records.m.get('audio')), { id: 'audio', ok: true, missing: 0 });
});

test('T03: connection drop mid-download → partial, never ready; retry resumes and succeeds', async () => {
  const { caches, records, deps } = setup();
  const pkg = makePkg('1', V1);
  const pm1 = createPackageManager({ ...deps, fetch: makeServer(V1, { failAfter: 2 }) });
  await assert.rejects(pm1.install(pkg), (e) => e instanceof PackageError && e.code === 'network');
  const r = records.m.get('audio');
  assert.equal(deriveState(pkg, r), 'partial');
  assert.equal(r.downloaded, 2);
  assert.ok(!(await caches.keys()).includes('rh-pkg-audio-1'), 'no active cache before full verification');

  let fetched = 0;
  const server = makeServer(V1);
  const pm2 = createPackageManager({ ...deps, fetch: async (u, o) => { fetched++; return server(u, o); } });
  await pm2.install(pkg);
  assert.equal(fetched, 1, 'resumed: only the missing file was fetched');
  assert.equal(deriveState(pkg, records.m.get('audio')), 'ready');
});

test('offline from the start → failed', async () => {
  const { records, deps } = setup();
  const pkg = makePkg('1', V1);
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1, { offline: true }) });
  await assert.rejects(pm.install(pkg));
  assert.equal(deriveState(pkg, records.m.get('audio')), 'failed');
});

test('checksum mismatch is rejected and nothing becomes active', async () => {
  const { caches, records, deps } = setup();
  const pkg = makePkg('1', V1);
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1, { tamper: 'assets/audio/c.mp3' }) });
  await assert.rejects(pm.install(pkg), (e) => e.code === 'checksum');
  assert.notEqual(deriveState(pkg, records.m.get('audio')), 'ready');
  assert.ok(!(await caches.keys()).some((k) => k.startsWith('rh-pkg-')));
});

test('failed update keeps the previous version active', async () => {
  const { caches, records, deps } = setup();
  await createPackageManager({ ...deps, fetch: makeServer(V1) }).install(makePkg('1', V1));
  const v2 = makePkg('2', V2);
  const pm = createPackageManager({ ...deps, fetch: makeServer(V2, { failAfter: 1 }) });
  await assert.rejects(pm.install(v2));
  const rec = records.m.get('audio');
  assert.equal(rec.version, '1');
  assert.ok((await caches.keys()).includes('rh-pkg-audio-1'));
  assert.equal(await (await (await caches.open('rh-pkg-audio-1')).match(BASE + 'assets/audio/a.mp3')).text(), 'aaaa');
});

test('successful update replaces old version and cleans up', async () => {
  const { caches, records, deps } = setup();
  await createPackageManager({ ...deps, fetch: makeServer(V1) }).install(makePkg('1', V1));
  assert.equal(deriveState(makePkg('2', V2), records.m.get('audio')), 'update_available');
  await createPackageManager({ ...deps, fetch: makeServer(V2) }).install(makePkg('2', V2));
  assert.deepEqual(await caches.keys(), ['rh-pkg-audio-2']);
  assert.equal(records.m.get('audio').version, '2');
});

test('T12: quota error → clear message, staging freed, old data untouched', async () => {
  const { caches, records, deps } = setup({ quota: 6 });
  const pkg = makePkg('1', V1);
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1) });
  await assert.rejects(pm.install(pkg), (e) => e.code === 'quota' && /Ruang penyimpanan/.test(e.message));
  const rec = records.m.get('audio');
  assert.equal(rec.status, 'failed');
  assert.match(rec.lastError, /tidak dihapus/);
  assert.deepEqual(await caches.keys(), []);
});

test('remove deletes only that package', async () => {
  const { caches, records, deps } = setup();
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1) });
  await pm.install(makePkg('1', V1));
  await caches.open('rh-shell-abc');
  await records.put({ id: 'maps', version: '1', status: 'ready' });
  await pm.remove('audio');
  assert.deepEqual(await caches.keys(), ['rh-shell-abc']);
  assert.equal(records.m.has('audio'), false);
  assert.equal(records.m.has('maps'), true);
});

test('verify detects evicted files', async () => {
  const { caches, records, deps } = setup();
  const pkg = makePkg('1', V1);
  const pm = createPackageManager({ ...deps, fetch: makeServer(V1) });
  await pm.install(pkg);
  (await caches.open('rh-pkg-audio-1')).map.delete(BASE + 'assets/audio/a.mp3');
  assert.deepEqual(await pm.verify(pkg, records.m.get('audio')), { id: 'audio', ok: false, missing: 1 });
});

test('concurrent install calls share one run', async () => {
  const { deps } = setup();
  let fetched = 0;
  const server = makeServer(V1);
  const pm = createPackageManager({ ...deps, fetch: async (u, o) => { fetched++; return server(u, o); } });
  const pkg = makePkg('1', V1);
  await Promise.all([pm.install(pkg), pm.install(pkg)]);
  assert.equal(fetched, 3);
});

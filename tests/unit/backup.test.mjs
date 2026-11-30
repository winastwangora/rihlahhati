import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { getDB } from '../../js/core/db.js';
import { validateBackup, exportData, applyBackup, wipeAllUserData, readBackupFile, FORMAT } from '../../js/features/backup.js';
import { createSession, dispatch, getSession } from '../../js/features/ritual-store.js';
import { saveEntry, listEntries } from '../../js/features/journal.js';
import { toggleBookmark, listBookmarks } from '../../js/features/bookmarks.js';

// getDB() is a module singleton; one fresh factory for the whole file.
globalThis.indexedDB = new IDBFactory();
beforeEach(async () => { await wipeAllUserData(); });

const valid = (data) => ({ format: FORMAT, schemaVersion: 1, appVersion: 't', exportedAt: '2026-11-30T00:00:00.000Z', data });

test('T11: round-trip preserves data (replace)', async () => {
  let s = await createSession();
  ({ session: s } = await dispatch(s.id, s.revision, { type: 'counter/inc', counter: 'tawaf' }));
  await saveEntry({ body: 'catatan', category: 'syukur' });
  await toggleBookmark({ type: 'lesson', contentId: 'lesson-m10-01', title: 'Sa\'i', href: '#/belajar/m10/lesson-m10-01' });

  const backup = JSON.parse(JSON.stringify(await exportData({ includeJournal: true })));
  assert.equal(validateBackup(backup).ok, true);
  await wipeAllUserData();
  assert.equal(await getSession(s.id), undefined);

  await applyBackup(backup, 'replace');
  assert.equal((await getSession(s.id)).tawafCount, 1);
  assert.equal((await listEntries())[0].body, 'catatan');
  assert.equal((await listBookmarks()).length, 1);
});

test('journal is excluded from export unless opted in', async () => {
  await saveEntry({ body: 'pribadi' });
  const b = await exportData();
  assert.equal('journals' in b.data, false);
  assert.equal(b.includes.journals, false);
});

test('merge keeps newer local data, adds missing records', async () => {
  const s = await createSession();
  const backup = JSON.parse(JSON.stringify(await exportData()));
  await dispatch(s.id, s.revision, { type: 'counter/inc', counter: 'sai' }); // local is newer
  const extra = { ...backup.data.ritualSessions[0], id: '11111111-1111-4111-8111-111111111111' };
  backup.data.ritualSessions.push(extra);
  await applyBackup(backup, 'merge');
  assert.equal((await getSession(s.id)).saiCount, 1, 'newer local record kept');
  assert.ok(await getSession(extra.id), 'missing record added');
});

test('T11/T19: corrupt, unsupported or malicious files are rejected and nothing is written', async () => {
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup({ format: 'x' }).ok, false);
  assert.match(validateBackup({ ...valid({}), schemaVersion: 2 }).errors[0], /tidak didukung/);
  assert.equal(validateBackup(valid({ evilStore: [] })).ok, false);
  assert.equal(validateBackup(valid({ bookmarks: [{ type: 'lesson', contentId: 'x', title: 't', href: 'javascript:alert(1)' }] })).ok, false);
  assert.equal(validateBackup(valid({ ritualSessions: [{ id: '11111111-1111-4111-8111-111111111111', status: 'active', activeStep: 'tawaf', tawafCount: 99, saiCount: 0, revision: 0, steps: {} }] })).ok, false);
  assert.equal(validateBackup(valid({ settings: [{ key: '<script>', value: 1 }] })).ok, false);

  const s = await createSession();
  await assert.rejects(applyBackup(valid({ journals: [{ id: 'nope' }] }), 'replace'));
  assert.ok(await getSession(s.id), 'old data untouched');

  const big = { size: 6 * 1024 * 1024, type: 'application/json', text: async () => '{}' };
  assert.match((await readBackupFile(big)).errors[0], /terlalu besar/);
  const broken = { size: 10, type: 'application/json', text: async () => '{not json' };
  assert.match((await readBackupFile(broken)).errors[0], /rusak/);
});

test('markup inside text fields is accepted only as inert text', () => {
  const r = validateBackup(valid({ journals: [{ id: '11111111-1111-4111-8111-111111111111', body: '<img src=x onerror=alert(1)>', category: 'refleksi', title: '', createdAt: '2026-11-30T00:00:00.000Z' }] }));
  assert.equal(r.ok, true); // stored as text; the UI renders with textContent only (see E2E T19)
});

test('wipeAllUserData clears user stores', async () => {
  await createSession();
  await wipeAllUserData();
  const db = await getDB();
  const n = await new Promise((res) => { const r = db.transaction('ritualSessions').objectStore('ritualSessions').count(); r.onsuccess = () => res(r.result); });
  assert.equal(n, 0);
});

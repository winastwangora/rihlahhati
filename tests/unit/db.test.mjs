import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB, withTx, MIGRATIONS, DB_VERSION, toStorageError, StorageError, put, get } from '../../js/core/db.js';

beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

const STORES = ['bookmarks', 'checklistItems', 'commitments', 'itinerary', 'journals', 'journeys',
  'learningProgress', 'packages', 'ritualEvents', 'ritualSessions', 'settings'];

test('v1 schema creates all PRD §7.4 stores with expected keys', async () => {
  const db = await openDB({ name: 't1' });
  assert.equal(db.version, DB_VERSION);
  assert.deepEqual([...db.objectStoreNames].sort(), STORES);
  const tx = db.transaction(STORES, 'readonly');
  assert.deepEqual(tx.objectStore('learningProgress').keyPath, ['journeyId', 'lessonId']);
  assert.deepEqual(tx.objectStore('bookmarks').keyPath, ['type', 'contentId']);
  assert.ok(tx.objectStore('ritualSessions').indexNames.contains('status'));
  assert.ok(tx.objectStore('ritualEvents').indexNames.contains('sessionId'));
  db.close();
});

test('migrations run sequentially from an older version', async () => {
  const calls = [];
  const migs = [
    (db) => { calls.push(1); db.createObjectStore('a', { keyPath: 'id' }); },
    (db) => { calls.push(2); db.createObjectStore('b', { keyPath: 'id' }); },
  ];
  const v1 = await openDB({ name: 't2', migrations: migs.slice(0, 1) });
  v1.close();
  const v2 = await openDB({ name: 't2', migrations: migs });
  assert.deepEqual(calls, [1, 2]);
  assert.deepEqual([...v2.objectStoreNames].sort(), ['a', 'b']);
  v2.close();
});

test('a failing migration aborts the upgrade and keeps the old version', async () => {
  const good = (db) => db.createObjectStore('a', { keyPath: 'id' });
  const v1 = await openDB({ name: 't3', migrations: [good] });
  await put(v1, 'a', { id: 'x', v: 1 });
  v1.close();
  await assert.rejects(openDB({ name: 't3', migrations: [good, () => { throw new Error('boom'); }] }));
  const again = await openDB({ name: 't3', migrations: [good] });
  assert.equal(again.version, 1);
  assert.deepEqual(await get(again, 'a', 'x'), { id: 'x', v: 1 });
  again.close();
});

test('withTx commits multi-store writes atomically', async () => {
  const db = await openDB({ name: 't4' });
  await withTx(db, ['ritualSessions', 'ritualEvents'], 'readwrite', async (s) => {
    await s.ritualSessions.put({ id: 's1', status: 'active', tawafCount: 1, revision: 1 });
    await s.ritualEvents.put({ id: 'e1', sessionId: 's1', action: 'inc', previous: 0, next: 1 });
  });
  assert.equal((await get(db, 'ritualSessions', 's1')).tawafCount, 1);
  assert.equal((await get(db, 'ritualEvents', 'e1')).next, 1);
  db.close();
});

test('withTx rolls back every write when fn throws', async () => {
  const db = await openDB({ name: 't5' });
  await put(db, 'ritualSessions', { id: 's1', status: 'active', tawafCount: 3, revision: 3 });
  const conflict = Object.assign(new Error('revision conflict'), { code: 'conflict' });
  await assert.rejects(
    withTx(db, ['ritualSessions', 'ritualEvents'], 'readwrite', async (s) => {
      await s.ritualSessions.put({ id: 's1', status: 'active', tawafCount: 4, revision: 4 });
      await s.ritualEvents.put({ id: 'e9', sessionId: 's1' });
      throw conflict;
    }),
    (e) => e === conflict,
  );
  assert.equal((await get(db, 'ritualSessions', 's1')).tawafCount, 3);
  assert.equal(await get(db, 'ritualEvents', 'e9'), undefined);
  db.close();
});

test('withTx maps IDB constraint errors to StorageError and rolls back', async () => {
  const db = await openDB({ name: 't6' });
  await put(db, 'journals', { id: 'j1', body: 'a' });
  await assert.rejects(
    withTx(db, 'journals', 'readwrite', async (s) => {
      await s.journals.put({ id: 'j2', body: 'b' });
      await s.journals.add({ id: 'j1', body: 'dup' });
    }),
    (e) => e instanceof StorageError,
  );
  assert.equal(await get(db, 'journals', 'j2'), undefined);
  db.close();
});

test('toStorageError maps quota errors to a clear message', () => {
  const e = toStorageError(Object.assign(new Error('x'), { name: 'QuotaExceededError' }));
  assert.equal(e.code, 'quota');
  assert.match(e.message, /penuh/);
  assert.match(e.message, /tidak dihapus/);
});

test('MIGRATIONS is append-only shaped', () => {
  assert.equal(DB_VERSION, MIGRATIONS.length);
  assert.ok(MIGRATIONS.every((m) => typeof m === 'function'));
});

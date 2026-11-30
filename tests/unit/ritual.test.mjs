import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from '../../js/core/db.js';
import { reduce, newSession, STEPS, adjacentStep } from '../../js/features/ritual-model.js';
import { createSession, dispatch, getSession, listEvents, findResumable, ConflictError } from '../../js/features/ritual-store.js';

let db;
let n = 0;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  db = await openDB({ name: `r${n++}` });
});

const inc = (counter) => ({ type: 'counter/inc', counter });

test('reducer: no-op returns same object', () => {
  const s = { ...newSession({ id: 'a', now: 'x' }), tawafCount: 7 };
  assert.equal(reduce(s, inc('tawaf')), s);
  assert.equal(reduce(s, { type: 'counter/undo', counter: 'nope' }), s);
  assert.equal(reduce(s, { type: 'unknown' }), s);
});

test('reducer: paused session rejects counter changes', () => {
  const s = { ...newSession({ id: 'a', now: 'x' }), status: 'paused' };
  assert.equal(reduce(s, inc('tawaf')), s);
});

test('reducer: steps never move automatically', () => {
  let s = newSession({ id: 'a', now: 'x' });
  for (let i = 0; i < 7; i++) s = reduce(s, inc('tawaf'));
  assert.equal(s.tawafCount, 7);
  assert.equal(s.activeStep, 'ihram');
  assert.equal(s.steps.tawaf, 'in_progress');
});

test('adjacentStep bounds', () => {
  assert.equal(adjacentStep('ihram', -1), null);
  assert.equal(adjacentStep('ihram', 1), 'tawaf');
  assert.equal(adjacentStep(STEPS.at(-1), 1), null);
});

test('dispatch persists counter and event log atomically', async () => {
  let s = await createSession({ db });
  for (let i = 0; i < 3; i++) ({ session: s } = await dispatch(s.id, s.revision, inc('tawaf'), { db }));
  assert.equal(s.tawafCount, 3);
  assert.equal(s.revision, 3);
  const events = await listEvents(s.id, { db });
  assert.deepEqual(events.map((e) => e.action), ['session/create', 'counter/inc', 'counter/inc', 'counter/inc']);
  assert.equal(events.at(-1).previous.tawafCount, 2);
  assert.equal(events.at(-1).next.tawafCount, 3);
});

test('T04: 8th input does not write anything', async () => {
  let s = await createSession({ db });
  for (let i = 0; i < 7; i++) ({ session: s } = await dispatch(s.id, s.revision, inc('tawaf'), { db }));
  const r = await dispatch(s.id, s.revision, inc('tawaf'), { db });
  assert.equal(r.changed, false);
  assert.equal(r.session.tawafCount, 7);
  assert.equal((await getSession(s.id, { db })).revision, 7);
  assert.equal((await listEvents(s.id, { db })).length, 8);
});

test('T08: stale revision is rejected — no lost update', async () => {
  const s = await createSession({ db });
  const tabA = s.revision;
  const tabB = s.revision;
  await dispatch(s.id, tabA, inc('tawaf'), { db });
  await assert.rejects(dispatch(s.id, tabB, inc('tawaf'), { db }), (e) => e instanceof ConflictError && e.current.tawafCount === 1);
  const stored = await getSession(s.id, { db });
  assert.equal(stored.tawafCount, 1);
  assert.equal((await listEvents(s.id, { db })).length, 2);
});

test('T07: state survives closing and reopening the database', async () => {
  let s = await createSession({ db });
  ({ session: s } = await dispatch(s.id, s.revision, inc('sai'), { db }));
  ({ session: s } = await dispatch(s.id, s.revision, { type: 'step/goto', step: 'sai' }, { db }));
  const name = db.name;
  db.close();
  const db2 = await openDB({ name });
  const restored = await getSession(s.id, { db: db2 });
  assert.equal(restored.saiCount, 1);
  assert.equal(restored.activeStep, 'sai');
  db2.close();
});

test('multiple sessions do not overwrite each other', async () => {
  let a = await createSession({ db, journeyId: 'j1' });
  let b = await createSession({ db, journeyId: 'j2' });
  ({ session: a } = await dispatch(a.id, a.revision, inc('tawaf'), { db }));
  ({ session: b } = await dispatch(b.id, b.revision, inc('sai'), { db }));
  assert.equal((await getSession(a.id, { db })).tawafCount, 1);
  assert.equal((await getSession(a.id, { db })).saiCount, 0);
  assert.equal((await getSession(b.id, { db })).saiCount, 1);
  assert.equal((await getSession(b.id, { db })).tawafCount, 0);
});

test('T06: cancelled reset keeps data (no dispatch); confirmed reset zeroes', async () => {
  let s = await createSession({ db });
  for (let i = 0; i < 4; i++) ({ session: s } = await dispatch(s.id, s.revision, inc('tawaf'), { db }));
  assert.equal((await getSession(s.id, { db })).tawafCount, 4);
  ({ session: s } = await dispatch(s.id, s.revision, { type: 'counter/reset', counter: 'tawaf' }, { db }));
  assert.equal(s.tawafCount, 0);
});

test('findResumable returns latest active/paused', async () => {
  let a = await createSession({ db });
  ({ session: a } = await dispatch(a.id, a.revision, { type: 'session/complete' }, { db }));
  assert.equal(await findResumable({ db }), null);
  const b = await createSession({ db });
  assert.equal((await findResumable({ db })).id, b.id);
});

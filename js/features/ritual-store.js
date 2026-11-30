// Ritual session persistence. Every change = one IndexedDB transaction that
// (1) checks the expected revision, (2) writes the session, (3) appends an event.
// Prevents lost updates across tabs (PRD §7.4, T07, T08).
import { getDB, withTx, uuid, nowISO } from '../core/db.js';
import { newSession, reduce } from './ritual-model.js';

export class ConflictError extends Error {
  constructor(current) {
    super('Data sesi telah berubah di tab atau jendela lain.');
    this.name = 'ConflictError';
    this.code = 'conflict';
    this.current = current;
  }
}

const STORES = ['ritualSessions', 'ritualEvents'];
let channel = null;
function bc() {
  if (channel === null) {
    channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('rh-ritual') : false;
    channel?.unref?.(); // Node only: don't keep the process alive
  }
  return channel || null;
}

/** Subscribe to commits from other tabs. Returns unsubscribe. */
export function onRemoteChange(fn) {
  const ch = bc();
  if (!ch) return () => {};
  const handler = (e) => fn(e.data);
  ch.addEventListener('message', handler);
  return () => ch.removeEventListener('message', handler);
}

export async function createSession({ journeyId = null, db } = {}) {
  db ||= await getDB();
  const now = nowISO();
  const session = newSession({ id: uuid(), journeyId, now });
  await withTx(db, STORES, 'readwrite', async (s) => {
    await s.ritualSessions.add(session);
    await s.ritualEvents.add({ id: uuid(), sessionId: session.id, action: 'session/create', previous: null, next: snapshot(session), timestamp: now, revision: 0 });
  });
  bc()?.postMessage({ sessionId: session.id, revision: 0 });
  return session;
}

export async function getSession(id, { db } = {}) {
  db ||= await getDB();
  return withTx(db, 'ritualSessions', 'readonly', (s) => s.ritualSessions.get(id));
}

export async function listSessions({ db } = {}) {
  db ||= await getDB();
  const all = await withTx(db, 'ritualSessions', 'readonly', (s) => s.ritualSessions.getAll());
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Most recently updated active or paused session — for "resume" on Home. */
export async function findResumable(opts) {
  return (await listSessions(opts)).find((s) => s.status === 'active' || s.status === 'paused') || null;
}

export async function listEvents(sessionId, { db } = {}) {
  db ||= await getDB();
  const ev = await withTx(db, 'ritualEvents', 'readonly', (s) => s.ritualEvents.getAllByIndex('sessionId', sessionId));
  return ev.sort((a, b) => a.revision - b.revision);
}

function snapshot(s) {
  return { status: s.status, activeStep: s.activeStep, steps: s.steps, tawafCount: s.tawafCount, saiCount: s.saiCount };
}

/**
 * Apply an action atomically. Throws ConflictError if the stored revision differs
 * from expectedRevision (another tab changed it). Returns { session, changed }.
 */
export async function dispatch(sessionId, expectedRevision, action, { db } = {}) {
  db ||= await getDB();
  const result = await withTx(db, STORES, 'readwrite', async (s) => {
    const current = await s.ritualSessions.get(sessionId);
    if (!current) throw Object.assign(new Error('Sesi tidak ditemukan.'), { code: 'not_found' });
    if (current.revision !== expectedRevision) throw new ConflictError(current);
    const next = reduce(current, action);
    if (next === current) return { session: current, changed: false };
    const now = nowISO();
    const saved = { ...next, revision: current.revision + 1, updatedAt: now };
    await s.ritualSessions.put(saved);
    await s.ritualEvents.add({
      id: uuid(), sessionId, action: action.type, detail: actionDetail(action),
      previous: snapshot(current), next: snapshot(saved), timestamp: now, revision: saved.revision,
    });
    return { session: saved, changed: true };
  });
  if (result.changed) bc()?.postMessage({ sessionId, revision: result.session.revision });
  return result;
}

function actionDetail(a) {
  const { type, ...rest } = a;
  return Object.keys(rest).length ? rest : null;
}

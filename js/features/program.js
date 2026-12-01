// Post-umrah 30-day program (FR-16). Voluntary; no streaks, no scores;
// missed days are not failures. Day statuses live in the `commitments` store.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';
import { getSetting, setSetting } from '../core/storage.js';

export const PROGRAM_KEY = 'program30';
export const OWNER = 'program30';
export const DAY_STATUSES = ['done', 'skipped'];

/** Local calendar day number since start (1-based), clamped to 1..30. Pure. */
export function dayNumber(startedAt, today = new Date()) {
  if (!startedAt) return null;
  const [y, m, d] = startedAt.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.min(30, Math.max(1, Math.floor((t - start) / 86400000) + 1));
}

export function todayLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Summary without streaks. Pure. */
export function summarize(records) {
  const done = records.filter((r) => r.status === 'done').length;
  const skipped = records.filter((r) => r.status === 'skipped').length;
  return { done, skipped, open: 30 - done - skipped };
}

export const getProgram = () => getSetting(PROGRAM_KEY, null);

export async function startProgram({ restart = false } = {}) {
  if (restart) await clearDays();
  const p = { status: 'active', startedAt: todayLocal(), updatedAt: nowISO() };
  await setSetting(PROGRAM_KEY, p);
  return p;
}

export async function setProgramStatus(status) {
  const p = await getProgram();
  if (!p || !['active', 'paused', 'stopped'].includes(status)) return p;
  const next = { ...p, status, updatedAt: nowISO() };
  await setSetting(PROGRAM_KEY, next);
  return next;
}

export async function listDays() {
  const db = await getDB();
  return withTx(db, 'commitments', 'readonly', (s) => s.commitments.getAllByIndex('journeyId', OWNER));
}

async function clearDays() {
  const db = await getDB();
  await withTx(db, 'commitments', 'readwrite', async (s) => {
    for (const r of await s.commitments.getAllByIndex('journeyId', OWNER)) await s.commitments.delete(r.id);
  });
}

async function patchDay(day, fn) {
  if (!Number.isInteger(day) || day < 1 || day > 30) throw new Error('Hari tidak valid.');
  const db = await getDB();
  return withTx(db, 'commitments', 'readwrite', async (s) => {
    const all = await s.commitments.getAllByIndex('journeyId', OWNER);
    const cur = all.find((r) => r.day === day) || { id: uuid(), journeyId: OWNER, day, activity: null, status: null, createdAt: nowISO() };
    const next = { ...cur, ...fn(cur), updatedAt: nowISO() };
    await s.commitments.put(next);
    return next;
  });
}

export const setDayStatus = (day, status) => patchDay(day, () => ({ status: DAY_STATUSES.includes(status) ? status : null }));

/** User-adjusted commitment for a day; empty text restores the default activity. */
export const setDayActivity = (day, text) => patchDay(day, () => ({ activity: String(text ?? '').trim().slice(0, 300) || null }));

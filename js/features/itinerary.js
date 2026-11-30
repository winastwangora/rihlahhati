// Itinerary (FR-04). Local date-time + explicit IANA time zone; never converted silently.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';

export const ZONES = [
  ['Asia/Riyadh', 'Waktu Saudi (UTC+3)'],
  ['Asia/Jakarta', 'WIB (UTC+7)'],
  ['Asia/Makassar', 'WITA (UTC+8)'],
  ['Asia/Jayapura', 'WIT (UTC+9)'],
];
export const ZONE_LABEL = Object.fromEntries(ZONES);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v, n) => String(v ?? '').trim().slice(0, n);

export function normalizeAgenda(input) {
  const errors = {};
  const v = {
    title: str(input.title, 120),
    date: str(input.date, 10),
    time: str(input.time, 5),
    timeZone: ZONE_LABEL[input.timeZone] ? input.timeZone : 'Asia/Riyadh',
    location: str(input.location, 160),
    notes: str(input.notes, 1000),
  };
  if (!v.title) errors.title = 'Judul agenda wajib diisi.';
  if (!DATE.test(v.date)) errors.date = 'Tanggal wajib diisi.';
  if (v.time && !TIME.test(v.time)) errors.time = 'Format jam tidak valid.';
  return { value: v, errors };
}

/** Chronological by local date then time (agenda without time first in its day). Pure. */
export function sortAgenda(items) {
  return [...items].sort((a, b) => a.localDateTime.localeCompare(b.localDateTime) || a.createdAt.localeCompare(b.createdAt));
}

export async function listAgenda(journeyId) {
  const db = await getDB();
  return sortAgenda(await withTx(db, 'itinerary', 'readonly', (s) => s.itinerary.getAllByIndex('journeyId', journeyId)));
}

export async function getAgenda(id) {
  const db = await getDB();
  return withTx(db, 'itinerary', 'readonly', (s) => s.itinerary.get(id));
}

export async function saveAgenda(journeyId, input, id = null) {
  const { value, errors } = normalizeAgenda(input);
  if (Object.keys(errors).length) throw Object.assign(new Error('Periksa kembali isian.'), { code: 'invalid', errors });
  const db = await getDB();
  const now = nowISO();
  const existing = id ? await getAgenda(id) : null;
  const rec = {
    id: existing?.id || uuid(), journeyId,
    title: value.title, localDateTime: `${value.date}T${value.time || '00:00'}`, hasTime: !!value.time,
    timeZone: value.timeZone, location: value.location, notes: value.notes,
    createdAt: existing?.createdAt || now, updatedAt: now,
  };
  await withTx(db, 'itinerary', 'readwrite', (s) => s.itinerary.put(rec));
  return rec;
}

export async function deleteAgenda(id) {
  const db = await getDB();
  await withTx(db, 'itinerary', 'readwrite', (s) => s.itinerary.delete(id));
}

export function formatDay(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

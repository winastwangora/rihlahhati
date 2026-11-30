// Journeys (FR-01): local, account-free trip profiles. Multiple journeys allowed.
import { getDB, withTx, uuid, nowISO } from '../core/db.js';
import { getSetting, setSetting } from '../core/storage.js';

export const MODES = [
  ['belajar', 'Belajar'],
  ['persiapan', 'Persiapan'],
  ['perjalanan', 'Dalam perjalanan'],
  ['makkah', 'Di Makkah'],
  ['madinah', 'Di Madinah'],
  ['pascaumrah', 'Pascaumrah'],
];
export const MODE_LABEL = Object.fromEntries(MODES);
export const CITY_ORDERS = [
  ['belum', 'Belum tahu'],
  ['makkah-madinah', 'Makkah dulu, lalu Madinah'],
  ['madinah-makkah', 'Madinah dulu, lalu Makkah'],
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^[+0-9 ()-]{0,24}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Normalize + validate user input. Returns { value, errors }. Pure. */
export function normalizeJourney(input) {
  const errors = {};
  const v = {
    nickname: str(input.nickname, 60),
    phase: MODE_LABEL[input.phase] ? input.phase : 'belajar',
    dates: { depart: str(input.dates?.depart, 10) || null, return: str(input.dates?.return, 10) || null },
    cityOrder: CITY_ORDERS.some(([k]) => k === input.cityOrder) ? input.cityOrder : 'belum',
    hotel: {
      makkah: { name: str(input.hotel?.makkah?.name, 120), nameAr: str(input.hotel?.makkah?.nameAr, 120), address: str(input.hotel?.makkah?.address, 200) },
      madinah: { name: str(input.hotel?.madinah?.name, 120), nameAr: str(input.hotel?.madinah?.nameAr, 120), address: str(input.hotel?.madinah?.address, 200) },
    },
    contact: { name: str(input.contact?.name, 80), phone: str(input.contact?.phone, 24), meetingPoint: str(input.contact?.meetingPoint, 200) },
  };
  for (const k of ['depart', 'return']) if (v.dates[k] && !DATE.test(v.dates[k])) errors[k] = 'Format tanggal tidak valid.';
  if (v.dates.depart && v.dates.return && v.dates.return < v.dates.depart) errors.return = 'Tanggal pulang tidak boleh sebelum tanggal berangkat.';
  if (!PHONE.test(v.contact.phone)) errors.phone = 'Nomor hanya boleh berisi angka, spasi, +, -, ( ).';
  return { value: v, errors };
}

export async function listJourneys() {
  const db = await getDB();
  const all = await withTx(db, 'journeys', 'readonly', (s) => s.journeys.getAll());
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getJourney(id) {
  if (!id) return null;
  const db = await getDB();
  return (await withTx(db, 'journeys', 'readonly', (s) => s.journeys.get(id))) || null;
}

export async function saveJourney(input, id = null) {
  const { value, errors } = normalizeJourney(input);
  if (Object.keys(errors).length) throw Object.assign(new Error('Periksa kembali isian.'), { code: 'invalid', errors });
  const db = await getDB();
  const now = nowISO();
  const existing = id ? await getJourney(id) : null;
  const rec = { ...value, id: existing?.id || uuid(), createdAt: existing?.createdAt || now, updatedAt: now };
  await withTx(db, 'journeys', 'readwrite', (s) => s.journeys.put(rec));
  if (!existing && !(await getActiveJourneyId())) await setActiveJourney(rec.id);
  return rec;
}

export async function setPhase(id, phase) {
  const j = await getJourney(id);
  if (!j || !MODE_LABEL[phase]) return j;
  return saveJourney({ ...j, phase }, id);
}

/** Deletes the journey and everything scoped to it (checklist, itinerary, commitments).
 *  Journals and ritual sessions are kept but unlinked (user data is never silently lost). */
export async function deleteJourney(id) {
  const db = await getDB();
  await withTx(db, ['journeys', 'checklistItems', 'itinerary', 'commitments', 'journals', 'ritualSessions'], 'readwrite', async (s) => {
    await s.journeys.delete(id);
    for (const st of ['checklistItems', 'itinerary', 'commitments']) {
      for (const r of await s[st].getAllByIndex('journeyId', id)) await s[st].delete(r.id);
    }
    for (const st of ['journals', 'ritualSessions']) {
      for (const r of await s[st].getAllByIndex('journeyId', id)) await s[st].put({ ...r, journeyId: null });
    }
  });
  if ((await getActiveJourneyId()) === id) {
    const rest = await listJourneys();
    await setActiveJourney(rest[0]?.id || null);
  }
}

export const getActiveJourneyId = () => getSetting('activeJourneyId', null);
export const setActiveJourney = (id) => setSetting('activeJourneyId', id);
export async function getActiveJourney() {
  return getJourney(await getActiveJourneyId());
}

/** Days until departure (positive) or since (negative); null if no date. `today` injectable. */
export function daysUntil(dateStr, today = new Date()) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - t) / 86400000);
}

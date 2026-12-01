// Prayer times by local astronomical calculation (FR-17).
// Never labelled as an official schedule. Method, zone and limits are always shown.
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const fixHour = (h) => ((h % 24) + 24) % 24;
const fixAngle = (a) => ((a % 360) + 360) % 360;

export const METHODS = {
  ummalqura: { name: 'Umm al-Qura (Arab Saudi)', fajr: 18.5, isha: { minutes: 90, ramadanMinutes: 120 } },
  kemenag: { name: 'Kemenag RI (Subuh 20°, Isya 18°)', fajr: 20, isha: { angle: 18 } },
  mwl: { name: 'Muslim World League (18°/17°)', fajr: 18, isha: { angle: 17 } },
};

export const CITIES = [
  { id: 'makkah', name: 'Makkah', lat: 21.4225, lng: 39.8262, offset: 3, zoneLabel: 'Waktu Saudi (UTC+3)', method: 'ummalqura' },
  { id: 'madinah', name: 'Madinah', lat: 24.4672, lng: 39.6111, offset: 3, zoneLabel: 'Waktu Saudi (UTC+3)', method: 'ummalqura' },
  { id: 'jeddah', name: 'Jeddah', lat: 21.4858, lng: 39.1925, offset: 3, zoneLabel: 'Waktu Saudi (UTC+3)', method: 'ummalqura' },
  { id: 'jakarta', name: 'Jakarta', lat: -6.2088, lng: 106.8456, offset: 7, zoneLabel: 'WIB (UTC+7)', method: 'kemenag' },
];

export const PRAYERS = [['fajr', 'Subuh'], ['sunrise', 'Terbit'], ['dhuhr', 'Zuhur'], ['asr', 'Asar'], ['maghrib', 'Magrib'], ['isha', 'Isya']];

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const RA = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L))));
  return { decl, eqt: eqt > 12 ? eqt - 24 : eqt < -12 ? eqt + 24 : eqt };
}

/** Is the given civil date in Ramadan per the Umm al-Qura calendar (if the runtime supports it)? */
export function isRamadan(y, m, d) {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
    return Number(parts.find((p) => p.type === 'month')?.value) === 9;
  } catch {
    return false;
  }
}

/**
 * Compute times for a local civil date (y, m, d) at lat/lng with a fixed UTC offset.
 * Returns hours (decimal, local) per prayer; null if the sun never reaches the angle.
 * asrFactor: 1 = standard (Syafi'i, Maliki, Hanbali), 2 = Hanafi.
 */
export function computeTimes({ y, m, d, lat, lng, offset, method = 'ummalqura', asrFactor = 1 }) {
  const M = METHODS[method];
  const jd = julian(y, m, d) - lng / 360;
  const at = (t) => sunPosition(jd + t / 24);
  const noon = (t) => fixHour(12 - at(t).eqt);
  const hourAngle = (angle, t, ccw) => {
    const { decl } = at(t);
    const c = (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)));
    if (c < -1 || c > 1) return null;
    const v = deg(Math.acos(c)) / 15;
    return noon(t) + (ccw ? -v : v);
  };
  const asrAt = (t) => {
    const { decl } = at(t);
    const a = -deg(Math.atan(1 / (asrFactor + Math.tan(rad(Math.abs(lat - decl))))));
    return hourAngle(a, t, false);
  };
  // two-pass refinement for better accuracy
  let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    t = {
      fajr: hourAngle(M.fajr, t.fajr ?? 5, true),
      sunrise: hourAngle(0.833, t.sunrise ?? 6, true),
      dhuhr: noon(t.dhuhr ?? 12),
      asr: asrAt(t.asr ?? 13),
      maghrib: hourAngle(0.833, t.maghrib ?? 18, false),
      isha: M.isha.angle ? hourAngle(M.isha.angle, t.isha ?? 18, false) : null,
    };
  }
  const adjust = offset - lng / 15;
  const out = {};
  for (const k of Object.keys(t)) out[k] = t[k] === null ? null : t[k] + adjust;
  if (M.isha.minutes) {
    const mins = isRamadan(y, m, d) && M.isha.ramadanMinutes ? M.isha.ramadanMinutes : M.isha.minutes;
    out.isha = out.maghrib === null ? null : out.maghrib + mins / 60;
  }
  return out;
}

/** Decimal hours → "HH:MM" (rounded to nearest minute). */
export function hhmm(h) {
  if (h === null || !Number.isFinite(h)) return '—';
  const total = Math.round(fixHour(h) * 60) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Today's date in a fixed-offset zone. */
export function dateInOffset(offset, now = new Date()) {
  const t = new Date(now.getTime() + offset * 3600000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

/* ---------------- Qibla ---------------- */
export const KAABA = { lat: 21.422487, lng: 39.826206 };

/** Initial great-circle bearing from point to the Ka'bah, degrees clockwise from true north. */
export function qiblaBearing(lat, lng) {
  const φ1 = rad(lat);
  const φ2 = rad(KAABA.lat);
  const Δλ = rad(KAABA.lng - lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return fixAngle(deg(Math.atan2(y, x)));
}

export function distanceKm(lat, lng) {
  const φ1 = rad(lat);
  const φ2 = rad(KAABA.lat);
  const a = Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(rad(KAABA.lng - lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function compassPoint(bearing) {
  const names = ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'];
  return names[Math.round(fixAngle(bearing) / 45) % 8];
}

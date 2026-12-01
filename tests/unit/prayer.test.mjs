import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { computeTimes, hhmm, CITIES, qiblaBearing, distanceKm, dateInOffset, isRamadan } from '../../js/features/prayer.js';

// Independent reference: the `adhan` library (MIT), used only in tests.
const require = createRequire(import.meta.url);
const adhan = require('adhan');

function reference(city, y, m, d, method) {
  const coords = new adhan.Coordinates(city.lat, city.lng);
  let params;
  if (method === 'ummalqura') params = adhan.CalculationMethod.UmmAlQura();
  else if (method === 'mwl') params = adhan.CalculationMethod.MuslimWorldLeague();
  else { params = adhan.CalculationMethod.Other(); params.fajrAngle = 20; params.ishaAngle = 18; }
  params.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
  params.rounding = adhan.Rounding.Nearest;
  const pt = new adhan.PrayerTimes(coords, new Date(Date.UTC(y, m - 1, d)), params);
  const toMin = (dt) => {
    const t = new Date(dt.getTime() + city.offset * 3600000);
    return t.getUTCHours() * 60 + t.getUTCMinutes();
  };
  return { fajr: toMin(pt.fajr), sunrise: toMin(pt.sunrise), dhuhr: toMin(pt.dhuhr), asr: toMin(pt.asr), maghrib: toMin(pt.maghrib), isha: toMin(pt.isha) };
}

const toMinutes = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const DATES = [[2026, 1, 15], [2026, 3, 20], [2026, 6, 21], [2026, 9, 23], [2026, 12, 21], [2027, 2, 15]];

for (const city of CITIES) {
  for (const method of [city.method, 'mwl']) {
    test(`FR-17 ${city.name} ${method}: within 2 minutes of independent reference`, () => {
      for (const [y, m, d] of DATES) {
        const ours = computeTimes({ y, m, d, lat: city.lat, lng: city.lng, offset: city.offset, method });
        const ref = reference(city, y, m, d, method);
        // adhan leaves the Umm al-Qura Ramadan rule (+30 min isha) to the caller
        if (method === 'ummalqura' && isRamadan(y, m, d)) ref.isha += 30;
        for (const k of Object.keys(ref)) {
          const diff = Math.abs(toMinutes(hhmm(ours[k])) - ref[k]);
          assert.ok(diff <= 2, `${city.name} ${y}-${m}-${d} ${k}: ours ${hhmm(ours[k])} vs ref ${Math.floor(ref[k] / 60)}:${ref[k] % 60} (${diff} min)`);
        }
      }
    });
  }
}

test('Umm al-Qura isha is 120 minutes after maghrib in Ramadan (when Intl supports the calendar)', () => {
  // 1 Ramadan 1448 ≈ 2027-02-08; check a mid-Ramadan date
  const c = CITIES[0];
  if (!isRamadan(2027, 2, 20)) return; // runtime without islamic-umalqura calendar
  const t = computeTimes({ y: 2027, m: 2, d: 20, lat: c.lat, lng: c.lng, offset: c.offset, method: 'ummalqura' });
  assert.equal(Math.round((t.isha - t.maghrib) * 60), 120);
});

test('hhmm formatting and date in fixed offset', () => {
  assert.equal(hhmm(4.999), '05:00');
  assert.equal(hhmm(null), '—');
  const { y, m, d } = dateInOffset(3, new Date(Date.UTC(2026, 11, 31, 22, 0)));
  assert.deepEqual([y, m, d], [2027, 1, 1]);
});

test('qibla bearing and distance', () => {
  const jkt = qiblaBearing(-6.2088, 106.8456);
  assert.ok(Math.abs(jkt - 295.15) < 0.5, `Jakarta ${jkt}`);           // widely published ≈295°
  const mad = qiblaBearing(24.4672, 39.6111);
  assert.ok(mad > 170 && mad < 180, `Madinah ${mad}`);                // roughly due south
  assert.ok(Math.abs(distanceKm(-6.2088, 106.8456) - 7920) < 60);
  assert.ok(distanceKm(21.4225, 39.8262) < 0.1);
});

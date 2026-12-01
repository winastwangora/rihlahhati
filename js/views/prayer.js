// FR-17: prayer times (calculated, not official) and qibla direction.
import { h, icon, fill } from '../core/dom.js';
import { announce } from '../core/a11y.js';
import { getSetting, setSetting } from '../core/storage.js';
import { CITIES, METHODS, PRAYERS, computeTimes, hhmm, dateInOffset, qiblaBearing, distanceKm, compassPoint, isRamadan } from '../features/prayer.js';

const fmtDate = ({ y, m, d }) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));

export async function prayerView() {
  const pref = await getSetting('prayerPrefs', {}).catch(() => ({}));
  let cityId = CITIES.some((c) => c.id === pref.cityId) ? pref.cityId : 'makkah';
  let asrFactor = pref.asrFactor === 2 ? 2 : 1;
  let dateStr = '';
  const out = h('div', { id: 'prayer-out', aria: { live: 'polite' } });

  const render = () => {
    const city = CITIES.find((c) => c.id === cityId);
    const today = dateInOffset(city.offset);
    const [y, m, d] = dateStr ? dateStr.split('-').map(Number) : [today.y, today.m, today.d];
    const isToday = y === today.y && m === today.m && d === today.d;
    const t = computeTimes({ y, m, d, lat: city.lat, lng: city.lng, offset: city.offset, method: city.method, asrFactor });
    const next = isToday ? PRAYERS.find(([k]) => k !== 'sunrise' && t[k] !== null && Math.round(t[k] * 60) > today.minutes)?.[0] : null;
    fill(out,
      h('div', { class: 'card' },
        h('p', { class: 'card__eyebrow' }, `${city.name} · ${fmtDate({ y, m, d })}`),
        h('table', { class: 'times' },
          h('caption', { class: 'visually-hidden' }, `Waktu salat ${city.name}, ${city.zoneLabel}`),
          h('tbody', {}, PRAYERS.map(([k, label]) => h('tr', { class: k === next ? 'is-next' : null, id: `pt-${k}` },
            h('th', { scope: 'row' }, label, k === next ? h('span', { class: 'badge' }, 'berikutnya') : null),
            h('td', {}, hhmm(t[k])))))),
        h('p', { class: 'meta-row' }, `Zona: ${city.zoneLabel}`),
        h('p', { class: 'meta-row', id: 'prayer-method' }, `Metode: ${METHODS[city.method].name}${city.method === 'ummalqura' && isRamadan(y, m, d) ? ' · Ramadan: Isya 120 menit setelah Magrib' : ''} · Asar ${asrFactor === 2 ? 'Hanafi' : 'standar'}`),
      ),
    );
  };

  const save = () => setSetting('prayerPrefs', { cityId, asrFactor }).catch(() => {});
  render();
  return h('section', {},
    h('h1', {}, 'Jadwal salat'),
    h('p', { class: 'banner', id: 'prayer-disclaimer' }, 'Hasil kalkulasi astronomis di perangkat, bukan jadwal resmi. Ikuti azan dan jadwal masjid setempat.'),
    h('div', { class: 'field' }, h('label', { for: 'prayer-city' }, 'Kota'),
      h('select', { id: 'prayer-city', class: 'input', onChange: (e) => { cityId = e.target.value; save(); render(); } }, CITIES.map((c) => h('option', { value: c.id, selected: c.id === cityId }, c.name)))),
    h('div', { class: 'field' }, h('label', { for: 'prayer-date' }, 'Tanggal'),
      h('input', { id: 'prayer-date', type: 'date', class: 'input', onChange: (e) => { dateStr = e.target.value; render(); } }),
      h('p', { class: 'field__hint' }, 'Kosongkan untuk hari ini menurut zona kota.')),
    h('div', { class: 'field' }, h('label', { for: 'prayer-asr' }, 'Perhitungan Asar'),
      h('select', { id: 'prayer-asr', class: 'input', onChange: (e) => { asrFactor = Number(e.target.value); save(); render(); } },
        h('option', { value: '1', selected: asrFactor === 1 }, 'Standar (bayangan 1×)'), h('option', { value: '2', selected: asrFactor === 2 }, 'Hanafi (bayangan 2×)'))),
    out,
    h('a', { class: 'list-item', href: '#/kiblat' }, icon('compass'), h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Arah kiblat')), icon('chevron-right', { size: 'sm' })),
  );
}

/* ----------------------------------------------------------------- qibla */
export async function qiblaView({ onLeave }) {
  let pos = null; // { lat, lng, label } — never stored
  let heading = null;
  const out = h('div', { id: 'qibla-out', aria: { live: 'polite' } });
  const sensorStatus = h('p', { class: 'field__hint', role: 'status', id: 'qibla-sensor-status' });
  const geoStatus = h('p', { class: 'field__hint', role: 'status', id: 'qibla-geo-status' });

  const render = () => {
    if (!pos) { fill(out, h('p', { class: 'field__hint' }, 'Pilih kota atau gunakan lokasi Anda.')); return; }
    const b = qiblaBearing(pos.lat, pos.lng);
    const km = distanceKm(pos.lat, pos.lng);
    const near = km < 1;
    const rot = heading === null ? b : b - heading;
    fill(out,
      h('div', { class: 'card qibla' },
        h('p', { class: 'card__eyebrow' }, pos.label),
        near
          ? h('p', { class: 'list-item__title' }, 'Anda sangat dekat dengan Ka\'bah. Hadapkan diri langsung ke Ka\'bah.')
          : [
            h('p', { class: 'qibla__deg', id: 'qibla-bearing' }, `${b.toFixed(1)}°`),
            h('p', {}, `dari arah utara, searah jarum jam (sekitar ${compassPoint(b)}). Jarak ±${Math.round(km).toLocaleString('id-ID')} km.`),
            dial(rot, heading !== null),
          ],
      ),
    );
  };

  const dial = (rotation, live) => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-100 -100 200 200');
    svg.setAttribute('class', 'qibla__dial');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', live ? `Panah menunjuk kiblat relatif terhadap arah perangkat` : `Panah kiblat ${rotation.toFixed(0)} derajat dari utara`);
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); svg.append(e); return e; };
    el('circle', { r: 92, class: 'qibla__ring' });
    const n = el('text', { x: 0, y: -72, 'text-anchor': 'middle', class: 'qibla__n' });
    n.textContent = live ? '▲' : 'U';
    const arrow = el('g', { transform: `rotate(${rotation})` });
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M0,-80 L12,-50 L4,-50 L4,40 L-4,40 L-4,-50 L-12,-50 Z');
    path.setAttribute('class', 'qibla__arrow');
    arrow.append(path);
    return svg;
  };

  const useGeo = () => {
    if (!('geolocation' in navigator)) { geoStatus.textContent = 'Perangkat tidak mendukung lokasi. Pilih kota secara manual.'; return; }
    geoStatus.textContent = 'Meminta lokasi…';
    navigator.geolocation.getCurrentPosition(
      (p) => {
        pos = { lat: p.coords.latitude, lng: p.coords.longitude, label: `Lokasi Anda (akurasi ±${Math.round(p.coords.accuracy)} m)` };
        geoStatus.textContent = 'Lokasi dipakai sekali dan tidak disimpan.';
        render();
      },
      () => { geoStatus.textContent = 'Izin lokasi ditolak atau tidak tersedia. Pilih kota secara manual.'; announce(geoStatus.textContent); },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };

  let listening = false;
  const onOrient = (e) => {
    let hdg = null;
    if (typeof e.webkitCompassHeading === 'number') hdg = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') hdg = (360 - e.alpha) % 360;
    if (hdg === null) return;
    heading = hdg;
    render();
  };
  const startSensor = async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') { sensorStatus.textContent = 'Izin sensor ditolak. Gunakan angka derajat di atas.'; return; }
      }
      if (!('ondeviceorientationabsolute' in window) && !('ondeviceorientation' in window)) { sensorStatus.textContent = 'Perangkat tidak memiliki kompas. Gunakan angka derajat atau penanda kiblat masjid.'; return; }
      window.addEventListener('deviceorientationabsolute', onOrient);
      window.addEventListener('deviceorientation', onOrient);
      listening = true;
      sensorStatus.textContent = 'Kompas aktif. Kalibrasi dengan menggerakkan ponsel membentuk angka 8. Jauhkan dari logam dan magnet.';
      setTimeout(() => { if (heading === null && listening) sensorStatus.textContent = 'Sensor tidak memberikan arah. Gunakan angka derajat atau penanda kiblat masjid.'; }, 3000);
    } catch {
      sensorStatus.textContent = 'Sensor tidak dapat digunakan. Gunakan angka derajat di atas.';
    }
  };
  onLeave(() => {
    window.removeEventListener('deviceorientationabsolute', onOrient);
    window.removeEventListener('deviceorientation', onOrient);
  });

  render();
  return h('section', {},
    h('h1', {}, 'Arah kiblat'),
    h('p', { class: 'page-intro' }, 'Arah dihitung dari koordinat. Di dalam masjid, ikuti penanda kiblat masjid.'),
    h('div', { class: 'field' }, h('label', { for: 'qibla-city' }, 'Kota'),
      h('select', {
        id: 'qibla-city', class: 'input',
        onChange: (e) => { const c = CITIES.find((x) => x.id === e.target.value); pos = c ? { lat: c.lat, lng: c.lng, label: c.name } : null; render(); },
      }, h('option', { value: '' }, 'Pilih kota…'), CITIES.map((c) => h('option', { value: c.id }, c.name)))),
    h('button', { type: 'button', class: 'btn btn--secondary', id: 'qibla-geo', onClick: useGeo }, icon('map-pin', { size: 'sm' }), 'Gunakan lokasi saya'),
    geoStatus,
    out,
    h('button', { type: 'button', class: 'btn btn--secondary', id: 'qibla-sensor', onClick: startSensor }, icon('compass', { size: 'sm' }), 'Gunakan kompas perangkat (opsional)'),
    sensorStatus,
    h('p', { class: 'field__hint' }, 'Kompas ponsel bisa tidak akurat karena interferensi magnet. Angka derajat tetap menjadi acuan.'),
  );
}

// FR-18: offline floor plans (only verified, licensed SVGs) + text landmark list.
import { h, icon, fill } from '../core/dom.js';
import { getMaps, isDraft } from '../core/content.js';
import { bindPanZoom } from '../features/panzoom.js';
import { notFoundView } from './notfound.js';

export async function mapsListView() {
  const { note, maps } = await getMaps();
  return h('section', {},
    h('h1', {}, 'Peta & denah'),
    h('p', { class: 'banner' }, note, ' Lokasi Anda tidak ditampilkan.'),
    h('ul', { class: 'list' }, maps.map((m) => h('li', {}, h('a', { class: 'list-item', href: `#/peta/${m.id}` },
      icon('map-pin'),
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__title' }, m.title),
        h('span', { class: 'list-item__meta' }, m.svg ? `Denah · versi ${m.versionDate}` : 'Denah belum tersedia · daftar landmark')),
      icon('chevron-right', { size: 'sm' }))))),
  );
}

export async function mapDetailView({ params }) {
  const { note, maps } = await getMaps();
  const m = maps.find((x) => x.id === params.id);
  if (!m) return notFoundView();
  const plan = h('div', { id: 'map-plan' });

  if (m.svg) {
    // Check the floor plan is available locally/online before showing the viewer.
    let ok = false;
    try { ok = (await fetch(`./${m.svg.path}`, { method: 'GET' })).ok; } catch { ok = false; }
    if (ok) {
      const inner = h('div', { class: 'map__inner' },
        h('img', { src: `./${m.svg.path}`, alt: `Denah ${m.title}. Lihat daftar landmark di bawah sebagai alternatif teks.`, width: m.svg.width, height: m.svg.height, class: 'map__img', draggable: 'false' }),
        m.landmarks.filter((l) => typeof l.x === 'number').map((l) => h('span', { class: 'map__marker', dataset: { lm: l.id }, aria: { hidden: 'true' }, title: l.name }, String(m.landmarks.indexOf(l) + 1))),
      );
      const viewport = h('div', { class: 'map__viewport', tabindex: '0', role: 'group', id: 'map-viewport', aria: { label: `Denah ${m.title}. Gunakan panah untuk menggeser, plus dan minus untuk memperbesar.` } }, inner);
      const zoomLabel = h('span', { class: 'field__hint', id: 'map-zoom', aria: { live: 'polite' } }, '100%');
      const pz = bindPanZoom(viewport, inner, (v) => { zoomLabel.textContent = `${Math.round(v.scale * 100)}%`; });
      // position markers (percent of the plan)
      for (const el of inner.querySelectorAll('.map__marker')) {
        const l = m.landmarks.find((x) => x.id === el.dataset.lm);
        el.style.left = `${l.x}%`;
        el.style.top = `${l.y}%`;
      }
      fill(plan,
        viewport,
        h('div', { class: 'toolbar' },
          h('button', { type: 'button', class: 'icon-btn', id: 'map-zoom-in', aria: { label: 'Perbesar' }, onClick: pz.zoomIn }, icon('plus')),
          h('button', { type: 'button', class: 'icon-btn', id: 'map-zoom-out', aria: { label: 'Perkecil' }, onClick: pz.zoomOut }, icon('minus')),
          h('button', { type: 'button', class: 'icon-btn', id: 'map-reset', aria: { label: 'Kembalikan ukuran' }, onClick: pz.reset }, icon('rotate-ccw')),
          zoomLabel),
        h('p', { class: 'meta-row', id: 'map-meta' }, `Sumber: ${m.source} · Lisensi: ${m.license} · Versi ${m.versionDate}`),
      );
    } else {
      fill(plan, h('p', { class: 'banner banner--info', id: 'map-missing' }, 'Denah belum diunduh. Buka Kesiapan offline untuk mengunduh paket peta, atau gunakan daftar landmark di bawah.'));
    }
  } else {
    fill(plan, h('p', { class: 'banner banner--info', id: 'map-missing' }, 'Denah yang sudah diperiksa sumber dan lisensinya belum tersedia. Gunakan daftar landmark di bawah dan ikuti petunjuk petugas.'));
  }

  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/peta' }, 'Peta'), '›', m.title, isDraft(m) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
    h('h1', {}, m.title),
    h('p', { class: 'field__hint' }, note),
    plan,
    h('h2', {}, 'Landmark'),
    h('ol', { class: 'landmarks', id: 'map-landmarks' }, m.landmarks.map((l) => h('li', {}, h('strong', {}, l.name), ` — ${l.description}`))),
  );
}

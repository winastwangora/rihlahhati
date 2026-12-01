// FR-14 Sirah Explorer and FR-13 Smart Fiqh Assistant.
import { h, icon, fill } from '../core/dom.js';
import { announce } from '../core/a11y.js';
import { getSites, getFiqhTree, getReferences, isDraft } from '../core/content.js';
import { getActiveJourney } from '../features/journeys.js';
import { createNavigator } from '../features/fiqh.js';
import { notFoundView } from './notfound.js';

const CAT_LABEL = { manasik: 'Bagian manasik', terkait: 'Terkait manasik (anjuran)', ziarah: 'Ziarah opsional' };
const CITY_LABEL = { makkah: 'Makkah', madinah: 'Madinah' };

/* ------------------------------------------------------------------ sirah */
export async function sitesView() {
  const sites = await getSites();
  let city = 'all';
  const list = h('ul', { class: 'list', aria: { label: 'Daftar lokasi' } });
  const render = () => fill(list, sites.filter((s) => city === 'all' || s.city === city).map((s) => h('li', {},
    h('a', { class: 'list-item', href: `#/sirah/${s.id}` },
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__title' }, s.name),
        h('span', { class: 'list-item__meta' }, `${CITY_LABEL[s.city]} · ${CAT_LABEL[s.category]}`)),
      isDraft(s) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null,
      icon('chevron-right', { size: 'sm' })))));
  const chips = h('div', { class: 'chip-row', role: 'group', aria: { label: 'Kota' } }, [['all', 'Semua'], ['makkah', 'Makkah'], ['madinah', 'Madinah']].map(([k, t]) => h('button', {
    type: 'button', class: 'chip', aria: { pressed: String(k === city) },
    onClick: (e) => { city = k; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); render(); },
  }, t)));
  render();
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Belajar'), '›', 'Sirah'),
    h('h1', {}, 'Jelajah sejarah & sirah'),
    h('p', { class: 'page-intro' }, 'Bedakan tempat yang menjadi bagian manasik dengan tempat ziarah opsional.'),
    chips, list,
  );
}

export async function siteDetailView({ params }) {
  const [sites, refs] = await Promise.all([getSites(), getReferences()]);
  const s = sites.find((x) => x.id === params.id);
  if (!s) return notFoundView();
  const refById = new Map(refs.map((r) => [r.id, r]));
  const sec = (label, text) => h('div', { class: 'lesson-section' }, h('span', { class: 'label-tag' }, label), h('p', {}, text));
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/sirah' }, 'Sirah'), '›', CITY_LABEL[s.city], isDraft(s) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
    h('h1', {}, s.name),
    h('p', { lang: 'ar', dir: 'rtl' }, s.nameAr),
    h('div', { class: ['card', s.category === 'ziarah' ? 'card--accent' : null], id: 'site-visit' },
      h('p', { class: 'card__eyebrow' }, CAT_LABEL[s.category]),
      h('p', {}, s.visit)),
    s.disputed ? h('p', { class: 'banner', id: 'site-disputed' }, `Riwayat diperselisihkan: ${s.disputed.note}`) : null,
    sec('SEJARAH · PERIODE', s.period),
    sec('SEJARAH', s.history),
    sec('HIKMAH', s.hikmah),
    sec('ADAB', s.adab),
    h('div', { class: 'card' }, h('h2', {}, 'Rujukan'),
      s.referenceIds.length ? h('ul', {}, s.referenceIds.map((id) => h('li', {}, h('a', { href: `#/sumber?ref=${id}` }, refById.get(id)?.title || id)))) : h('p', { class: 'field__hint' }, 'Rujukan belum ditetapkan.')),
    s.photos.length === 0 ? h('p', { class: 'field__hint' }, 'Foto berlisensi belum tersedia.') : null,
  );
}

/* ------------------------------------------------------------------- fiqh */
export async function fiqhView() {
  const [tree, refs, journey] = await Promise.all([getFiqhTree(), getReferences(), getActiveJourney().catch(() => null)]);
  const refById = new Map(refs.map((r) => [r.id, r]));
  const nav = createNavigator(tree);
  const box = h('div', { id: 'fiqh-box' });

  const render = (focus = true) => {
    const n = nav.current();
    const trail = nav.trail();
    fill(box,
      trail.length ? h('ol', { class: 'fiqh-trail', aria: { label: 'Pilihan Anda' } }, trail.map((t) => h('li', {}, t))) : null,
      n.type === 'question'
        ? h('fieldset', { class: 'card' },
          h('legend', { class: 'fiqh-q', tabindex: '-1', id: 'fiqh-focus' }, n.question),
          h('div', { class: 'stack' }, n.options.map((o, i) => h('button', {
            type: 'button', class: 'btn btn--secondary btn--block', id: `fiqh-opt-${i}`,
            onClick: () => { nav.choose(i); render(); },
          }, o.label))))
        : h('div', { class: 'card card--accent' },
          h('p', { class: 'card__eyebrow', tabindex: '-1', id: 'fiqh-focus' }, n.type === 'answer' ? 'Jawaban terkurasi' : 'Rujukan pembimbing', isDraft({ review: { status: n.reviewStatus } }) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
          h('p', { id: 'fiqh-answer' }, n.answer),
          n.madhhabNote ? h('p', {}, h('strong', {}, 'Konteks mazhab: '), n.madhhabNote) : null,
          n.limits ? h('p', { class: 'field__hint' }, n.limits) : null,
          n.referenceIds?.length ? h('ul', {}, n.referenceIds.map((id) => h('li', {}, h('a', { href: `#/sumber?ref=${id}` }, refById.get(id)?.title || id)))) : null,
          n.link ? h('a', { class: 'btn', href: n.link }, icon('life-buoy', { size: 'sm' }), 'Buka Bantuan') : null,
          journey?.contact?.phone
            ? h('a', { class: 'btn btn--secondary', href: `tel:${journey.contact.phone.replace(/[^+0-9]/g, '')}`, id: 'fiqh-call' }, icon('phone', { size: 'sm' }), `Hubungi ${journey.contact.name || 'pembimbing'}`)
            : h('p', { class: 'field__hint' }, 'Simpan kontak pembimbing di Perjalanan saya agar bisa dihubungi dari sini.'),
        ),
      h('div', { class: 'form-actions' },
        nav.depth() > 0 ? h('button', { type: 'button', class: 'btn btn--secondary', id: 'fiqh-back', onClick: () => { nav.back(); render(); } }, '← Kembali') : null,
        nav.depth() > 0 ? h('button', { type: 'button', class: 'btn btn--secondary', id: 'fiqh-restart', onClick: () => { nav.restart(); render(); } }, 'Mulai dari awal') : null,
      ),
    );
    if (focus) { box.querySelector('#fiqh-focus')?.focus(); announce(n.type === 'question' ? n.question : 'Jawaban ditampilkan'); }
  };
  render(false);
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Belajar'), '›', 'Fikih'),
    h('h1', {}, 'Asisten fikih'),
    h('p', { class: 'banner' }, 'Pilih jawaban yang paling sesuai. Asisten hanya menampilkan jawaban yang dikurasi; kasus lain diarahkan ke pembimbing. Pilihan Anda tidak disimpan.'),
    box,
  );
}

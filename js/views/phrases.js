// FR-15: practical Arabic phrases (offline, large display, no audio required).
import { h, icon, fill } from '../core/dom.js';
import { getPhrases, isDraft } from '../core/content.js';
import { normalize } from '../features/search.js';
import { notFoundView } from './notfound.js';

export const PHRASE_CATEGORIES = [['all', 'Semua'], ['bantuan', 'Bantuan'], ['hotel', 'Hotel'], ['rombongan', 'Rombongan'], ['transportasi', 'Transportasi'], ['arah', 'Arah'], ['kesehatan', 'Kesehatan'], ['makanan', 'Makanan']];

export async function phrasesView() {
  const { note, phrases } = await getPhrases();
  let cat = 'all';
  let text = '';
  const list = h('ul', { class: 'list', aria: { label: 'Daftar frasa' } });
  const render = () => {
    const t = normalize(text);
    const shown = phrases.filter((p) => (cat === 'all' || p.category === cat) && (!t || normalize(`${p.indonesian} ${p.transliteration}`).includes(t) || p.arabic.includes(text.trim())));
    fill(list, shown.length ? shown.map((p) => h('li', { class: 'card phrase', id: `phrase-${p.id}` },
      h('p', { lang: 'ar', dir: 'rtl', class: 'phrase__ar' }, p.arabic),
      h('p', { class: 'translit' }, p.transliteration),
      h('p', { class: 'list-item__title' }, p.indonesian),
      h('div', { class: 'meta-row' },
        isDraft(p) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null,
        h('a', { class: 'btn btn--secondary btn--sm', href: `#/frasa/${p.id}` }, icon('maximize', { size: 'sm' }), 'Tampilkan besar')),
    )) : h('li', { class: 'state' }, 'Tidak ada frasa yang cocok.'));
  };
  const chips = h('div', { class: 'chip-row', role: 'group', aria: { label: 'Kategori frasa' } }, PHRASE_CATEGORIES.map(([k, t]) => h('button', {
    type: 'button', class: 'chip', aria: { pressed: String(k === cat) },
    onClick: (e) => { cat = k; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); render(); },
  }, t)));
  render();
  return h('section', {},
    h('h1', {}, 'Bahasa Arab praktis'),
    h('p', { class: 'page-intro' }, 'Tunjukkan layar kepada lawan bicara. Audio tidak diperlukan.'),
    h('p', { class: 'banner' }, note),
    h('div', { class: 'field' }, h('label', { for: 'phrase-search' }, 'Cari frasa'), h('input', { id: 'phrase-search', class: 'input', type: 'search', autocomplete: 'off', onInput: (e) => { text = e.target.value; render(); } })),
    chips,
    list,
  );
}

export async function phraseLargeView({ params }) {
  const { phrases } = await getPhrases();
  const p = phrases.find((x) => x.id === params.id);
  if (!p) return notFoundView();
  return h('section', { class: 'help-card' },
    h('a', { class: 'btn btn--secondary no-print', href: '#/frasa' }, '← Frasa'),
    h('h1', { class: 'visually-hidden' }, p.indonesian),
    h('div', { class: 'help-card__phrase' },
      h('p', { lang: 'ar', dir: 'rtl', class: 'help-card__ar phrase__huge' }, p.arabic),
      h('p', { class: 'help-card__id' }, p.indonesian),
      h('p', { class: 'translit' }, p.transliteration)),
    isDraft(p) ? h('p', { class: 'field__hint' }, 'DRAFT · frasa belum diperiksa penutur bahasa Arab.') : null,
  );
}

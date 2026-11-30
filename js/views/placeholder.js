import { h, icon } from '../core/dom.js';

/** Honest empty state for features not built yet. */
export function placeholderView(title, description, phase) {
  return () => h('section', {},
    h('h1', {}, title),
    h('p', { class: 'page-intro' }, description),
    h('div', { class: 'state' },
      icon('info'),
      h('p', {}, `Fitur ini belum tersedia. Dijadwalkan pada ${phase}.`),
      h('a', { class: 'btn btn--secondary', href: '#/' }, 'Kembali ke Beranda'),
    ),
  );
}

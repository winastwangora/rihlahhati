import { h, icon } from '../core/dom.js';

export function notFoundView() {
  return h('section', { class: 'state' },
    icon('compass'),
    h('h1', {}, 'Halaman tidak ditemukan'),
    h('p', {}, 'Alamat ini tidak tersedia di aplikasi.'),
    h('a', { class: 'btn', href: '#/' }, 'Ke Beranda'),
  );
}

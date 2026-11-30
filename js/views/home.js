import { h, icon } from '../core/dom.js';
import { readMirror } from '../core/storage.js';
import { readinessCard } from './offline.js';
import { resumeCard } from './ritual.js';
import { findResumable } from '../features/ritual-store.js';

function tile(href, iconName, label) {
  return h('a', { class: 'tile', href }, icon(iconName), h('span', {}, label));
}

export async function homeView() {
  const prefs = readMirror();
  let resumable = null;
  try { resumable = await findResumable(); } catch { /* storage unavailable */ }

  if (prefs.senior) {
    // Senior Mode: simplified home (FR-10)
    return h('section', {},
      h('h1', {}, 'Assalamu\'alaikum'),
      h('p', { class: 'page-intro' }, 'Pilih yang ingin Anda buka.'),
      resumable ? resumeCard(resumable) : null,
      h('div', { class: 'senior-grid' },
        tile('#/belajar', 'book-open', 'Belajar'),
        tile('#/ibadah', 'compass', 'Panduan Ibadah'),
        tile('#/doa', 'hand-heart', 'Doa'),
        tile('#/bantuan', 'life-buoy', 'Bantuan'),
      ),
    );
  }

  return h('section', {},
    h('h1', {}, 'Assalamu\'alaikum'),
    h('p', { class: 'page-intro' }, 'Pendamping belajar dan perjalanan umrah Anda. Melengkapi, bukan menggantikan, pembimbing ibadah.'),

    resumable ? resumeCard(resumable) : null,

    h('div', { class: 'card card--accent' },
      h('p', { class: 'card__eyebrow' }, 'Tahap perjalanan'),
      h('h2', {}, 'Belum diatur'),
      h('p', {}, 'Pengaturan perjalanan tersedia pada tahap berikutnya. Anda tetap dapat belajar tanpa akun.'),
    ),

    await readinessCard({ compact: true }),

    h('div', { class: 'card' },
      h('p', { class: 'card__eyebrow' }, 'Belajar'),
      h('h2', {}, 'Umrah Academy'),
      h('p', {}, '16 modul dari memahami umrah hingga setelah pulang.'),
      h('a', { class: 'btn btn--secondary', href: '#/belajar' }, 'Buka katalog', icon('chevron-right', { size: 'sm' })),
    ),

    h('h2', {}, 'Akses cepat'),
    h('div', { class: 'grid-2' },
      tile('#/ibadah', 'compass', 'Mode Ibadah'),
      tile('#/bantuan', 'life-buoy', 'Bantuan'),
    ),
  );
}

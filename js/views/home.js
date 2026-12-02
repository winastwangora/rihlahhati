import { h, icon, iconChip } from '../core/dom.js';
import { readMirror } from '../core/storage.js';
import { readinessCard } from './offline.js';
import { resumeCard } from './ritual.js';
import { findResumable } from '../features/ritual-store.js';
import { getActiveJourney, setPhase } from '../features/journeys.js';
import { journeyCard } from './journeys.js';
import { announce } from '../core/a11y.js';
import { listProgress } from '../features/learning.js';
import { getLesson } from '../core/content.js';
import { programHomeCard } from './program.js';

function tile(href, iconName, label, tone = 'teal', sub = '') {
  return h('a', { class: 'tile', href, dataset: { tone } },
    iconChip(iconName, tone),
    h('span', {}, label, sub ? h('span', { class: 'tile__sub' }, sub) : null));
}

function greeting(d = new Date()) {
  const hr = d.getHours();
  if (hr < 4) return 'Selamat malam';
  if (hr < 11) return 'Selamat pagi';
  if (hr < 15) return 'Selamat siang';
  if (hr < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function hero(subtitle) {
  return h('header', { class: 'hero' },
    h('div', { class: 'hero__body' },
      h('p', { class: 'hero__greet' }, greeting()),
      h('p', { class: 'hero__ar', lang: 'ar', dir: 'rtl' }, 'السَّلَامُ عَلَيْكُمْ'),
      h('h1', {}, 'Assalamu\'alaikum'),
      h('p', {}, subtitle)),
    h('img', { class: 'hero__art', src: './assets/illustrations/hero.svg', alt: '', width: 360, height: 220, decoding: 'async' }),
  );
}

export async function homeView() {
  const prefs = readMirror();
  let resumable = null;
  let journey = null;
  try { [resumable, journey] = await Promise.all([findResumable(), getActiveJourney()]); } catch { /* storage unavailable */ }

  if (prefs.senior) {
    // Senior Mode: simplified home (FR-10)
    return h('section', {},
      hero('Pilih yang ingin Anda buka.'),
      resumable ? resumeCard(resumable) : null,
      h('div', { class: 'senior-grid' },
        tile('#/belajar', 'graduation-cap', 'Belajar', 'teal'),
        tile('#/ibadah', 'compass', 'Panduan Ibadah', 'sky'),
        tile('#/doa', 'hand-heart', 'Doa', 'violet'),
        tile('#/bantuan', 'life-buoy', 'Bantuan', 'saffron'),
      ),
    );
  }

  return h('section', {},
    hero('Pendamping belajar dan perjalanan umrah Anda. Melengkapi, bukan menggantikan, pembimbing ibadah.'),

    resumable ? resumeCard(resumable) : null,
    await programHomeCard().catch(() => null),

    journey
      ? journeyCard(journey, async (phase) => { await setPhase(journey.id, phase); announce('Tahap perjalanan disimpan'); })
      : h('div', { class: 'card card--accent' },
        h('p', { class: 'card__eyebrow' }, 'Perjalanan'),
        h('h2', {}, 'Belum ada perjalanan'),
        h('p', {}, 'Anda tetap dapat belajar tanpa mengisi apa pun.'),
        h('a', { class: 'btn btn--secondary', href: '#/perjalanan/baru' }, 'Siapkan perjalanan'),
      ),

    await readinessCard({ compact: true }),

    await continueLearningCard(),

    h('div', { class: 'section-title' }, h('h2', {}, 'Akses cepat')),
    h('div', { class: 'grid-2 quick-grid' },
      tile('#/belajar', 'graduation-cap', 'Belajar', 'teal', '16 modul'),
      tile('#/ibadah', 'compass', 'Mode Ibadah', 'sky', 'Tawaf & sa\'i'),
      tile('#/doa', 'hand-heart', 'Doa & zikir', 'violet', 'Tasbih'),
      tile('#/jurnal', 'notebook-pen', 'Jurnal', 'rose', 'Muhasabah'),
      tile('#/salat', 'clock', 'Jadwal salat', 'teal', 'Kiblat'),
      tile('#/bantuan', 'life-buoy', 'Bantuan', 'saffron', 'Kartu hotel'),
    ),
  );
}

async function continueLearningCard() {
  let last = null;
  try {
    const all = (await listProgress()).filter((p) => p.status === 'in_progress').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (all[0]) last = await getLesson(all[0].lessonId);
  } catch { /* ignore */ }
  return h('div', { class: 'card card--row' },
    iconChip('book-open', 'teal'),
    h('div', { class: 'card__main' },
    h('p', { class: 'card__eyebrow' }, 'Belajar'),
    last ? h('h2', {}, last.title) : h('h2', {}, 'Umrah Academy'),
    h('p', {}, last ? 'Lanjutkan pelajaran terakhir Anda.' : '16 modul dari memahami umrah hingga setelah pulang.'),
    last
      ? h('a', { class: 'btn', id: 'continue-learning', href: `#/belajar/${last.moduleId}/${last.id}` }, 'Lanjutkan belajar', icon('chevron-right', { size: 'sm' }))
      : h('a', { class: 'btn btn--secondary', href: '#/belajar' }, 'Buka katalog', icon('chevron-right', { size: 'sm' }))),
  );
}

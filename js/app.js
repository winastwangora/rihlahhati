import { createRouter } from './router.js';
import { h, icon, clear } from './core/dom.js';
import { announce, focusHeading } from './core/a11y.js';
import { loadPrefs, applyPrefs, readMirror } from './core/storage.js';
import { registerSW, events as swEvents, applyUpdate } from './core/offline.js';
import { getBuildInfo } from './core/content.js';
import { routes, notFound } from './views/index.js';
import './core/install.js';
import { mountAudioPlayer } from './views/audio-player.js';
import { getSetting } from './core/storage.js';
import { navigate } from './router.js';

const main = document.getElementById('main');
const router = createRouter(routes, { notFound });
let firstRender = true;
let renderToken = 0;
let leaveHandlers = [];

function runLeaveHandlers() {
  const hs = leaveHandlers;
  leaveHandlers = [];
  for (const fn of hs) { try { fn(); } catch (e) { console.error(e); } }
}

applyPrefs(readMirror());

async function render() {
  const token = ++renderToken;
  const { route, params, query } = router.resolve(location.hash);

  for (const a of document.querySelectorAll('.bottom-nav a')) {
    if (a.dataset.tab === route.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }

  runLeaveHandlers();
  const myHandlers = [];
  const onLeave = (fn) => myHandlers.push(fn);
  let view;
  try {
    view = await route.view({ params, query, onLeave });
  } catch (err) {
    console.error(err);
    view = h('section', { class: 'state' },
      icon('triangle-alert'),
      h('h1', {}, 'Halaman gagal dimuat'),
      h('p', {}, 'Coba muat ulang. Jika masih gagal, buka Lainnya → Kesiapan offline.'),
      h('a', { class: 'btn btn--secondary', href: '#/' }, 'Kembali ke Beranda'),
    );
  }
  if (token !== renderToken) { myHandlers.forEach((fn) => fn()); return; } // a newer navigation won
  leaveHandlers = myHandlers;

  clear(main).append(await devBanner(), view);
  const title = main.querySelector('h1')?.textContent;
  document.title = title ? `${title} · Rihlah Hati` : 'Rihlah Hati';
  if (!firstRender) {
    window.scrollTo(0, 0);
    focusHeading(main);
    announce(`Halaman ${title || ''}`);
  }
  firstRender = false;
}

async function devBanner() {
  const info = await getBuildInfo();
  if (info.mode === 'production') return '';
  return h('div', { class: 'banner', role: 'note' },
    icon('triangle-alert', { size: 'sm' }),
    h('p', {}, h('strong', {}, 'DRAFT · Mode pengembangan. '),
      'Konten belum ditelaah ahli dan bukan panduan ibadah yang disahkan.'),
  );
}

function updateNetStatus() {
  const el = document.getElementById('net-status');
  clear(el);
  if (!navigator.onLine) el.append(icon('wifi-off', { size: 'sm' }), 'Offline');
}

function showUpdateBar() {
  const slot = document.getElementById('update-slot');
  if (slot.childElementCount) return;
  const msg = h('p', {}, 'Versi baru tersedia. Perbarui sekarang?');
  const later = h('button', { type: 'button', class: 'btn btn--secondary', onClick: () => slot.replaceChildren() }, 'Nanti');
  const now = h('button', {
    type: 'button', class: 'btn', onClick: async () => {
      const res = await applyUpdate();
      if (res.reason === 'ritual-active') {
        msg.textContent = 'Pembaruan ditunda sampai sesi ibadah selesai.';
        now.remove();
      }
    },
  }, 'Perbarui');
  slot.append(h('div', { class: 'update-bar', role: 'region', aria: { label: 'Pembaruan aplikasi' } }, msg, later, now));
}

// Skip link must not change the hash (it would be routed as a page).
document.querySelector('.skip-link')?.addEventListener('click', (e) => {
  e.preventDefault();
  main.focus();
});

window.addEventListener('hashchange', render);
window.addEventListener('online', updateNetStatus);
window.addEventListener('offline', updateNetStatus);
swEvents.addEventListener('update-available', showUpdateBar);

updateNetStatus();
mountAudioPlayer(document.getElementById('audio-slot'));
// First launch: show onboarding unless a deep link was opened.
const onboardedMirror = (() => { try { return localStorage.getItem('rh.onboarded') === '1'; } catch { return false; } })();
(onboardedMirror ? Promise.resolve(true) : getSetting('onboarded', false).catch(() => true))
  .then((done) => {
    if (!done && (location.hash === '' || location.hash === '#/' || location.hash === '#')) navigate('/mulai');
    else render();
  });
loadPrefs().then(applyPrefs).catch(() => { /* IDB unavailable: mirror/defaults stay */ });
registerSW();

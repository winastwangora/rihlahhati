// PWA install hint (PRD §7.3): Android prompt when offered; iOS instructions otherwise.
import { h } from './dom.js';

let deferred = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });

const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function installHint() {
  if (isStandalone()) return null;
  const card = h('div', { class: 'card' }, h('h2', {}, 'Pasang di layar utama'));
  if (deferred) {
    card.append(
      h('p', {}, 'Pasang aplikasi agar mudah dibuka tanpa internet.'),
      h('button', { type: 'button', class: 'btn', onClick: async () => { deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; } }, 'Pasang aplikasi'),
    );
  } else if (isIOS()) {
    card.append(h('ol', {}, h('li', {}, 'Buka di Safari.'), h('li', {}, 'Ketuk tombol Bagikan.'), h('li', {}, 'Pilih "Tambahkan ke Layar Utama".')));
  } else {
    card.append(h('p', {}, 'Gunakan menu browser, lalu pilih "Pasang aplikasi" atau "Tambahkan ke layar utama".'));
  }
  return card;
}

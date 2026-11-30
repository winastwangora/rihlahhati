import { h, icon } from '../core/dom.js';
import { getShellStatus, events } from '../core/offline.js';
import { storageInfo, requestPersistence } from '../core/storage.js';

const LABELS = {
  ready: ['Siap offline', 'Paket inti lengkap dan terverifikasi di perangkat ini.'],
  partial: ['Belum lengkap', 'Sebagian berkas belum tersimpan. Sambungkan internet lalu buka ulang aplikasi.'],
  installing: ['Sedang disiapkan', 'Paket inti sedang diunduh dan diverifikasi. Tetap terhubung ke internet.'],
  unsupported: ['Tidak didukung', 'Browser ini tidak mendukung mode offline. Gunakan Chrome (Android) atau Safari (iOS) versi terbaru.'],
};

/** Card used on Home and the offline screen. Never shows "ready" unless every file is cached. */
export async function readinessCard({ compact = false } = {}) {
  const card = h('div', { class: 'card', aria: { live: 'polite' } });
  const fill = async () => {
    const s = await getShellStatus();
    const [title, text] = LABELS[s.state] || LABELS.installing;
    card.replaceChildren(
      h('p', { class: 'card__eyebrow' }, 'Kesiapan offline'),
      h('h2', {}, icon(s.state === 'ready' ? 'circle-check' : 'download', { size: 'sm' }), ' ', title),
      h('p', {}, text),
      s.total ? h('p', { class: 'meta-row' }, `${s.cached}/${s.total} berkas · versi ${s.version}`) : null,
      compact ? h('a', { class: 'btn btn--secondary', href: '#/offline' }, 'Detail') : null,
    );
  };
  await fill();
  events.addEventListener('status-changed', () => { if (card.isConnected) fill(); });
  return card;
}

function fmtBytes(n) {
  if (n == null) return '—';
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export async function offlineView() {
  const info = await storageInfo();
  const persistStatus = h('p', { class: 'field__hint', role: 'status' });
  return h('section', {},
    h('h1', {}, 'Kesiapan offline'),
    await readinessCard(),
    h('div', { class: 'card' },
      h('h2', {}, 'Penyimpanan perangkat'),
      h('p', {}, `Terpakai ${fmtBytes(info.usage)} dari kuota ${fmtBytes(info.quota)}.`),
      h('p', {}, info.persisted
        ? 'Browser menandai penyimpanan sebagai persisten.'
        : 'Penyimpanan belum persisten: browser atau sistem dapat menghapus data saat ruang hampir habis. Buat cadangan secara berkala.'),
      info.persisted ? null : h('button', {
        type: 'button', class: 'btn btn--secondary',
        onClick: async () => {
          const ok = await requestPersistence();
          persistStatus.textContent = ok ? 'Permintaan diterima browser.' : 'Browser tidak memberi izin. Ini tidak dijamin di semua perangkat.';
        },
      }, 'Minta penyimpanan persisten'),
      persistStatus,
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Tes mode pesawat'),
      h('ol', {},
        h('li', {}, 'Pastikan status di atas "Siap offline".'),
        h('li', {}, 'Tutup aplikasi sepenuhnya.'),
        h('li', {}, 'Aktifkan mode pesawat.'),
        h('li', {}, 'Buka aplikasi dan periksa Beranda serta Belajar.'),
        h('li', {}, 'Matikan mode pesawat setelah selesai.'),
      ),
      h('p', { class: 'field__hint' }, 'Paket audio, peta dan simulasi akan tersedia sebagai unduhan terpisah pada tahap berikutnya.'),
    ),
  );
}

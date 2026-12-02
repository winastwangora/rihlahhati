import { h, icon, fill, iconChip } from '../core/dom.js';
import { getShellStatus, events, hasActiveRitualSession } from '../core/offline.js';
import { packageManager, getRecord, getAssetManifest } from '../core/packages-runtime.js';
import { deriveState } from '../features/packages.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { storageInfo, requestPersistence } from '../core/storage.js';

const LABELS = {
  ready: ['Siap offline', 'Paket inti lengkap dan terverifikasi di perangkat ini.'],
  partial: ['Belum lengkap', 'Sebagian berkas belum tersimpan. Sambungkan internet lalu buka ulang aplikasi.'],
  installing: ['Sedang disiapkan', 'Paket inti sedang diunduh dan diverifikasi. Tetap terhubung ke internet.'],
  unsupported: ['Tidak didukung', 'Browser ini tidak mendukung mode offline. Gunakan Chrome (Android) atau Safari (iOS) versi terbaru.'],
};

/** Card used on Home and the offline screen. Never shows "ready" unless every file is cached. */
export async function readinessCard({ compact = false } = {}) {
  const card = h('div', { class: 'card card--row', aria: { live: 'polite' } });
  const refresh = async () => {
    const s = await getShellStatus();
    const [title, text] = LABELS[s.state] || LABELS.installing;
    const ok = s.state === 'ready';
    fill(card,
      iconChip(ok ? 'shield-check' : s.state === 'unsupported' ? 'wifi-off' : 'download', ok ? 'teal' : 'saffron'),
      h('div', { class: 'card__main' },
        h('p', { class: 'card__eyebrow' }, 'Kesiapan offline'),
        h('h2', {}, title),
        h('p', {}, text),
        s.total ? h('p', { class: 'meta-row' }, `${s.cached}/${s.total} berkas · versi ${s.version}`) : null,
        compact ? h('a', { class: 'btn btn--secondary', href: '#/offline' }, 'Detail') : null),
    );
  };
  await refresh();
  events.addEventListener('status-changed', () => { if (card.isConnected) refresh(); });
  return card;
}

function fmtBytes(n) {
  if (n == null) return '—';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const PKG_STATE = {
  not_installed: 'Belum diunduh',
  downloading: 'Mengunduh…',
  ready: 'Siap',
  partial: 'Belum lengkap',
  failed: 'Gagal',
  update_available: 'Pembaruan tersedia',
};

function packageCard(pkg) {
  const card = h('li', { class: 'card pkg', id: `pkg-${pkg.id}`, dataset: { pkg: pkg.id } });
  let progress = null;

  const run = async (label) => {
    progress = { done: 0, total: pkg.files.length };
    await fillCard();
    announce(`${label} ${pkg.title}`);
    try {
      await packageManager().install(pkg, { onProgress: (p) => { progress = p; updateProgress(); } });
      announce(`${pkg.title} siap offline`);
    } catch (e) {
      announce(`${pkg.title}: ${e.message}`);
    }
    progress = null;
    await fillCard();
  };

  const updateProgress = () => {
    const bar = card.querySelector('progress');
    const txt = card.querySelector('.pkg__progress-text');
    if (bar && progress) { bar.value = progress.done; bar.max = progress.total; }
    if (txt && progress) txt.textContent = `${progress.done}/${progress.total} berkas`;
  };

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Hapus ${pkg.title}?`,
      message: 'Berkas paket ini dihapus dari perangkat. Jurnal, progres belajar dan sesi ibadah Anda tidak terhapus. Anda bisa mengunduhnya lagi saat online.',
      confirmLabel: 'Hapus paket', destructive: true,
    });
    if (!ok) return;
    await packageManager().remove(pkg.id);
    announce(`${pkg.title} dihapus`);
    await fillCard();
  };

  async function fillCard() {
    const focusedId = document.activeElement?.id;
    const rec = await getRecord(pkg.id).catch(() => null);
    let state = progress ? 'downloading' : deriveState(pkg, rec);
    if (state === 'downloading' && !progress) {
      // Download started earlier: reattach if still running, else it was interrupted.
      if (packageManager().isRunning(pkg.id)) { run('Melanjutkan'); return; }
      state = rec.downloaded > 0 ? 'partial' : 'failed';
    }
    const ritualActive = state === 'update_available' ? await hasActiveRitualSession() : false;
    const btn = (id, label, onClick, cls = 'btn btn--secondary', extra = {}) =>
      h('button', { type: 'button', id: `pkg-${pkg.id}-${id}`, class: cls, onClick, ...extra }, label);

    fill(card,
      h('div', { class: 'pkg__head' },
        h('h3', {}, pkg.title),
        h('span', { class: `badge pkg__state pkg__state--${state}`, dataset: { state } }, PKG_STATE[state]),
      ),
      h('p', { class: 'list-item__meta' }, `${pkg.description} · ${fmtBytes(pkg.bytes)} · ${pkg.files.length} berkas · versi ${pkg.version}`),
      rec?.version && rec.version !== pkg.version && state !== 'downloading' ? h('p', { class: 'field__hint' }, `Versi terpasang ${rec.version} tetap dipakai sampai versi baru selesai diverifikasi.`) : null,
      rec?.lastError && (state === 'partial' || state === 'failed') ? h('p', { class: 'pkg__error', role: 'alert' }, rec.lastError, rec.downloaded ? ` (${rec.downloaded}/${pkg.files.length} berkas sudah terverifikasi)` : '') : null,
      state === 'downloading' ? h('div', { class: 'pkg__progress' },
        h('label', { for: `pkg-${pkg.id}-progress` }, 'Progres unduhan'),
        h('progress', { id: `pkg-${pkg.id}-progress`, max: progress.total, value: progress.done }),
        h('span', { class: 'pkg__progress-text', aria: { live: 'polite' } }, `${progress.done}/${progress.total} berkas`)) : null,
      rec?.verifiedAt && state === 'ready' ? h('p', { class: 'meta-row' }, `Diverifikasi ${new Date(rec.verifiedAt).toLocaleString('id-ID')}`) : null,
      ritualActive ? h('p', { class: 'field__hint' }, 'Pembaruan ditunda selama sesi ibadah aktif.') : null,
      h('div', { class: 'pkg__actions' },
        state === 'not_installed' ? btn('install', 'Unduh', () => run('Mengunduh'), 'btn') : null,
        state === 'partial' || state === 'failed' ? btn('retry', 'Coba lagi', () => run('Mengulang unduhan'), 'btn') : null,
        state === 'update_available' ? btn('update', 'Perbarui', () => run('Memperbarui'), 'btn', { disabled: ritualActive }) : null,
        state !== 'not_installed' && state !== 'downloading' ? btn('remove', 'Hapus', remove) : null,
      ),
    );
    if (focusedId) {
      const el = document.getElementById(focusedId);
      (el && !el.disabled ? el : card.querySelector('button:not([disabled])'))?.focus();
    }
  }

  fillCard();
  return card;
}

async function readinessCheck(manifest, out) {
  fill(out, h('p', {}, 'Memeriksa…'));
  const rows = [];
  const core = await getShellStatus();
  rows.push(['Paket inti', core.state === 'ready', core.state === 'ready' ? `${core.cached}/${core.total} berkas` : (LABELS[core.state] || LABELS.installing)[0]]);
  for (const pkg of (manifest?.packages || []).filter((p) => !p.required)) {
    const rec = await getRecord(pkg.id).catch(() => null);
    if (!rec && !pkg.readiness) continue;
    if (!rec) { rows.push([pkg.title, false, 'Belum diunduh']); continue; }
    const v = await packageManager().verify(pkg, rec);
    const state = deriveState(pkg, rec);
    rows.push([pkg.title, v.ok, v.ok ? (state === 'update_available' ? 'Siap (versi lama), pembaruan tersedia' : 'Siap') : `${v.missing} berkas hilang. Unduh ulang.`]);
  }
  fill(out,
    h('ul', { class: 'check-list' }, rows.map(([name, ok, text]) => h('li', { class: ok ? 'is-ok' : 'is-bad' },
      icon(ok ? 'circle-check' : 'triangle-alert', { size: 'sm' }),
      h('span', {}, h('strong', {}, `${name}: `), text)))),
    h('p', { class: 'field__hint' }, `Diperiksa ${new Date().toLocaleTimeString('id-ID')}.`),
  );
  announce(rows.every((r) => r[1]) ? 'Semua paket siap' : 'Ada paket yang belum siap');
}

export async function offlineView() {
  const [info, manifest] = await Promise.all([storageInfo(), getAssetManifest()]);
  const optional = (manifest?.packages || []).filter((p) => !p.required);
  const persistStatus = h('p', { class: 'field__hint', role: 'status' });
  const checkOut = h('div', { id: 'readiness-result', aria: { live: 'polite' } });

  return h('section', {},
    h('h1', {}, 'Kesiapan offline'),
    await readinessCard(),

    h('h2', {}, 'Paket tambahan'),
    !manifest
      ? h('p', { class: 'field__hint' }, 'Daftar paket tidak dapat dimuat. Sambungkan internet lalu buka halaman ini lagi.')
      : optional.length === 0
        ? h('p', { class: 'field__hint' }, 'Belum ada paket tambahan (audio, peta, 3D) pada versi ini.')
        : h('ul', { class: 'list' }, optional.map(packageCard)),

    h('div', { class: 'card' },
      h('h2', {}, 'Pemeriksaan kesiapan'),
      h('p', {}, 'Memastikan setiap berkas paket masih tersimpan di perangkat. Browser dapat menghapus data saat ruang penyimpanan hampir habis.'),
      h('button', { type: 'button', id: 'run-readiness', class: 'btn', onClick: () => readinessCheck(manifest, checkOut) }, 'Periksa kesiapan'),
      checkOut,
    ),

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
        h('li', {}, 'Pastikan "Periksa kesiapan" menunjukkan semua paket siap.'),
        h('li', {}, 'Tutup aplikasi sepenuhnya.'),
        h('li', {}, 'Aktifkan mode pesawat.'),
        h('li', {}, 'Buka aplikasi. Periksa Beranda, Belajar dan Mode Ibadah.'),
        h('li', {}, 'Matikan mode pesawat setelah selesai.'),
      ),
    ),
  );
}

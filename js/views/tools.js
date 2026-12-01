// FR-20: search, bookmarks, backup & restore.
import { h, icon, fill } from '../core/dom.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { getModules, getModuleLessons, getDuas, getReferences, getReflectionPrompts, getPhrases, getRitualGuide, getBuildInfo, getSites } from '../core/content.js';
import { buildIndex, search, excerpt } from '../features/search.js';
import { listBookmarks, toggleBookmark, TYPES } from '../features/bookmarks.js';
import { exportData, backupFileName, readBackupFile, applyBackup, wipeAllUserData } from '../features/backup.js';
import { navigate } from '../router.js';
import { lock as lockVault, getVaultMeta } from '../features/vault-session.js';

/* ------------------------------------------------------------------ search */
let indexPromise = null;
async function getIndex() {
  indexPromise ||= (async () => {
    const [modules, duas, refs, prompts, { phrases }, guide, sites] = await Promise.all([getModules(), getDuas(), getReferences(), getReflectionPrompts(), getPhrases(), getRitualGuide(), getSites()]);
    const lessons = (await Promise.all(modules.map(getModuleLessons))).flat();
    return buildIndex([
      ...modules.map((m) => ({ type: 'Modul', id: m.id, title: `${m.code} · ${m.title}`, text: `${m.summary} ${m.outcome}`, href: `#/belajar/${m.id}` })),
      ...lessons.map((l) => ({ type: 'Pelajaran', id: l.id, title: l.title, text: l.sections.map((s) => s.text).join(' '), href: `#/belajar/${l.moduleId}/${l.id}` })),
      ...duas.map((d) => ({ type: 'Doa', id: d.id, title: d.title, text: [d.translation, d.transliteration, d.sourceNote].filter(Boolean).join(' '), href: `#/doa/${d.id}` })),
      ...refs.map((r) => ({ type: 'Sumber', id: r.id, title: r.title, text: `${r.publisher || ''} ${r.note || ''}`, href: `#/sumber?ref=${r.id}` })),
      ...prompts.map((p) => ({ type: 'Refleksi', id: p.id, title: `${p.stage}: ${p.theme}`, text: p.question, href: `#/belajar/hakikat` })),
      ...phrases.map((p) => ({ type: 'Frasa', id: p.id, title: p.indonesian, text: p.transliteration, href: `#/frasa/${p.id}` })),
      ...sites.map((x) => ({ type: 'Sirah', id: x.id, title: x.name, text: x.visit, href: `#/sirah/${x.id}` })),
      ...guide.map((g) => ({ type: 'Panduan ibadah', id: g.id, title: g.title, text: g.during.join(' '), href: '#/ibadah' })),
    ]);
  })();
  indexPromise.catch(() => { indexPromise = null; });
  return indexPromise;
}

export async function searchView({ query }) {
  const index = await getIndex();
  const results = h('ul', { class: 'list', aria: { label: 'Hasil pencarian' } });
  const count = h('p', { class: 'field__hint', role: 'status' });
  const input = h('input', { id: 'search-input', class: 'input', type: 'search', autocomplete: 'off', value: query.get('q') || '' });
  let timer;
  const run = () => {
    const q = input.value;
    const hits = search(index, q);
    fill(results, hits.map((r) => h('li', {}, h('a', { class: 'list-item', href: r.href },
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__meta' }, r.type),
        h('span', { class: 'list-item__title' }, r.title),
        r.text ? h('span', { class: 'list-item__meta' }, excerpt(r.text, q)) : null),
      icon('chevron-right', { size: 'sm' })))));
    count.textContent = q.trim().length < 2 ? 'Ketik minimal 2 huruf.' : `${hits.length} hasil`;
    history.replaceState(null, '', `#/cari${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 150); });
  run();
  setTimeout(() => input.focus(), 0);
  return h('section', {},
    h('h1', {}, 'Cari'),
    h('div', { class: 'field' }, h('label', { for: 'search-input' }, 'Cari materi, doa, sumber dan frasa'), input),
    count,
    results,
  );
}

/* --------------------------------------------------------------- bookmarks */
export async function bookmarksView() {
  const list = h('ul', { class: 'list', aria: { label: 'Daftar tanda' } });
  const render = async () => {
    const items = await listBookmarks();
    fill(list, items.length ? items.map((b) => h('li', { class: 'bookmark-row' },
      h('a', { class: 'list-item', href: b.href },
        h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__meta' }, TYPES[b.type]), h('span', { class: 'list-item__title' }, b.title)),
        icon('chevron-right', { size: 'sm' })),
      h('button', {
        type: 'button', class: 'icon-btn', aria: { label: `Hapus tanda: ${b.title}` },
        onClick: async () => { await toggleBookmark(b); announce('Tanda dihapus'); await render(); list.querySelector('button')?.focus(); },
      }, icon('trash-2', { size: 'sm' })),
    )) : h('li', { class: 'state' }, icon('bookmark'), h('p', {}, 'Belum ada yang ditandai.')));
  };
  await render();
  return h('section', {}, h('h1', {}, 'Tanda'), list);
}

/* ------------------------------------------------------------------ backup */
function download(obj, name) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name, class: 'visually-hidden' }, 'unduh');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const STORE_LABEL = {
  settings: 'Pengaturan', journeys: 'Perjalanan', learningProgress: 'Progres belajar', ritualSessions: 'Sesi ibadah', ritualEvents: 'Riwayat penghitung',
  checklistItems: 'Checklist', itinerary: 'Agenda', journals: 'Jurnal', bookmarks: 'Tanda', commitments: 'Komitmen',
};

export async function backupView() {
  const info = await getBuildInfo();
  const exportStatus = h('p', { class: 'field__hint', role: 'status', id: 'export-status' });
  const importOut = h('div', { id: 'import-result', aria: { live: 'polite' } });
  const includeJournal = h('input', { type: 'checkbox', id: 'export-journal' });

  const doExport = async () => {
    if (includeJournal.checked) {
      const vaultOn = !!(await getVaultMeta());
      const ok = await confirmDialog({
        title: 'Sertakan jurnal?',
        message: vaultOn
          ? 'Isi jurnal ikut dalam cadangan dalam bentuk terenkripsi. Untuk memulihkannya Anda tetap memerlukan kata sandi brankas. Kategori dan tanggal catatan tidak dienkripsi.'
          : 'Berkas cadangan akan berisi catatan jurnal pribadi tanpa enkripsi. Siapa pun yang memegang berkas dapat membacanya. Simpan di tempat aman dan jangan bagikan.',
        confirmLabel: 'Ya, sertakan jurnal',
      });
      if (!ok) return;
    }
    const data = await exportData({ includeJournal: includeJournal.checked, appVersion: info.appVersion });
    download(data, backupFileName());
    exportStatus.textContent = `Cadangan dibuat${includeJournal.checked ? ' (termasuk jurnal)' : ' (tanpa jurnal)'}.`;
    announce(exportStatus.textContent);
  };

  const fileInput = h('input', { type: 'file', id: 'import-file', accept: 'application/json,.json', class: 'input' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const res = await readBackupFile(file);
    if (!res.ok) {
      fill(importOut, h('p', { class: 'pkg__error', role: 'alert' }, 'Berkas ditolak. Data Anda tidak diubah. ', res.errors.join(' ')));
      return;
    }
    const mode = { value: 'merge' };
    fill(importOut,
      h('div', { class: 'card' },
        h('h3', {}, 'Pratinjau'),
        h('p', { class: 'field__hint' }, `Dibuat ${new Date(res.backup.exportedAt).toLocaleString('id-ID')} · aplikasi ${res.backup.appVersion}`),
        h('ul', { id: 'import-preview' }, Object.entries(res.counts).map(([k, n]) => h('li', {}, `${STORE_LABEL[k]}: ${n}`))),
        h('fieldset', { class: 'field' },
          h('legend', {}, 'Cara memulihkan'),
          h('div', { class: 'segmented segmented--stack' },
            h('label', {}, h('input', { type: 'radio', name: 'import-mode', value: 'merge', checked: true, onChange: () => { mode.value = 'merge'; } }), 'Gabungkan (data yang ada tetap disimpan)'),
            h('label', {}, h('input', { type: 'radio', name: 'import-mode', value: 'replace', onChange: () => { mode.value = 'replace'; } }), 'Ganti (data saat ini diganti isi cadangan)'))),
        h('button', {
          type: 'button', class: 'btn', id: 'import-apply',
          onClick: async () => {
            if (mode.value === 'replace') {
              const ok = await confirmDialog({
                title: 'Ganti data saat ini?',
                message: 'Cadangan data saat ini (termasuk jurnal) akan diunduh lebih dulu. Setelah itu data diganti dengan isi berkas.',
                confirmLabel: 'Unduh cadangan lalu ganti', destructive: true,
              });
              if (!ok) return;
              download(await exportData({ includeJournal: true, appVersion: info.appVersion }), `sebelum-pulih-${backupFileName()}`);
            }
            try {
              const written = await applyBackup(res.backup, mode.value);
              lockVault(); // vault settings may have changed; require the passphrase again
              const total = Object.values(written).reduce((a, b) => a + b, 0);
              fill(importOut, h('p', { class: 'banner banner--info', role: 'status' }, `Pemulihan selesai: ${total} data ditulis (${mode.value === 'merge' ? 'digabung' : 'diganti'}).`));
              try { localStorage.removeItem('rh.prefs'); } catch { /* ignore */ }
            } catch (e) {
              fill(importOut, h('p', { class: 'pkg__error', role: 'alert' }, `Pemulihan gagal, data lama tidak diubah. ${e.message}`));
            }
          },
        }, 'Pulihkan'),
      ));
  });

  return h('section', {},
    h('h1', {}, 'Cadangan & pemulihan'),
    h('p', { class: 'page-intro' }, 'Data hanya ada di perangkat ini dan bisa terhapus oleh browser atau sistem. Buat cadangan secara berkala, terutama sebelum berangkat.'),
    h('div', { class: 'card' },
      h('h2', {}, 'Buat cadangan'),
      h('div', { class: 'switch-row' },
        h('label', { for: 'export-journal' }, h('span', { class: 'list-item__title' }, 'Sertakan jurnal'), h('span', { class: 'list-item__meta' }, 'Bawaan: tidak. Jurnal bersifat pribadi.')),
        includeJournal),
      h('button', { type: 'button', class: 'btn', id: 'export-btn', onClick: doExport }, icon('download', { size: 'sm' }), 'Unduh cadangan'),
      exportStatus,
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Pulihkan dari berkas'),
      h('div', { class: 'field' }, h('label', { for: 'import-file' }, 'Pilih berkas cadangan (.json, maks 5 MB)'), fileInput),
      importOut,
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Hapus semua data'),
      h('p', {}, 'Menghapus perjalanan, progres, sesi ibadah, checklist, agenda, jurnal, tanda dan pengaturan dari perangkat ini. Paket konten tetap tersimpan.'),
      h('button', {
        type: 'button', class: 'btn btn--danger', id: 'wipe-all',
        onClick: async () => {
          const ok = await confirmDialog({ title: 'Hapus semua data?', message: 'Semua data pribadi di perangkat ini dihapus permanen, termasuk jurnal. Tindakan ini tidak dapat dibatalkan.', confirmLabel: 'Hapus semua data', destructive: true });
          if (!ok) return;
          await wipeAllUserData();
          try { localStorage.removeItem('rh.prefs'); localStorage.removeItem('rh.onboarded'); } catch { /* ignore */ }
          navigate('/mulai');
          location.reload();
        },
      }, 'Hapus semua data'),
    ),
  );
}

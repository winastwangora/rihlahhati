// FR-08: Jurnal Muhasabah.
import { h, icon, fill } from '../core/dom.js';
import { textField, selectField, readForm } from '../core/forms.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { navigate } from '../router.js';
import { getReflectionPrompts } from '../core/content.js';
import { listJourneys, getActiveJourneyId } from '../features/journeys.js';
import { CATEGORIES, CATEGORY_LABEL, listEntries, getEntry, saveEntry, deleteEntry, deleteAllEntries, draftKeyFor, saveDraft, loadDraft, discardDraft, filterEntries, enableVault, disableVault, changeVaultKey } from '../features/journal.js';
import { getVaultMeta, unlock, lock, isUnlocked } from '../features/vault-session.js';
import { createVaultMeta, passphraseProblems } from '../features/vault.js';
import { getDB, withTx } from '../core/db.js';
import { notFoundView } from './notfound.js';

const fmt = (iso) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
let vaultOnCache = false;
const privacyNote = () => h('p', { class: 'field__hint', id: 'journal-privacy' }, vaultOnCache
  ? 'Jurnal hanya tersimpan di perangkat ini dan tidak dikirim ke mana pun. Judul dan isi catatan dienkripsi dengan kata sandi brankas Anda; kategori dan tanggal tidak dienkripsi.'
  : 'Jurnal hanya tersimpan di perangkat ini, tidak dikirim ke mana pun, dan belum dienkripsi. Siapa pun yang membuka perangkat Anda dapat membacanya. Aktifkan brankas untuk mengenkripsi isinya.');

async function refreshVaultFlag() { vaultOnCache = !!(await getVaultMeta().catch(() => null)); return vaultOnCache; }

/** Unlock screen shown whenever the vault is locked. */
function lockedView(returnTo) {
  const err = h('p', { class: 'field__error', role: 'alert', id: 'vault-error' });
  const input = h('input', { id: 'vault-pass', type: 'password', class: 'input', autocomplete: 'current-password' });
  const form = h('form', {
    id: 'vault-unlock', novalidate: true,
    onSubmit: async (e) => {
      e.preventDefault();
      err.textContent = 'Memeriksa…';
      if (await unlock(input.value)) { announce('Jurnal terbuka'); navigate(`${returnTo}${returnTo.includes('?') ? '&' : '?'}u=${Date.now()}`); } else { err.textContent = 'Kata sandi salah.'; input.select(); }
    },
  },
  h('div', { class: 'field' }, h('label', { for: 'vault-pass' }, 'Kata sandi brankas'), input),
  err,
  h('button', { type: 'submit', class: 'btn', id: 'vault-unlock-btn' }, 'Buka jurnal'));
  setTimeout(() => input.focus(), 0);
  return h('section', {},
    h('h1', {}, 'Jurnal terkunci'),
    h('p', { class: 'page-intro' }, 'Isi jurnal dienkripsi. Masukkan kata sandi untuk membukanya.'),
    form,
    h('details', { class: 'disclosure' }, h('summary', {}, 'Lupa kata sandi?'),
      h('p', {}, 'Kata sandi tidak dapat dipulihkan oleh siapa pun, termasuk aplikasi ini. Anda dapat menghapus semua catatan jurnal dan brankas untuk memulai lagi.'),
      h('button', {
        type: 'button', class: 'btn btn--danger', id: 'vault-reset',
        onClick: async () => {
          if (!(await confirmDialog({ title: 'Hapus jurnal dan brankas?', message: 'Semua catatan jurnal terenkripsi dihapus permanen. Tindakan ini tidak dapat dibatalkan.', confirmLabel: 'Hapus jurnal dan brankas', destructive: true }))) return;
          await deleteAllEntries();
          const db = await getDB();
          await withTx(db, 'settings', 'readwrite', (s) => s.settings.delete('vault'));
          lock();
          navigate('/jurnal');
        },
      }, 'Hapus jurnal dan brankas')),
  );
}

export async function journalListView() {
  await refreshVaultFlag();
  let entries;
  try { entries = await listEntries(); } catch (e) { if (e.code === 'locked') return lockedView('/jurnal'); throw e; }
  const journeys = await listJourneys();
  const f = { text: '', category: 'all', journeyId: 'all', from: '', to: '' };
  const list = h('ul', { class: 'list', aria: { label: 'Daftar catatan' } });
  const count = h('p', { class: 'field__hint', role: 'status' });

  const render = () => {
    const shown = filterEntries(entries, f);
    fill(list, shown.map((e) => h('li', {}, h('a', { class: 'list-item', href: `#/jurnal/${e.id}` },
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__title' }, e.title || e.body.slice(0, 60).replace(/\s+/g, ' ')),
        h('span', { class: 'list-item__meta' }, `${CATEGORY_LABEL[e.category]} · ${fmt(e.createdAt)}`),
      ),
      icon('chevron-right', { size: 'sm' })))));
    count.textContent = entries.length ? `${shown.length} dari ${entries.length} catatan` : '';
  };
  const on = (k) => (e) => { f[k] = e.target.value; render(); };

  render();
  return h('section', {},
    h('h1', {}, 'Jurnal'),
    h('p', { class: 'page-intro' }, 'Muhasabah pribadi, tanpa penilaian dan tanpa kewajiban.'),
    h('a', { class: 'btn btn--lg', href: '#/jurnal/baru', id: 'journal-new' }, icon('pencil', { size: 'sm' }), 'Tulis catatan'),
    h('div', { class: 'toolbar section-gap' },
      h('a', { class: 'btn btn--secondary', href: '#/jurnal/brankas', id: 'vault-link' }, vaultOnCache ? 'Brankas: aktif' : 'Brankas: nonaktif'),
      vaultOnCache && isUnlocked() ? h('button', { type: 'button', class: 'btn btn--secondary', id: 'vault-lock', onClick: () => { lock(); announce('Jurnal dikunci'); navigate(`/jurnal?l=${Date.now()}`); } }, 'Kunci sekarang') : null),
    h('a', { class: 'list-item section-gap', href: '#/program' }, icon('calendar'),
      h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Program 30 hari setelah umrah'), h('span', { class: 'list-item__meta' }, 'Komitmen kecil, sukarela')),
      icon('chevron-right', { size: 'sm' })),
    privacyNote(),
    entries.length === 0 ? h('div', { class: 'state' }, icon('notebook-pen'), h('p', {}, 'Belum ada catatan.')) : [
      h('details', { class: 'disclosure', open: true },
        h('summary', {}, 'Cari dan saring'),
        h('div', { class: 'field' }, h('label', { for: 'j-search' }, 'Cari'), h('input', { id: 'j-search', type: 'search', class: 'input', onInput: on('text') })),
        h('div', { class: 'field' }, h('label', { for: 'j-cat' }, 'Kategori'),
          h('select', { id: 'j-cat', class: 'input', onChange: on('category') }, h('option', { value: 'all' }, 'Semua'), CATEGORIES.map(([k, t]) => h('option', { value: k }, t)))),
        journeys.length ? h('div', { class: 'field' }, h('label', { for: 'j-journey' }, 'Perjalanan'),
          h('select', { id: 'j-journey', class: 'input', onChange: on('journeyId') }, h('option', { value: 'all' }, 'Semua'), h('option', { value: 'none' }, 'Tanpa perjalanan'),
            journeys.map((j) => h('option', { value: j.id }, j.nickname || 'Perjalanan')))) : null,
        h('div', { class: 'grid-2' },
          h('div', { class: 'field' }, h('label', { for: 'j-from' }, 'Dari tanggal'), h('input', { id: 'j-from', type: 'date', class: 'input', onChange: on('from') })),
          h('div', { class: 'field' }, h('label', { for: 'j-to' }, 'Sampai tanggal'), h('input', { id: 'j-to', type: 'date', class: 'input', onChange: on('to') }))),
      ),
      count,
      list,
      h('div', { class: 'form-actions section-gap' },
        h('a', { class: 'btn btn--secondary', href: '#/cadangan' }, icon('download', { size: 'sm' }), 'Ekspor'),
        h('button', {
          type: 'button', class: 'btn btn--danger', id: 'journal-delete-all',
          onClick: async () => {
            const ok = await confirmDialog({ title: 'Hapus semua catatan jurnal?', message: `${entries.length} catatan akan dihapus permanen dari perangkat ini. Tindakan ini tidak dapat dibatalkan. Pertimbangkan ekspor terlebih dahulu.`, confirmLabel: 'Hapus semua', destructive: true });
            if (!ok) return;
            await deleteAllEntries();
            announce('Semua catatan jurnal dihapus');
            navigate('/jurnal');
          },
        }, 'Hapus semua'),
      ),
    ],
  );
}

export async function journalEditorView({ params, query, onLeave }) {
  const isNew = params.id === undefined;
  await refreshVaultFlag();
  const here = isNew ? `/jurnal/baru${query.get('prompt') ? `?prompt=${encodeURIComponent(query.get('prompt'))}` : ''}` : `/jurnal/${params.id}`;
  let entry = null;
  let draft = null;
  const draftKey = draftKeyFor(isNew ? null : params.id);
  try {
    entry = isNew ? null : await getEntry(params.id);
    draft = await loadDraft(draftKey);
  } catch (e) {
    if (e.code === 'locked') return lockedView(here);
    draft = null;
  }
  if (!isNew && !entry) return notFoundView();
  const prompts = await getReflectionPrompts().catch(() => []);
  const promptId = draft?.promptId ?? entry?.promptId ?? query.get('prompt');
  const prompt = prompts.find((p) => p.id === promptId);

  const base = entry || { category: prompt ? 'refleksi' : (query.get('category') || 'refleksi'), title: '', body: '' };
  const restored = draft && (!entry || draft.body !== entry.body || draft.title !== entry.title);
  const v = restored ? { ...base, ...draft } : base;

  const saveState = h('p', { class: 'field__hint', role: 'status', id: 'journal-save-state' },
    restored ? `Draf dipulihkan (disimpan ${fmt(draft.savedAt)}).` : query.get('saved') ? `Tersimpan ${fmt(entry.updatedAt)}.` : '');
  let timer = null;
  let saving = false;

  const form = h('form', { id: 'journal-form', novalidate: true },
    prompt ? h('div', { class: 'card card--accent' },
      h('span', { class: 'label-tag' }, 'REFLEKSI'),
      h('p', { class: 'card__eyebrow' }, `${prompt.stage} · ${prompt.theme}`),
      h('p', { id: 'journal-prompt' }, prompt.question)) : null,
    selectField({ label: 'Kategori', name: 'category', value: v.category, options: CATEGORIES }),
    textField({ label: 'Judul (opsional)', name: 'title', value: v.title, maxlength: 120 }),
    textField({ label: 'Catatan', name: 'body', value: v.body, rows: 10 }),
    saveState,
    h('div', { class: 'form-actions' },
      h('button', { type: 'submit', class: 'btn', id: 'journal-save' }, 'Simpan'),
      restored ? h('button', {
        type: 'button', class: 'btn btn--secondary', id: 'journal-discard',
        onClick: async () => {
          if (!(await confirmDialog({ title: 'Buang draf?', message: 'Perubahan yang belum disimpan akan hilang.', confirmLabel: 'Buang', destructive: true }))) return;
          await discardDraft(draftKey);
          navigate(isNew ? '/jurnal' : `/jurnal/${entry.id}?r=${Date.now()}`);
        },
      }, 'Buang draf') : null,
      !isNew ? h('button', {
        type: 'button', class: 'btn btn--danger', id: 'journal-delete',
        onClick: async () => {
          if (!(await confirmDialog({ title: 'Hapus catatan ini?', message: 'Catatan dihapus permanen dari perangkat ini.', confirmLabel: 'Hapus', destructive: true }))) return;
          clearTimeout(timer);
          await deleteEntry(entry.id);
          announce('Catatan dihapus');
          navigate('/jurnal');
        },
      }, 'Hapus') : null,
    ),
  );

  const current = () => ({ ...readForm(form), promptId: promptId || null });
  form.addEventListener('input', () => {
    clearTimeout(timer);
    saveState.textContent = 'Mengetik…';
    timer = setTimeout(async () => {
      if (saving) return;
      try {
        await saveDraft(draftKey, current());
        saveState.textContent = `Draf tersimpan otomatis ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}.`;
      } catch (e) {
        saveState.textContent = `Draf gagal disimpan: ${e.message}`;
      }
    }, 600);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearTimeout(timer);
    saving = true;
    try {
      const rec = await saveEntry(current(), { id: entry?.id, journeyId: await getActiveJourneyId().catch(() => null), draftKey });
      announce('Catatan tersimpan');
      navigate(`/jurnal/${rec.id}?saved=${Date.now()}`);
    } catch (err) {
      saving = false;
      saveState.textContent = err.message;
      const body = form.querySelector('[name="body"]');
      if (err.code === 'invalid') { body.setAttribute('aria-invalid', 'true'); body.focus(); }
      announce(err.message);
    }
  });
  // Flush a pending draft when leaving the page.
  onLeave(() => {
    if (timer && !saving) { clearTimeout(timer); saveDraft(draftKey, current()).catch(() => {}); }
  });

  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/jurnal' }, 'Jurnal'), '›', isNew ? 'Baru' : fmt(entry.createdAt)),
    h('h1', {}, isNew ? 'Catatan baru' : (entry.title || 'Catatan')),
    form,
    privacyNote(),
  );
}

/* ------------------------------------------------------------------ vault */
export async function vaultView() {
  const meta = await getVaultMeta();
  const status = h('p', { role: 'status', class: 'field__hint', id: 'vault-status' });
  const pass = (id, label, ac = 'new-password') => h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, type: 'password', class: 'input', autocomplete: ac, minlength: 8 }));
  const val = (id) => document.getElementById(id)?.value ?? '';

  if (!meta) {
    const form = h('form', {
      id: 'vault-enable', novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        const errs = passphraseProblems(val('vault-new'), val('vault-confirm'));
        if (!document.getElementById('vault-ack').checked) errs.push('Centang pernyataan risiko terlebih dahulu.');
        if (errs.length) { status.textContent = errs.join(' '); announce(status.textContent); return; }
        status.textContent = 'Mengenkripsi jurnal… (beberapa detik)';
        try {
          await enableVault(await createVaultMeta(val('vault-new')));
          announce('Brankas aktif');
          navigate('/jurnal/brankas?ok=1');
        } catch (err) { status.textContent = `Gagal mengaktifkan brankas: ${err.message}. Jurnal tidak diubah.`; }
      },
    },
    pass('vault-new', 'Kata sandi baru (min. 8 karakter)'),
    pass('vault-confirm', 'Ulangi kata sandi'),
    h('div', { class: 'switch-row' }, h('label', { for: 'vault-ack' }, 'Saya mengerti: jika kata sandi lupa, jurnal tidak dapat dipulihkan oleh siapa pun.'), h('input', { id: 'vault-ack', type: 'checkbox' })),
    h('button', { type: 'submit', class: 'btn', id: 'vault-enable-btn' }, 'Aktifkan brankas'),
    status);
    return h('section', {},
      h('p', { class: 'meta-row' }, h('a', { href: '#/jurnal' }, 'Jurnal'), '›', 'Brankas'),
      h('h1', {}, 'Brankas jurnal'),
      h('p', { class: 'page-intro' }, 'Opsional. Judul dan isi catatan serta draf dienkripsi di perangkat dengan kata sandi Anda (AES-GCM 256-bit, kunci diturunkan dengan PBKDF2-SHA256 600.000 iterasi). Kategori dan tanggal tetap tidak dienkripsi.'),
      h('p', { class: 'banner' }, 'Kata sandi tidak disimpan di mana pun dan tidak dapat dipulihkan. Jurnal terkunci otomatis setelah 10 menit tidak ada aktivitas dan setiap kali aplikasi dibuka ulang.'),
      form);
  }

  if (!isUnlocked()) return lockedView('/jurnal/brankas');

  const changeForm = h('form', {
    id: 'vault-change', novalidate: true,
    onSubmit: async (e) => {
      e.preventDefault();
      const errs = passphraseProblems(val('vault-new2'), val('vault-confirm2'));
      if (errs.length) { status.textContent = errs.join(' '); return; }
      status.textContent = 'Mengenkripsi ulang…';
      try { await changeVaultKey(await createVaultMeta(val('vault-new2'))); status.textContent = 'Kata sandi diganti.'; announce(status.textContent); e.target.reset(); }
      catch (err) { status.textContent = `Gagal: ${err.message}. Kata sandi lama tetap berlaku.`; }
    },
  }, h('h2', {}, 'Ganti kata sandi'), pass('vault-new2', 'Kata sandi baru'), pass('vault-confirm2', 'Ulangi kata sandi baru'), h('button', { type: 'submit', class: 'btn btn--secondary', id: 'vault-change-btn' }, 'Ganti kata sandi'));

  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/jurnal' }, 'Jurnal'), '›', 'Brankas'),
    h('h1', {}, 'Brankas jurnal'),
    h('p', { class: 'banner banner--info', id: 'vault-on' }, 'Brankas aktif. Judul dan isi catatan tersimpan terenkripsi.'),
    status,
    h('div', { class: 'form-actions' },
      h('button', { type: 'button', class: 'btn', id: 'vault-lock-now', onClick: () => { lock(); announce('Jurnal dikunci'); navigate('/jurnal'); } }, 'Kunci sekarang')),
    h('div', { class: 'card section-gap' }, changeForm),
    h('div', { class: 'card' },
      h('h2', {}, 'Nonaktifkan brankas'),
      h('p', {}, 'Semua catatan didekripsi kembali dan disimpan tanpa enkripsi di perangkat ini.'),
      h('button', {
        type: 'button', class: 'btn btn--danger', id: 'vault-disable',
        onClick: async () => {
          if (!(await confirmDialog({ title: 'Nonaktifkan brankas?', message: 'Isi jurnal akan disimpan tanpa enkripsi.', confirmLabel: 'Nonaktifkan', destructive: true }))) return;
          try { await disableVault(); lock(); announce('Brankas dinonaktifkan'); navigate('/jurnal'); } catch (err) { status.textContent = `Gagal: ${err.message}. Brankas tetap aktif.`; }
        },
      }, 'Nonaktifkan brankas')),
  );
}

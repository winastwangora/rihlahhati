// FR-08: Jurnal Muhasabah.
import { h, icon, fill } from '../core/dom.js';
import { textField, selectField, readForm } from '../core/forms.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { navigate } from '../router.js';
import { getReflectionPrompts } from '../core/content.js';
import { listJourneys, getActiveJourneyId } from '../features/journeys.js';
import { CATEGORIES, CATEGORY_LABEL, listEntries, getEntry, saveEntry, deleteEntry, deleteAllEntries, draftKeyFor, saveDraft, loadDraft, discardDraft, filterEntries } from '../features/journal.js';
import { notFoundView } from './notfound.js';

const fmt = (iso) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const privacyNote = () => h('p', { class: 'field__hint' }, 'Jurnal hanya tersimpan di perangkat ini, tidak dikirim ke mana pun, dan belum dienkripsi. Siapa pun yang membuka perangkat Anda dapat membacanya.');

export async function journalListView() {
  const [entries, journeys] = await Promise.all([listEntries(), listJourneys()]);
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
  const entry = isNew ? null : await getEntry(params.id);
  if (!isNew && !entry) return notFoundView();
  const draftKey = draftKeyFor(entry?.id);
  const draft = await loadDraft(draftKey).catch(() => null);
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

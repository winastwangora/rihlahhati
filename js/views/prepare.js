// FR-04: preparation checklist and itinerary.
import { h, icon, fill } from '../core/dom.js';
import { textField, selectField, readForm } from '../core/forms.js';
import { announce, confirmDialog, promptDialog } from '../core/a11y.js';
import { navigate } from '../router.js';
import { getActiveJourney } from '../features/journeys.js';
import { CATEGORIES, ensureChecklist, listItems, addItem, toggleItem, renameItem, deleteItem, resetChecklist, summary } from '../features/checklist.js';
import { ZONES, ZONE_LABEL, listAgenda, getAgenda, saveAgenda, deleteAgenda, formatDay } from '../features/itinerary.js';
import { notFoundView } from './notfound.js';

async function loadTemplate() {
  const r = await fetch('./data/checklist.json');
  return r.json();
}

function needJourney(title) {
  return h('section', {},
    h('h1', {}, title),
    h('div', { class: 'state' }, icon('compass'),
      h('p', {}, 'Buat perjalanan terlebih dahulu. Data persiapan disimpan per perjalanan.'),
      h('a', { class: 'btn', href: '#/perjalanan/baru' }, 'Siapkan perjalanan')),
  );
}

/* -------------------------------------------------------------- checklist */
export async function checklistView() {
  const journey = await getActiveJourney();
  if (!journey) return needJourney('Persiapan');
  const template = await loadTemplate();
  let items = await ensureChecklist(journey.id, template);
  const body = h('div', {});
  const status = h('p', { role: 'status', class: 'field__hint', id: 'checklist-status' });

  const refresh = async (msg) => {
    const focusedId = document.activeElement?.id;
    items = await listItems(journey.id);
    render();
    if (msg) { status.textContent = msg; announce(msg); }
    const el = focusedId && document.getElementById(focusedId);
    el?.focus();
  };

  const guard = (fn) => async (...a) => {
    try { await fn(...a); } catch (e) { status.textContent = e.message; announce(e.message); }
  };

  function render() {
    const sum = summary(items);
    const byCat = Object.fromEntries(CATEGORIES.map(([k]) => [k, []]));
    for (const it of items) byCat[it.category]?.push(it);
    fill(body,
      h('div', { class: 'card card--accent' },
        h('p', { class: 'card__eyebrow' }, 'Kesiapan administratif'),
        h('h2', { id: 'checklist-summary' }, `${sum.done} dari ${sum.total} item (${sum.percent}%)`),
        h('progress', { class: 'progress-bar', max: sum.total || 1, value: sum.done, aria: { labelledby: 'checklist-summary' } }),
        h('p', { class: 'field__hint' }, 'Ini hanya kesiapan administratif, bukan ukuran kesiapan spiritual.'),
      ),
      CATEGORIES.map(([cat, title]) => (byCat[cat].length ? h('fieldset', { class: 'fieldset' },
        h('legend', {}, title),
        h('ul', { class: 'check-items' }, byCat[cat].map((it) => h('li', { class: 'check-item' },
          h('input', { type: 'checkbox', id: `ci-${it.id}`, checked: it.done, onChange: guard(async () => { await toggleItem(it.id); await refresh('Tersimpan.'); }) }),
          h('label', { for: `ci-${it.id}` }, it.text),
          h('button', {
            type: 'button', class: 'icon-btn', id: `ci-edit-${it.id}`, aria: { label: `Ubah: ${it.text}` },
            onClick: guard(async () => {
              const v = await promptDialog({ title: 'Ubah item', label: 'Isi item', value: it.text });
              if (v !== null) { await renameItem(it.id, v); await refresh('Item diubah.'); }
            }),
          }, icon('pencil', { size: 'sm' })),
          h('button', {
            type: 'button', class: 'icon-btn', id: `ci-del-${it.id}`, aria: { label: `Hapus: ${it.text}` },
            onClick: guard(async () => {
              if (await confirmDialog({ title: 'Hapus item?', message: it.text, confirmLabel: 'Hapus', destructive: true })) {
                await deleteItem(it.id);
                await refresh('Item dihapus.');
              }
            }),
          }, icon('trash-2', { size: 'sm' })),
        ))),
      ) : null)),
    );
  }

  const addForm = h('form', {
    class: 'card', id: 'checklist-add', novalidate: true,
    onSubmit: guard(async (e) => {
      e.preventDefault();
      const d = readForm(e.target);
      await addItem(journey.id, d.category, d.text);
      e.target.reset();
      await refresh('Item ditambahkan.');
    }),
  },
  h('h2', {}, 'Tambah item'),
  selectField({ label: 'Kategori', name: 'category', value: 'perlengkapan', options: CATEGORIES }),
  textField({ label: 'Isi item', name: 'text', maxlength: 200 }),
  h('button', { type: 'submit', class: 'btn' }, icon('plus', { size: 'sm' }), 'Tambah'));

  render();
  return h('section', {},
    h('h1', {}, 'Persiapan'),
    h('p', { class: 'page-intro' }, `${template.note} Untuk: ${journey.nickname || 'perjalanan aktif'}.`),
    body,
    status,
    addForm,
    h('button', {
      type: 'button', class: 'btn btn--secondary', id: 'checklist-reset',
      onClick: guard(async () => {
        if (await confirmDialog({ title: 'Reset tanda selesai?', message: 'Semua item menjadi belum selesai. Item tidak dihapus.', confirmLabel: 'Reset', destructive: true })) {
          await resetChecklist(journey.id);
          await refresh('Tanda selesai direset.');
        }
      }),
    }, 'Reset tanda selesai'),
  );
}

/* ---------------------------------------------------------------- agenda */
export async function agendaListView() {
  const journey = await getActiveJourney();
  if (!journey) return needJourney('Agenda');
  const items = await listAgenda(journey.id);
  const days = new Map();
  for (const it of items) {
    const d = it.localDateTime.slice(0, 10);
    if (!days.has(d)) days.set(d, []);
    days.get(d).push(it);
  }
  return h('section', {},
    h('h1', {}, 'Agenda'),
    h('p', { class: 'page-intro' }, 'Jam ditampilkan sesuai zona waktu yang Anda pilih per agenda. Aplikasi tidak mengirim pengingat.'),
    h('a', { class: 'btn', href: '#/agenda/baru', id: 'agenda-new' }, icon('plus', { size: 'sm' }), 'Tambah agenda'),
    items.length === 0
      ? h('div', { class: 'state' }, icon('calendar'), h('p', {}, 'Belum ada agenda.'))
      : [...days.entries()].map(([d, list]) => h('div', { class: 'section-gap' },
        h('h2', {}, formatDay(d)),
        h('ul', { class: 'list' }, list.map((it) => h('li', {}, h('a', { class: 'list-item', href: `#/agenda/${it.id}` },
          h('span', { class: 'list-item__body' },
            h('span', { class: 'list-item__title' }, it.title),
            h('span', { class: 'list-item__meta' }, `${it.hasTime ? it.localDateTime.slice(11, 16) : 'Sepanjang hari'} · ${ZONE_LABEL[it.timeZone]}${it.location ? ` · ${it.location}` : ''}`),
          ),
          icon('chevron-right', { size: 'sm' }))))),
      )),
  );
}

export async function agendaFormView({ params }) {
  const journey = await getActiveJourney();
  if (!journey) return needJourney('Agenda');
  const isNew = params.id === undefined;
  const it = isNew ? null : await getAgenda(params.id);
  if (!isNew && (!it || it.journeyId !== journey.id)) return notFoundView();
  const v = it ? { title: it.title, date: it.localDateTime.slice(0, 10), time: it.hasTime ? it.localDateTime.slice(11, 16) : '', timeZone: it.timeZone, location: it.location, notes: it.notes } : { timeZone: 'Asia/Riyadh' };
  const status = h('p', { role: 'status', class: 'field__hint' });

  const build = (errors = {}) => h('form', { id: 'agenda-form', novalidate: true, onSubmit: submit },
    textField({ label: 'Judul', name: 'title', value: v.title, maxlength: 120, required: true, error: errors.title }),
    textField({ label: 'Tanggal', name: 'date', type: 'date', value: v.date, required: true, error: errors.date }),
    textField({ label: 'Jam (opsional)', name: 'time', type: 'time', value: v.time, error: errors.time }),
    selectField({ label: 'Zona waktu', name: 'timeZone', value: v.timeZone, options: ZONES, hint: 'Gunakan Waktu Saudi untuk agenda di Makkah dan Madinah.' }),
    textField({ label: 'Lokasi', name: 'location', value: v.location, maxlength: 160 }),
    textField({ label: 'Catatan', name: 'notes', value: v.notes, maxlength: 1000, rows: 4 }),
    h('div', { class: 'form-actions' },
      h('button', { type: 'submit', class: 'btn', id: 'agenda-save' }, 'Simpan'),
      !isNew ? h('button', { type: 'button', class: 'btn btn--danger', id: 'agenda-delete', onClick: remove }, 'Hapus') : null,
    ),
    status,
  );
  let form = build();

  async function submit(e) {
    e.preventDefault();
    const d = readForm(e.target);
    try {
      await saveAgenda(journey.id, d, it?.id);
      announce('Agenda tersimpan');
      navigate('/agenda');
    } catch (err) {
      Object.assign(v, d);
      const fresh = build(err.errors || {});
      form.replaceWith(fresh);
      form = fresh;
      fresh.querySelector('[aria-invalid="true"]')?.focus();
      announce(err.message);
    }
  }
  async function remove() {
    if (await confirmDialog({ title: 'Hapus agenda?', message: it.title, confirmLabel: 'Hapus', destructive: true })) {
      await deleteAgenda(it.id);
      navigate('/agenda');
    }
  }
  return h('section', {}, h('h1', {}, isNew ? 'Agenda baru' : 'Ubah agenda'), form);
}

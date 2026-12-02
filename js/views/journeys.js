// FR-01: onboarding, journey list and form.
import { h, icon, iconChip } from '../core/dom.js';
import { textField, selectField, readForm } from '../core/forms.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { setSetting, savePrefs, readMirror } from '../core/storage.js';
import { navigate } from '../router.js';
import { MODES, MODE_LABEL, CITY_ORDERS, listJourneys, getJourney, saveJourney, deleteJourney, getActiveJourneyId, setActiveJourney, daysUntil } from '../features/journeys.js';
import { installHint } from '../core/install.js';
import { notFoundView } from './notfound.js';

/* ------------------------------------------------------------ onboarding */
export async function onboardingView() {
  const prefs = readMirror();
  const finish = async (target) => {
    await setSetting('onboarded', true);
    try { localStorage.setItem('rh.onboarded', '1'); } catch { /* IDB remains authoritative */ }
    navigate(target);
  };
  return h('section', {},
    h('div', { class: 'toolbar' },
      h('span', { class: 'label-tag' }, 'SELAMAT DATANG'),
      h('button', { type: 'button', id: 'onboarding-skip', class: 'btn btn--secondary', onClick: () => finish('/') }, 'Lewati'),
    ),
    h('header', { class: 'hero' },
      h('div', { class: 'hero__body' },
        h('p', { class: 'hero__ar', lang: 'ar', dir: 'rtl' }, 'رِحْلَةُ الْقَلْبِ'),
        h('h1', {}, 'Rihlah Hati'),
        h('p', {}, 'Memahami · Menghayati · Menjalani')),
      h('img', { class: 'hero__art', src: './assets/illustrations/hero.svg', alt: '', width: 360, height: 220 })),
    h('div', { class: 'card' },
      h('h2', {}, 'Yang bisa Anda lakukan'),
      h('ul', { class: 'feature-list' },
        h('li', {}, iconChip('graduation-cap', 'teal'), h('span', {}, 'Belajar manasik, sejarah dan hikmah umrah secara bertahap.')),
        h('li', {}, iconChip('list-checks', 'saffron'), h('span', {}, 'Menyiapkan perjalanan: checklist dan agenda.')),
        h('li', {}, iconChip('compass', 'sky'), h('span', {}, 'Mengikuti panduan ringkas dan penghitung tawaf/sa\'i tanpa internet.')),
        h('li', {}, iconChip('notebook-pen', 'rose'), h('span', {}, 'Menulis muhasabah pribadi.')),
      ),
    ),
    h('div', { class: 'card card--accent' },
      h('h2', {}, 'Batasan'),
      h('p', {}, 'Aplikasi ini melengkapi, bukan menggantikan, pembimbing ibadah, tenaga kesehatan maupun layanan resmi Nusuk. Aplikasi tidak menentukan sah atau diterimanya ibadah.'),
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Privasi'),
      h('p', {}, 'Tanpa akun. Data Anda hanya disimpan di perangkat ini dan tidak dikirim ke server. Penyimpanan belum dienkripsi.'),
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Tampilan'),
      h('div', { class: 'switch-row' },
        h('label', { for: 'ob-senior' }, h('span', { class: 'list-item__title' }, 'Mode Lansia'), h('span', { class: 'list-item__meta' }, 'Tombol dan teks lebih besar.')),
        h('input', { id: 'ob-senior', type: 'checkbox', role: 'switch', checked: prefs.senior, onChange: (e) => savePrefs({ senior: e.target.checked }) }),
      ),
      h('div', { class: 'switch-row' },
        h('label', { for: 'ob-text' }, h('span', { class: 'list-item__title' }, 'Teks besar')),
        h('input', { id: 'ob-text', type: 'checkbox', role: 'switch', checked: prefs.textScale !== '1', onChange: (e) => savePrefs({ textScale: e.target.checked ? '1.3' : '1' }) }),
      ),
    ),
    installHint(),
    h('h2', {}, 'Mulai dari mana?'),
    h('div', { class: 'stack' },
      h('button', { type: 'button', id: 'ob-learn', class: 'btn btn--lg btn--secondary', onClick: () => finish('/belajar') }, 'Belajar saja'),
      h('button', { type: 'button', id: 'ob-journey', class: 'btn btn--lg', onClick: () => finish('/perjalanan/baru') }, 'Siapkan perjalanan'),
    ),
  );
}

/* -------------------------------------------------------------- list */
export async function journeyListView() {
  const [journeys, activeId] = await Promise.all([listJourneys(), getActiveJourneyId()]);
  return h('section', {},
    h('h1', {}, 'Perjalanan saya'),
    h('p', { class: 'page-intro' }, 'Simpan beberapa perjalanan. Riwayat tiap perjalanan terpisah.'),
    journeys.length === 0
      ? h('div', { class: 'state' }, icon('compass'), h('p', {}, 'Belum ada perjalanan.'))
      : h('ul', { class: 'list' }, journeys.map((j) => h('li', {},
        h('a', { class: ['list-item', j.id === activeId && 'list-item--emph'], href: `#/perjalanan/${j.id}` },
          h('span', { class: 'list-item__body' },
            h('span', { class: 'list-item__title' }, j.nickname || 'Perjalanan tanpa nama', j.id === activeId ? ' · aktif' : ''),
            h('span', { class: 'list-item__meta' }, `${MODE_LABEL[j.phase]}${j.dates.depart ? ` · berangkat ${j.dates.depart}` : ''}`),
          ),
          icon('chevron-right', { size: 'sm' }),
        )))),
    h('a', { class: 'btn btn--lg', href: '#/perjalanan/baru', id: 'journey-new' }, 'Tambah perjalanan'),
  );
}

/* -------------------------------------------------------------- form */
export async function journeyFormView({ params }) {
  const isNew = params.id === undefined;
  const j = isNew ? null : await getJourney(params.id);
  if (!isNew && !j) return notFoundView();
  const activeId = await getActiveJourneyId();
  const v = j || { phase: 'persiapan', dates: {}, hotel: { makkah: {}, madinah: {} }, contact: {}, cityOrder: 'belum' };
  const status = h('p', { role: 'status', class: 'field__hint' });

  const build = (errors = {}) => h('form', { id: 'journey-form', novalidate: true, onSubmit: submit },
    textField({ label: 'Nama panggilan atau nama perjalanan', name: 'nickname', value: v.nickname, maxlength: 60, hint: 'Opsional. Misal: "Umrah Keluarga 2027".' }),
    selectField({ label: 'Tahap saat ini', name: 'phase', value: v.phase, options: MODES, hint: 'Bisa diubah kapan saja.' }),
    h('fieldset', { class: 'fieldset' }, h('legend', {}, 'Tanggal (opsional)'),
      textField({ label: 'Berangkat', name: 'dates.depart', type: 'date', value: v.dates.depart, error: errors.depart }),
      textField({ label: 'Pulang', name: 'dates.return', type: 'date', value: v.dates.return, error: errors.return }),
      selectField({ label: 'Urutan kota', name: 'cityOrder', value: v.cityOrder, options: CITY_ORDERS }),
    ),
    ['makkah', 'madinah'].map((c) => h('fieldset', { class: 'fieldset' }, h('legend', {}, `Hotel di ${c === 'makkah' ? 'Makkah' : 'Madinah'} (opsional)`),
      textField({ label: 'Nama hotel', name: `hotel.${c}.name`, value: v.hotel[c]?.name, maxlength: 120 }),
      textField({ label: 'Nama hotel dalam huruf Arab', name: `hotel.${c}.nameAr`, value: v.hotel[c]?.nameAr, maxlength: 120, lang: 'ar', dir: 'rtl', hint: 'Salin dari kartu hotel atau tanyakan pembimbing. Ditampilkan di kartu bantuan.' }),
      textField({ label: 'Alamat', name: `hotel.${c}.address`, value: v.hotel[c]?.address, maxlength: 200 }),
    )),
    h('fieldset', { class: 'fieldset' }, h('legend', {}, 'Kontak pembimbing (opsional)'),
      textField({ label: 'Nama', name: 'contact.name', value: v.contact.name, maxlength: 80 }),
      textField({ label: 'Nomor telepon', name: 'contact.phone', type: 'tel', value: v.contact.phone, maxlength: 24, inputmode: 'tel', error: errors.phone }),
      textField({ label: 'Titik temu rombongan', name: 'contact.meetingPoint', value: v.contact.meetingPoint, maxlength: 200 }),
    ),
    h('p', { class: 'field__hint' }, 'Jangan masukkan nomor paspor, NIK atau data sensitif lain. Aplikasi tidak memerlukannya.'),
    h('div', { class: 'form-actions' },
      h('button', { type: 'submit', class: 'btn', id: 'journey-save' }, 'Simpan'),
      !isNew && j.id !== activeId ? h('button', { type: 'button', class: 'btn btn--secondary', onClick: async () => { await setActiveJourney(j.id); announce('Perjalanan diaktifkan'); navigate('/'); } }, 'Jadikan aktif') : null,
      !isNew ? h('button', { type: 'button', class: 'btn btn--danger', id: 'journey-delete', onClick: remove }, 'Hapus') : null,
    ),
    status,
  );

  async function submit(e) {
    e.preventDefault();
    const data = readForm(e.target);
    try {
      await saveJourney(data, j?.id);
      announce('Perjalanan tersimpan');
      navigate(isNew ? '/' : '/perjalanan');
    } catch (err) {
      if (err.code === 'invalid') {
        Object.assign(v, data);
        const fresh = build(err.errors);
        form.replaceWith(fresh);
        form = fresh;
        status.textContent = err.message;
        form.querySelector('[aria-invalid="true"]')?.focus();
      } else {
        status.textContent = err.message;
      }
      announce(err.message);
    }
  }

  async function remove() {
    const ok = await confirmDialog({
      title: 'Hapus perjalanan ini?',
      message: 'Checklist, agenda dan komitmen perjalanan ini ikut terhapus. Jurnal dan sesi ibadah tetap disimpan.',
      confirmLabel: 'Hapus', destructive: true,
    });
    if (!ok) return;
    await deleteJourney(j.id);
    navigate('/perjalanan');
  }

  let form = build();
  return h('section', {}, h('h1', {}, isNew ? 'Perjalanan baru' : 'Ubah perjalanan'), form);
}

/** Journey summary card for Home. */
export function journeyCard(j, onPhase) {
  const d = daysUntil(j.dates.depart);
  const id = 'home-phase';
  const status = h('p', { class: 'field__hint', role: 'status', id: 'home-phase-status' });
  return h('div', { class: 'card card--accent' },
    h('p', { class: 'card__eyebrow' }, 'Perjalanan aktif'),
    h('h2', {}, j.nickname || 'Perjalanan saya'),
    d !== null && d > 0 ? h('p', { class: 'countdown' },
      h('span', { class: 'countdown__num' }, String(d)),
      h('span', {}, `hari lagi menuju keberangkatan (${j.dates.depart})`)) : null,
    h('div', { class: 'field' },
      h('label', { for: id }, 'Tahap perjalanan'),
      h('select', {
        id, class: 'input',
        onChange: async (e) => {
          try { await onPhase(e.target.value); status.textContent = 'Tersimpan.'; } catch (err) { status.textContent = `Gagal menyimpan: ${err.message}`; }
        },
      }, MODES.map(([k, t]) => h('option', { value: k, selected: k === j.phase }, t))),
      status,
    ),
    h('a', { href: `#/perjalanan/${j.id}` }, 'Ubah detail perjalanan'),
  );
}

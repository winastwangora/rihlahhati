// FR-11: Pilgrim Safety — help cards (offline, full screen, printable).
import { h, icon, fill } from '../core/dom.js';
import { getSetting, setSetting } from '../core/storage.js';
import { getEmergency, getPhrases, isDraft } from '../core/content.js';
import { getActiveJourney } from '../features/journeys.js';
import { notFoundView } from './notfound.js';

const FIELD_DEFAULTS = { nickname: false, hotelMakkah: true, hotelMadinah: true, contact: true, meetingPoint: true };
const FIELD_LABEL = { nickname: 'Nama panggilan', hotelMakkah: 'Hotel di Makkah', hotelMadinah: 'Hotel di Madinah', contact: 'Kontak pembimbing', meetingPoint: 'Titik temu rombongan' };

async function cardFields() {
  const saved = await getSetting('safetyCardFields', {}).catch(() => ({}));
  return { ...FIELD_DEFAULTS, ...Object.fromEntries(Object.entries(saved).filter(([k, v]) => k in FIELD_DEFAULTS && typeof v === 'boolean')) };
}

const telHref = (p) => `tel:${String(p).replace(/[^+0-9]/g, '')}`;

export async function safetyView() {
  const [journey, fields, emergency] = await Promise.all([getActiveJourney().catch(() => null), cardFields(), getEmergency()]);
  const status = h('p', { class: 'field__hint', role: 'status' });

  return h('section', {},
    h('h1', {}, 'Bantuan'),
    h('p', { class: 'page-intro' }, 'Kartu ini bisa dibuka tanpa internet. Tunjukkan layar kepada petugas atau warga setempat.'),
    h('div', { class: 'grid-2' },
      h('a', { class: 'tile', href: '#/bantuan/kartu/hotel', id: 'card-hotel' }, icon('building-2'), h('span', {}, 'Kartu hotel')),
      h('a', { class: 'tile', href: '#/bantuan/kartu/tolong', id: 'card-help' }, icon('life-buoy'), h('span', {}, 'Saya butuh bantuan')),
    ),
    !journey ? h('div', { class: 'banner banner--info section-gap' }, h('p', {}, 'Isi hotel dan kontak pembimbing di ', h('a', { href: '#/perjalanan/baru' }, 'Perjalanan saya'), ' agar muncul di kartu.')) : null,

    journey?.contact?.phone ? h('div', { class: 'card section-gap' },
      h('h2', {}, 'Pembimbing'),
      h('p', {}, journey.contact.name || 'Pembimbing'),
      h('a', { class: 'btn btn--lg', href: telHref(journey.contact.phone), id: 'call-guide' }, icon('phone', { size: 'sm' }), `Panggil ${journey.contact.phone}`),
      h('p', { class: 'field__hint' }, 'Membuka aplikasi telepon. Membutuhkan sinyal seluler.'),
    ) : null,

    h('fieldset', { class: 'fieldset section-gap', id: 'card-fields' },
      h('legend', {}, 'Data yang ditampilkan di kartu'),
      Object.keys(FIELD_DEFAULTS).map((k) => h('div', { class: 'switch-row' },
        h('label', { for: `cf-${k}` }, FIELD_LABEL[k]),
        h('input', {
          id: `cf-${k}`, type: 'checkbox', checked: fields[k],
          onChange: async (e) => { fields[k] = e.target.checked; await setSetting('safetyCardFields', fields); status.textContent = 'Tersimpan.'; },
        }))),
      h('p', { class: 'field__hint' }, 'Nomor paspor dan isi jurnal tidak pernah ditampilkan di kartu.'),
      status,
    ),

    h('div', { class: 'card' },
      h('h2', {}, 'Informasi keselamatan', emergency.tipsDraft ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
      h('ul', {}, emergency.safetyTips.map((t) => h('li', {}, t))),
      h('p', { class: 'field__hint' }, 'Materi kesehatan bersifat edukasi, bukan pengganti tenaga kesehatan.'),
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Kontak darurat'),
      h('ul', { class: 'list' }, emergency.contacts.map((c) => h('li', { class: 'emergency-item', id: `em-${c.id}` },
        h('p', { class: 'list-item__title' }, c.name),
        h('p', { class: 'list-item__meta' }, `${c.country} · ${c.region}`),
        c.number
          ? [h('a', { class: 'btn', href: telHref(c.number) }, icon('phone', { size: 'sm' }), c.number),
            h('p', { class: 'field__hint' }, `Sumber: ${c.source} · divalidasi ${c.verifiedAt}`)]
          : h('p', { class: 'field__hint' }, c.note),
      ))),
    ),
    h('a', { class: 'list-item', href: '#/sumber' }, icon('library'), h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Sumber resmi')), icon('chevron-right', { size: 'sm' })),
  );
}

/* Full-screen card */
export async function safetyCardView({ params }) {
  if (!['hotel', 'tolong'].includes(params.type)) return notFoundView();
  const [journey, fields, { phrases }] = await Promise.all([getActiveJourney().catch(() => null), cardFields(), getPhrases()]);
  const ph = (id) => phrases.find((p) => p.id === id);
  const root = h('section', { class: 'help-card', id: 'help-card' });

  const phraseBlock = (p) => (p ? h('div', { class: 'help-card__phrase' },
    h('p', { lang: 'ar', dir: 'rtl', class: 'help-card__ar' }, p.arabic),
    h('p', { class: 'help-card__id' }, p.indonesian),
    isDraft(p) ? h('p', { class: 'field__hint' }, 'DRAFT · frasa belum diperiksa penutur bahasa Arab.') : null) : null);

  const hotelBlock = (label, hotel) => (hotel?.name || hotel?.nameAr ? h('div', { class: 'help-card__block' },
    h('p', { class: 'card__eyebrow' }, label),
    hotel.nameAr ? h('p', { lang: 'ar', dir: 'rtl', class: 'help-card__ar help-card__big' }, hotel.nameAr) : null,
    hotel.name ? h('p', { class: 'help-card__big' }, hotel.name) : null,
    hotel.address ? h('p', {}, hotel.address) : null) : null);

  const contactBlock = () => (fields.contact && journey?.contact?.phone ? h('div', { class: 'help-card__block' },
    h('p', { class: 'card__eyebrow' }, 'Pembimbing / Mutawwif'),
    h('p', { class: 'help-card__big' }, journey.contact.name || ''),
    h('p', { class: 'help-card__big', dir: 'ltr' }, journey.contact.phone),
    h('a', { class: 'btn no-print', href: telHref(journey.contact.phone) }, icon('phone', { size: 'sm' }), 'Panggil')) : null);

  const body = params.type === 'hotel'
    ? [
      h('h1', {}, 'Kartu hotel'),
      phraseBlock(ph('antar-hotel')),
      fields.nickname && journey?.nickname ? h('p', { class: 'help-card__big' }, journey.nickname) : null,
      fields.hotelMakkah ? hotelBlock('Hotel di Makkah', journey?.hotel?.makkah) : null,
      fields.hotelMadinah ? hotelBlock('Hotel di Madinah', journey?.hotel?.madinah) : null,
      contactBlock(),
      !journey || !(journey.hotel?.makkah?.name || journey.hotel?.madinah?.name || journey.hotel?.makkah?.nameAr || journey.hotel?.madinah?.nameAr)
        ? h('p', { class: 'banner no-print' }, 'Data hotel belum diisi. Buka Perjalanan saya untuk menambahkannya.') : null,
    ]
    : [
      h('h1', {}, 'Saya butuh bantuan'),
      phraseBlock(ph('tersesat')),
      phraseBlock(ph('terpisah')),
      phraseBlock(ph('hubungi')),
      contactBlock(),
      fields.meetingPoint && journey?.contact?.meetingPoint ? h('div', { class: 'help-card__block' }, h('p', { class: 'card__eyebrow' }, 'Titik temu rombongan'), h('p', { class: 'help-card__big' }, journey.contact.meetingPoint)) : null,
    ];

  fill(root,
    h('div', { class: 'toolbar no-print' },
      h('a', { class: 'btn btn--secondary', href: '#/bantuan' }, '← Bantuan'),
      document.fullscreenEnabled ? h('button', {
        type: 'button', class: 'btn btn--secondary', id: 'card-fullscreen',
        onClick: () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}),
      }, icon('maximize', { size: 'sm' }), 'Layar penuh') : null,
      h('button', { type: 'button', class: 'btn btn--secondary', id: 'card-print', onClick: () => window.print() }, icon('printer', { size: 'sm' }), 'Cetak / simpan PDF'),
    ),
    body,
  );
  return root;
}

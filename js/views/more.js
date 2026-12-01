import { h, icon } from '../core/dom.js';

const items = [
  ['#/perjalanan', 'compass', 'Perjalanan saya', 'Tanggal, hotel, kontak pembimbing'],
  ['#/persiapan', 'list-checks', 'Persiapan', 'Checklist dokumen, kesehatan, perlengkapan'],
  ['#/agenda', 'calendar', 'Agenda', 'Jadwal perjalanan dengan zona waktu'],
  ['#/bantuan', 'life-buoy', 'Bantuan & keselamatan', 'Kartu hotel, kontak, permintaan bantuan'],
  ['#/offline', 'download', 'Kesiapan offline', 'Status paket dan tes mode pesawat'],
  ['#/peta', 'map-pin', 'Peta & denah', 'Denah offline dan daftar landmark'],
  ['#/salat', 'calendar', 'Jadwal salat & kiblat', 'Hasil kalkulasi, bukan jadwal resmi'],
  ['#/frasa', 'languages', 'Bahasa Arab praktis', 'Frasa untuk hotel, arah, kesehatan'],
  ['#/tanda', 'bookmark', 'Tanda', 'Pelajaran dan doa yang Anda tandai'],
  ['#/pengaturan', 'settings', 'Pengaturan', 'Ukuran teks, kontras, Mode Lansia'],
  ['#/cadangan', 'upload', 'Cadangan & data', 'Ekspor, pulihkan, hapus semua data'],
  ['#/sumber', 'library', 'Sumber & rujukan', 'Nusuk, Kemenag, Al-Qur\'an, hadis'],
  ['#/tentang', 'info', 'Tentang aplikasi', 'Versi, batasan, privasi'],
];

export function moreView() {
  return h('section', {},
    h('h1', {}, 'Lainnya'),
    h('ul', { class: 'list' },
      items.map(([href, ic, title, meta]) => h('li', {},
        h('a', { class: 'list-item', href },
          icon(ic),
          h('span', { class: 'list-item__body' },
            h('span', { class: 'list-item__title' }, title),
            h('span', { class: 'list-item__meta' }, meta),
          ),
          icon('chevron-right', { size: 'sm' }),
        ),
      )),
    ),
  );
}

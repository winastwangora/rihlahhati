import { h } from '../core/dom.js';
import { getBuildInfo } from '../core/content.js';

export async function aboutView() {
  const info = await getBuildInfo();
  return h('section', {},
    h('h1', {}, 'Tentang Rihlah Hati'),
    h('p', {}, 'Memahami · Menghayati · Menjalani'),
    h('div', { class: 'card' },
      h('h2', {}, 'Batasan'),
      h('ul', {},
        h('li', {}, 'Aplikasi ini melengkapi, bukan menggantikan, pembimbing ibadah, tenaga kesehatan, maupun layanan resmi Nusuk.'),
        h('li', {}, 'Aplikasi tidak menentukan sah atau diterimanya ibadah dan tidak menerbitkan fatwa.'),
        h('li', {}, 'Penghitung putaran bersifat manual. Jika ragu, tanyakan kepada pembimbing.'),
      ),
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Privasi'),
      h('ul', {},
        h('li', {}, 'Tanpa akun dan tanpa analitik pihak ketiga.'),
        h('li', {}, 'Data Anda disimpan hanya di perangkat ini dan tidak dikirim ke server.'),
        h('li', {}, 'Penyimpanan lokal tidak dienkripsi, kecuali isi jurnal bila Anda mengaktifkan brankas jurnal (opsional, berbasis kata sandi).'),
        h('li', {}, 'Server hosting tetap dapat mencatat log akses teknis saat aplikasi diunduh.'),
      ),
    ),
    h('p', { class: 'meta-row' }, `Versi aplikasi ${info.appVersion || '—'} · paket ${info.version || 'dev'} · ${info.mode}`),
  );
}

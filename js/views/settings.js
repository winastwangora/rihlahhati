import { h } from '../core/dom.js';
import { loadPrefs, savePrefs, readMirror } from '../core/storage.js';
import { announce } from '../core/a11y.js';

function radioGroup(name, legend, options, current, onChange) {
  return h('fieldset', { class: 'field' },
    h('legend', {}, legend),
    h('div', { class: 'segmented' },
      options.map(([value, label]) => h('label', {},
        h('input', { type: 'radio', name, value, checked: current === value, onChange: () => onChange(value) }),
        label,
      )),
    ),
  );
}

function switchRow(id, label, hint, checked, onChange) {
  return h('div', { class: 'switch-row' },
    h('label', { for: id },
      h('span', { class: 'list-item__title' }, label),
      hint ? h('span', { class: 'list-item__meta' }, hint) : null,
    ),
    h('input', { id, type: 'checkbox', role: 'switch', checked, onChange: (e) => onChange(e.target.checked) }),
  );
}

export async function settingsView() {
  let prefs;
  try { prefs = await loadPrefs(); } catch { prefs = readMirror(); }
  const status = h('p', { class: 'field__hint', role: 'status' });

  const save = async (patch) => {
    try {
      prefs = await savePrefs(patch);
      status.textContent = 'Tersimpan.';
    } catch (e) {
      status.textContent = e.message || 'Gagal menyimpan pengaturan.';
      announce(status.textContent);
    }
  };

  return h('section', {},
    h('h1', {}, 'Pengaturan'),
    h('h2', {}, 'Tampilan'),
    switchRow('pref-senior', 'Mode Lansia', 'Tombol dan teks lebih besar, beranda lebih sederhana.', prefs.senior, (v) => save({ senior: v })),
    radioGroup('textScale', 'Ukuran teks', [['1', 'Normal'], ['1.15', 'Besar'], ['1.3', 'Lebih besar'], ['1.5', 'Sangat besar']], prefs.textScale, (v) => save({ textScale: v })),
    radioGroup('theme', 'Tema', [['system', 'Ikuti perangkat'], ['light', 'Terang'], ['dark', 'Gelap']], prefs.theme, (v) => save({ theme: v })),
    switchRow('pref-contrast', 'Kontras tinggi', null, prefs.contrast === 'high', (v) => save({ contrast: v ? 'high' : 'normal' })),
    switchRow('pref-motion', 'Kurangi animasi', 'Animasi juga dikurangi bila perangkat memintanya.', prefs.reducedMotion, (v) => save({ reducedMotion: v })),
    h('h2', {}, 'Penghitung'),
    switchRow('pref-vibrate', 'Getar saat menekan +1', 'Hanya jika perangkat mendukung. Angka di layar tetap menjadi acuan.', prefs.vibrate, (v) => save({ vibrate: v })),
    status,
    h('h2', {}, 'Data & privasi'),
    h('ul', { class: 'list' },
      h('li', {}, h('a', { class: 'list-item', href: '#/cadangan' }, h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Cadangan, pemulihan, hapus semua data'))) ),
      h('li', {}, h('a', { class: 'list-item', href: '#/tentang' }, h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Versi dan privasi'))) )),
  );
}

// FR-07: doa & zikir catalog, detail, tasbih.
import { h, icon, fill } from '../core/dom.js';
import { announce, confirmDialog } from '../core/a11y.js';
import { getDuas, getReferences, isDraft } from '../core/content.js';
import { readMirror, savePrefs, getSetting, setSetting } from '../core/storage.js';
import { playAudio } from '../features/audio.js';
import { bookmarkButton } from './bookmark-button.js';
import { notFoundView } from './notfound.js';
import { createTapGuard } from '../features/counter.js';

export const CONTEXTS = [['all', 'Semua'], ['perjalanan', 'Perjalanan'], ['ihram', 'Ihram'], ['tawaf', 'Tawaf'], ['sai', "Sa'i"], ['madinah', 'Madinah'], ['umum', 'Umum']];
const STATUS_LABEL = { bersumber: 'Doa bersumber', umum: 'Doa umum', anjuran: 'Anjuran', belum_ditetapkan: 'Status belum ditetapkan' };
const SCALES = ['1', '1.25', '1.5', '2'];

function fontControls() {
  const status = h('span', { class: 'field__hint', role: 'status' });
  const change = async (dir) => {
    const cur = SCALES.indexOf(readMirror().arabicScale);
    const next = SCALES[Math.min(SCALES.length - 1, Math.max(0, cur + dir))];
    await savePrefs({ arabicScale: next });
    status.textContent = `Ukuran huruf Arab ${Math.round(Number(next) * 100)}%`;
  };
  return h('div', { class: 'toolbar', role: 'group', aria: { label: 'Ukuran huruf Arab' } },
    h('button', { type: 'button', class: 'btn btn--secondary', id: 'ar-smaller', onClick: () => change(-1) }, 'A−', h('span', { class: 'visually-hidden' }, ' perkecil huruf Arab')),
    h('button', { type: 'button', class: 'btn btn--secondary', id: 'ar-larger', onClick: () => change(1) }, 'A+', h('span', { class: 'visually-hidden' }, ' perbesar huruf Arab')),
    status);
}

export async function duaListView({ query }) {
  const duas = await getDuas();
  let ctx = query.get('konteks') || 'all';
  let text = '';
  const list = h('ul', { class: 'list', aria: { label: 'Daftar doa' } });
  const render = () => {
    const t = text.trim().toLowerCase();
    const shown = duas.filter((d) => (ctx === 'all' || d.context === ctx)
      && (!t || [d.title, d.translation, d.transliteration, d.sourceNote].filter(Boolean).join(' ').toLowerCase().includes(t)));
    fill(list, shown.length ? shown.map((d) => h('li', {}, h('a', { class: 'list-item', href: `#/doa/${d.id}` },
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__title' }, d.title),
        h('span', { class: 'list-item__meta' }, `${CONTEXTS.find(([k]) => k === d.context)?.[1]} · ${STATUS_LABEL[d.status]}`)),
      isDraft(d) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null,
      icon('chevron-right', { size: 'sm' })))) : h('li', { class: 'state' }, 'Tidak ada doa yang cocok.'));
  };
  const chips = h('div', { class: 'chip-row', role: 'group', aria: { label: 'Saring menurut konteks' } },
    CONTEXTS.map(([k, t]) => h('button', {
      type: 'button', class: 'chip', aria: { pressed: String(k === ctx) },
      onClick: (e) => { ctx = k; chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); render(); },
    }, t)));
  render();
  return h('section', {},
    h('h1', {}, 'Doa & Zikir'),
    h('p', { class: 'page-intro' }, 'Aplikasi tidak menyatakan adanya doa wajib khusus untuk tiap putaran tawaf atau sa\'i. Berdoalah dengan bahasa yang Anda pahami.'),
    h('a', { class: 'list-item list-item--emph', href: '#/tasbih' }, icon('heart'),
      h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Tasbih'), h('span', { class: 'list-item__meta' }, 'Penghitung zikir manual')),
      icon('chevron-right', { size: 'sm' })),
    h('div', { class: 'field' }, h('label', { for: 'dua-search' }, 'Cari doa'),
      h('input', { id: 'dua-search', class: 'input', type: 'search', autocomplete: 'off', onInput: (e) => { text = e.target.value; render(); } })),
    chips,
    list,
  );
}

export async function duaDetailView({ params }) {
  const [duas, refs] = await Promise.all([getDuas(), getReferences()]);
  const d = duas.find((x) => x.id === params.id);
  if (!d) return notFoundView();
  const refById = new Map(refs.map((r) => [r.id, r]));
  const hasText = d.arabic || d.translation;
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/doa' }, 'Doa'), '›', CONTEXTS.find(([k]) => k === d.context)?.[1], isDraft(d) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
    h('h1', {}, d.title),
    h('p', { class: 'meta-row' }, h('span', { class: 'badge', id: 'dua-status' }, STATUS_LABEL[d.status])),
    fontControls(),
    h('div', { class: 'card dua-text' },
      d.arabic ? h('p', { lang: 'ar', dir: 'rtl', class: 'dua-arabic' }, d.arabic) : null,
      d.transliteration ? h('p', { class: 'translit' }, d.transliteration) : null,
      d.translation ? h('p', {}, d.translation) : null,
      !hasText ? h('p', { class: 'field__hint' }, 'Teks Arab, transliterasi dan terjemahan belum dimuat. Menunggu kurasi dari sumber yang sah dan telaah ahli.') : null,
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Sumber'),
      h('p', {}, d.sourceNote),
      d.referenceIds.length ? h('ul', {}, d.referenceIds.map((id) => h('li', {}, h('a', { href: `#/sumber?ref=${encodeURIComponent(id)}` }, refById.get(id)?.title || id)))) : h('p', { class: 'field__hint' }, 'Rujukan belum ditetapkan.'),
    ),
    h('div', { class: 'card' },
      h('h2', {}, 'Audio'),
      d.audio
        ? h('button', { type: 'button', class: 'btn', id: 'dua-play', onClick: () => playAudio({ src: `./${d.audio.path}`, title: d.title, transcript: [d.transliteration, d.translation].filter(Boolean).join('\n\n') || null }) }, icon('play', { size: 'sm' }), 'Putar audio')
        : h('p', { class: 'field__hint', id: 'dua-audio-status' }, 'Audio belum tersedia untuk doa ini.'),
    ),
    await bookmarkButton({ type: 'dua', contentId: d.id, title: d.title, href: `#/doa/${d.id}` }),
  );
}

/* ----------------------------------------------------------------- tasbih */
export async function tasbihView() {
  let st = await getSetting('tasbih', { count: 0, target: 33 }).catch(() => ({ count: 0, target: 33 }));
  const guard = createTapGuard(150);
  const num = h('span', { class: 'counter__num', aria: { hidden: 'true' } });
  const sr = h('span', { class: 'visually-hidden' });
  const targetInfo = h('p', { class: 'counter__dir' });
  const status = h('p', { class: 'save-status', role: 'status' });
  const minus = h('button', { type: 'button', id: 'tasbih-undo', class: 'btn btn--secondary', onClick: () => change(st.count - 1) }, 'Koreksi −1');

  const persist = async () => {
    try { await setSetting('tasbih', st); status.textContent = ''; } catch (e) { status.textContent = `Gagal menyimpan: ${e.message}`; status.dataset.kind = 'error'; }
  };
  const sync = () => {
    num.textContent = String(st.count);
    sr.textContent = `${st.count} kali${st.target ? ` dari target ${st.target}` : ''}`;
    targetInfo.textContent = st.target ? (st.count >= st.target ? `Target ${st.target} tercapai.` : `Target ${st.target}`) : 'Tanpa target';
    minus.disabled = st.count === 0;
  };
  const change = async (n) => {
    const before = st.count;
    st = { ...st, count: Math.max(0, Math.min(99999, n)) };
    sync();
    if (st.target && before < st.target && st.count >= st.target) announce(`Target ${st.target} tercapai`);
    await persist();
  };

  sync();
  return h('section', { class: 'ritual-root' },
    h('p', { class: 'meta-row' }, h('a', { href: '#/doa' }, 'Doa'), '›', 'Tasbih'),
    h('h1', {}, 'Tasbih'),
    h('p', { class: 'page-intro' }, 'Penghitung manual. Tanpa skor dan tanpa penilaian.'),
    h('div', { class: 'counter' },
      h('p', { class: 'counter__value', id: 'tasbih-value' }, num, sr),
      targetInfo,
      h('button', { type: 'button', id: 'tasbih-inc', class: 'btn counter__plus', onClick: () => { if (guard()) change(st.count + 1); } }, '+1'),
      h('div', { class: 'counter__secondary' },
        minus,
        h('button', {
          type: 'button', id: 'tasbih-reset', class: 'btn btn--secondary',
          onClick: async () => { if (await confirmDialog({ title: 'Reset tasbih?', message: `Hitungan ${st.count} kembali ke 0.`, confirmLabel: 'Reset', destructive: true })) change(0); },
        }, 'Reset')),
    ),
    h('div', { class: 'field' },
      h('label', { for: 'tasbih-target' }, 'Target (opsional)'),
      h('select', {
        id: 'tasbih-target', class: 'input',
        onChange: async (e) => { st = { ...st, target: Number(e.target.value) }; sync(); await persist(); },
      }, [0, 33, 99, 100].map((t) => h('option', { value: String(t), selected: st.target === t }, t ? String(t) : 'Tanpa target'))),
    ),
    status,
  );
}

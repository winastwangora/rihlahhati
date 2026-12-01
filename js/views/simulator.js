// FR-12: Virtual Manasik 2D — schematic SVG, keyboard operable, text alternatives,
// reduced motion respected. No scores, no competition, no depiction of the Prophet.
import { h, fill } from '../core/dom.js';
import { announce } from '../core/a11y.js';
import { getRitualGuide, isDraft } from '../core/content.js';
import { tawafPoint, tawafLaps, TAWAF_STEPS_PER_LAP, TAWAF_POS_LABEL, SAI, saiEndpoint } from '../features/sim.js';
import { saiTrip } from '../features/counter.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
};
const reducedMotion = () => document.documentElement.dataset.reducedMotion === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function animate(from, to, ms, onFrame, onDone) {
  if (reducedMotion()) { onFrame(to); onDone?.(); return () => {}; }
  let raf;
  const t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    onFrame(from + (to - from) * p);
    if (p < 1) raf = requestAnimationFrame(tick); else onDone?.();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/* ---------------------------------------------------------------- tawaf */
function tawafSim(onLeave) {
  let step = 0;
  let playing = false;
  let cancel = () => {};
  const status = h('p', { class: 'sim__status', id: 'tawaf-sim-status', aria: { live: 'polite' } });
  const svg = s('svg', { viewBox: '0 0 300 300', class: 'sim__svg', role: 'img', 'aria-labelledby': 'tawaf-sim-title tawaf-sim-desc' });
  svg.append(
    s('title', { id: 'tawaf-sim-title' }, 'Diagram tawaf dari atas'),
    s('desc', { id: 'tawaf-sim-desc' }, 'Ka\'bah di tengah. Jemaah berjalan melingkar berlawanan arah jarum jam, Ka\'bah di sebelah kiri, mulai dari garis awal di sisi kanan.'),
    s('circle', { cx: 150, cy: 150, r: 110, class: 'sim__track' }),
    s('rect', { x: 125, y: 125, width: 50, height: 50, rx: 3, class: 'sim__kabah' }),
    s('text', { x: 150, y: 195, 'text-anchor': 'middle', class: 'sim__label' }, 'Ka\'bah'),
    s('line', { x1: 175, y1: 150, x2: 272, y2: 150, class: 'sim__start' }),
    s('text', { x: 268, y: 172, 'text-anchor': 'end', class: 'sim__label' }, 'Garis awal'),
  );
  // direction arrows (CCW)
  for (const k of [1, 3, 5, 7]) {
    const p = tawafPoint(k);
    const ang = -(360 * k) / TAWAF_STEPS_PER_LAP - 90; // tangent direction for CCW on screen
    svg.append(s('path', { d: 'M -7 -5 L 7 0 L -7 5 Z', class: 'sim__arrow', transform: `translate(${p.x} ${p.y}) rotate(${ang})` }));
  }
  const dot = s('circle', { r: 9, class: 'sim__dot' });
  svg.append(dot);

  const place = (st) => {
    const p = tawafPoint(st);
    dot.setAttribute('cx', p.x.toFixed(1));
    dot.setAttribute('cy', p.y.toFixed(1));
  };
  const describe = () => {
    const laps = tawafLaps(step);
    const pos = TAWAF_POS_LABEL[step % TAWAF_STEPS_PER_LAP];
    status.textContent = step >= 7 * TAWAF_STEPS_PER_LAP
      ? 'Tujuh putaran selesai di garis awal.'
      : `Putaran selesai: ${laps} dari 7. Posisi: ${pos}. Ka'bah di sebelah kiri.`;
  };
  let pending = null;
  const settle = () => { cancel(); if (pending !== null) { step = pending; pending = null; place(step); describe(); } };
  const go = (to, ms) => new Promise((res) => {
    settle(); // finish any in-flight move first so no step is lost
    to = Math.max(to, step + 1);
    pending = to;
    cancel = animate(step, to, ms, place, () => { pending = null; step = to; describe(); res(); });
  });

  const playBtn = h('button', { type: 'button', class: 'btn', id: 'tawaf-sim-play' }, 'Putar satu putaran');
  playBtn.addEventListener('click', async () => {
    if (playing) { playing = false; settle(); playBtn.textContent = 'Putar satu putaran'; return; }
    if (step >= 7 * TAWAF_STEPS_PER_LAP) return;
    playing = true;
    playBtn.textContent = 'Jeda';
    const target = Math.min(7 * TAWAF_STEPS_PER_LAP, (Math.floor(step / TAWAF_STEPS_PER_LAP) + 1) * TAWAF_STEPS_PER_LAP);
    while (playing && step < target) await go(step + 1, 450);
    playing = false;
    playBtn.textContent = 'Putar satu putaran';
    announce(status.textContent);
  });
  const stepBtn = h('button', { type: 'button', class: 'btn btn--secondary', id: 'tawaf-sim-step', onClick: async () => { settle(); if (step < 7 * TAWAF_STEPS_PER_LAP) { await go(step + 1, 300); announce(status.textContent); } } }, 'Langkah');
  const resetBtn = h('button', { type: 'button', class: 'btn btn--secondary', id: 'tawaf-sim-reset', onClick: () => { playing = false; cancel(); pending = null; step = 0; place(0); describe(); announce('Simulasi diulang'); } }, 'Ulangi');
  onLeave(() => { playing = false; cancel(); });
  place(0);
  describe();
  return h('section', { class: 'card sim', id: 'sim-tawaf' },
    h('h2', {}, 'Tawaf'),
    svg,
    status,
    h('div', { class: 'form-actions' }, playBtn, stepBtn, resetBtn),
    h('details', { class: 'disclosure' }, h('summary', {}, 'Penjelasan teks'),
      h('ol', {}, h('li', {}, 'Mulai dari garis awal yang sejajar Hajar Aswad.'), h('li', {}, 'Berjalan berlawanan arah jarum jam; Ka\'bah berada di sebelah kiri.'),
        h('li', {}, 'Satu putaran selesai saat kembali ke garis awal.'), h('li', {}, 'Tujuh putaran, berakhir di garis awal.'))),
  );
}

/* ------------------------------------------------------------------ sa'i */
function saiSim(onLeave) {
  let trips = 0;
  let cancel = () => {};
  const status = h('p', { class: 'sim__status', id: 'sai-sim-status', aria: { live: 'polite' } });
  const svg = s('svg', { viewBox: '0 0 300 300', class: 'sim__svg', role: 'img', 'aria-labelledby': 'sai-sim-title sai-sim-desc' });
  svg.append(
    s('title', { id: 'sai-sim-title' }, 'Diagram lintasan sa\'i'),
    s('desc', { id: 'sai-sim-desc' }, 'Lintasan lurus antara Safa di bawah dan Marwah di atas. Tujuh perjalanan, dimulai dari Safa dan berakhir di Marwah.'),
    s('line', { x1: SAI.x, y1: SAI.marwahY, x2: SAI.x, y2: SAI.safaY, class: 'sim__track sim__track--line' }),
    s('circle', { cx: SAI.x, cy: SAI.marwahY, r: 16, class: 'sim__hill' }),
    s('circle', { cx: SAI.x, cy: SAI.safaY, r: 16, class: 'sim__hill' }),
    s('text', { x: SAI.x + 26, y: SAI.marwahY + 5, class: 'sim__label' }, 'Marwah'),
    s('text', { x: SAI.x + 26, y: SAI.safaY + 5, class: 'sim__label' }, 'Safa'),
  );
  const dot = s('circle', { cx: SAI.x - 0, r: 9, class: 'sim__dot' });
  svg.append(dot);
  const place = (y) => dot.setAttribute('cy', y.toFixed(1));
  const describe = () => {
    const next = saiTrip(trips + 1);
    status.textContent = trips >= 7
      ? 'Tujuh perjalanan selesai. Berakhir di Marwah.'
      : `Perjalanan selesai: ${trips} dari 7. Berikutnya: ${next.from} → ${next.to}.`;
  };
  const nextBtn = h('button', {
    type: 'button', class: 'btn', id: 'sai-sim-next',
    onClick: () => {
      if (trips >= 7) return;
      const from = saiEndpoint(trips).y;
      const to = saiEndpoint(trips + 1).y;
      nextBtn.disabled = true;
      cancel = animate(from, to, 900, place, () => { trips++; describe(); announce(status.textContent); nextBtn.disabled = trips >= 7; });
    },
  }, 'Perjalanan berikutnya');
  const resetBtn = h('button', { type: 'button', class: 'btn btn--secondary', id: 'sai-sim-reset', onClick: () => { cancel(); trips = 0; place(SAI.safaY); describe(); nextBtn.disabled = false; announce('Simulasi diulang'); } }, 'Ulangi');
  onLeave(() => cancel());
  place(SAI.safaY);
  describe();
  return h('section', { class: 'card sim', id: 'sim-sai' },
    h('h2', {}, 'Sa\'i'),
    svg,
    status,
    h('div', { class: 'form-actions' }, nextBtn, resetBtn),
    h('details', { class: 'disclosure' }, h('summary', {}, 'Penjelasan teks'),
      h('ol', {}, h('li', {}, 'Perjalanan ganjil: Safa ke Marwah.'), h('li', {}, 'Perjalanan genap: Marwah ke Safa.'), h('li', {}, 'Perjalanan ketujuh berakhir di Marwah.'))),
  );
}

/* --------------------------------------------------------- order & cases */
function orderSim(guide) {
  let shown = 1;
  const list = h('ol', { class: 'sim__order', id: 'order-list' });
  const btn = h('button', { type: 'button', class: 'btn btn--secondary', id: 'order-next' }, 'Tahap berikutnya');
  const render = () => {
    fill(list, guide.slice(0, shown).map((g) => h('li', {}, g.title)));
    btn.disabled = shown >= guide.length;
  };
  btn.addEventListener('click', () => { shown++; render(); announce(guide[shown - 1].title); });
  render();
  return h('section', { class: 'card sim' }, h('h2', {}, 'Urutan manasik'), list, btn);
}

function scenarioSim(sc) {
  const fb = h('p', { class: 'sim__feedback', id: `fb-${sc.id}`, role: 'status' });
  return h('section', { class: 'card sim', id: `case-${sc.id}` },
    h('h2', {}, `Latihan: ${sc.title}`, isDraft(sc) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null),
    h('p', {}, sc.situation),
    h('div', { class: 'stack' }, sc.options.map((o, i) => h('button', {
      type: 'button', class: 'btn btn--secondary btn--block', id: `case-${sc.id}-${i}`,
      onClick: () => { fb.textContent = `${o.best ? 'Pilihan yang baik. ' : 'Mari pertimbangkan lagi. '}${o.feedback}`; fb.dataset.best = String(o.best); },
    }, o.text))),
    fb,
    h('p', { class: 'field__hint' }, 'Ini latihan, bukan penilaian ibadah Anda.'),
  );
}

export async function simulatorView({ onLeave }) {
  const [data, guide] = await Promise.all([fetch('./data/simulations.json').then((r) => r.json()), getRitualGuide()]);
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Belajar'), '›', 'Simulasi'),
    h('h1', {}, 'Simulasi manasik'),
    h('p', { class: 'banner' }, data.note, isDraft({ review: data.diagramReview }) ? ' (DRAFT)' : ''),
    h('a', { class: 'list-item', href: '#/simulasi/3d', id: 'open-3d' },
      h('span', { class: 'list-item__body' }, h('span', { class: 'list-item__title' }, 'Penjelajah 3D (opsional)'), h('span', { class: 'list-item__meta' }, 'Perlu paket 3D dan WebGL'))),
    tawafSim(onLeave),
    saiSim(onLeave),
    orderSim(guide.filter((g) => g.id !== 'selesai')),
    data.scenarios.map(scenarioSim),
  );
}

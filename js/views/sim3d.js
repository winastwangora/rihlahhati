// FR-19: 3D Manasik Explorer (P2). Optional package, lazy-loaded, never on core startup.
// Schematic only; no competitive elements; no depiction of the Prophet.
import { h, icon, fill } from '../core/dom.js';
import { announce } from '../core/a11y.js';
import { isDraft } from '../core/content.js';
import { walkPosition, hasWebGL } from '../features/walk3d.js';

const MODEL = './assets/models/manasik-skema.glb';
const LIB = '../../assets/models/three-bundle.min.js';
const reducedMotion = () => document.documentElement.dataset.reducedMotion === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function fallback(reason) {
  return h('div', { class: 'banner banner--info', id: 'sim3d-fallback' },
    h('div', {}, h('p', {}, reason), h('p', {}, h('a', { href: '#/simulasi' }, 'Buka simulasi 2D'), ' sebagai alternatif.')));
}

export async function sim3dView({ onLeave }) {
  const data = await fetch('./data/sim3d.json').then((r) => r.json());
  const root = h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/simulasi' }, 'Simulasi'), '›', '3D'),
    h('h1', {}, 'Penjelajah 3D'),
    h('p', { class: 'banner' }, data.note, isDraft(data) ? ' (DRAFT)' : ''),
  );
  const stage = h('div', { id: 'sim3d-stage' });
  root.append(stage);

  if (!hasWebGL()) { fill(stage, fallback('Perangkat atau browser ini tidak mendukung WebGL, sehingga tampilan 3D tidak tersedia.')); return root; }

  let T;
  try {
    T = await import(LIB);
  } catch {
    fill(stage, h('div', { class: 'banner banner--info', id: 'sim3d-missing' },
      h('div', {}, h('p', {}, 'Paket 3D belum diunduh.'), h('p', {}, h('a', { href: '#/offline' }, 'Unduh di Kesiapan offline'), ' atau ', h('a', { href: '#/simulasi' }, 'gunakan simulasi 2D'), '.'))));
    return root;
  }

  const canvas = h('canvas', { class: 'sim3d__canvas', id: 'sim3d-canvas', role: 'img', aria: { label: 'Model 3D skematis area Ka\'bah dan jalur sa\'i. Gunakan daftar titik di bawah sebagai alternatif teks.' } });
  const overlay = h('div', { class: 'sim3d__overlay', aria: { hidden: 'true' } });
  const viewport = h('div', { class: 'sim3d__viewport' }, canvas, overlay);
  const info = h('p', { class: 'sim3d__info', id: 'sim3d-info', aria: { live: 'polite' } }, 'Seret untuk memutar kamera. Pilih titik untuk penjelasan.');
  const status = h('p', { class: 'field__hint', id: 'sim3d-status', role: 'status' }, 'Memuat model…');

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    fill(stage, fallback('WebGL tidak dapat dijalankan di perangkat ini.'));
    return root;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(getComputedStyle(document.body).backgroundColor || '#faf9f5');
  scene.add(new T.HemisphereLight(0xffffff, 0x8a7f6a, 1.4));
  const sun = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(40, 80, 30);
  scene.add(sun);
  const camera = new T.PerspectiveCamera(45, 4 / 3, 1, 1000);
  const HOME = new T.Vector3(48, 52, 62);
  const TARGET = new T.Vector3(20, 0, 0);
  camera.position.copy(HOME);
  const controls = new T.OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.minDistance = 25;
  controls.maxDistance = 220;
  controls.update();

  const walker = new T.Mesh(new T.SphereGeometry(1.6, 16, 12), new T.MeshStandardMaterial({ color: '#c5a46d', roughness: 0.6 }));
  walker.name = 'jemaah';
  scene.add(walker);

  // Hotspot buttons: overlay (visual) + list (accessible alternative)
  const select = (hs) => { info.textContent = `${hs.label}: ${hs.text}`; announce(info.textContent); };
  const pins = data.hotspots.map((hs) => {
    const b = h('button', { type: 'button', class: 'sim3d__pin', tabindex: '-1', onClick: () => select(hs) }, hs.label);
    overlay.append(b);
    return { hs, b, v: new T.Vector3(...hs.position) };
  });
  const list = h('ul', { class: 'chip-row', aria: { label: 'Titik penjelasan' } }, data.hotspots.map((hs) => h('li', {},
    h('button', { type: 'button', class: 'chip', id: `hs-${hs.id}`, onClick: () => select(hs) }, hs.label))));

  let raf = 0;
  let needs = true;
  let t = 0;
  let playing = false;
  let last = 0;
  const size = () => {
    const w = viewport.clientWidth || 320;
    const hgt = Math.round(w * 0.75);
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
    needs = true;
  };
  const placeWalker = () => { const p = walkPosition(t); walker.position.set(p.x, p.y, p.z); return p; };
  const renderFrame = (now) => {
    raf = requestAnimationFrame(renderFrame);
    if (document.hidden) return;
    if (playing) {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      t = Math.min(1, t + dt / 24); // whole walkthrough ≈ 24 s
      const p = placeWalker();
      walkStatus.textContent = p.phase === 'tawaf' ? 'Walkthrough: tawaf berlawanan arah jarum jam' : 'Walkthrough: sa\'i dari Safa menuju Marwah';
      if (t >= 1) { playing = false; playBtn.textContent = 'Mulai walkthrough'; walkStatus.textContent = 'Walkthrough selesai.'; }
      needs = true;
    }
    last = now;
    if (!needs) return;
    needs = false;
    renderer.render(scene, camera);
    const w = canvas.clientWidth;
    const hgt = canvas.clientHeight;
    for (const p of pins) {
      const v = p.v.clone().project(camera);
      const visible = v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1;
      p.b.hidden = !visible;
      if (visible) { p.b.style.left = `${((v.x + 1) / 2) * w}px`; p.b.style.top = `${((1 - v.y) / 2) * hgt}px`; }
    }
  };
  controls.addEventListener('change', () => { needs = true; });

  const walkStatus = h('p', { class: 'field__hint', id: 'sim3d-walk', aria: { live: 'polite' } });
  const playBtn = h('button', {
    type: 'button', class: 'btn', id: 'sim3d-play',
    onClick: () => {
      if (reducedMotion()) {
        t = Math.min(1, Math.round((t + 0.125) * 8) / 8);
        const p = placeWalker();
        walkStatus.textContent = t >= 1 ? 'Walkthrough selesai.' : `Langkah walkthrough: ${p.phase === 'tawaf' ? 'tawaf' : 'sa\'i'} (${Math.round(t * 100)}%)`;
        needs = true;
        return;
      }
      if (t >= 1) t = 0;
      playing = !playing;
      last = 0;
      playBtn.textContent = playing ? 'Jeda' : 'Lanjutkan walkthrough';
    },
  }, reducedMotion() ? 'Langkah walkthrough' : 'Mulai walkthrough');
  const resetBtn = h('button', {
    type: 'button', class: 'btn btn--secondary', id: 'sim3d-reset',
    onClick: () => { playing = false; t = 0; placeWalker(); camera.position.copy(HOME); controls.target.copy(TARGET); controls.update(); playBtn.textContent = reducedMotion() ? 'Langkah walkthrough' : 'Mulai walkthrough'; walkStatus.textContent = ''; needs = true; },
  }, icon('rotate-ccw', { size: 'sm' }), 'Ulangi');

  fill(stage, viewport, status, info, list,
    h('div', { class: 'form-actions' }, playBtn, resetBtn), walkStatus);

  const ro = 'ResizeObserver' in window ? new ResizeObserver(size) : null;
  ro?.observe(viewport);
  size();
  placeWalker();
  raf = requestAnimationFrame(renderFrame);

  try {
    const gltf = await new T.GLTFLoader().loadAsync(MODEL);
    scene.add(gltf.scene);
    status.textContent = 'Model siap.';
    needs = true;
  } catch {
    status.textContent = 'Model 3D gagal dimuat. Periksa paket 3D di Kesiapan offline.';
  }

  onLeave(() => {
    cancelAnimationFrame(raf);
    ro?.disconnect();
    controls.dispose();
    renderer.dispose();
    renderer.forceContextLoss?.();
  });
  return root;
}

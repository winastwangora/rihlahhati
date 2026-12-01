// Minimal pan/zoom state (FR-18). Pure math + a DOM binder.
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 5;

export function clampView({ scale, x, y }, w, h) {
  const s = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
  // keep content covering the viewport (no empty gutters beyond edges)
  const minX = w - w * s;
  const minY = h - h * s;
  return { scale: s, x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) };
}

/** Zoom keeping the point (px, py) in viewport coordinates fixed. */
export function zoomAt(view, factor, px, py, w, h) {
  const s2 = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, view.scale * factor));
  const k = s2 / view.scale;
  return clampView({ scale: s2, x: px - (px - view.x) * k, y: py - (py - view.y) * k }, w, h);
}

export function bindPanZoom(viewport, inner, onChange) {
  let view = { scale: 1, x: 0, y: 0 };
  const size = () => ({ w: viewport.clientWidth, h: viewport.clientHeight });
  const apply = () => {
    inner.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    onChange?.(view);
  };
  const set = (v) => { const { w, h } = size(); view = clampView(v, w, h); apply(); };
  const zoom = (f, px, py) => { const { w, h } = size(); view = zoomAt(view, f, px ?? w / 2, py ?? h / 2, w, h); apply(); };

  let drag = null;
  viewport.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; viewport.setPointerCapture(e.pointerId); });
  viewport.addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) set({ ...view, x: drag.vx + e.clientX - drag.x, y: drag.vy + e.clientY - drag.y }); });
  const end = () => { drag = null; };
  viewport.addEventListener('pointerup', end);
  viewport.addEventListener('pointercancel', end);
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  viewport.addEventListener('keydown', (e) => {
    const step = 40;
    const map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (map[e.key]) { e.preventDefault(); set({ ...view, x: view.x + map[e.key][0], y: view.y + map[e.key][1] }); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoom(1.25); }
    else if (e.key === '-') { e.preventDefault(); zoom(0.8); }
    else if (e.key === '0') { e.preventDefault(); set({ scale: 1, x: 0, y: 0 }); }
  });
  apply();
  return { zoomIn: () => zoom(1.25), zoomOut: () => zoom(0.8), reset: () => set({ scale: 1, x: 0, y: 0 }), get: () => ({ ...view }) };
}

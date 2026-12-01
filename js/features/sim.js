// Geometry for the schematic manasik simulations (FR-12). Pure.
// Screen coordinates: y grows downward. Tawaf is counter-clockwise as seen from
// above, so the Ka'bah is on the walker's LEFT.
export const TAWAF_STEPS_PER_LAP = 8;

/** Position on the tawaf circle after `step` eighth-laps (0 = start line on the right). */
export function tawafPoint(step, { cx = 150, cy = 150, r = 110 } = {}) {
  const theta = (2 * Math.PI * step) / TAWAF_STEPS_PER_LAP;
  return { x: cx + r * Math.cos(theta), y: cy - r * Math.sin(theta) };
}

/** Laps completed after `step` eighth-laps (max 7). */
export const tawafLaps = (step) => Math.min(7, Math.floor(step / TAWAF_STEPS_PER_LAP));

/** True if moving from step to step+1 is counter-clockwise on screen (cross product sign). */
export function isCounterClockwise(step, opts) {
  const c = { x: opts?.cx ?? 150, y: opts?.cy ?? 150 };
  const a = tawafPoint(step, opts);
  const b = tawafPoint(step + 0.5, opts);
  // In screen coords (y down), CCW visual motion gives a negative z cross product.
  return ((a.x - c.x) * (b.y - c.y) - (a.y - c.y) * (b.x - c.x)) < 0;
}

/** Sa'i: Safa at the bottom, Marwah at the top. Trip k (1..7). */
export const SAI = { safaY: 250, marwahY: 50, x: 150 };
export function saiEndpoint(tripsDone) {
  return tripsDone % 2 === 0 ? { y: SAI.safaY, name: 'Safa' } : { y: SAI.marwahY, name: 'Marwah' };
}

export const TAWAF_POS_LABEL = ['garis awal', 'sisi kanan atas', 'sisi atas', 'sisi kiri atas', 'sisi kiri', 'sisi kiri bawah', 'sisi bawah', 'sisi kanan bawah'];

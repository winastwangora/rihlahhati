// Tawaf & sa'i counter logic — PRD FR-06. Pure functions, no DOM, no storage.
// The counter only changes through explicit user actions. It never "corrects"
// a number by guessing.

export const MAX = 7;

export const clamp = (n) => Math.min(MAX, Math.max(0, Math.trunc(Number(n) || 0)));
export const canIncrement = (n) => clamp(n) < MAX;
export const canUndo = (n) => clamp(n) > 0;
export const increment = (n) => clamp(clamp(n) + 1);
export const undo = (n) => clamp(clamp(n) - 1);
export const isComplete = (n) => clamp(n) === MAX;

/**
 * Sa'i: trip k (1-based) goes Safa→Marwah when k is odd, Marwah→Safa when even.
 * The 7th trip ends at Marwah.
 */
export function saiTrip(k) {
  if (!Number.isInteger(k) || k < 1 || k > MAX) return null;
  return k % 2 === 1 ? { from: 'Safa', to: 'Marwah' } : { from: 'Marwah', to: 'Safa' };
}

/** Where the pilgrim is after `done` completed trips. */
export function saiPosition(done) {
  return clamp(done) % 2 === 0 ? 'Safa' : 'Marwah';
}

/** Next trip info for display after `done` completed trips; null when complete. */
export function saiNext(done) {
  const d = clamp(done);
  return d >= MAX ? null : { trip: d + 1, ...saiTrip(d + 1) };
}

/**
 * Guards against accidental double taps. Returns true when the action may run.
 * `now` is injectable for tests.
 */
export function createTapGuard(ms = 300, now = () => performance.now()) {
  let last = -Infinity;
  return () => {
    const t = now();
    if (t - last < ms) return false;
    last = t;
    return true;
  };
}

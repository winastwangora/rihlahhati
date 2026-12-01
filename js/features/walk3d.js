// Walkthrough path for the 3D explorer (FR-19). Pure. World: y up, -z north.
// Seen from above, x = r·cos θ, z = −r·sin θ with θ increasing is counter-clockwise.
export const TAWAF_R = 20;
export const MASA = { x: 46, safaZ: 33, marwahZ: -33 };

/** t in [0,1]: first 70% one tawaf lap (CCW from the start line), then one sa'i trip Safa→Marwah. */
export function walkPosition(t) {
  const u = Math.min(1, Math.max(0, t));
  if (u <= 0.7) {
    const th = (u / 0.7) * Math.PI * 2;
    return { x: TAWAF_R * Math.cos(th), y: 1, z: -TAWAF_R * Math.sin(th), phase: 'tawaf' };
  }
  const k = (u - 0.7) / 0.3;
  return { x: MASA.x, y: 1, z: MASA.safaZ + (MASA.marwahZ - MASA.safaZ) * k, phase: 'sai' };
}

export function hasWebGL(doc = document) {
  try {
    const c = doc.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkPosition, TAWAF_R, MASA } from '../../js/features/walk3d.js';

test('3D walkthrough: tawaf counter-clockwise seen from above, then Safa → Marwah', () => {
  // Seen from above (y up, -z north): screen = (x, -z). CCW on screen ⇔ positive cross product of successive points.
  for (let i = 0; i < 69; i++) {
    const a = walkPosition(i / 100);
    const b = walkPosition((i + 1) / 100);
    const cross = a.x * (-b.z) - (-a.z) * b.x;
    assert.ok(cross > 0, `step ${i}`);
  }
  const start = walkPosition(0);
  assert.ok(Math.abs(start.x - TAWAF_R) < 1e-9 && Math.abs(start.z) < 1e-9, 'starts at the start line (east)');
  assert.equal(walkPosition(0.71).phase, 'sai');
  assert.ok(walkPosition(0.71).z > 0, 'sa\'i starts near Safa (+z, south)');
  assert.ok(Math.abs(walkPosition(1).z - MASA.marwahZ) < 1e-9, 'ends at Marwah');
});

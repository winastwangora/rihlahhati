import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tawafPoint, tawafLaps, isCounterClockwise, saiEndpoint, TAWAF_STEPS_PER_LAP } from '../../js/features/sim.js';

test('tawaf diagram moves counter-clockwise (Ka\'bah on the left) at every step', () => {
  for (let k = 0; k < 7 * TAWAF_STEPS_PER_LAP; k++) assert.ok(isCounterClockwise(k), `step ${k}`);
  const start = tawafPoint(0);
  assert.ok(start.x > 150 && Math.abs(start.y - 150) < 1e-9, 'start line on the right');
  const quarter = tawafPoint(2);
  assert.ok(quarter.y < 150, 'first quarter goes up (screen), i.e. counter-clockwise');
});

test('laps cap at 7 and sa\'i ends at Marwah', () => {
  assert.equal(tawafLaps(7), 0);
  assert.equal(tawafLaps(8), 1);
  assert.equal(tawafLaps(100), 7);
  assert.equal(saiEndpoint(0).name, 'Safa');
  assert.equal(saiEndpoint(1).name, 'Marwah');
  assert.equal(saiEndpoint(7).name, 'Marwah');
});

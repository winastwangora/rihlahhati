import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampSpeed, fmtTime, SPEEDS } from '../../js/features/audio.js';

test('speed limited to 0.75–1.5x steps', () => {
  assert.deepEqual(SPEEDS, [0.75, 1, 1.25, 1.5]);
  assert.equal(clampSpeed(3), 1.5);
  assert.equal(clampSpeed(0.1), 0.75);
  assert.equal(clampSpeed(1.2), 1.25);
  assert.equal(clampSpeed(NaN), 1);
});

test('fmtTime', () => {
  assert.equal(fmtTime(0), '0:00');
  assert.equal(fmtTime(65.9), '1:05');
  assert.equal(fmtTime(-3), '0:00');
});

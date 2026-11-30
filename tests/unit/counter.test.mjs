import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX, increment, undo, canIncrement, clamp, saiTrip, saiNext, saiPosition, createTapGuard, isComplete } from '../../js/features/counter.js';

test('T04: 7 valid inputs give 7/7; 8th input changes nothing', () => {
  let n = 0;
  for (let i = 0; i < 7; i++) n = increment(n);
  assert.equal(n, 7);
  assert.ok(isComplete(n));
  assert.equal(canIncrement(n), false);
  assert.equal(increment(n), 7);
});

test('undo from 7 gives 6; undo never below 0', () => {
  assert.equal(undo(7), 6);
  assert.equal(undo(0), 0);
});

test('clamp rejects out-of-range and junk', () => {
  assert.equal(clamp(-3), 0);
  assert.equal(clamp(99), MAX);
  assert.equal(clamp('x'), 0);
  assert.equal(clamp(3.9), 3);
});

test('T05: sa\'i direction correct for all trips; 7th ends at Marwah', () => {
  const expected = [
    ['Safa', 'Marwah'], ['Marwah', 'Safa'], ['Safa', 'Marwah'], ['Marwah', 'Safa'],
    ['Safa', 'Marwah'], ['Marwah', 'Safa'], ['Safa', 'Marwah'],
  ];
  expected.forEach(([from, to], i) => assert.deepEqual(saiTrip(i + 1), { from, to }));
  assert.equal(saiTrip(0), null);
  assert.equal(saiTrip(8), null);
  assert.equal(saiPosition(7), 'Marwah');
  assert.equal(saiPosition(0), 'Safa');
  for (let d = 0; d < 7; d++) assert.equal(saiNext(d).from, saiPosition(d));
  assert.equal(saiNext(7), null);
});

test('tap guard blocks accidental double taps', () => {
  let t = 0;
  const allow = createTapGuard(300, () => t);
  assert.equal(allow(), true);
  t = 50; assert.equal(allow(), false);
  t = 299; assert.equal(allow(), false);
  t = 350; assert.equal(allow(), true);
});

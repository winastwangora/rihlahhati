import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayNumber, summarize, todayLocal } from '../../js/features/program.js';

test('dayNumber counts calendar days and clamps to 1..30', () => {
  const t = new Date(2027, 0, 10);
  assert.equal(dayNumber('2027-01-10', t), 1);
  assert.equal(dayNumber('2027-01-01', t), 10);
  assert.equal(dayNumber('2026-11-01', t), 30);
  assert.equal(dayNumber('2027-02-01', t), 1);
  assert.equal(dayNumber(null, t), null);
  assert.equal(todayLocal(t), '2027-01-10');
});

test('summarize has no streaks; missed days are just open', () => {
  assert.deepEqual(summarize([{ status: 'done' }, { status: 'skipped' }]), { done: 1, skipped: 1, open: 28 });
  assert.deepEqual(Object.keys(summarize([])).sort(), ['done', 'open', 'skipped']);
});

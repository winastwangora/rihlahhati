import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAgenda, sortAgenda } from '../../js/features/itinerary.js';
import { summary, sortItems } from '../../js/features/checklist.js';

test('normalizeAgenda validates and defaults zone to Saudi time', () => {
  const ok = normalizeAgenda({ title: ' Tawaf ', date: '2027-01-10', time: '08:30', timeZone: 'X' });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.value.timeZone, 'Asia/Riyadh');
  assert.equal(ok.value.title, 'Tawaf');
  const bad = normalizeAgenda({ title: '', date: '10-01-2027', time: '25:00' });
  assert.deepEqual(Object.keys(bad.errors).sort(), ['date', 'time', 'title']);
});

test('sortAgenda is chronological', () => {
  const items = [
    { localDateTime: '2027-01-11T07:00', createdAt: '1' },
    { localDateTime: '2027-01-10T20:00', createdAt: '2' },
    { localDateTime: '2027-01-10T00:00', createdAt: '3' },
  ];
  assert.deepEqual(sortAgenda(items).map((i) => i.createdAt), ['3', '2', '1']);
});

test('checklist summary and ordering', () => {
  assert.deepEqual(summary([]), { done: 0, total: 0, percent: 0 });
  assert.deepEqual(summary([{ done: true }, { done: false }, { done: false }]), { done: 1, total: 3, percent: 33 });
  const s = sortItems([{ category: 'digital', order: 0 }, { category: 'dokumen', order: 2 }, { category: 'dokumen', order: 1 }]);
  assert.deepEqual(s.map((i) => `${i.category}${i.order}`), ['dokumen1', 'dokumen2', 'digital0']);
});

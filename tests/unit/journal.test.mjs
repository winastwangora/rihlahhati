import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEntry, filterEntries, localDay } from '../../js/features/journal.js';

test('normalizeEntry requires body, defaults category, sanitizes promptId', () => {
  assert.ok(normalizeEntry({ body: '   ' }).errors.body);
  const { value } = normalizeEntry({ body: 'isi', category: 'x', promptId: '../evil' });
  assert.equal(value.category, 'refleksi');
  assert.equal(value.promptId, null);
  assert.equal(normalizeEntry({ body: 'a', promptId: 'tawaf' }).value.promptId, 'tawaf');
});

const at = (y, m, d) => new Date(y, m - 1, d, 12).toISOString();
const entries = [
  { title: 'Syukur hari ini', body: 'Alhamdulillah', category: 'syukur', journeyId: 'j1', createdAt: at(2027, 1, 10) },
  { title: '', body: 'Komitmen sabar', category: 'komitmen', journeyId: null, createdAt: at(2027, 1, 12) },
];

test('filterEntries by text, category, journey and inclusive date range', () => {
  assert.equal(filterEntries(entries, { text: 'SABAR' }).length, 1);
  assert.equal(filterEntries(entries, { category: 'syukur' }).length, 1);
  assert.equal(filterEntries(entries, { journeyId: 'none' })[0].category, 'komitmen');
  assert.equal(filterEntries(entries, { from: '2027-01-10', to: '2027-01-10' }).length, 1);
  assert.equal(filterEntries(entries, { from: '2027-01-11' }).length, 1);
  assert.equal(filterEntries(entries, {}).length, 2);
  assert.equal(localDay(at(2027, 1, 10)), '2027-01-10');
});

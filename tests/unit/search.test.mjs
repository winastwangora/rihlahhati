import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, buildIndex, search, excerpt } from '../../js/features/search.js';

test('normalize strips apostrophes, accents and punctuation', () => {
  assert.equal(normalize("Sa'i"), 'sai');
  assert.equal(normalize('Ka’bah!'), 'kabah');
  assert.equal(normalize('Maqām'), 'maqam');
});

const idx = buildIndex([
  { type: 'Modul', id: 'm10', title: "M10 · Sa'i", text: 'Safa–Marwah, tujuh perjalanan', href: '#/belajar/m10' },
  { type: 'Doa', id: 'd', title: 'Bacaan di Safa dan Marwah', text: 'teks', href: '#/doa/d' },
  { type: 'Modul', id: 'm08', title: 'M08 · Tawaf', text: 'tujuh putaran', href: '#/belajar/m08' },
]);

test('search: all terms must match, title matches rank higher', () => {
  assert.deepEqual(search(idx, 'sai').map((r) => r.id), ['m10']);
  assert.deepEqual(search(idx, 'safa').map((r) => r.id), ['d', 'm10']);
  assert.deepEqual(search(idx, 'tujuh tawaf').map((r) => r.id), ['m08']);
  assert.deepEqual(search(idx, 'a'), []);
});

test('excerpt centers on the match', () => {
  const t = `${'x'.repeat(200)} kata kunci ${'y'.repeat(200)}`;
  assert.match(excerpt(t, 'kunci'), /kata kunci/);
});

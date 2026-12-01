import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createNavigator } from '../../js/features/fiqh.js';
import { checkDecisionTree } from '../../scripts/lib/content-checks.mjs';

const tree = JSON.parse(await readFile(new URL('../../data/fiqh-tree.json', import.meta.url), 'utf8'));

test('T16: shipped tree has no orphans, cycles or dangling options', () => {
  assert.deepEqual(checkDecisionTree(tree), []);
});

test('T16: every path from root ends at a leaf with answer text', () => {
  let leaves = 0;
  const walk = (trail) => {
    const nav = createNavigator(tree);
    for (const i of trail) assert.ok(nav.choose(i));
    const n = nav.current();
    if (n.type === 'question') n.options.forEach((_, i) => walk([...trail, i]));
    else { assert.ok(n.answer && n.answer.length > 10, n.id); leaves++; }
  };
  walk([]);
  assert.ok(leaves >= 5);
});

test('navigator: back keeps earlier choices, invalid choice ignored, restart', () => {
  const nav = createNavigator(tree);
  assert.equal(nav.choose(99), false);
  nav.choose(0); // ragu
  nav.choose(1); // sa'i
  assert.deepEqual(nav.trail(), ['Ragu jumlah putaran tawaf atau sa\'i', 'Sa\'i']);
  nav.back();
  assert.equal(nav.current().id, 'ragu');
  assert.deepEqual(nav.trail(), ['Ragu jumlah putaran tawaf atau sa\'i']);
  nav.restart();
  assert.equal(nav.current().id, 'root');
  assert.equal(nav.back(), false);
});

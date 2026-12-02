import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDuplicateIds, findMissingRefs, findMarkup, checkDecisionTree } from '../../scripts/lib/content-checks.mjs';
import { validateContent } from '../../scripts/validate-content.mjs';

test('duplicate and missing ids', () => {
  assert.deepEqual(findDuplicateIds([{ id: 'a' }, { id: 'b' }, { id: 'a' }]), ['a']);
  assert.deepEqual(findMissingRefs(['a', 'x', 'x'], new Set(['a'])), ['x']);
});

test('markup is detected anywhere in a document', () => {
  const doc = { a: 'ok', b: [{ c: 'teks <b>tebal</b>' }], d: { e: 'javascript:alert(1)' } };
  assert.deepEqual(findMarkup(doc), ['$.b[0].c', '$.d.e']);
});

const leaf = (id) => ({ id, type: 'answer', answer: 'x', referenceIds: ['r1'], reviewStatus: 'draft' });
const q = (id, ...next) => ({ id, type: 'question', question: 'q', options: next.map((n) => ({ label: n, nextId: n })), reviewStatus: 'draft' });

test('valid decision tree has no errors', () => {
  assert.deepEqual(checkDecisionTree({ rootId: 'a', nodes: [q('a', 'b', 'c'), leaf('b'), { id: 'c', type: 'referral', answer: 'tanya pembimbing', reviewStatus: 'draft' }] }), []);
});

test('decision tree: cycle, orphan, unknown target, leaf without reference', () => {
  const errs = checkDecisionTree({
    rootId: 'a',
    nodes: [q('a', 'b'), q('b', 'a', 'z'), { ...leaf('o'), referenceIds: [] }],
  });
  assert.ok(errs.some((e) => e.startsWith('cycle')), errs.join());
  assert.ok(errs.some((e) => e.includes('unknown z')));
  assert.ok(errs.some((e) => e === 'orphan node o'));
  assert.ok(errs.some((e) => e === 'answer o has no references'));
});

test('decision tree: missing root and question without options', () => {
  assert.deepEqual(checkDecisionTree({ rootId: 'x', nodes: [] }), ['root x not found']);
  assert.ok(checkDecisionTree({ rootId: 'a', nodes: [{ id: 'a', type: 'question', reviewStatus: 'draft' }] })
    .includes('question a has no options'));
});

test('repo content: valid in dev, blocked in prod while drafts exist (T15)', async () => {
  const dev = await validateContent({ prod: false });
  assert.deepEqual(dev.errors, []);
  const prod = await validateContent({ prod: true });
  assert.ok(prod.errors.some((e) => e.startsWith('PRODUCTION GATE')));
});

import { unvocalizedWords } from '../../scripts/lib/content-checks.mjs';
test('Arabic must be vocalized for lay readers', () => {
  assert.deepEqual(unvocalizedWords('أَيْنَ مَدْخَلُ الْمَسْجِدِ؟'), []);
  assert.deepEqual(unvocalizedWords('أين مدخل الْمَسْجِدِ'), ['أين', 'مدخل']);
  assert.deepEqual(unvocalizedWords('Hotel 123'), []);
});

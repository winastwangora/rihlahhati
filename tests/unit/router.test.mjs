import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, parseHash, createRouter } from '../../js/router.js';

test('parseHash normalizes paths and query', () => {
  assert.equal(parseHash('').path, '/');
  assert.equal(parseHash('#').path, '/');
  assert.equal(parseHash('#/').path, '/');
  assert.equal(parseHash('#/belajar/').path, '/belajar');
  assert.equal(parseHash('#belajar').path, '/belajar');
  assert.equal(parseHash('#//belajar//m01').path, '/belajar/m01');
  const { path, query } = parseHash('#/belajar/m01?tab=dalil');
  assert.equal(path, '/belajar/m01');
  assert.equal(query.get('tab'), 'dalil');
});

test('compile matches params and decodes them', () => {
  const m = compile('/belajar/:moduleId');
  assert.deepEqual(m('/belajar/m01'), { moduleId: 'm01' });
  assert.deepEqual(m('/belajar/a%20b'), { moduleId: 'a b' });
  assert.equal(m('/belajar'), null);
  assert.equal(m('/belajar/m01/x'), null);
});

test('compile survives malformed percent-encoding', () => {
  assert.deepEqual(compile('/x/:id')('/x/%E0%A4%A'), { id: '%E0%A4%A' });
});

test('compile escapes regex characters in static segments', () => {
  assert.equal(compile('/a.b')('/axb'), null);
  assert.deepEqual(compile('/a.b')('/a.b'), {});
});

test('router resolves first match and falls back to notFound', () => {
  const home = { path: '/' };
  const mod = { path: '/belajar/:moduleId' };
  const nf = { name: 'nf' };
  const r = createRouter([home, mod], { notFound: nf });
  assert.equal(r.resolve('#/').route.path, '/');
  assert.equal(r.resolve('#/belajar/m02').params.moduleId, 'm02');
  assert.equal(r.resolve('#/nope').route, nf);
});

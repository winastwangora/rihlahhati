import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePrefs, PREF_DEFAULTS } from '../../js/core/storage.js';

test('sanitizePrefs returns defaults for garbage', () => {
  assert.deepEqual(sanitizePrefs(null), PREF_DEFAULTS);
  assert.deepEqual(sanitizePrefs('x'), PREF_DEFAULTS);
});

test('sanitizePrefs keeps valid values and drops invalid/unknown ones', () => {
  const p = sanitizePrefs({ theme: 'dark', textScale: '1.3', senior: true, contrast: 'ultra', evil: '<script>' });
  assert.equal(p.theme, 'dark');
  assert.equal(p.textScale, '1.3');
  assert.equal(p.senior, true);
  assert.equal(p.contrast, 'normal');
  assert.equal('evil' in p, false);
});

test('sanitizePrefs rejects truthy non-boolean flags', () => {
  assert.equal(sanitizePrefs({ senior: 'true' }).senior, false);
});

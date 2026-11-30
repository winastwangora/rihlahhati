import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUUID, isISODateTime, isSafeId, looksLikeMarkup, isPublishable } from '../../js/core/validation.js';

test('validators', () => {
  assert.ok(isUUID('3f2b8c1e-9a4d-4c2b-8e1f-0a1b2c3d4e5f'));
  assert.ok(!isUUID('not-a-uuid'));
  assert.ok(isISODateTime('2026-11-30T10:00:00.000Z'));
  assert.ok(!isISODateTime('2026-11-30 10:00'));
  assert.ok(isSafeId('lesson-m10-01'));
  assert.ok(!isSafeId('../etc'));
  assert.ok(looksLikeMarkup('<img src=x onerror=alert(1)>'));
  assert.ok(!looksLikeMarkup('2 < 3 dan 5 > 4'));
});

test('only approved/published content is publishable', () => {
  assert.equal(isPublishable({ status: 'draft' }), false);
  assert.equal(isPublishable({ status: 'in_review' }), false);
  assert.equal(isPublishable({ status: 'approved' }), true);
  assert.equal(isPublishable({ status: 'published' }), true);
  assert.equal(isPublishable(undefined), false);
});

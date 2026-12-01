import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampView, zoomAt, ZOOM_MAX } from '../../js/features/panzoom.js';

test('clampView bounds scale and keeps content covering the viewport', () => {
  assert.deepEqual(clampView({ scale: 0.2, x: 50, y: 50 }, 400, 300), { scale: 1, x: 0, y: 0 });
  assert.equal(clampView({ scale: 99, x: 0, y: 0 }, 400, 300).scale, ZOOM_MAX);
  assert.deepEqual(clampView({ scale: 2, x: -1000, y: -1000 }, 400, 300), { scale: 2, x: -400, y: -300 });
});

test('zoomAt keeps the focal point fixed', () => {
  const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 200, 150, 400, 300);
  assert.equal(v.scale, 2);
  // content point under (200,150) before: (200,150); after: (200 - x)/scale
  assert.equal((200 - v.x) / v.scale, 200);
  assert.equal((150 - v.y) / v.scale, 150);
});

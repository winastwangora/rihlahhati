import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeJourney, daysUntil } from '../../js/features/journeys.js';

test('normalizeJourney trims, clamps and defaults', () => {
  const { value, errors } = normalizeJourney({ nickname: '  Umrah  ', phase: 'hack', cityOrder: 'x', contact: { phone: '+62 812-3456' } });
  assert.deepEqual(errors, {});
  assert.equal(value.nickname, 'Umrah');
  assert.equal(value.phase, 'belajar');
  assert.equal(value.cityOrder, 'belum');
  assert.equal(value.dates.depart, null);
  assert.equal(value.nickname.length <= 60, true);
});

test('normalizeJourney rejects bad dates, reversed range and bad phone', () => {
  assert.ok(normalizeJourney({ dates: { depart: '10/01/2027' } }).errors.depart);
  assert.ok(normalizeJourney({ dates: { depart: '2027-01-10', return: '2027-01-01' } }).errors.return);
  assert.ok(normalizeJourney({ contact: { phone: 'call me' } }).errors.phone);
});

test('normalizeJourney drops unknown fields (no sensitive data stored)', () => {
  const { value } = normalizeJourney({ passport: 'A123', nik: '3201' });
  assert.equal('passport' in value, false);
  assert.equal('nik' in value, false);
});

test('daysUntil', () => {
  const today = new Date(2026, 10, 30);
  assert.equal(daysUntil('2026-12-10', today), 10);
  assert.equal(daysUntil('2026-11-30', today), 0);
  assert.equal(daysUntil(null, today), null);
});

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { createVaultMeta, openVault, encryptJSON, decryptJSON, deriveKey, passphraseProblems, KDF_ITERATIONS } from '../../js/features/vault.js';
import { lock, unlock, isUnlocked } from '../../js/features/vault-session.js';
import { saveEntry, listEntries, getEntry, enableVault, disableVault, changeVaultKey, saveDraft, loadDraft } from '../../js/features/journal.js';
import { exportData, validateBackup, vaultCompat, applyBackup, wipeAllUserData } from '../../js/features/backup.js';
import { getDB, withTx } from '../../js/core/db.js';

globalThis.indexedDB = new IDBFactory();
const FAST = 1000; // test-only iteration count; production uses KDF_ITERATIONS
beforeEach(async () => { lock(); await wipeAllUserData(); });

const rawJournals = async () => { const db = await getDB(); return withTx(db, 'journals', 'readonly', (s) => s.journals.getAll()); };

test('production KDF parameters', () => {
  assert.equal(KDF_ITERATIONS, 600000);
  assert.deepEqual(passphraseProblems('short', 'short'), ['Kata sandi minimal 8 karakter.']);
  assert.deepEqual(passphraseProblems('panjang-sekali', 'beda'), ['Konfirmasi kata sandi tidak sama.']);
});

test('crypto: round trip, wrong passphrase, tampering detected, fresh IV each time', async () => {
  const { key, meta } = await createVaultMeta('kata sandi rahasia', FAST);
  assert.equal(meta.kdf, 'PBKDF2-SHA256');
  assert.equal(atob(meta.salt).length, 16);
  assert.ok(await openVault('kata sandi rahasia', meta));
  assert.equal(await openVault('salah sandi!!', meta), null);
  const a = await encryptJSON(key, { body: 'rahasia' });
  const b = await encryptJSON(key, { body: 'rahasia' });
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
  assert.deepEqual(await decryptJSON(key, a), { body: 'rahasia' });
  const tampered = { ...a, ct: a.ct.slice(0, -4) + (a.ct.endsWith('AAAA') ? 'BBBB' : 'AAAA') };
  await assert.rejects(decryptJSON(key, tampered));
  const other = await deriveKey('kata sandi rahasia', btoa('0123456789abcdef'), FAST);
  await assert.rejects(decryptJSON(other, a));
});

test('enable encrypts existing entries and drafts at rest; locked → reads refused', async () => {
  await saveEntry({ title: 'Judul', body: 'isi rahasia', category: 'syukur' });
  await saveDraft('journalDraft:new', { body: 'draf rahasia' });
  await enableVault(await createVaultMeta('kata sandi rahasia', FAST));
  const raw = await rawJournals();
  assert.equal(raw[0].body, undefined);
  assert.equal(raw[0].title, undefined);
  assert.ok(raw[0].encrypted.ct);
  assert.equal(raw[0].category, 'syukur'); // stays plain by design
  assert.ok(!JSON.stringify(raw).includes('rahasia'));
  const db = await getDB();
  const draftRow = await withTx(db, 'settings', 'readonly', (s) => s.settings.get('journalDraft:new'));
  assert.ok(!JSON.stringify(draftRow).includes('rahasia'));

  assert.equal((await listEntries())[0].body, 'isi rahasia'); // unlocked after enabling
  lock();
  await assert.rejects(listEntries(), (e) => e.code === 'locked');
  await assert.rejects(saveEntry({ body: 'baru' }), (e) => e.code === 'locked');
  assert.equal(await unlock('salah sandi!!'), false);
  assert.equal(await unlock('kata sandi rahasia'), true);
  assert.equal((await loadDraft('journalDraft:new')).body, 'draf rahasia');
  const saved = await saveEntry({ body: 'catatan baru terenkripsi' });
  assert.equal((await getEntry(saved.id)).body, 'catatan baru terenkripsi');
  assert.ok((await rawJournals()).every((j) => j.encrypted && j.body === undefined));
});

test('change passphrase re-encrypts; disable restores plain text', async () => {
  await saveEntry({ body: 'satu' });
  await enableVault(await createVaultMeta('sandi pertama', FAST));
  await changeVaultKey(await createVaultMeta('sandi kedua!', FAST));
  lock();
  assert.equal(await unlock('sandi pertama'), false);
  assert.equal(await unlock('sandi kedua!'), true);
  await disableVault();
  lock();
  const raw = await rawJournals();
  assert.equal(raw[0].body, 'satu');
  assert.equal(raw[0].encrypted, undefined);
  assert.equal((await listEntries())[0].body, 'satu'); // no vault → readable without unlock
  assert.equal(isUnlocked(), false);
});

test('encrypted backup round-trip needs the same passphrase; incompatible merges are refused', async () => {
  await saveEntry({ body: 'rahasia cadangan' });
  await enableVault(await createVaultMeta('kata sandi rahasia', FAST));
  const backup = JSON.parse(JSON.stringify(await exportData({ includeJournal: true })));
  assert.equal(validateBackup(backup).ok, true);
  assert.ok(!JSON.stringify(backup).includes('rahasia cadangan'));

  // fresh device without vault: merge refused, replace allowed
  lock();
  await wipeAllUserData();
  assert.match(vaultCompat(backup, null, 'merge'), /brankas lain/);
  await assert.rejects(applyBackup(backup, 'merge'), (e) => e.code === 'vault');
  await applyBackup(backup, 'replace');
  await assert.rejects(listEntries(), (e) => e.code === 'locked');
  assert.equal(await unlock('kata sandi rahasia'), true);
  assert.equal((await listEntries())[0].body, 'rahasia cadangan');

  // local vault + plain-text backup: merge refused
  const plain = { format: 'rihlah-hati-backup', schemaVersion: 1, appVersion: 't', exportedAt: '2026-12-01T00:00:00.000Z', data: { journals: [{ id: '11111111-1111-4111-8111-111111111111', category: 'refleksi', title: '', body: 'x', createdAt: '2026-12-01T00:00:00.000Z' }] } };
  await assert.rejects(applyBackup(plain, 'merge'), (e) => e.code === 'vault');
  // structural rule: a journal is either plain or encrypted, never both
  const both = { ...plain, data: { journals: [{ ...plain.data.journals[0], encrypted: { iv: 'a', ct: 'b' } }] } };
  assert.equal(validateBackup(both).ok, false);
});

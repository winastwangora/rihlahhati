// Vault session: holds the CryptoKey in memory only, auto-locks after inactivity.
import { getSetting } from '../core/storage.js';
import { openVault } from './vault.js';

export const AUTO_LOCK_MS = 10 * 60 * 1000;
let key = null;
let timer = null;
const subs = new Set();

export class VaultLockedError extends Error {
  constructor() { super('Jurnal terkunci. Masukkan kata sandi untuk membuka.'); this.code = 'locked'; this.name = 'VaultLockedError'; }
}

export const getVaultMeta = () => getSetting('vault', null);
export async function isVaultEnabled() { return !!(await getVaultMeta()); }
export const isUnlocked = () => !!key;
export function onVaultChange(fn) { subs.add(fn); return () => subs.delete(fn); }
const emit = () => subs.forEach((fn) => { try { fn(isUnlocked()); } catch { /* ignore */ } });

function touch() {
  clearTimeout(timer);
  if (key) { timer = setTimeout(lock, AUTO_LOCK_MS); timer?.unref?.(); } // unref: Node tests only
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, touch, { passive: true });
}

/** Key for encrypt/decrypt; throws VaultLockedError when locked. */
export function requireKey() {
  if (!key) throw new VaultLockedError();
  touch();
  return key;
}

export async function unlock(passphrase) {
  const meta = await getVaultMeta();
  if (!meta) return false;
  const k = await openVault(passphrase, meta);
  if (!k) return false;
  key = k;
  touch();
  emit();
  return true;
}

/** Used by enable/change flows that already derived a key. */
export function setSessionKey(k) { key = k; touch(); emit(); }

export function lock() {
  key = null;
  clearTimeout(timer);
  emit();
}

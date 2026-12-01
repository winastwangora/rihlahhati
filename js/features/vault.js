// Journal vault (PRD FR-08, P2): passphrase-based encryption with Web Crypto.
// Key: PBKDF2-SHA256 (600 000 iterations, 16-byte random salt) → AES-GCM 256.
// Each encryption uses a fresh 12-byte random IV. Keys are non-extractable and
// live only in memory. NOTE: parameters must be reviewed by a security reviewer.

export const KDF_ITERATIONS = 600000;
export const VERIFIER_TEXT = 'rihlah-hati-vault-v1';
const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export const toB64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
export const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export function randomBytes(n) {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

export async function deriveKey(passphrase, saltB64, iterations = KDF_ITERATIONS) {
  const base = await subtle().importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJSON(key, value) {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), ct: toB64(ct) };
}

/** Throws if the key is wrong or the data was tampered with (GCM authentication). */
export async function decryptJSON(key, { iv, ct }) {
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct));
  return JSON.parse(dec.decode(pt));
}

/** Create vault metadata (salt + verifier) for a new passphrase. */
export async function createVaultMeta(passphrase, iterations = KDF_ITERATIONS) {
  const salt = toB64(randomBytes(16));
  const key = await deriveKey(passphrase, salt, iterations);
  const verifier = await encryptJSON(key, VERIFIER_TEXT);
  return { key, meta: { v: 1, kdf: 'PBKDF2-SHA256', iterations, salt, cipher: 'AES-GCM-256', verifier } };
}

/** Returns the key if the passphrase is correct, otherwise null. */
export async function openVault(passphrase, meta) {
  const key = await deriveKey(passphrase, meta.salt, meta.iterations);
  try {
    return (await decryptJSON(key, meta.verifier)) === VERIFIER_TEXT ? key : null;
  } catch {
    return null;
  }
}

export function passphraseProblems(p, confirm) {
  const errs = [];
  if (typeof p !== 'string' || p.length < 8) errs.push('Kata sandi minimal 8 karakter.');
  if (confirm !== undefined && p !== confirm) errs.push('Konfirmasi kata sandi tidak sama.');
  return errs;
}

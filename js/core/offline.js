// Service worker registration, readiness and update flow (PRD §7.3, FR-09).
import { getDB, withTx } from './db.js';

export const events = new EventTarget();
let registration = null;
let reloading = false;

export function isSupported() {
  return 'serviceWorker' in navigator;
}

export async function registerSW() {
  if (!isSupported()) return null;
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
  } catch (e) {
    events.dispatchEvent(new CustomEvent('error', { detail: e }));
    return null;
  }
  const notifyIfWaiting = () => {
    if (registration.waiting && navigator.serviceWorker.controller) {
      events.dispatchEvent(new Event('update-available'));
    }
  };
  notifyIfWaiting();
  registration.addEventListener('updatefound', () => {
    const sw = registration.installing;
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed') notifyIfWaiting();
      if (sw.state === 'activated') events.dispatchEvent(new Event('status-changed'));
      if (sw.state === 'redundant') events.dispatchEvent(new Event('status-changed'));
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    events.dispatchEvent(new Event('status-changed'));
  });
  return registration;
}

/** True if a ritual session is active — updates must wait (PRD §7.3, T09). */
export async function hasActiveRitualSession() {
  try {
    const db = await getDB();
    const active = await withTx(db, 'ritualSessions', 'readonly', (s) => s.ritualSessions.getAllByIndex('status', 'active'));
    return active.length > 0;
  } catch {
    return false;
  }
}

/** Apply a waiting update only with user consent and no active ritual session. */
export async function applyUpdate() {
  if (!registration?.waiting) return { applied: false, reason: 'none' };
  if (await hasActiveRitualSession()) return { applied: false, reason: 'ritual-active' };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  }, { once: true });
  registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  return { applied: true };
}

/**
 * Shell readiness from the active service worker.
 * Returns { state: 'unsupported'|'installing'|'ready'|'partial', version, total, cached }
 * Never reports ready unless every precache file is present.
 */
export async function getShellStatus() {
  if (!isSupported()) return { state: 'unsupported' };
  const reg = registration || (await navigator.serviceWorker.getRegistration());
  const active = reg?.active;
  if (!active) return { state: 'installing' };
  const status = await new Promise((resolve) => {
    const ch = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 3000);
    ch.port1.onmessage = (e) => { clearTimeout(timer); resolve(e.data); };
    active.postMessage({ type: 'GET_STATUS' }, [ch.port2]);
  });
  if (!status) return { state: 'installing' };
  const ready = status.total > 0 && status.cached === status.total;
  return { state: ready ? 'ready' : 'partial', ...status };
}

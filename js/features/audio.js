// Audio playback (FR-07). One active audio at a time; never autoplays;
// background playback is best effort (browser-dependent).
export const SPEEDS = [0.75, 1, 1.25, 1.5];
export const clampSpeed = (v) => SPEEDS.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best), 1);

const state = { item: null, playing: false, error: null, speed: 1, repeat: false, time: 0, duration: 0 };
const subs = new Set();
let el = null;

const errorMessage = () => (navigator.onLine
  ? 'Audio tidak dapat diputar.'
  : 'Audio belum tersedia offline. Unduh paket audio di Kesiapan offline.');

function emit() { for (const fn of subs) fn({ ...state }); }
export function subscribe(fn) { subs.add(fn); fn({ ...state }); return () => subs.delete(fn); }
export const getState = () => ({ ...state });

function audio() {
  if (el) return el;
  el = new Audio();
  el.preload = 'metadata';
  el.addEventListener('play', () => { state.playing = true; state.error = null; emit(); });
  el.addEventListener('pause', () => { state.playing = false; emit(); });
  el.addEventListener('ended', () => { state.playing = false; emit(); });
  el.addEventListener('timeupdate', () => { state.time = el.currentTime; emit(); });
  el.addEventListener('loadedmetadata', () => { state.duration = Number.isFinite(el.duration) ? el.duration : 0; emit(); });
  el.addEventListener('error', () => {
    state.playing = false;
    state.error = errorMessage();
    emit();
  });
  return el;
}

/** Start (or resume) an item. Must be called from a user action. */
export async function playAudio(item) {
  const a = audio();
  if (!state.item || state.item.src !== item.src) {
    a.src = item.src;
    state.item = { src: item.src, title: item.title, transcript: item.transcript || null };
    state.time = 0;
    state.duration = 0;
    state.error = null;
  }
  a.playbackRate = state.speed;
  a.loop = state.repeat;
  emit();
  try { await a.play(); } catch (e) {
    if (e?.name !== 'AbortError') { state.error = errorMessage(); emit(); }
  }
  if ('mediaSession' in navigator && globalThis.MediaMetadata) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: item.title, artist: 'Rihlah Hati' }); } catch { /* ignore */ }
  }
}

export function togglePlay() {
  if (!el || !state.item) return;
  if (el.paused) el.play().catch(() => {}); else el.pause();
}

export function seek(seconds) {
  if (!el || !state.item) return;
  el.currentTime = Math.max(0, Math.min(seconds, state.duration || seconds));
}

export function setSpeed(v) {
  state.speed = clampSpeed(Number(v));
  if (el) el.playbackRate = state.speed;
  emit();
}

export function setRepeat(on) {
  state.repeat = !!on;
  if (el) el.loop = state.repeat;
  emit();
}

export function stopAudio() {
  if (el) { el.pause(); el.removeAttribute('src'); el.load(); }
  Object.assign(state, { item: null, playing: false, error: null, time: 0, duration: 0 });
  emit();
}

export const fmtTime = (s) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

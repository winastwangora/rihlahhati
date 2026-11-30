// Persistent mini-player (FR-07): stays across route changes.
import { h, icon, fill } from '../core/dom.js';
import { subscribe, togglePlay, seek, setSpeed, setRepeat, stopAudio, SPEEDS, fmtTime } from '../features/audio.js';

export function mountAudioPlayer(slot) {
  let showTranscript = false;
  let lastKey = '';
  const root = h('div', { class: 'audio-player', role: 'region', aria: { label: 'Pemutar audio' }, hidden: true });
  slot.append(root);

  let last = null;
  const render = (s) => {
    last = s;
    document.body.classList.toggle('has-audio', !!s.item);
    if (!s.item) { root.hidden = true; root.replaceChildren(); lastKey = ''; return; }
    root.hidden = false;
    // Only rebuild on structural change; otherwise update values in place (keeps focus).
    const key = `${s.item.src}|${s.playing}|${s.error}|${s.repeat}|${s.speed}|${showTranscript}`;
    if (key === lastKey) {
      const range = root.querySelector('#audio-seek');
      if (range && document.activeElement !== range) { range.max = String(Math.max(1, s.duration)); range.value = String(s.time); }
      const t = root.querySelector('.audio-player__time');
      if (t) t.textContent = `${fmtTime(s.time)} / ${fmtTime(s.duration)}`;
      return;
    }
    lastKey = key;
    const focusedId = document.activeElement?.id;
    fill(root,
      h('div', { class: 'audio-player__row' },
        h('button', { type: 'button', id: 'audio-toggle', class: 'icon-btn icon-btn--solid', aria: { label: s.playing ? 'Jeda audio' : 'Putar audio' }, onClick: togglePlay },
          icon(s.playing ? 'pause' : 'play')),
        h('div', { class: 'audio-player__info' },
          h('p', { class: 'audio-player__title' }, s.item.title),
          h('p', { class: 'audio-player__time', aria: { hidden: 'true' } }, `${fmtTime(s.time)} / ${fmtTime(s.duration)}`)),
        h('button', { type: 'button', id: 'audio-close', class: 'icon-btn', aria: { label: 'Tutup pemutar' }, onClick: stopAudio }, icon('x')),
      ),
      s.error ? h('p', { class: 'audio-player__error', role: 'alert' }, s.error) : null,
      h('label', { class: 'visually-hidden', for: 'audio-seek' }, 'Posisi audio'),
      h('input', {
        id: 'audio-seek', type: 'range', min: '0', step: '0.1', max: String(Math.max(1, s.duration)), value: String(s.time),
        aria: { valuetext: `${fmtTime(s.time)} dari ${fmtTime(s.duration)}` },
        onInput: (e) => seek(Number(e.target.value)),
      }),
      h('div', { class: 'audio-player__row' },
        h('label', { for: 'audio-speed' }, 'Kecepatan'),
        h('select', { id: 'audio-speed', class: 'input input--sm', onChange: (e) => setSpeed(e.target.value) },
          SPEEDS.map((v) => h('option', { value: String(v), selected: v === s.speed }, `${v}×`))),
        h('button', { type: 'button', id: 'audio-repeat', class: 'icon-btn', aria: { pressed: String(s.repeat), label: 'Ulangi' }, onClick: () => setRepeat(!s.repeat) }, icon('repeat')),
        s.item.transcript ? h('button', {
          type: 'button', id: 'audio-transcript-toggle', class: 'btn btn--secondary btn--sm', aria: { expanded: String(showTranscript) },
          onClick: () => { showTranscript = !showTranscript; render(last); },
        }, 'Teks') : null,
      ),
      showTranscript && s.item.transcript ? h('p', { class: 'audio-player__transcript', id: 'audio-transcript' }, s.item.transcript) : null,
    );
    if (focusedId) document.getElementById(focusedId)?.focus();
  };
  subscribe(render);
}

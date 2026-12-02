// Smart Ritual Mode (FR-05) + Tawaf & Sa'i counter UI (FR-06).
import { h, icon, fill, ring, iconChip } from '../core/dom.js';
import { announce, confirmDialog, infoDialog } from '../core/a11y.js';
import { getRitualGuide } from '../core/content.js';
import { readMirror } from '../core/storage.js';
import { navigate } from '../router.js';
import { MAX, canIncrement, canUndo, saiNext, saiPosition, createTapGuard } from '../features/counter.js';
import { STEPS, reduce, adjacentStep } from '../features/ritual-model.js';
import { createSession, getSession, listSessions, dispatch, onRemoteChange, ConflictError } from '../features/ritual-store.js';
import { notFoundView } from './notfound.js';
import { getActiveJourneyId } from '../features/journeys.js';

const STATUS_LABEL = { draft: 'Draf', active: 'Aktif', paused: 'Dijeda', completed: 'Selesai', archived: 'Diarsipkan' };
const STEP_STATUS_LABEL = { not_started: 'Belum dimulai', in_progress: 'Sedang berjalan', user_marked_done: 'Ditandai selesai' };
const COUNTER_LABEL = { tawaf: 'Putaran tawaf', sai: 'Perjalanan sa\'i' };

const fmtDate = (iso) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/* ------------------------------------------------------------------ hub */

export async function ritualHubView() {
  const sessions = await listSessions();
  const open = sessions.filter((s) => s.status === 'active' || s.status === 'paused');
  const done = sessions.filter((s) => s.status === 'completed' || s.status === 'archived');

  const start = async () => {
    const active = open.filter((s) => s.status === 'active');
    if (active.length) {
      const ok = await confirmDialog({
        title: 'Mulai sesi baru?',
        message: 'Sesi yang sedang aktif akan dijeda. Datanya tetap tersimpan dan bisa dilanjutkan.',
        confirmLabel: 'Mulai sesi baru',
      });
      if (!ok) return;
      for (const s of active) {
        try { await dispatch(s.id, s.revision, { type: 'session/pause' }); } catch { /* changed elsewhere; still safe */ }
      }
    }
    const s = await createSession({ journeyId: await getActiveJourneyId().catch(() => null) });
    navigate(`/ibadah/sesi/${s.id}`);
  };

  return h('section', {},
    h('h1', {}, 'Ibadah'),
    h('p', { class: 'page-intro' }, 'Panduan ringkas manasik umrah dengan penghitung manual. Berfungsi tanpa internet.'),
    open.map((s) => sessionCard(s, true)),
    h('button', { type: 'button', id: 'start-session', class: 'btn btn--lg', onClick: start }, 'Mulai sesi umrah baru'),
    h('div', { class: 'grid-2 section-gap' },
      h('a', { class: 'tile', href: '#/doa', dataset: { tone: 'violet' } }, iconChip('hand-heart', 'violet'), h('span', {}, 'Doa & zikir')),
      h('a', { class: 'tile', href: '#/bantuan', dataset: { tone: 'saffron' } }, iconChip('life-buoy', 'saffron'), h('span', {}, 'Bantuan')),
      h('a', { class: 'tile', href: '#/salat', dataset: { tone: 'teal' } }, iconChip('clock', 'teal'), h('span', {}, 'Jadwal salat')),
      h('a', { class: 'tile', href: '#/kiblat', dataset: { tone: 'sky' } }, iconChip('compass', 'sky'), h('span', {}, 'Arah kiblat')),
    ),
    done.length ? h('div', { class: 'section-gap' }, h('h2', {}, 'Riwayat sesi'), done.map((s) => sessionCard(s, false))) : null,
  );
}

function sessionCard(s, primary) {
  return h('a', { class: primary ? 'list-item list-item--emph' : 'list-item', href: `#/ibadah/sesi/${s.id}` },
    icon(primary ? 'compass' : 'circle-check'),
    h('span', { class: 'list-item__body' },
      h('span', { class: 'list-item__title' }, primary ? `Lanjutkan sesi (${STATUS_LABEL[s.status].toLowerCase()})` : `Sesi ${fmtDate(s.createdAt)}`),
      h('span', { class: 'list-item__meta' }, `Tawaf ${s.tawafCount}/${MAX} · Sa'i ${s.saiCount}/${MAX} · diperbarui ${fmtDate(s.updatedAt)}`),
    ),
    icon('chevron-right', { size: 'sm' }),
  );
}

/** Small card for Home: resume an active/paused session (FR-05). */
export function resumeCard(s) {
  return h('div', { class: 'card card--accent' },
    h('p', { class: 'card__eyebrow' }, `Sesi ibadah ${STATUS_LABEL[s.status].toLowerCase()}`),
    h('h2', {}, `Tahap: ${s.activeStep === 'sai' ? 'Sa\'i' : s.activeStep[0].toUpperCase() + s.activeStep.slice(1)}`),
    h('p', {}, `Tawaf ${s.tawafCount}/${MAX} · Sa'i ${s.saiCount}/${MAX}`),
    h('a', { class: 'btn', href: `#/ibadah/sesi/${s.id}` }, 'Lanjutkan sesi'),
  );
}

/* -------------------------------------------------------------- session */

export async function ritualSessionView({ params, onLeave }) {
  let session = await getSession(params.id);
  if (!session) return notFoundView();
  const guide = await getRitualGuide();
  const guideById = Object.fromEntries(guide.map((g) => [g.id, g]));

  const root = h('section', { class: 'ritual-root' });
  const saveStatus = h('p', { class: 'save-status', role: 'status', id: 'save-status' });
  const guard = createTapGuard(300);
  let queue = Promise.resolve();
  let wakeLock = null;

  const setSaveStatus = (text, kind) => {
    saveStatus.textContent = text;
    saveStatus.dataset.kind = kind || '';
  };

  /** Serialized, optimistic action. Failure is always visible (NFR counter). */
  const act = (action, { announceText } = {}) => {
    queue = queue.then(async () => {
      const before = session;
      const optimistic = reduce(session, action);
      if (optimistic === session) return false;
      session = optimistic;
      render();
      setSaveStatus('Menyimpan…', 'pending');
      try {
        const res = await dispatch(before.id, before.revision, action);
        session = res.session;
        render();
        setSaveStatus('Tersimpan.', 'ok');
        if (announceText) announce(announceText(session));
        return true;
      } catch (e) {
        if (e instanceof ConflictError) {
          session = e.current;
          render();
          setSaveStatus('Data diperbarui dari tab atau jendela lain. Periksa angka di layar, lalu ulangi bila perlu.', 'warn');
        } else {
          session = before;
          render();
          setSaveStatus(`Gagal menyimpan: ${e.message || 'kesalahan penyimpanan'}. Angka dikembalikan seperti sebelumnya.`, 'error');
        }
        announce(saveStatus.textContent);
        return false;
      }
    });
    return queue;
  };

  const counterText = (kind, n) => (kind === 'tawaf'
    ? `${n} dari ${MAX} putaran tawaf selesai`
    : `${n} dari ${MAX} perjalanan sa'i selesai${saiNext(n) ? `. Berikutnya ${saiNext(n).from} ke ${saiNext(n).to}` : '. Berakhir di Marwah'}`);

  const goStep = async (step) => {
    if (!step) return;
    const ok = await confirmDialog({
      title: `Pindah ke ${guideById[step].title}?`,
      message: 'Angka penghitung tetap tersimpan. Anda bisa kembali ke tahap sebelumnya kapan saja.',
      confirmLabel: 'Pindah',
    });
    if (ok) await act({ type: 'step/goto', step }, { announceText: () => `Tahap ${guideById[step].title}` });
  };

  /* ---- counter block ---- */
  function counterBlock(kind) {
    const field = kind === 'tawaf' ? 'tawafCount' : 'saiCount';
    const n = session[field];
    const editable = session.status === 'active';
    const next = kind === 'sai' ? saiNext(n) : null;

    const plus = h('button', {
      type: 'button', id: `${kind}-inc`, class: 'btn counter__plus',
      disabled: !editable || !canIncrement(n),
      aria: { describedby: `${kind}-value` },
      onClick: () => {
        if (!guard()) return;
        if (readMirror().vibrate && navigator.vibrate) { try { navigator.vibrate(30); } catch { /* ignore */ } }
        act({ type: 'counter/inc', counter: kind }, { announceText: (s) => counterText(kind, s[field]) });
      },
    }, '+1 ', kind === 'tawaf' ? 'putaran selesai' : 'perjalanan selesai');

    const minus = h('button', {
      type: 'button', id: `${kind}-undo`, class: 'btn btn--secondary',
      disabled: !editable || !canUndo(n),
      onClick: () => act({ type: 'counter/undo', counter: kind }, { announceText: (s) => `Dikoreksi. ${counterText(kind, s[field])}` }),
    }, 'Koreksi −1');

    const reset = h('button', {
      type: 'button', id: `${kind}-reset`, class: 'btn btn--secondary',
      disabled: !editable || n === 0,
      onClick: async () => {
        const ok = await confirmDialog({
          title: `Reset ${COUNTER_LABEL[kind].toLowerCase()}?`,
          message: `Angka ${n}/${MAX} akan kembali ke 0. Riwayat perubahan tetap tercatat.`,
          confirmLabel: 'Reset ke 0', destructive: true,
        });
        if (ok) act({ type: 'counter/reset', counter: kind }, { announceText: () => `${COUNTER_LABEL[kind]} direset ke 0` });
      },
    }, 'Reset');

    return h('div', { class: 'counter', role: 'group', aria: { labelledby: `${kind}-label` } },
      h('p', { class: 'counter__label', id: `${kind}-label` }, COUNTER_LABEL[kind]),
      h('div', { class: 'counter__dial' },
        ring({ value: n, max: MAX, size: 196, stroke: 14, segments: MAX, label: false, tone: kind === 'tawaf' ? 'teal' : 'sky' }),
        h('p', { class: 'counter__value', id: `${kind}-value`, dataset: { count: String(n) } },
          h('span', { class: 'counter__num', aria: { hidden: 'true' } }, String(n)),
          h('span', { class: 'counter__max', aria: { hidden: 'true' } }, `/${MAX}`),
          h('span', { class: 'visually-hidden' }, counterText(kind, n)),
        )),
      kind === 'sai'
        ? h('p', { class: 'counter__dir', id: 'sai-direction' },
          next ? `Perjalanan ke-${next.trip}: ${next.from} → ${next.to}` : 'Tujuh perjalanan selesai. Berakhir di Marwah.',
          h('span', { class: 'counter__pos' }, ` · Posisi sekarang: ${saiPosition(n)}`))
        : h('p', { class: 'counter__dir' }, n >= MAX ? 'Tujuh putaran selesai.' : `Putaran ke-${n + 1} sedang berjalan`),
      plus,
      h('div', { class: 'counter__secondary' }, minus, reset),
      h('button', {
        type: 'button', id: `${kind}-doubt`, class: 'link-btn',
        onClick: () => infoDialog({
          title: 'Ragu jumlah hitungan?',
          paragraphs: [
            'Aplikasi tidak dapat mengetahui jumlah sebenarnya. Angka hanya berubah saat Anda menekan tombol.',
            'Jika ragu, tanyakan pembimbing atau rujuk panduan fikih yang telah ditelaah. Anda dapat mengoreksi angka dengan tombol Koreksi.',
          ],
        }),
      }, 'Ragu jumlah hitungan?'),
    );
  }

  /* ---- render ---- */
  function render() {
    const focusedId = document.activeElement?.id;
    const g = guideById[session.activeStep];
    const editable = session.status === 'active';
    const prev = adjacentStep(session.activeStep, -1);
    const next = adjacentStep(session.activeStep, 1);
    const stepStatus = session.steps[session.activeStep];

    fill(root,
      h('h1', {}, 'Mode Ibadah'),
      h('div', { class: 'banner', role: 'note' },
        icon('triangle-alert', { size: 'sm' }),
        h('p', {}, 'Berhentilah di tempat aman sebelum membaca layar. Ikuti arahan petugas dan pembimbing.'),
      ),
      session.status !== 'active' ? h('div', { class: 'banner banner--info' },
        h('div', {},
          h('p', {}, h('strong', {}, `Sesi ${STATUS_LABEL[session.status].toLowerCase()}. `), session.status === 'paused' ? 'Penghitung dikunci sampai sesi dilanjutkan.' : 'Sesi ini hanya dapat dilihat.'),
          session.status === 'paused' ? h('div', { class: 'banner__actions' },
            h('button', { type: 'button', id: 'resume', class: 'btn', onClick: () => act({ type: 'session/resume' }, { announceText: () => 'Sesi dilanjutkan' }) }, 'Lanjutkan sesi')) : null,
        )) : null,

      h('nav', { aria: { label: 'Tahapan umrah' } },
        h('ol', { class: 'stepper' },
          STEPS.map((id, i) => h('li', { class: ['stepper__item', id === session.activeStep && 'is-current', session.steps[id] === 'user_marked_done' && 'is-done'] },
            h('button', {
              type: 'button', id: `step-${id}`, class: 'stepper__btn',
              disabled: !editable,
              aria: { current: id === session.activeStep ? 'step' : undefined },
              onClick: () => (id === session.activeStep ? null : goStep(id)),
            },
            h('span', { class: 'stepper__num', aria: { hidden: 'true' } }, session.steps[id] === 'user_marked_done' ? '✓' : String(i + 1)),
            h('span', { class: 'stepper__title' }, guideById[id].title),
            h('span', { class: 'visually-hidden' }, `, ${STEP_STATUS_LABEL[session.steps[id]]}`)),
          )),
        ),
      ),

      h('div', { class: 'card ritual-step' },
        h('p', { class: 'meta-row' }, `Tahap ${STEPS.indexOf(g.id) + 1} dari ${STEPS.length}`, '·', STEP_STATUS_LABEL[stepStatus]),
        h('h2', {}, g.title),
        g.before.length ? h('details', { class: 'disclosure' }, h('summary', {}, 'Sebelum memulai'), h('ul', {}, g.before.map((t) => h('li', {}, t)))) : null,
        h('h3', {}, 'Saat ini'),
        h('ul', { class: 'during' }, g.during.map((t) => h('li', {}, t))),
        g.counter ? counterBlock(g.counter) : null,
        g.recommended.length ? h('div', { class: 'recommended' },
          h('h3', {}, 'Amalan terkait ', h('span', { class: 'badge' }, 'ANJURAN, BUKAN RUKUN')),
          g.recommended.map((r) => h('p', {}, h('strong', {}, `${r.title}. `), r.text))) : null,
        h('details', { class: 'disclosure' },
          h('summary', {}, 'Sesudahnya: refleksi (opsional)'),
          h('p', { class: 'card__eyebrow' }, `REFLEKSI · ${g.reflection.theme}`),
          h('p', {}, g.reflection.question),
          h('a', { class: 'btn btn--secondary', href: `#/jurnal/baru?prompt=${g.id === 'selesai' ? 'pulang' : g.id}` }, 'Tulis di jurnal'),
          h('p', { class: 'field__hint' }, 'Tidak wajib diisi.'),
        ),
        editable ? h('button', {
          type: 'button', id: 'mark-step', class: 'btn btn--secondary',
          onClick: () => act({ type: 'step/mark', step: g.id, status: stepStatus === 'user_marked_done' ? 'in_progress' : 'user_marked_done' },
            { announceText: (s) => `${g.title}: ${STEP_STATUS_LABEL[s.steps[g.id]]}` }),
        }, stepStatus === 'user_marked_done' ? 'Batalkan tanda selesai' : 'Tandai tahap ini selesai') : null,
      ),

      saveStatus,

      editable ? h('div', { class: 'step-nav' },
        h('button', { type: 'button', id: 'step-prev', class: 'btn btn--secondary', disabled: !prev, onClick: () => goStep(prev) }, '← Sebelumnya'),
        h('button', { type: 'button', id: 'step-next', class: 'btn', disabled: !next, onClick: () => goStep(next) }, 'Berikutnya →'),
      ) : null,

      h('div', { class: 'tools' },
        h('h2', { class: 'visually-hidden' }, 'Alat'),
        h('a', { class: 'btn btn--secondary', href: '#/doa' }, icon('hand-heart', { size: 'sm' }), 'Doa'),
        h('a', { class: 'btn btn--secondary', href: '#/bantuan' }, icon('life-buoy', { size: 'sm' }), 'Bantuan'),
        'wakeLock' in navigator && editable ? h('button', {
          type: 'button', id: 'wake-lock', class: 'btn btn--secondary', aria: { pressed: String(!!wakeLock) },
          onClick: toggleWakeLock,
        }, wakeLock ? 'Layar tetap menyala: aktif' : 'Jaga layar tetap menyala') : null,
        editable ? h('button', { type: 'button', id: 'pause', class: 'btn btn--secondary', onClick: () => act({ type: 'session/pause' }, { announceText: () => 'Sesi dijeda' }) }, 'Jeda sesi') : null,
        session.status === 'active' || session.status === 'paused' ? h('button', {
          type: 'button', id: 'complete', class: 'btn btn--secondary',
          onClick: async () => {
            const ok = await confirmDialog({
              title: 'Selesaikan sesi?',
              message: 'Sesi akan ditandai selesai dan penghitung dikunci. Ini hanya catatan pribadi; aplikasi tidak menentukan sahnya ibadah.',
              confirmLabel: 'Selesaikan',
            });
            if (ok) act({ type: 'session/complete' }, { announceText: () => 'Sesi selesai' });
          },
        }, 'Selesaikan sesi') : null,
      ),
      h('p', { class: 'meta-row' }, `Dimulai ${fmtDate(session.createdAt)} · revisi ${session.revision}`),
    );

    if (focusedId) {
      const el = document.getElementById(focusedId);
      if (el && !el.disabled) el.focus();
      else if (el) root.querySelector('.counter__secondary button:not([disabled]), #step-next:not([disabled])')?.focus();
    }
  }

  /* ---- wake lock (optional, user choice; FR-05) ---- */
  async function toggleWakeLock() {
    if (wakeLock) {
      await wakeLock.release().catch(() => {});
      wakeLock = null;
      render();
      return;
    }
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; if (root.isConnected) render(); });
      render();
    } catch {
      setSaveStatus('Perangkat tidak mengizinkan layar tetap menyala saat ini.', 'warn');
    }
  }

  const unsub = onRemoteChange(async (msg) => {
    if (msg?.sessionId !== session.id || msg.revision === session.revision) return;
    const fresh = await getSession(session.id);
    if (fresh && fresh.revision !== session.revision) {
      session = fresh;
      render();
      setSaveStatus('Diperbarui dari tab atau jendela lain.', 'warn');
    }
  });
  onLeave(() => {
    unsub();
    wakeLock?.release().catch(() => {});
  });

  render();
  return root;
}

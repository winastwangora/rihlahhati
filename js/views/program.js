// FR-16: Post-Umrah Transformation (30 days).
import { h, icon, fill } from '../core/dom.js';
import { announce, confirmDialog, promptDialog } from '../core/a11y.js';
import { isDraft } from '../core/content.js';
import { getProgram, startProgram, setProgramStatus, listDays, setDayStatus, setDayActivity, dayNumber, summarize } from '../features/program.js';

async function loadContent() {
  return (await fetch('./data/transformation.json')).json();
}

const STATUS_LABEL = { done: 'Selesai', skipped: 'Dilewati' };

export async function programView() {
  const content = await loadContent();
  const root = h('section', {});
  const status = h('p', { role: 'status', class: 'field__hint', id: 'program-status' });

  const render = async () => {
    const focusedId = document.activeElement?.id;
    const [program, records] = await Promise.all([getProgram(), listDays()]);
    const byDay = new Map(records.map((r) => [r.day, r]));
    const today = program ? dayNumber(program.startedAt) : null;
    const activityOf = (d) => byDay.get(d.day)?.activity || d.activity;
    const act = (fn, msg) => async () => {
      try { await fn(); status.textContent = msg; announce(msg); await render(); } catch (e) { status.textContent = e.message; }
    };

    const dayCard = (d, primary = false) => {
      const rec = byDay.get(d.day);
      const editable = program?.status === 'active';
      return h('div', { class: ['card', primary && 'card--accent'], id: `day-${d.day}` },
        h('p', { class: 'card__eyebrow' }, `Hari ${d.day} · Minggu ${d.week}: ${d.theme}`),
        h('p', { class: primary ? 'list-item__title program__activity' : '' }, activityOf(d)),
        rec?.status ? h('p', { class: 'meta-row' }, h('span', { class: 'badge' }, STATUS_LABEL[rec.status])) : null,
        editable ? h('div', { class: 'form-actions' },
          h('button', { type: 'button', class: 'btn', id: `day-${d.day}-done`, disabled: rec?.status === 'done', onClick: act(() => setDayStatus(d.day, 'done'), `Hari ${d.day} ditandai selesai.`) }, 'Selesai'),
          h('button', { type: 'button', class: 'btn btn--secondary', id: `day-${d.day}-skip`, disabled: rec?.status === 'skipped', onClick: act(() => setDayStatus(d.day, 'skipped'), `Hari ${d.day} dilewati.`) }, 'Lewati'),
          rec?.status ? h('button', { type: 'button', class: 'btn btn--secondary', id: `day-${d.day}-clear`, onClick: act(() => setDayStatus(d.day, null), `Tanda hari ${d.day} dihapus.`) }, 'Batalkan tanda') : null,
          h('button', {
            type: 'button', class: 'btn btn--secondary', id: `day-${d.day}-edit`,
            onClick: async () => {
              const v = await promptDialog({ title: `Sesuaikan komitmen hari ${d.day}`, label: 'Komitmen (kosongkan untuk kembali ke saran awal)', value: activityOf(d), maxlength: 300 });
              if (v !== null) await act(() => setDayActivity(d.day, v), 'Komitmen disesuaikan.')();
            },
          }, icon('pencil', { size: 'sm' }), 'Sesuaikan'),
        ) : null,
      );
    };

    if (!program || program.status === 'stopped') {
      fill(root,
        h('h1', {}, 'Program 30 hari'),
        h('p', { class: 'page-intro' }, 'Program sukarela setelah umrah: aktivitas kecil setiap hari dalam empat tema. Tanpa skor, tanpa peringkat, tanpa runtunan yang menghukum.'),
        isDraft(content) ? h('p', { class: 'banner' }, 'DRAFT · materi program belum ditelaah ahli.') : null,
        h('ol', {}, [...new Map(content.days.map((d) => [d.week, d.theme])).entries()].map(([w, t]) => h('li', {}, `Minggu ${w}: ${t}`))),
        program?.status === 'stopped' ? h('p', { class: 'field__hint' }, 'Program sebelumnya telah dihentikan.') : null,
        h('button', {
          type: 'button', class: 'btn btn--lg', id: 'program-start',
          onClick: async () => {
            if (program?.status === 'stopped' && !(await confirmDialog({ title: 'Mulai ulang program?', message: 'Program dimulai lagi dari hari 1. Tanda hari sebelumnya dihapus.', confirmLabel: 'Mulai ulang' }))) return;
            await act(() => startProgram({ restart: !!program }), 'Program dimulai.')();
          },
        }, program ? 'Mulai ulang program' : 'Mulai program'),
        status,
      );
    } else {
      const sum = summarize(records.filter((r) => r.status));
      const todayDay = content.days[today - 1];
      fill(root,
        h('h1', {}, 'Program 30 hari'),
        isDraft(content) ? h('p', { class: 'banner' }, 'DRAFT · materi program belum ditelaah ahli.') : null,
        h('p', { class: 'meta-row', id: 'program-summary' }, `${sum.done} selesai · ${sum.skipped} dilewati · ${sum.open} belum ditandai`),
        h('p', { class: 'field__hint' }, content.note),
        program.status === 'paused'
          ? h('div', { class: 'banner banner--info' }, h('p', {}, 'Program dijeda. Anda bisa melanjutkan kapan saja.'))
          : h('h2', {}, `Hari ini: hari ke-${today}`),
        program.status === 'active' ? dayCard(todayDay, true) : null,
        h('div', { class: 'form-actions' },
          program.status === 'active'
            ? h('button', { type: 'button', class: 'btn btn--secondary', id: 'program-pause', onClick: act(() => setProgramStatus('paused'), 'Program dijeda.') }, 'Jeda program')
            : h('button', { type: 'button', class: 'btn', id: 'program-resume', onClick: act(() => setProgramStatus('active'), 'Program dilanjutkan.') }, 'Lanjutkan program'),
          h('button', {
            type: 'button', class: 'btn btn--secondary', id: 'program-stop',
            onClick: async () => {
              if (await confirmDialog({ title: 'Hentikan program?', message: 'Anda bisa memulai lagi nanti. Tidak ada yang dianggap gagal.', confirmLabel: 'Hentikan' })) await act(() => setProgramStatus('stopped'), 'Program dihentikan.')();
            },
          }, 'Hentikan'),
        ),
        status,
        [1, 2, 3, 4].map((w) => h('details', { class: 'disclosure', open: w === content.days[today - 1].week },
          h('summary', {}, `Minggu ${w}: ${content.days.find((d) => d.week === w).theme}`),
          content.days.filter((d) => d.week === w && d.day !== today).map((d) => dayCard(d)),
        )),
      );
    }
    const el = focusedId && document.getElementById(focusedId);
    (el && !el.disabled ? el : null)?.focus();
  };
  await render();
  return root;
}

/** Small in-app reminder card for Home (no OS notifications). */
export async function programHomeCard() {
  const p = await getProgram().catch(() => null);
  if (!p || p.status !== 'active') return null;
  const content = await loadContent();
  const day = dayNumber(p.startedAt);
  const records = await listDays().catch(() => []);
  const rec = records.find((r) => r.day === day);
  return h('div', { class: 'card' },
    h('p', { class: 'card__eyebrow' }, `Program 30 hari · hari ke-${day}`),
    h('p', {}, rec?.activity || content.days[day - 1].activity),
    h('a', { class: 'btn btn--secondary', href: '#/program', id: 'home-program' }, rec?.status ? STATUS_LABEL[rec.status] : 'Buka program'),
  );
}

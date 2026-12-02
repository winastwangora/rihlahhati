// Umrah Academy (FR-02) + Hakikat path (FR-03).
import { h, icon, fill, ring, iconChip } from '../core/dom.js';
import { announce } from '../core/a11y.js';
import { getModules, getModuleLessons, getLesson, getReferences, getReflectionPrompts } from '../core/content.js';
import { listProgress, getProgress, touchLesson, setCompleted, saveQuizResult, gradeQuiz, moduleProgress } from '../features/learning.js';
import { bookmarkButton } from './bookmark-button.js';
import { notFoundView } from './notfound.js';

const TYPE_LABEL = {
  tujuan: 'TUJUAN', ringkasan: 'RINGKASAN', materi: 'MATERI', dalil: 'DALIL', fikih: 'FIKIH', sejarah: 'SEJARAH',
  hikmah: 'HIKMAH', refleksi: 'REFLEKSI', praktis: 'PRAKTIS', contoh: 'CONTOH KEHIDUPAN', penjelasan: 'PENJELASAN AHLI',
};
const STATE_LABEL = { not_started: 'Belum mulai', in_progress: 'Sedang dipelajari', completed: 'Selesai' };

const draftBadge = () => null; // review labels are not shown (personal-learning build)
const TONES = ['teal', 'sky', 'violet', 'rose', 'saffron'];

/* ---------------------------------------------------------------- catalog */
export async function catalogView({ query }) {
  const [modules, progress] = await Promise.all([getModules(), listProgress().catch(() => [])]);
  const rows = modules.map((m) => ({ m, p: moduleProgress(m.lessonIds, progress) }));
  let filter = query.get('status') || 'all';
  let text = '';
  const list = h('ol', { class: 'list', aria: { label: 'Daftar modul' } });
  const count = h('p', { class: 'field__hint', role: 'status' });

  const renderList = () => {
    const t = text.trim().toLowerCase();
    const shown = rows.filter(({ m, p }) => (filter === 'all' || p.state === filter)
      && (!t || `${m.code} ${m.title} ${m.summary}`.toLowerCase().includes(t)));
    fill(list, shown.map(({ m, p }) => h('li', {},
      h('a', { class: 'list-item module-item', href: `#/belajar/${encodeURIComponent(m.id)}`, dataset: { tone: TONES[(m.order - 1) % TONES.length] } },
        h('span', { class: 'module-item__num', aria: { hidden: 'true' } }, m.code.slice(1)),
        h('span', { class: 'list-item__body' },
          h('span', { class: 'list-item__title' }, `${m.code} · ${m.title}`),
          h('span', { class: 'list-item__meta' }, m.summary),
          h('span', { class: 'list-item__meta' }, p.total ? `${p.completed}/${p.total} pelajaran selesai` : 'Pelajaran belum tersedia'),
        ),
        p.total ? ring({ value: p.completed, max: p.total, size: 40, stroke: 5, label: false, tone: TONES[(m.order - 1) % TONES.length] }) : null,
        draftBadge(m),
        icon('chevron-right', { size: 'sm' }),
      ))));
    count.textContent = `${shown.length} modul ditampilkan`;
  };

  const chips = [['all', 'Semua'], ['not_started', 'Belum mulai'], ['in_progress', 'Sedang'], ['completed', 'Selesai']];
  const chipRow = h('div', { class: 'chip-row', role: 'group', aria: { label: 'Saring menurut progres' } },
    chips.map(([k, t]) => h('button', {
      type: 'button', class: 'chip', aria: { pressed: String(k === filter) },
      onClick: (e) => {
        filter = k;
        chipRow.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
        e.currentTarget.setAttribute('aria-pressed', 'true');
        renderList();
      },
    }, t)));

  renderList();
  return h('section', {},
    h('h1', {}, 'Umrah Academy'),
    h('p', { class: 'page-intro' }, 'Materi dasar dan mendalam, 5–15 menit per pelajaran.'),
    h('nav', { class: 'explore-row', aria: { label: 'Jelajah' } },
      h('a', { class: 'tile', href: '#/simulasi', dataset: { tone: 'sky' } }, iconChip('play', 'sky'), h('span', {}, 'Simulasi')),
      h('a', { class: 'tile', href: '#/fikih', dataset: { tone: 'violet' } }, iconChip('list-checks', 'violet'), h('span', {}, 'Fikih')),
      h('a', { class: 'tile', href: '#/sirah', dataset: { tone: 'saffron' } }, iconChip('map-pin', 'saffron'), h('span', {}, 'Sirah')),
    ),
    h('a', { class: 'list-item list-item--emph', href: '#/belajar/hakikat' },
      iconChip('heart', 'rose'),
      h('span', { class: 'list-item__body' },
        h('span', { class: 'list-item__title' }, 'Hakikat Umrah'),
        h('span', { class: 'list-item__meta' }, 'Jalur refleksi dari persiapan hingga pulang'),
      ),
      icon('chevron-right', { size: 'sm' }),
    ),
    h('div', { class: 'field' },
      h('label', { for: 'module-filter' }, 'Cari modul'),
      h('input', { id: 'module-filter', class: 'input', type: 'search', autocomplete: 'off', onInput: (e) => { text = e.target.value; renderList(); } }),
    ),
    chipRow,
    count,
    rows.length === 0 ? h('div', { class: 'state' }, icon('library'), h('p', {}, 'Belum ada modul yang disetujui untuk ditampilkan.')) : list,
  );
}

/* ----------------------------------------------------------------- module */
export async function moduleView({ params }) {
  const m = (await getModules()).find((x) => x.id === params.moduleId);
  if (!m) return notFoundView();
  const [lessons, progress] = await Promise.all([getModuleLessons(m), listProgress().catch(() => [])]);
  const byId = new Map(progress.map((p) => [p.lessonId, p]));
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Academy'), '›', m.code, draftBadge(m)),
    h('h1', {}, m.title),
    h('div', { class: 'card' },
      h('p', { class: 'card__eyebrow' }, 'Materi utama'),
      h('p', {}, m.summary),
      h('p', { class: 'card__eyebrow' }, 'Hasil belajar'),
      h('p', {}, m.outcome),
      await bookmarkButton({ type: 'module', contentId: m.id, title: `${m.code} · ${m.title}`, href: `#/belajar/${m.id}` }),
    ),
    h('h2', {}, 'Pelajaran'),
    lessons.length === 0
      ? h('div', { class: 'state' }, icon('book-open'), h('p', {}, 'Pelajaran untuk modul ini belum tersedia. Isi materi menunggu telaah ahli.'))
      : h('ol', { class: 'list' }, lessons.map((l) => {
        const st = byId.get(l.id)?.status || 'not_started';
        return h('li', {}, h('a', { class: 'list-item', href: `#/belajar/${m.id}/${l.id}` },
          icon(st === 'completed' ? 'circle-check' : 'book-open'),
          h('span', { class: 'list-item__body' },
            h('span', { class: 'list-item__title' }, l.title),
            h('span', { class: 'list-item__meta' }, `${l.durationMinutes} menit · ${STATE_LABEL[st]}`),
          ),
          draftBadge(l),
          icon('chevron-right', { size: 'sm' })));
      })),
  );
}

/* ----------------------------------------------------------------- lesson */
export async function lessonView({ params, onLeave }) {
  const lesson = await getLesson(params.lessonId);
  if (!lesson || lesson.moduleId !== params.moduleId) return notFoundView();
  const [refs, progress0] = await Promise.all([getReferences(), getProgress(lesson.id).catch(() => null)]);
  const refById = new Map(refs.map((r) => [r.id, r]));
  let progress = progress0 || await touchLesson(lesson.id, 0).catch(() => null);

  const refLinks = (ids) => (ids.length ? h('p', { class: 'meta-row' }, 'Rujukan: ', ids.map((id) => {
    const r = refById.get(id);
    return h('a', { href: `#/sumber?ref=${encodeURIComponent(id)}` }, r ? r.title : id);
  })) : null);

  const sections = lesson.sections.map((s, i) => h('article', { class: 'lesson-section', id: `sec-${i}`, tabindex: '-1', dataset: { index: String(i) } },
    h('span', { class: 'label-tag' }, TYPE_LABEL[s.type] || s.type.toUpperCase()),
    s.arabic ? h('p', { lang: 'ar', dir: 'rtl' }, s.arabic) : null,
    s.transliteration ? h('p', { class: 'translit' }, s.transliteration) : null,
    h('p', {}, s.text),
    s.figure ? h('figure', { class: 'lesson-figure' },
      h('img', { src: `./${s.figure.src}`, alt: s.figure.alt, loading: 'lazy', decoding: 'async' }),
      h('figcaption', {}, s.figure.caption)) : null,
    refLinks(s.referenceIds),
  ));

  // Resume: remember the furthest section seen (FR-02).
  let maxSeen = progress?.lastSection || 0;
  let saveTimer = null;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      const i = Number(e.target.dataset.index);
      if (e.isIntersecting && i > maxSeen) {
        maxSeen = i;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => touchLesson(lesson.id, maxSeen).catch(() => {}), 500);
      }
    }
  }, { threshold: 0.6 }) : null;
  sections.forEach((s) => io?.observe(s));
  onLeave(() => { io?.disconnect(); clearTimeout(saveTimer); });

  const resumeFrom = progress?.lastSection || 0;
  const status = h('p', { role: 'status', class: 'field__hint' });

  // Quiz with explanatory feedback (measures understanding, not faith).
  const quiz = lesson.quiz?.length ? quizBlock(lesson, progress) : null;

  const completeBtn = h('button', { type: 'button', id: 'lesson-complete', class: 'btn btn--lg' });
  const syncComplete = () => {
    const done = progress?.status === 'completed';
    completeBtn.textContent = done ? 'Batalkan tanda selesai' : 'Tandai pelajaran selesai';
    completeBtn.className = done ? 'btn btn--lg btn--secondary' : 'btn btn--lg';
  };
  completeBtn.addEventListener('click', async () => {
    try {
      progress = await setCompleted(lesson.id, progress?.status !== 'completed');
      syncComplete();
      status.textContent = progress.status === 'completed' ? 'Pelajaran ditandai selesai. Tersimpan.' : 'Tanda selesai dibatalkan.';
      announce(status.textContent);
    } catch (e) {
      status.textContent = e.message;
    }
  });
  syncComplete();

  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Academy'), '›', h('a', { href: `#/belajar/${lesson.moduleId}` }, lesson.moduleId.toUpperCase()), draftBadge(lesson)),
    h('h1', {}, lesson.title),
    h('p', { class: 'meta-row' }, `${lesson.durationMinutes} menit`, '·', progress?.status === 'completed' ? 'Selesai' : 'Sedang dipelajari'),
    h('div', { class: 'toolbar' },
      await bookmarkButton({ type: 'lesson', contentId: lesson.id, title: lesson.title, href: `#/belajar/${lesson.moduleId}/${lesson.id}` }),
      resumeFrom > 0 ? h('button', {
        type: 'button', id: 'lesson-resume', class: 'btn btn--secondary',
        onClick: () => { const t = sections[resumeFrom]; t?.scrollIntoView({ block: 'start' }); t?.focus(); },
      }, `Lanjutkan dari bagian ${resumeFrom + 1}`) : null,
    ),
    sections,
    quiz,
    lesson.referenceIds.length ? h('div', { class: 'card' }, h('h2', {}, 'Referensi'), h('ul', {}, lesson.referenceIds.map((id) => h('li', {},
      h('a', { href: `#/sumber?ref=${encodeURIComponent(id)}` }, refById.get(id)?.title || id))))) : null,
    completeBtn,
    status,
  );
}

function quizBlock(lesson, progress) {
  const out = h('div', { id: 'quiz-result', aria: { live: 'polite' } });
  const form = h('form', { class: 'card quiz', id: 'quiz', novalidate: true },
    h('h2', {}, 'Kuis (opsional)'),
    h('p', { class: 'field__hint' }, 'Kuis membantu memeriksa pemahaman, bukan mengukur iman.'),
    lesson.quiz.map((q) => h('fieldset', { class: 'field quiz__q', dataset: { q: q.id } },
      h('legend', {}, q.question),
      h('div', { class: 'segmented segmented--stack' }, q.options.map((o, i) => h('label', {},
        h('input', { type: 'radio', name: q.id, value: String(i) }), o.text))),
      h('p', { class: 'quiz__feedback', id: `fb-${q.id}` }),
    )),
    h('button', { type: 'submit', class: 'btn', id: 'quiz-check' }, 'Periksa jawaban'),
    out,
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = {};
    for (const q of lesson.quiz) {
      const v = form.querySelector(`input[name="${q.id}"]:checked`)?.value;
      if (v !== undefined) answers[q.id] = Number(v);
    }
    const g = gradeQuiz(lesson.quiz, answers);
    for (const it of g.items) {
      const fb = form.querySelector(`#fb-${it.id}`);
      fb.textContent = !it.answered ? 'Belum dijawab.' : `${it.correct ? 'Tepat.' : 'Belum tepat.'} ${it.explanation}`;
      fb.dataset.result = !it.answered ? 'none' : it.correct ? 'ok' : 'bad';
    }
    out.textContent = `${g.correct} dari ${g.total} jawaban tepat.`;
    await saveQuizResult(lesson.id, { correct: g.correct, total: g.total, at: new Date().toISOString() }).catch(() => {});
  });
  if (progress?.quizResult) out.textContent = `Hasil terakhir: ${progress.quizResult.correct} dari ${progress.quizResult.total} tepat.`;
  return form;
}

/* ---------------------------------------------------------------- hakikat */
export async function hakikatView() {
  const prompts = await getReflectionPrompts();
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Academy'), '›', 'Hakikat'),
    h('h1', {}, 'Hakikat Umrah'),
    h('p', { class: 'page-intro' }, 'Pertanyaan renungan untuk tiap tahap. Ini refleksi pribadi, bukan makna syar\'i yang mutlak dan bukan fatwa. Tidak ada kewajiban menulis jurnal.'),
    h('ol', { class: 'list' }, prompts.map((p) => h('li', { class: 'card', id: `hakikat-${p.id}` },
      h('p', { class: 'meta-row' }, h('span', { class: 'label-tag' }, 'REFLEKSI'), p.stage, draftBadge(p)),
      h('h2', {}, p.theme),
      h('p', {}, p.question),
      h('a', { class: 'btn btn--secondary', href: `#/jurnal/baru?prompt=${encodeURIComponent(p.id)}` }, icon('pencil', { size: 'sm' }), 'Tulis refleksi'),
    ))),
  );
}

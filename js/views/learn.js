import { h, icon } from '../core/dom.js';
import { getModules, isDraft } from '../core/content.js';
import { notFoundView } from './notfound.js';

function draftBadge(item) {
  return isDraft(item) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null;
}

export async function catalogView() {
  const modules = await getModules();
  return h('section', {},
    h('h1', {}, 'Umrah Academy'),
    h('p', { class: 'page-intro' }, 'Materi dasar dan mendalam, 5–15 menit per pelajaran.'),
    modules.length === 0
      ? h('div', { class: 'state' }, icon('library'), h('p', {}, 'Belum ada modul yang disetujui untuk ditampilkan.'))
      : h('ol', { class: 'list', aria: { label: 'Daftar modul' } },
        modules.map((m) => h('li', {},
          h('a', { class: 'list-item', href: `#/belajar/${encodeURIComponent(m.id)}` },
            h('span', { class: 'list-item__body' },
              h('span', { class: 'list-item__title' }, `${m.code} · ${m.title}`),
              h('span', { class: 'list-item__meta' }, m.summary),
            ),
            draftBadge(m),
            icon('chevron-right', { size: 'sm' }),
          ),
        )),
      ),
  );
}

export async function moduleView({ params }) {
  const modules = await getModules();
  const m = modules.find((x) => x.id === params.moduleId);
  if (!m) return notFoundView();
  return h('section', {},
    h('p', { class: 'meta-row' }, h('a', { href: '#/belajar' }, 'Academy'), '›', m.code, draftBadge(m)),
    h('h1', {}, m.title),
    h('div', { class: 'card' },
      h('p', { class: 'card__eyebrow' }, 'Materi utama'),
      h('p', {}, m.summary),
      h('p', { class: 'card__eyebrow' }, 'Hasil belajar'),
      h('p', {}, m.outcome),
    ),
    h('div', { class: 'state' },
      icon('book-open'),
      h('p', {}, 'Pelajaran untuk modul ini belum tersedia. Pembaca pelajaran dibangun pada Fase 3; isi materi menunggu telaah ahli.'),
    ),
  );
}

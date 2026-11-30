import { h, icon } from '../core/dom.js';
import { getReferences, isDraft } from '../core/content.js';

export async function sourcesView({ query, onLeave } = {}) {
  const focusRef = query?.get('ref');
  const refs = await getReferences();
  if (focusRef) setTimeout(() => { const el = document.getElementById(`ref-${focusRef}`); el?.scrollIntoView({ block: 'center' }); el?.focus(); }, 0);
  return h('section', {},
    h('h1', {}, 'Sumber & rujukan'),
    h('p', { class: 'page-intro' }, 'Aturan perjalanan dapat berubah. Selalu periksa informasi resmi terbaru. Tautan memerlukan internet.'),
    h('ul', { class: 'list' },
      refs.map((r) => h('li', { class: ['card', r.id === focusRef && 'card--accent'], id: `ref-${r.id}`, tabindex: '-1' },
        h('h2', {}, r.title),
        r.publisher ? h('p', { class: 'list-item__meta' }, r.publisher) : null,
        r.note ? h('p', {}, r.note) : null,
        h('p', { class: 'meta-row' },
          isDraft(r) ? h('span', { class: 'badge badge--draft' }, 'DRAFT') : null,
          r.verifiedAt ? `Diverifikasi ${r.verifiedAt}` : 'Belum diverifikasi',
        ),
        r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer external' },
          `${new URL(r.url).hostname} `, icon('external-link', { size: 'sm' }),
          h('span', { class: 'visually-hidden' }, '(tautan luar, perlu internet)')) : null,
      )),
    ),
  );
}

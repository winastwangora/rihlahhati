import { h, icon } from '../core/dom.js';
import { isBookmarked, toggleBookmark } from '../features/bookmarks.js';
import { announce } from '../core/a11y.js';

/** Toggle button with aria-pressed. */
export async function bookmarkButton(item) {
  let on = await isBookmarked(item.type, item.contentId).catch(() => false);
  const label = h('span', {});
  const btn = h('button', { type: 'button', class: 'btn btn--secondary bookmark-btn', id: `bm-${item.type}-${item.contentId}` }, icon('bookmark', { size: 'sm' }), label);
  const sync = () => { btn.setAttribute('aria-pressed', String(on)); label.textContent = on ? 'Ditandai' : 'Tandai'; };
  btn.addEventListener('click', async () => {
    on = await toggleBookmark(item);
    sync();
    announce(on ? 'Ditambahkan ke tanda' : 'Dihapus dari tanda');
  });
  sync();
  return btn;
}

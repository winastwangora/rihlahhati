// Bookmarks (FR-20): stable type + contentId keys.
import { getDB, withTx, nowISO } from '../core/db.js';

export const TYPES = { lesson: 'Pelajaran', module: 'Modul', dua: 'Doa', phrase: 'Frasa', reference: 'Sumber', reflection: 'Refleksi' };

export async function isBookmarked(type, contentId) {
  const db = await getDB();
  return !!(await withTx(db, 'bookmarks', 'readonly', (s) => s.bookmarks.get([type, contentId])));
}

export async function toggleBookmark({ type, contentId, title, href }) {
  const db = await getDB();
  return withTx(db, 'bookmarks', 'readwrite', async (s) => {
    if (await s.bookmarks.get([type, contentId])) { await s.bookmarks.delete([type, contentId]); return false; }
    await s.bookmarks.put({ type, contentId, title: String(title).slice(0, 200), href, createdAt: nowISO() });
    return true;
  });
}

export async function listBookmarks() {
  const db = await getDB();
  const all = await withTx(db, 'bookmarks', 'readonly', (s) => s.bookmarks.getAll());
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

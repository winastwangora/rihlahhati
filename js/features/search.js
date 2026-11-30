// Local offline search (FR-20). Index built in the browser from content that the
// content gate already allows (approved-only in production). Pure functions.

export function normalize(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`ʼ]/g, '')
    .replace(/[^a-z0-9؀-ۿ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** docs: [{ type, id, title, text, href }] */
export function buildIndex(docs) {
  return docs.map((d) => ({ ...d, nTitle: normalize(d.title), nText: normalize(d.text) }));
}

export function search(index, query, limit = 50) {
  const terms = normalize(query).split(' ').filter((t) => t.length >= 2);
  if (!terms.length) return [];
  const out = [];
  for (const d of index) {
    let score = 0;
    let all = true;
    for (const t of terms) {
      const inTitle = d.nTitle.includes(t);
      const inText = d.nText.includes(t);
      if (!inTitle && !inText) { all = false; break; }
      score += inTitle ? (d.nTitle.startsWith(t) ? 6 : 4) : 1;
    }
    if (all) out.push({ ...d, score });
  }
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit).map(({ nTitle, nText, ...r }) => r);
}

/** Short excerpt around the first matching term. */
export function excerpt(text, query, len = 120) {
  const s = String(text ?? '');
  const terms = normalize(query).split(' ').filter((t) => t.length >= 2);
  const lower = s.toLowerCase();
  let at = -1;
  for (const t of terms) { at = lower.indexOf(t); if (at >= 0) break; }
  if (at < 0) return s.slice(0, len);
  const start = Math.max(0, at - 40);
  return `${start > 0 ? '…' : ''}${s.slice(start, start + len)}${start + len < s.length ? '…' : ''}`;
}

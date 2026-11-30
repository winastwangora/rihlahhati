// Small runtime validators shared by content loading and (later) backup import.
// Build-time validation uses full JSON Schema (scripts/validate-content.mjs).

export const REVIEW_STATUSES = ['draft', 'in_review', 'revision', 'approved', 'published', 'archived'];

export const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
export const isUUID = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export const isISODateTime = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && !Number.isNaN(Date.parse(v));
export const isSafeId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v);

/** Text fields must be plain text: reject anything that looks like markup. */
export const looksLikeMarkup = (v) => typeof v === 'string' && /<\s*[a-z!/?]/i.test(v);

/** Production rule: only approved/published content may be shown. */
export function isPublishable(review) {
  return !!review && (review.status === 'approved' || review.status === 'published');
}

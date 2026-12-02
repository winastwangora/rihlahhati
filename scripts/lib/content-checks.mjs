// Pure content checks used by validate-content.mjs. Unit-tested in tests/unit.

const PUBLISHABLE = new Set(['approved', 'published']);

export function findDuplicateIds(items) {
  const seen = new Set();
  const dups = new Set();
  for (const { id } of items) (seen.has(id) ? dups : seen).add(id);
  return [...dups];
}

export function findMissingRefs(ids, known) {
  return [...new Set(ids)].filter((id) => !known.has(id));
}

export function isPublishableStatus(status) {
  return PUBLISHABLE.has(status);
}

/** Recursively collect every string value with its JSON path. */
export function* walkStrings(value, path = '$') {
  if (typeof value === 'string') yield [path, value];
  else if (Array.isArray(value)) for (let i = 0; i < value.length; i++) yield* walkStrings(value[i], `${path}[${i}]`);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* walkStrings(v, `${path}.${k}`);
}

/** Any markup in content is rejected: content is rendered as plain text only. */
export function findMarkup(doc) {
  const out = [];
  for (const [path, s] of walkStrings(doc)) if (/<\s*[a-z!/?]/i.test(s) || /javascript:/i.test(s)) out.push(path);
  return out;
}

/**
 * Decision tree checks (FR-13): unknown targets, orphan nodes (unreachable from root),
 * cycles, question nodes without options, leaves without references or referral.
 */
export function checkDecisionTree(tree) {
  const errors = [];
  const byId = new Map();
  for (const n of tree.nodes) {
    if (byId.has(n.id)) errors.push(`duplicate node ${n.id}`);
    byId.set(n.id, n);
  }
  if (!byId.has(tree.rootId)) {
    errors.push(`root ${tree.rootId} not found`);
    return errors;
  }
  for (const n of tree.nodes) {
    const opts = n.options || [];
    if (n.type === 'question' && opts.length === 0) errors.push(`question ${n.id} has no options`);
    if (n.type !== 'question' && opts.length > 0) errors.push(`leaf ${n.id} must not have options`);
    for (const o of opts) if (!byId.has(o.nextId)) errors.push(`node ${n.id} → unknown ${o.nextId}`);
    if (n.type === 'answer' && !(n.referenceIds && n.referenceIds.length)) errors.push(`answer ${n.id} has no references`);
    if (n.type !== 'question' && !n.answer) errors.push(`leaf ${n.id} has no answer text`);
  }
  // DFS for reachability + cycles
  const state = new Map(); // 1 = visiting, 2 = done
  const visit = (id, trail) => {
    const s = state.get(id);
    if (s === 1) { errors.push(`cycle: ${[...trail, id].join(' → ')}`); return; }
    if (s === 2) return;
    state.set(id, 1);
    for (const o of byId.get(id)?.options || []) if (byId.has(o.nextId)) visit(o.nextId, [...trail, id]);
    state.set(id, 2);
  };
  visit(tree.rootId, []);
  for (const id of byId.keys()) if (!state.has(id)) errors.push(`orphan node ${id}`);
  return errors;
}

/**
 * Arabic shown to lay readers must be fully vocalized: every Arabic word needs at
 * least one harakat mark (fatha, damma, kasra, sukun, shadda, tanwin, dagger alif).
 * Returns the words that have none. Pure.
 */
export function unvocalizedWords(text) {
  const HARAKAT = /[\u064B-\u0652\u0670\u06D6-\u06ED]/; // harakat + Uthmani Qur'anic marks
  return String(text ?? '')
    .split(/[\s،؟.!,:;]+/)
    .filter((w) => /[ء-ي]/.test(w))
    .filter((w) => !HARAKAT.test(w) && w.replace(/[^ء-ي]/g, '').length > 1);
}

// Content loader. Content is static JSON shipped with the app (precached).
// In production builds, unapproved items are filtered out (PRD FR-02, §8).
import { isPublishable } from './validation.js';

const cache = new Map();
let buildInfo = null;

async function fetchJSON(path) {
  if (cache.has(path)) return cache.get(path);
  const p = fetch(path, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${path}`);
    return r.json();
  });
  cache.set(path, p);
  p.catch(() => cache.delete(path));
  return p;
}

export async function getBuildInfo() {
  if (!buildInfo) {
    try { buildInfo = await fetchJSON('./build-info.json'); } catch { buildInfo = { mode: 'development', version: 'dev' }; }
  }
  return buildInfo;
}

export async function isProduction() {
  return (await getBuildInfo()).mode === 'production';
}

/** Filter by review status in production; mark drafts in development. */
async function gate(items) {
  if (await isProduction()) return items.filter((i) => isPublishable(i.review));
  return items;
}

export async function getModules() {
  const data = await fetchJSON('./data/modules.json');
  return gate(data.modules);
}

export async function getReferences() {
  const data = await fetchJSON('./data/references.json');
  return gate(data.references);
}

export function isDraft(item) {
  return !isPublishable(item?.review);
}

/** Ritual guide. Steps are always returned (the flow needs all five); in production
 *  unapproved text is replaced by a neutral notice instead of being shown. */
export async function getRitualGuide() {
  const data = await fetchJSON('./data/rituals.json');
  if (!(await isProduction())) return data.steps;
  return data.steps.map((s) => (isPublishable(s.review) ? s : {
    ...s, before: [], recommended: [],
    during: ['Panduan untuk tahap ini belum tersedia. Ikuti arahan pembimbing Anda.'],
  }));
}

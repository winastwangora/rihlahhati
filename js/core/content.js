// Content loader. Content is static JSON shipped with the app (precached).
// In production builds, unapproved items are filtered out (PRD FR-02, §8).
import { isPublishable, isSafeId } from './validation.js';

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

/** One lesson; null if missing or (in production) not approved. */
export async function getLesson(id) {
  if (!isSafeId(id)) return null;
  try {
    const l = await fetchJSON(`./data/lessons/${id}.json`);
    if ((await isProduction()) && !isPublishable(l.review)) return null;
    return l;
  } catch {
    return null;
  }
}

/** Lessons of a module, ordered. */
export async function getModuleLessons(module) {
  const all = await Promise.all((module.lessonIds || []).map(getLesson));
  return all.filter(Boolean).sort((a, b) => a.order - b.order);
}

export async function getReflectionPrompts() {
  const data = await fetchJSON('./data/reflections.json');
  return (await gate(data.prompts)).sort((a, b) => a.order - b.order);
}

export async function getDuas() {
  const data = await fetchJSON('./data/duas.json');
  return (await gate(data.duas)).sort((a, b) => a.order - b.order);
}

/** Emergency contacts: a number is shown ONLY if it has a source and a validation date. */
export async function getEmergency() {
  const data = await fetchJSON('./data/emergency.json');
  const prod = await isProduction();
  return {
    contacts: data.contacts.map((c) => ((c.number && c.source && c.verifiedAt && (!prod || isPublishable(c.review))) ? c : { ...c, number: null })),
    safetyTips: !prod || isPublishable(data.tipsReview) ? data.safetyTips : [],
    tipsDraft: !isPublishable(data.tipsReview),
  };
}

export async function getPhrases() {
  const data = await fetchJSON('./data/phrases.json');
  return { note: data.note, phrases: await gate(data.phrases) };
}

export async function getSites() {
  const data = await fetchJSON('./data/sites.json');
  return (await gate(data.sites)).sort((a, b) => a.order - b.order);
}

/** Fiqh decision tree. In production, unapproved leaves become a neutral referral. */
export async function getFiqhTree() {
  const tree = await fetchJSON('./data/fiqh-tree.json');
  if (!(await isProduction())) return tree;
  return {
    ...tree,
    nodes: tree.nodes.map((n) => (n.type === 'question' || ['approved', 'published'].includes(n.reviewStatus) ? n : {
      ...n, type: 'referral', answer: 'Jawaban untuk kasus ini belum tersedia. Tanyakan kepada pembimbing Anda.', referenceIds: [],
    })),
  };
}

export async function getMaps() {
  const data = await fetchJSON('./data/maps.json');
  return { note: data.note, maps: await gate(data.maps) };
}

// Validates all content against JSON Schema plus cross-file rules.
// --prod: fail if any required content is not approved/published (PRD §8, T15).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Ajv from 'ajv';
import { findDuplicateIds, findMissingRefs, findMarkup, isPublishableStatus, checkDecisionTree, unvocalizedWords } from './lib/content-checks.mjs';

const root = new URL('..', import.meta.url).pathname;
const readJSON = async (p) => JSON.parse(await readFile(join(root, p), 'utf8'));

export async function validateContent({ prod = false } = {}) {
  const errors = [];
  const warnings = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
  for (const s of ['common', 'modules', 'lesson', 'references', 'fiqh-tree', 'rituals', 'reflections', 'checklist', 'duas', 'emergency', 'phrases', 'transformation', 'sites', 'simulations', 'maps', 'sim3d']) {
    ajv.addSchema(await readJSON(`data/schemas/${s}.schema.json`));
  }

  const manifest = await readJSON('data/content-manifest.json');
  const docs = new Map();
  for (const f of manifest.files) {
    let doc;
    try { doc = await readJSON(f.path); } catch (e) { errors.push(`${f.path}: cannot read/parse (${e.message})`); continue; }
    const validate = ajv.getSchema(`${f.schema}.schema.json`);
    if (!validate) { errors.push(`${f.path}: unknown schema ${f.schema}`); continue; }
    if (!validate(doc)) for (const e of validate.errors) errors.push(`${f.path}${e.instancePath}: ${e.message}`);
    for (const p of findMarkup(doc)) errors.push(`${f.path} ${p}: markup/script not allowed in content`);
    docs.set(f.path, { ...f, doc });
  }

  const byType = (schema) => [...docs.values()].filter((d) => d.schema === schema);
  const modules = byType('modules').flatMap((d) => d.doc.modules || []);
  const references = byType('references').flatMap((d) => d.doc.references || []);
  const lessons = byType('lesson').map((d) => d.doc);
  const trees = byType('fiqh-tree');
  for (const d of byType('rituals')) {
    const ids = d.doc.steps.map((s) => s.id);
    const order = ['ihram', 'tawaf', 'sai', 'tahallul', 'selesai'];
    if (ids.join() !== order.join()) errors.push(`${d.path}: steps must be in order ${order.join(' → ')}`);
  }

  for (const [label, items] of [['module', modules], ['reference', references], ['lesson', lessons]]) {
    for (const id of findDuplicateIds(items)) errors.push(`duplicate ${label} id: ${id}`);
  }

  const moduleIds = new Set(modules.map((m) => m.id));
  const refIds = new Set(references.map((r) => r.id));
  const lessonIds = new Set(lessons.map((l) => l.id));

  for (const m of modules) for (const id of findMissingRefs(m.lessonIds, lessonIds)) errors.push(`module ${m.id}: unknown lesson ${id}`);
  for (const l of lessons) {
    if (!moduleIds.has(l.moduleId)) errors.push(`lesson ${l.id}: unknown module ${l.moduleId}`);
    const ids = [...l.referenceIds, ...l.sections.flatMap((s) => s.referenceIds)];
    for (const id of findMissingRefs(ids, refIds)) errors.push(`lesson ${l.id}: unknown reference ${id}`);
  }
  for (const l of lessons) {
    for (const q of l.quiz || []) {
      if (q.options.filter((o) => o.correct).length !== 1) errors.push(`lesson ${l.id} quiz ${q.id}: exactly one correct option required`);
    }
  }
  for (const d of byType('transformation')) {
    const days = d.doc.days.map((x) => x.day).join();
    if (days !== Array.from({ length: 30 }, (_, i) => i + 1).join()) errors.push(`${d.path}: days must be 1..30 in order`);
    for (const x of d.doc.days) {
      const expected = x.day <= 7 ? 1 : x.day <= 14 ? 2 : x.day <= 21 ? 3 : 4;
      if (x.week !== expected) errors.push(`${d.path}: day ${x.day} must be in week ${expected}`);
    }
  }
  // Arabic for lay readers must carry full harakat.
  const arabicFields = [
    ...byType('phrases').flatMap((d) => d.doc.phrases.map((p) => [`${d.path}#${p.id}`, p.arabic])),
    ...byType('sites').flatMap((d) => d.doc.sites.map((x) => [`${d.path}#${x.id}`, x.nameAr])),
    ...byType('duas').flatMap((d) => d.doc.duas.filter((x) => x.arabic).map((x) => [`${d.path}#${x.id}`, x.arabic])),
    ...lessons.flatMap((l) => l.sections.filter((x) => x.arabic).map((x, i) => [`lesson ${l.id} section ${i}`, x.arabic])),
  ];
  for (const [where, text] of arabicFields) {
    const bare = unvocalizedWords(text);
    if (bare.length) errors.push(`${where}: Arabic without harakat: ${bare.join(' ')}`);
  }
  for (const t of trees) {
    for (const e of checkDecisionTree(t.doc)) errors.push(`${t.path}: ${e}`);
    for (const n of t.doc.nodes) for (const id of findMissingRefs(n.referenceIds || [], refIds)) errors.push(`${t.path} node ${n.id}: unknown reference ${id}`);
  }

  // Review gate
  const unapproved = [];
  for (const d of docs.values()) {
    if (!d.required) continue;
    const items = d.schema === 'modules' ? d.doc.modules
      : d.schema === 'references' ? d.doc.references
        : d.schema === 'rituals' ? d.doc.steps
        : d.schema === 'reflections' ? d.doc.prompts
        : d.schema === 'duas' ? d.doc.duas
        : d.schema === 'emergency' ? [...d.doc.contacts, { id: 'safetyTips', review: d.doc.tipsReview }]
        : d.schema === 'phrases' ? d.doc.phrases
        : d.schema === 'transformation' ? [{ id: 'transformation', review: d.doc.review }]
        : d.schema === 'sites' ? d.doc.sites
        : d.schema === 'fiqh-tree' ? d.doc.nodes.map((n) => ({ id: n.id, review: { status: n.reviewStatus } }))
          : [d.doc];
    for (const it of items || []) if (!isPublishableStatus(it.review?.status)) unapproved.push(`${d.path}#${it.id} (${it.review?.status})`);
  }
  if (unapproved.length) {
    const msg = `${unapproved.length} required item(s) not approved`;
    if (prod) errors.push(`PRODUCTION GATE: ${msg}:\n    ${unapproved.join('\n    ')}`);
    else warnings.push(`${msg} — not reviewed yet (review labels are hidden in the UI)`);
  }

  return { errors, warnings, files: docs.size };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prod = process.argv.includes('--prod');
  const { errors, warnings, files } = await validateContent({ prod });
  for (const w of warnings) console.warn(`warn: ${w}`);
  for (const e of errors) console.error(`error: ${e}`);
  console.log(`${files} content file(s) checked, ${errors.length} error(s), ${warnings.length} warning(s)${prod ? ' [prod]' : ''}`);
  process.exit(errors.length ? 1 : 0);
}

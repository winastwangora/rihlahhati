// Dev helper for content authors: validate ONE lesson file plus a fragment of new
// references before they are merged into data/references.json.
//   node scripts/dev/check-lesson.mjs data/lessons/lesson-m01-01.json path/to/refs-fragment.json
import { readFile } from 'node:fs/promises';
import Ajv from 'ajv';
import { unvocalizedWords, findMarkup } from '../lib/content-checks.mjs';

const root = new URL('../..', import.meta.url).pathname;
const [lessonPath, fragPath] = process.argv.slice(2);
const read = async (p) => JSON.parse(await readFile(p.startsWith('/') ? p : root + p, 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat('date', /^\d{4}-\d{2}-\d{2}$/);
for (const s of ['common', 'lesson', 'references']) ajv.addSchema(await read(`data/schemas/${s}.schema.json`));

const errors = [];
const lesson = await read(lessonPath);
const frag = fragPath ? await read(fragPath) : [];
const existing = (await read('data/references.json')).references;
if (!ajv.getSchema('lesson.schema.json')(lesson)) errors.push(...ajv.getSchema('lesson.schema.json').errors.map((e) => `lesson${e.instancePath}: ${e.message}`));
const refDoc = { schemaVersion: 1, references: frag };
if (!ajv.getSchema('references.schema.json')(refDoc)) errors.push(...ajv.getSchema('references.schema.json').errors.map((e) => `refs${e.instancePath}: ${e.message}`));
const known = new Set([...existing, ...frag].map((r) => r.id));
for (const r of frag) if (existing.some((x) => x.id === r.id)) errors.push(`ref ${r.id} already exists in references.json — reuse it instead`);
const ids = [...(lesson.referenceIds || []), ...(lesson.sections || []).flatMap((s) => s.referenceIds || [])];
for (const id of ids) if (!known.has(id)) errors.push(`unknown reference ${id}`);
for (const p of findMarkup(lesson)) errors.push(`markup not allowed at ${p}`);
for (const [i, s] of (lesson.sections || []).entries()) {
  if (s.arabic) { const bare = unvocalizedWords(s.arabic); if (bare.length) errors.push(`section ${i}: Arabic without harakat: ${bare.join(' ')}`); }
}
for (const q of lesson.quiz || []) if (q.options.filter((o) => o.correct).length !== 1) errors.push(`quiz ${q.id}: exactly one correct option`);
console.log(errors.length ? errors.map((e) => `error: ${e}`).join('\n') : `OK ${lesson.id}: ${lesson.sections.length} sections, ${(lesson.quiz || []).length} quiz, ${ids.length} citations`);
process.exit(errors.length ? 1 : 0);

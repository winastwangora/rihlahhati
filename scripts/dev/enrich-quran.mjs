// Fill Qur'an citations in lessons with verbatim Uthmani Arabic text and the official
// Indonesian translation (Kementerian Agama RI), both from the `quran-json` dataset
// (QuranEnc / King Fahd Complex text; CC-BY-4.0). Never typed by hand.
//   node scripts/dev/enrich-quran.mjs            → updates dalil sections + quran-* references
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('../..', import.meta.url).pathname;
const chapter = (n) => require(`quran-json/dist/chapters/id/${n}.json`);

export function verse(s, a) {
  const c = chapter(s);
  const v = c.verses.find((x) => x.id === a);
  if (!v) throw new Error(`QS ${s}:${a} not found`);
  const translation = v.translation.replace(/\s*\d+\)\s*/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return { surah: c.transliteration, arabic: v.text.replace(/^۞/, '').trim(), translation };
}
const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const QREF = /^quran-(\d{1,3})-(\d{1,3})$/;

async function main() {
  // 1) lessons: dalil sections citing quran-* get arabic + official translation
  const dir = `${root}data/lessons`;
  let touched = 0;
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
    const p = `${dir}/${f}`;
    const l = JSON.parse(await readFile(p, 'utf8'));
    let changed = false;
    for (const s of l.sections) {
      if (s.type !== 'dalil' || s.arabic) continue;
      const refs = (s.referenceIds || []).map((id) => QREF.exec(id)).filter(Boolean).slice(0, 3);
      if (!refs.length) continue;
      const vs = refs.map(([, su, ay]) => ({ ...verse(Number(su), Number(ay)), su: Number(su), ay: Number(ay) }));
      s.arabic = vs.map((v) => `${v.arabic} ﴿${toArabicDigits(v.ay)}﴾`).join(' ');
      const official = vs.map((v) => `QS ${v.surah} [${v.su}]: ${v.ay} — "${v.translation}"`).join(' ');
      s.text = `Terjemahan Kemenag: ${official} ${s.text}`.trim();
      changed = true;
    }
    if (changed) { await writeFile(p, JSON.stringify(l, null, 2) + '\n'); touched++; }
  }
  console.log(`lessons updated: ${touched}`);
}
if (import.meta.url === `file://${process.argv[1]}`) await main();

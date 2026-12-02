// Static build: validate content, copy app files to dist/, generate the verified
// precache manifest (sha256 per file) consumed by sw.js. No bundler.
//   node scripts/build.mjs          development build (drafts shown with DRAFT label)
//   node scripts/build.mjs --prod   production build (fails if required content not approved)
import { readFile, writeFile, rm, mkdir, cp, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import { validateContent } from './validate-content.mjs';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const prod = process.argv.includes('--prod');

const COPY = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'data', 'assets'];
const EXCLUDE = [/^data\/schemas\//, /\.gitkeep$/, /(^|\/)\./];
const NOT_PRECACHED = new Set(['sw.js', 'sw-version.js', 'asset-manifest.json']);

// Optional packages (FR-09): files under these prefixes are NOT in the core precache.
// They are downloaded on demand by the Offline Manager. Empty packages are omitted.
const OPTIONAL_PACKAGES = [
  { prefix: 'assets/audio/', id: 'audio-inti', title: 'Audio inti', description: 'Instruksi manasik dan pelafalan doa', readiness: true },
  { prefix: 'assets/maps/', id: 'peta', title: 'Peta & denah', description: 'Denah offline', readiness: false },
  { prefix: 'assets/models/', id: 'model-3d', title: 'Model 3D', description: 'Simulasi 3D', readiness: false },
  // Test fixture only; copied when BUILD_FIXTURES=1 (never in production).
  { prefix: 'assets/demo/', id: 'demo', title: 'Paket contoh (pengujian)', description: 'Hanya untuk pengujian Offline Manager', readiness: false },
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

export async function build({ prod = false } = {}) {
  const { errors, warnings } = await validateContent({ prod });
  for (const w of warnings) console.warn(`warn: ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`error: ${e}`);
    throw new Error(`Build aborted: ${errors.length} content error(s)`);
  }

  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  for (const item of COPY) {
    await cp(join(root, item), join(dist, item), {
      recursive: true,
      filter: (src) => {
        const rel = relative(root, src).split(sep).join('/');
        return !EXCLUDE.some((re) => re.test(rel));
      },
    });
  }

  if (process.env.BUILD_FIXTURES === '1') {
    if (prod) throw new Error('BUILD_FIXTURES is not allowed in production builds');
    await cp(join(root, 'tests/fixtures/package-demo'), join(dist, 'assets/demo'), { recursive: true });
    // fixture floor plan → optional 'peta' package + an entry in data/maps.json
    await mkdir(join(dist, 'assets/maps'), { recursive: true });
    await cp(join(root, 'tests/fixtures/maps/demo-denah.svg'), join(dist, 'assets/maps/demo-denah.svg'));
    const mapsPath = join(dist, 'data/maps.json');
    const maps = JSON.parse(await readFile(mapsPath, 'utf8'));
    maps.maps.push(JSON.parse(await readFile(join(root, 'tests/fixtures/maps/maps-fixture.json'), 'utf8')));
    await writeFile(mapsPath, JSON.stringify(maps, null, 2) + '\n');
  }

  if (!prod) {
    // Development/preview builds must not be indexed by search engines (DRAFT content).
    const idx = join(dist, 'index.html');
    const html = await readFile(idx, 'utf8');
    await writeFile(idx, html.replace('<meta name="referrer" content="no-referrer">', '<meta name="referrer" content="no-referrer">\n  <meta name="robots" content="noindex, nofollow">'));
  }

  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const contentManifest = JSON.parse(await readFile(join(root, 'data/content-manifest.json'), 'utf8'));

  const describe = async (abs) => {
    const buf = await readFile(abs);
    return { path: relative(dist, abs).split(sep).join('/'), bytes: buf.length, sha256: sha256(buf) };
  };

  let files = [];
  const optional = OPTIONAL_PACKAGES.map((p) => ({ ...p, files: [] }));
  for (const abs of await walk(dist)) {
    const f = await describe(abs);
    if (NOT_PRECACHED.has(f.path)) continue;
    const opt = optional.find((p) => f.path.startsWith(p.prefix));
    (opt ? opt.files : files).push(f);
  }
  // sw.js changes must also change the version
  const swHash = sha256(await readFile(join(dist, 'sw.js')));
  const version = sha256(files.sort((a, b) => a.path.localeCompare(b.path)).map((f) => `${f.path}:${f.sha256}`).join('\n') + swHash + (process.env.BUILD_STAMP || '')).slice(0, 12);

  const buildInfo = { mode: prod ? 'production' : 'development', appVersion: pkg.version, contentVersion: contentManifest.contentVersion, version };
  // BUILD_STAMP lets tests produce a distinct version without touching sources.
  if (process.env.BUILD_STAMP) buildInfo.stamp = process.env.BUILD_STAMP;
  await writeFile(join(dist, 'build-info.json'), JSON.stringify(buildInfo, null, 2) + '\n');
  files.push(await describe(join(dist, 'build-info.json')));
  files.sort((a, b) => a.path.localeCompare(b.path));

  const totalBytes = files.reduce((n, f) => n + f.bytes, 0);
  const assetManifest = {
    schemaVersion: 1,
    packages: [
      { id: 'core', title: 'Paket inti', description: 'Aplikasi, 16 modul, panduan ibadah, sumber', version, required: true, readiness: true, dependencies: [], bytes: totalBytes, files },
      ...optional.filter((p) => p.files.length).map((p) => {
        p.files.sort((a, b) => a.path.localeCompare(b.path));
        const v = sha256(p.files.map((f) => `${f.path}:${f.sha256}`).join('\n')).slice(0, 12);
        return { id: p.id, title: p.title, description: p.description, version: v, required: false, readiness: p.readiness, dependencies: ['core'], bytes: p.files.reduce((n, f) => n + f.bytes, 0), files: p.files };
      }),
    ],
  };
  await writeFile(join(dist, 'asset-manifest.json'), JSON.stringify(assetManifest, null, 2) + '\n');
  await writeFile(
    join(dist, 'sw-version.js'),
    `// Generated by scripts/build.mjs — do not edit.\nself.__RH_PRECACHE = ${JSON.stringify({ version, files: files.map(({ path, sha256 }) => ({ path, sha256 })) })};\n`,
  );

  console.log(`built ${buildInfo.mode} ${version}: ${files.length} precached files, ${(totalBytes / 1024).toFixed(0)} KB → dist/`);
  for (const p of assetManifest.packages.slice(1)) console.log(`  optional package ${p.id} ${p.version}: ${p.files.length} files, ${(p.bytes / 1024).toFixed(0)} KB`);
  return buildInfo;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { await build({ prod }); } catch (e) { console.error(e.message); process.exit(1); }
}

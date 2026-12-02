// Copies self-hosted fonts and builds the Lucide icon sprite from devDependencies.
// Output is committed so the app never needs a CDN at runtime.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const nm = join(root, 'node_modules');

const fonts = [
  ['@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2', 'plus-jakarta-sans-400.woff2'],
  ['@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2', 'plus-jakarta-sans-600.woff2'],
  ['@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2', 'plus-jakarta-sans-700.woff2'],
  ['@fontsource/fraunces/files/fraunces-latin-600-normal.woff2', 'fraunces-600.woff2'],
  ['@fontsource/fraunces/files/fraunces-latin-700-normal.woff2', 'fraunces-700.woff2'],
  ['@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2', 'noto-naskh-arabic-400.woff2'],
  ['@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-700-normal.woff2', 'noto-naskh-arabic-700.woff2'],
];

export const ICONS = [
  'house', 'book-open', 'compass', 'notebook-pen', 'ellipsis', 'settings', 'wifi-off',
  'circle-check', 'triangle-alert', 'chevron-right', 'life-buoy', 'hand-heart', 'info',
  'external-link', 'refresh-cw', 'x', 'library', 'download', 'bookmark', 'search', 'printer', 'maximize',
  'play', 'pause', 'trash-2', 'plus', 'pencil', 'upload', 'list-checks', 'calendar', 'phone', 'languages',
  'building-2', 'repeat', 'rotate-ccw', 'minus', 'volume-2', 'heart', 'map-pin',
  'sparkles', 'sun', 'moon', 'clock', 'check', 'arrow-right', 'star', 'flame', 'sunrise', 'shield-check', 'graduation-cap', 'hand',
];

await mkdir(join(root, 'assets/fonts'), { recursive: true });
for (const [src, dest] of fonts) await copyFile(join(nm, src), join(root, 'assets/fonts', dest));

const symbols = [];
for (const name of ICONS) {
  const svg = await readFile(join(nm, 'lucide-static/icons', `${name}.svg`), 'utf8');
  const inner = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).trim();
  symbols.push(`<symbol id="i-${name}" viewBox="0 0 24 24">${inner.replace(/\s*\n\s*/g, '')}</symbol>`);
}
const lucideVersion = JSON.parse(await readFile(join(nm, 'lucide-static/package.json'), 'utf8')).version;
await writeFile(
  join(root, 'assets/icons/sprite.svg'),
  `<!-- Lucide icons v${lucideVersion}, ISC License, https://lucide.dev -->\n` +
  `<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\n${symbols.join('\n')}\n</svg>\n`,
);
console.log(`fonts: ${fonts.length}, icons: ${ICONS.length} (lucide ${lucideVersion})`);

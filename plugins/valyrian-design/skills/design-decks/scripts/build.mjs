#!/usr/bin/env node
// Turns assets/decks/<id>/ into one self-contained HTML file in assets/finished/.
// node scripts/build.mjs [id ...]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FONTS = join(SKILL, '../design-library/fonts');
const read = (...p) => readFileSync(join(...p), 'utf8');
const uri = (type, path) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function build(id) {
  const dir = join(SKILL, id === 'layouts' ? 'assets/layouts' : `assets/decks/${id}`);
  const deck = JSON.parse(read(dir, 'deck.json'));
  const fonts = Object.entries(deck.fonts).map(([family, { file, weight }]) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(${uri('font/woff2', join(FONTS, `${file}.woff2`))}) format('woff2')}`);
  // The fonts travel inside the file, so their licences do too.
  const licences = Object.values(deck.fonts).map(({ file }) => read(FONTS, `${file}-OFL.txt`).replaceAll('--', '- -'));
  const body = read(dir, 'deck.html')
    .replace(/src="img:([\w-]+)"/g, (_, name) => `src="${uri('image/webp', join(dir, 'img', `${name}.webp`))}"`)
    // a picture from another deck: src="deck:pitch/flat"
    .replace(/src="deck:([\w-]+)\/([\w-]+)"/g, (_, other, name) => `src="${uri('image/webp', join(SKILL, 'assets/decks', other, 'img', `${name}.webp`))}"`)
    .replace(/<!--chart:([\w-]+)-->/g, (_, name) => read(dir, 'charts', `${name}.svg`).trim());
  return `<!doctype html>
<html lang="en-GB">
<!-- Fonts in this file are under the SIL Open Font Licence.
${licences.join('\n')}-->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(deck.title)}</title>
<style>
${fonts.join('\n')}
${read(SKILL, 'assets/engine/deck.css')}${read(SKILL, 'assets/engine/layouts.css')}${read(dir, 'theme.css')}</style>
</head>
<body>
<main class="stage" tabindex="0" aria-live="polite" aria-roledescription="slide deck">
${body}</main>
<script>
${read(SKILL, 'assets/engine/deck.js')}</script>
</body>
</html>
`;
}

export const ids = () => [...readdirSync(join(SKILL, 'assets/decks')).sort(), 'layouts'];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : ids()) {
    const html = build(id);
    writeFileSync(join(SKILL, 'assets/finished', `${id}.html`), html);
    console.log(id, Math.round(html.length / 1024), 'KB');
  }
}

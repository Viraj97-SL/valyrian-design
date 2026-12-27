#!/usr/bin/env node
// Writes studio/theme-studio.html: one file with its styles, data and script inside.
// Usage: node build-studio.mjs [--check]. No dependencies, no network.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '..', 'assets');
const read = (p) => readFileSync(p, 'utf8');
const json = (f) => JSON.parse(read(join(assets, f)));
// The three modules share no names, so dropping import and export lines joins them into one script.
const plain = (code) => code.replace(/^import .*\n/gm, '').replace(/^export (?=const|function)/gm, '');

export function studio() {
  const { directions } = json('directions.json');
  const { palettes } = json('material-palettes.json');
  const { pairings } = json('pairings.json');
  const script = [plain(read(join(here, 'colour.mjs'))), plain(read(join(here, 'theme-export.mjs'))), read(join(assets, 'demo-page.js')),
    `const DATA = ${JSON.stringify({ directions, palettes, pairings })};`, read(join(here, 'studio-app.js'))].join('\n');
  return read(join(here, 'studio-page.html')).replace('/*@directions.css*/', () => `${read(join(assets, 'direction-tokens.css'))}\n${read(join(assets, 'directions.css'))}`).replace('/*@script*/', () => script);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(here, '..', 'studio', 'theme-studio.html'); // outside assets/, which the gallery build scans
  const html = studio();
  if (!existsSync(file) || read(file) !== html) {
    if (process.argv.includes('--check')) { console.error(`Out of date: ${file}`); process.exitCode = 1; } else writeFileSync(file, html);
  }
  console.log(`theme-studio.html, ${Math.round(html.length / 1024)} KB.`);
}

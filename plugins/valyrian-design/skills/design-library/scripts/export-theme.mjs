#!/usr/bin/env node
// Prints one theme in one export format.
// Usage: node export-theme.mjs <id> [--format css|tailwind|shadcn|tokens] [--palette <id>]
// <id> is a direction (assets/directions.json) or a theme (assets/themes.json). --palette recolours it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { directionSpec, FORMATS, schemes, themeSpec } from './theme-export.mjs';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const read = (f) => JSON.parse(readFileSync(join(assets, f), 'utf8'));
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const format = option('format') ?? 'css';
const palette = option('palette');
const [id] = args;
const direction = read('directions.json').directions.find((d) => d.id === id);
const theme = read('themes.json').themes.find((t) => t.name === id);
const paint = palette && read('material-palettes.json').palettes.find((p) => p.id === palette);
if ((!direction && !theme) || !FORMATS[format] || (palette && !paint)) {
  console.error('Usage: node export-theme.mjs <theme or direction id> [--format css|tailwind|shadcn|tokens] [--palette <id>]');
  process.exit(1);
}
const spec = direction ? directionSpec(direction) : themeSpec(theme);
process.stdout.write(FORMATS[format][2](paint ? { ...spec, ...schemes(paint), title: `${spec.title} in ${paint.name}` } : spec));

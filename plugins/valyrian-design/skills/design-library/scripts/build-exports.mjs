#!/usr/bin/env node
// Writes assets/exports/<direction>.{css,tailwind.css,shadcn.css,tokens.json} from assets/directions.json.
// Usage: node build-exports.mjs [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { directionSpec, FORMATS } from './theme-export.mjs';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const out = join(assets, 'exports');
mkdirSync(out, { recursive: true });
let stale = 0;
const { directions } = JSON.parse(readFileSync(join(assets, 'directions.json'), 'utf8'));
for (const d of directions) for (const [, ext, format] of Object.values(FORMATS)) {
  const file = join(out, `${d.id}.${ext}`);
  const text = format(directionSpec(d));
  if (existsSync(file) && readFileSync(file, 'utf8') === text) continue;
  if (process.argv.includes('--check')) { stale++; console.error(`Out of date: ${file}`); } else writeFileSync(file, text);
}
console.log(`${directions.length} directions, ${Object.keys(FORMATS).length} formats each.`);
process.exitCode = stale ? 1 : 0;

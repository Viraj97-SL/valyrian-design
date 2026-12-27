import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const lib = fileURLToPath(new URL('../plugins/valyrian-design/skills/design-library/', import.meta.url));
const css = readFileSync(`${lib}fonts/fonts.css`, 'utf8');
const script = readFileSync(`${lib}scripts/fetch-fonts.py`, 'utf8');
const families = /FAMILIES = '''([^']+)'''/.exec(script)[1].trim().split(/\s+/);
const files = readdirSync(`${lib}fonts`);

test('every font file is declared, and every declaration has its file', () => {
  const declared = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(declared, files.filter((f) => f.endsWith('.woff2')).sort());
});

test('each fetched family ships its OFL file with no Reserved Font Name', () => {
  for (const fam of families) {
    const ofl = readFileSync(`${lib}fonts/${fam}-OFL.txt`, 'utf8');
    assert.match(ofl, /SIL OPEN FONT LICENSE/i, fam);
    assert.doesNotMatch(ofl.split('PREAMBLE')[0], /Reserved Font Name/i, fam);
  }
});

test('each fetched font is at most 120 KB', () => {
  for (const fam of families) for (const f of files.filter((n) => n === `${fam}.woff2` || (n.startsWith(`${fam}-`) && n.endsWith('.woff2')))) assert.ok(statSync(`${lib}fonts/${f}`).size <= 120 * 1024, `${f} is ${statSync(`${lib}fonts/${f}`).size} bytes`);
});

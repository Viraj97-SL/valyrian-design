import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const lib = fileURLToPath(new URL('../plugins/valyrian-design/skills/design-library/', import.meta.url));
const json = (f) => JSON.parse(readFileSync(`${lib}assets/${f}`, 'utf8'));
const { pairings } = json('pairings.json');
const { palettes } = json('material-palettes.json');
const css = readFileSync(`${lib}fonts/fonts.css`, 'utf8');

test('25 pairings, 12 of them on rendered objects', () => {
  assert.equal(pairings.length, 25);
  assert.equal(new Set(pairings.map((p) => p.id)).size, 25);
  assert.equal(pairings.filter((p) => p.kind === 'object').length, 12);
});

test('every pairing uses bundled families, a known palette and has a picture', () => {
  for (const p of pairings) {
    for (const f of [p.display, p.text]) assert.ok(css.includes(`font-family:"${f.family}"`), `${p.id}: ${f.family}`);
    assert.ok(palettes.some((x) => x.id === p.palette), p.id);
    assert.ok(statSync(`${lib}assets/pairings/${p.id}.webp`).size < 200 * 1024, p.id);
  }
});

test('every material palette has a picture under 200 KB', () => {
  for (const p of palettes) assert.ok(statSync(`${lib}assets/materials/${p.id}.webp`).size < 200 * 1024, p.id);
});

test('the explorer asks for nothing from the network and every local file it links exists', () => {
  const html = readFileSync(`${lib}studio/theme-studio.html`, 'utf8');
  assert.doesNotMatch(html, /<(script|link|img)[^>]+(src|href)="https?:/);
  assert.doesNotMatch(html, /url\(["']?https?:|fetch\(|XMLHttpRequest/);
  assert.ok(existsSync(`${lib}fonts/fonts.css`));
});

test('the explorer and the references are up to date', () => {
  for (const name of ['build-studio.mjs', 'build-pairings.mjs']) execFileSync(process.execPath, [`${lib}scripts/${name}`, '--check'], { stdio: 'pipe' });
});

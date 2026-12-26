// The photography studio skill: files, picture sizes and Python syntax. Blender is not needed.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS } from './helpers.mjs';

const STUDIO = join(SKILLS, 'design-studio');
const read = (path) => readFileSync(join(STUDIO, path), 'utf8');
const library = read('scripts/studio.py');
const materials = /MATERIALS = \(([\s\S]*?)\)\.split\(\)/.exec(library)[1].match(/[a-z][a-z_]+/g);
const lights = /^LIGHTS = \((.*)\)$/m.exec(library)[1].match(/[a-z_]+/g);
const examples = readdirSync(join(STUDIO, 'assets')).filter((n) => /^example-[\w-]+\.py$/.test(n));
const python = ['python3', 'python'].find((cmd) => spawnSync(cmd, ['--version']).status === 0);

// Width and height from the three kinds of WebP header.
function webpSize(path) {
  const b = readFileSync(path);
  assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP', `${path} is not WebP`);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1]; }
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
}

test('studio: 18 materials and five lights, each a function or a branch', () => {
  assert.equal(materials.length, 18);
  for (const name of materials) assert.match(library, new RegExp(`^def ${name}\\(`, 'm'), name);
  assert.deepEqual(lights, ['softbox', 'window', 'hard_sun', 'rim_dark', 'flat_lay']);
  for (const name of lights) assert.ok(library.includes(`name == '${name}'`), name);
});

test('studio: every material and light has a swatch under 40 KB', () => {
  const wanted = [...materials.map((n) => `material-${n}.webp`), ...lights.map((n) => `light-${n}.webp`)];
  assert.deepEqual(readdirSync(join(STUDIO, 'assets/swatches')).sort(), wanted.sort());
  for (const name of wanted) {
    const path = join(STUDIO, 'assets/swatches', name);
    assert.ok(statSync(path).size < 40 * 1024, `${name} is ${statSync(path).size} bytes`);
    assert.deepEqual(webpSize(path), [640, 640], name);
  }
});

test('studio: the contact sheet renders every material', () => {
  const sheet = read('scripts/contact_sheet.py');
  for (const name of materials) assert.ok(sheet.includes(`    '${name}': (`), name);
});

test('studio: three short example scenes, each with landscape and phone pictures', () => {
  assert.equal(examples.length, 3);
  for (const name of examples) {
    assert.ok(read(`assets/${name}`).trimEnd().split('\n').length < 80, `${name} is 80 lines or more`);
    const stem = join(STUDIO, 'assets', name.slice(0, -3));
    for (const [suffix, landscape] of [['.webp', true], ['-phone.webp', false]]) {
      assert.ok(existsSync(stem + suffix), stem + suffix);
      assert.ok(statSync(stem + suffix).size <= 150 * 1024, `${stem}${suffix} is over 150 KB`);
      const [w, h] = webpSize(stem + suffix);
      assert.equal(w > h, landscape, `${stem}${suffix} is ${w}x${h}`);
    }
  }
});

test('studio: the skill is short and points at design-cinema for films', () => {
  const [, front, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(read('SKILL.md'));
  assert.ok(body.trimEnd().split('\n').length < 120);
  assert.match(front, /version: "0\.5\.0"/);
  assert.match(front, /design-cinema/);
});

test('studio: every Python file compiles', { skip: !python && 'Python is not installed' }, () => {
  const files = ['scripts/studio.py', 'scripts/contact_sheet.py', ...examples.map((n) => `assets/${n}`)];
  // compile() checks syntax without importing bpy and without leaving __pycache__ behind.
  const check = 'import sys\nfor p in sys.argv[1:]: compile(open(p, encoding="utf-8").read(), p, "exec")';
  const run = spawnSync(python, ['-c', check, ...files.map((f) => join(STUDIO, f))], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});

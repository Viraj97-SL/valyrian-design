import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast } from '../plugins/valyrian-design/skills/design-library/scripts/colour.mjs';
import { directionSpec, FORMATS, model, MODEL_PAIRS, schemes, SHAPES, themeSpec } from '../plugins/valyrian-design/skills/design-library/scripts/theme-export.mjs';
import { build, PAIRS } from '../plugins/valyrian-design/skills/design-library/scripts/build-directions.mjs';

const lib = new URL('../plugins/valyrian-design/skills/design-library/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(`assets/${f}`, lib), 'utf8'));
const { directions } = read('directions.json');
const { themes } = read('themes.json');
const { palettes } = read('material-palettes.json');
const script = (name) => fileURLToPath(new URL(`scripts/${name}`, lib));
const specs = [...directions.map(directionSpec), ...themes.map(themeSpec), ...palettes.map((p) => ({ ...directionSpec(directions[0]), ...schemes(p), id: p.id }))];

test('there are twelve directions, at least three of them calm, each with its own palette', () => {
  assert.equal(directions.length, 12);
  assert.ok(directions.filter((d) => d.mood === 'calm').length >= 3);
  assert.equal(new Set(directions.map((d) => d.palette)).size, 12);
  for (const d of directions) {
    assert.ok(SHAPES[d.id], d.id);
    assert.ok(palettes.some((p) => p.id === d.palette), d.palette);
    assert.ok(!themes.some((t) => t.name === d.id), `${d.id} is already a theme id`);
    assert.ok(readFileSync(new URL('assets/directions.css', lib), 'utf8').includes(`[data-direction="${d.id}"]`), d.id);
  }
});

test('direction colours pass in both schemes', () => {
  assert.deepEqual(build({ directions }).failures, []);
});

test('a scheme derived from any material palette passes the direction pairs', () => {
  for (const p of palettes) for (const [name, c] of Object.entries(schemes(p))) for (const [fg, bg, min] of PAIRS) assert.ok(contrast(c[fg], c[bg]) >= min, `${p.id} ${name}: ${fg} on ${bg}`);
});

test('every export model passes its text pairs, and input edges reach 3:1', () => {
  for (const s of specs) for (const c of [s.light, s.dark]) {
    const m = model(c);
    for (const [fg, bg] of MODEL_PAIRS) assert.ok(contrast(m[fg], m[bg]) >= 4.5, `${s.id}: ${fg} on ${bg} is ${contrast(m[fg], m[bg]).toFixed(2)}`);
    assert.ok(contrast(m.input, m.background) >= 3, `${s.id}: input`);
  }
});

test('the four formats are complete for every theme and direction', () => {
  const shadcn = ['background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground', 'accent', 'accent-foreground', 'destructive', 'border', 'input', 'ring', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'radius'];
  for (const s of specs) {
    for (const [, , format] of Object.values(FORMATS)) assert.doesNotMatch(format(s), /undefined|NaN|\[object/, s.id);
    const css = FORMATS.shadcn[2](s);
    for (const name of shadcn) assert.match(css, new RegExp(`\\n  --${name}: `), `${s.id}: --${name}`);
    assert.match(FORMATS.tailwind[2](s), /@theme \{\n  --color-background: oklch\(/);
    const tokens = JSON.parse(FORMATS.tokens[2](s));
    assert.equal(tokens.light.$type, 'color');
    assert.match(tokens.dark.background.$value.hex, /^#[0-9a-f]{6}$/);
    assert.equal(tokens.dark.background.$value.components.length, 3);
  }
});

test('the command line exports an old theme id and rejects an unknown one', () => {
  assert.match(execFileSync(process.execPath, [script('export-theme.mjs'), 'tide-table', '--format', 'shadcn'], { encoding: 'utf8' }), /:root \{/);
  assert.throws(() => execFileSync(process.execPath, [script('export-theme.mjs'), 'no-such-theme'], { stdio: 'pipe' }));
});

test('generated direction files are up to date', () => {
  for (const name of ['build-directions.mjs', 'build-exports.mjs']) execFileSync(process.execPath, [script(name), '--check'], { stdio: 'pipe' });
});

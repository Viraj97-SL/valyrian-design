import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast, lightnessAs, ramp, readable, VISIONS } from '../plugins/valyrian-design/skills/design-library/scripts/colour.mjs';
import { derive, TEXT_PAIRS } from '../plugins/valyrian-design/skills/design-library/scripts/build-materials.mjs';

const lib = new URL('../plugins/valyrian-design/skills/design-library/', import.meta.url);
const { palettes } = JSON.parse(readFileSync(new URL('assets/material-palettes.json', lib), 'utf8'));

test('contrast matches the known black and white value', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
});

test('there are 30 material palettes with unique ids', () => {
  assert.equal(palettes.length, 30);
  assert.equal(new Set(palettes.map((p) => p.id)).size, 30);
});

test('every text pair of every palette reaches 4.5:1', () => {
  for (const p of palettes) {
    const c = derive(p);
    for (const [fg, bg] of TEXT_PAIRS) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${p.id}: ${fg} on ${bg}`);
  }
});

test('each data ramp keeps its order in every colour vision and starts at 3:1', () => {
  for (const p of palettes) {
    const steps = ramp(p.surface, p.accent, p.accent2);
    assert.ok(contrast(steps[0], p.surface) >= 3, `${p.id}: first step`);
    for (const vision of VISIONS) {
      const L = steps.map((c) => lightnessAs(c, vision));
      const gaps = L.slice(1).map((v, i) => v - L[i]);
      assert.ok(gaps.every((g) => g > 0.02) || gaps.every((g) => g < -0.02), `${p.id} ${vision}: ${L.map((v) => v.toFixed(3))}`);
    }
  }
});

test('readable keeps a colour that already passes', () => {
  assert.equal(readable('#000000', ['#ffffff']), '#000000');
  assert.ok(contrast(readable('#ffd23f', ['#ffffff']), '#ffffff') >= 4.5);
});

test('the generated files are up to date', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('scripts/build-materials.mjs', lib)), '--check']);
});

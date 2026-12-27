// node --test workshop/review/wave3/parts-bento/layout.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ASSETS = new URL('../../../../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const PIECES = ['type-case', 'chocolate-tray', 'milled-aluminium', 'leaded-glass'];
const { fit, split, phone, weightOf } = await import(new URL('type-case/layout.js', ASSETS));

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const random = n => Array.from({ length: n }, () => ({ weight: 1 + Math.floor(rnd() * 4) }));
const WIDTHS = [240, 276, 320, 350, 390, 540, 560, 700, 768, 1024, 1316, 1440, 1600];
const OPTS = { unit: 48000, minW: 150, minH: 140 };

function assertFills({ rects, height }, width, n, what) {
  assert.equal(rects.length, n, what);
  for (const r of rects) assert.ok(r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= height, `${what}: outside ${JSON.stringify(r)}`);
  const area = rects.reduce((s, r) => s + r.w * r.h, 0);
  assert.equal(area, width * height, `${what}: holes or overlap`);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = rects[i], b = rects[j];
    assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, `${what}: ${i} overlaps ${j}`);
    // reading order: a later cell is never wholly above, or wholly left of on the same band, an earlier one
    assert.ok(!(b.y + b.h <= a.y && b.x < a.x + a.w && a.x < b.x + b.w), `${what}: ${j} is above ${i}`);
    assert.ok(!(b.x + b.w <= a.x && b.y < a.y + a.h && a.y < b.y + b.h && b.y <= a.y), `${what}: ${j} is left of ${i}`);
  }
}

test('fills the rectangle with no holes and keeps reading order, 1 to 12 cells at every width', () => {
  for (const width of WIDTHS) for (let n = 1; n <= 12; n++) for (let k = 0; k < 12; k++) {
    const cells = random(n);
    assertFills(fit(cells, width, OPTS), width, n, `n=${n} w=${width} ${cells.map(c => c.weight)}`);
  }
});
test('every cell is at least as tall as its content asks, whatever it asks', () => {
  for (const width of WIDTHS) for (let k = 0; k < 40; k++) {
    const cells = random(1 + Math.floor(rnd() * 12)), asks = cells.map(() => 60 + rnd() * 700);
    const out = fit(cells, width, OPTS, i => asks[i]);
    out.rects.forEach((r, i) => assert.ok(r.h >= Math.floor(asks[i]), `w=${width} cell ${i}: ${r.h} < ${asks[i]}`));
    assertFills(out, width, cells.length, `need w=${width}`);
  }
});
test('a heavier cell gets more area on a wide screen', () => {
  const out = split([{ weight: 4 }, { weight: 1 }, { weight: 1 }, { weight: 2 }], 1200, OPTS), area = out.rects.map(r => r.w * r.h);
  assert.ok(area[0] > area[3] && area[3] > area[1], String(area));
});
test('phones: big cells take the width, small neighbours pair, not a plain stack', () => {
  const out = fit([4, 2, 2, 1, 1, 3, 2].map(weight => ({ weight })), 350, { minW: 138, minH: 124 });
  assert.deepEqual(out.rects.map(r => r.w === 350), [true, false, false, false, false, true, true]);
  assert.equal(out.rects[1].y, out.rects[2].y);
  assertFills(out, 350, 7, 'phone');
});
test('too narrow for two: one to a row', () => {
  for (const r of phone([{ weight: 1 }, { weight: 1 }], 250, { minW: 140 }).rects) assert.equal(r.w, 250);
});
test('weights are clamped to 1 to 4, and no cells is no height', () => {
  assert.deepEqual([undefined, 0, -3, 9, 2.4, 'x'].map(weight => weightOf({ weight })), [1, 1, 1, 4, 2, 1]);
  assert.deepEqual(split([], 800), { height: 0, rects: [] });
});
test('the shared files are identical in every bento piece', () => {
  for (const f of ['layout.js', 'bento-core.js', 'stage-option.js']) {
    const first = readFileSync(new URL(`${PIECES[0]}/${f}`, ASSETS), 'utf8');
    for (const p of PIECES.slice(1)) assert.equal(readFileSync(new URL(`${p}/${f}`, ASSETS), 'utf8'), first, `${p}/${f}`);
  }
});

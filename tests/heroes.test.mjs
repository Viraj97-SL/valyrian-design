import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';

const ASSETS = new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const IDS = ['hero-paint-room', 'hero-ferry-window', 'hero-cider-flight', 'hero-move-sentence', 'hero-joiner-bench'];
const read = (path) => readFileSync(new URL(path, ASSETS), 'utf8');
const load = (path) => import(new URL(path, ASSETS));

for (const id of IDS) {
  test(`${id}: the page holds exactly what html() writes, so it paints before any script`, async () => {
    const piece = await load(`${id}/${id}.js`);
    assert.ok(read(`${id}/index.html`).includes(piece.html()), 'the markup in index.html must be the output of html()');
  });
  test(`${id}: every picture and file it names is there, under 700 KB in all`, async () => {
    const piece = await load(`${id}/${id}.js`);
    const named = [...piece.html().matchAll(/(?:src|srcset|data-wide|data-tall)="\.\/([^"]+)"/g)].map((m) => m[1]);
    const { files } = JSON.parse(read(`${id}/piece.json`));
    for (const file of [...named, ...files]) assert.ok(existsSync(new URL(`${id}/${file}`, ASSETS)), file);
    for (const file of named) assert.ok(files.includes(file), `piece.json should list ${file}`);
    const size = readdirSync(new URL(`${id}/`, ASSETS)).reduce((n, f) => n + statSync(new URL(`${id}/${f}`, ASSETS)).size, 0);
    assert.ok(size < 700_000, `${size} bytes`);
  });
  test(`${id}: client words are escaped`, async () => {
    const piece = await load(`${id}/${id}.js`);
    const out = piece.html({ brand: '<img onerror=x>"' });
    assert.ok(!out.includes('<img onerror'));
    assert.ok(out.includes('&#60;img onerror=x&#62;&#34;'));
  });
}

test('the shared kit is the same in every hero', () => {
  for (const file of ['hero-kit.js', 'hero-kit.css']) assert.equal(new Set(IDS.map((id) => read(`${id}/${file}`))).size, 1, file);
});

test('paint: no paint gives the black-wall render and the render albedo gives the white one', async () => {
  const { ALBEDO, paintPixel, tint } = await load('hero-paint-room/paint-light.js');
  assert.ok(Math.abs(paintPixel(0.2, 0.9, 0) - 0.2) < 1e-6);
  assert.ok(Math.abs(paintPixel(0.2, 0.9, 1) - 0.9) < 1e-6);
  const grey = Math.round((1.055 * ALBEDO ** (1 / 2.4) - 0.055) * 255).toString(16);
  for (const k of tint(`#${grey}${grey}${grey}`)) assert.ok(Math.abs(k - 1) < 0.01);
  assert.throws(() => tint('sage'), TypeError);
});

test('paint: the lettering turns light on a dark wall', async () => {
  const { inkFor } = await load('hero-paint-room/paint-light.js');
  assert.equal(inkFor(0.3, 0.6).name, 'dark');
  assert.equal(inkFor(0.04, 0.12).name, 'light');
  assert.ok(inkFor(0.3, 0.6).ratio > 4.5);
});

test('removals: the rule adds hours for floors, applies the date factor and rounds', async () => {
  const { estimate } = await load('hero-move-sentence/estimate.js');
  const two = estimate({ home: 'two', floor: '2', when: 'next' });
  assert.equal(two.total, 600); // (5 + 2 × 0.5) × 2 × 40 + 120
  assert.equal(two.stairs, 28);
  assert.equal(estimate({ home: 'two', floor: '2', when: 'soon' }).total, 660);
  assert.equal(estimate({ home: 'two', floor: '2', when: 'flexible' }).total, 570);
  assert.match(estimate({ home: 'studio', floor: '0', when: 'next' }).load, /no stairs/);
  assert.match(two.rule, /6 hours × 2 people × £40, plus 1 van at £120\./);
  assert.ok(estimate({ home: 'four', floor: '0', when: 'next' }).total > two.total);
});

test("removals: the client's own rates are used and unknown choices are refused", async () => {
  const { RATES, estimate } = await load('hero-move-sentence/estimate.js');
  const rates = { ...RATES, currency: '€', personHour: 100 };
  assert.equal(estimate({ home: 'studio', floor: '0', when: 'next' }, rates).price, 'About €720');
  assert.throws(() => estimate({ home: 'castle', floor: '0', when: 'next' }), RangeError);
});

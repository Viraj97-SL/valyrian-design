import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../plugins/valyrian-design/skills/design-pieces/', import.meta.url));
const load = (id) => import(`../plugins/valyrian-design/skills/design-pieces/assets/${id}/${id}.js`);
const read = (p) => readFileSync(root + p, 'utf8');
const KIT = ['taken-apart', 'sounding-line', 'reading-stack', 'opening-picture', 'travelling-print'];
const steps = Array.from({ length: 201 }, (_, i) => i / 200);

test('taken apart: every view is reached in order and the words wait for the part to settle', async () => {
  const { timeline } = await load('taken-apart');
  assert.deepEqual(timeline(0), { from: 0, move: 0, words: 0 });
  assert.deepEqual(timeline(1), { from: 2, move: 1, words: 3 });
  let at = 0, words = 0;
  for (const share of steps) {
    const t = timeline(share);
    assert.ok(t.from + t.move >= at - 1e-9, `goes backwards at ${share}`);
    assert.ok(t.words >= words && (t.words === t.from || t.move > .99), `words change early at ${share}`);
    at = t.from + t.move; words = t.words;
  }
  assert.equal(timeline(-4).from, 0);
  assert.equal(timeline(9).words, 3);
});

test('sounding line: the reading is bounded, only goes one way, and arrives at the very end of its range', async () => {
  const { travel, valueAt, colourAt } = await load('sounding-line');
  assert.deepEqual(travel(0), { run: 0, land: 0 });
  assert.deepEqual(travel(1), { run: 1, land: 1 });
  let last = 0, light = Infinity;
  for (const share of steps) {
    const { run, land } = travel(share), sum = colourAt(run).reduce((a, b) => a + b);
    assert.ok(run >= last && run <= 1 && land >= 0 && land <= 1);
    assert.ok(sum <= light, `water gets lighter at ${share}`);
    last = run; light = sum;
  }
  assert.equal(valueAt(.5, 0, 42), 21);
  assert.equal(valueAt(1, 900, 100), 100, 'a range may count down');
  assert.equal(valueAt(2, 0, 3000), 3000);
});

test('sounding line: marks ahead are below going down and above going up, and meet the marker at their value', async () => {
  const { markY } = await load('sounding-line');
  assert.equal(markY(11, 4, 0, 'down', 10, 500), 570);
  assert.equal(markY(11, 4, 0, 'up', 10, 500), 430);
  assert.equal(markY(11, 11, 0, 'up', 10, 500), 500);
  assert.equal(markY(20, 80, 100, 'down', 1, 0), 60, 'a range that counts down');
});

test('sounding line: white lettering reads on the water at every depth', async () => {
  const { colourAt } = await load('sounding-line');
  const lum = (c) => c.map((v) => v / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, i) => s + [.2126, .7152, .0722][i] * v, 0);
  for (const t of steps) assert.ok(1.05 / (lum(colourAt(t)) + .05) >= 4.5, `contrast at ${t}`);
});

test('reading stack: card links are safe and never repeat', async () => {
  const { slug } = await load('reading-stack');
  assert.equal(slug('Your room', 1), 'card-2-your-room');
  assert.match(slug('"><img src=x>', 0), /^card-1-[a-z0-9-]+$/);
  assert.equal(slug('Übernachtung', 0), 'card-1-ubernachtung');
  assert.notEqual(slug('Same', 0), slug('Same', 1));
  assert.equal(slug('', 2), 'card-3-x');
});

test('opening picture: never drawn past its own pixels', async () => {
  const { opening } = await load('opening-picture');
  assert.deepEqual(opening(1920, 1080, 2400, 1600), { w: 1920, h: 1080 });
  assert.deepEqual(opening(3840, 2160, 2400, 1600), { w: 2400, h: 1600 });
  assert.deepEqual(opening(390, 844, 0, 0), { w: 390, h: 844 }, 'before the picture has loaded');
});

test('travelling print: both pages agree, and every picture is there in both sizes', () => {
  const wall = read('assets/travelling-print/index.html'), view = read('assets/travelling-print/print.html');
  const ids = [...wall.matchAll(/data-print="(\w+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 6);
  assert.deepEqual([...view.matchAll(/^ {2}(\w+): \{ title/gm)].map((m) => m[1]), ids);
  for (const id of ids) {
    assert.ok(wall.includes(`href="print.html?p=${id}"`), `${id}: an ordinary link, so it works without scripts`);
    for (const f of [`${id}.webp`, `${id}-s.webp`]) assert.ok(existsSync(`${root}assets/travelling-print/${f}`), f);
  }
  assert.match(read('assets/travelling-print/travelling-print.css'), /prefers-reduced-motion: no-preference\)\s*\{\s*@view-transition/);
});

test('the kit: each piece lists the files it ships, stays under 600 KB and leaves the scroll alone', () => {
  for (const id of KIT) {
    const piece = JSON.parse(read(`assets/${id}/piece.json`));
    assert.equal(piece.category, 'Scroll');
    let bytes = 0;
    for (const f of piece.files) bytes += statSync(`${root}assets/${id}/${f}`).size;
    assert.ok(bytes < 600_000, `${id} is ${bytes} bytes`);
    const source = read(`assets/${id}/${id}.js`);
    assert.doesNotMatch(source, /addEventListener\(\s*['"](wheel|touchmove)['"]|scroll-snap-type/, `${id} hijacks scrolling`);
    assert.match(source, /prefers-reduced-motion/);
  }
});

test('the movement guide names a date and sources for its browser table', () => {
  const page = read('references/movement.md');
  assert.match(page, /27 December 2026/);
  for (const id of ['@view-transition', 'startViewTransition', 'position: sticky', 'clip-path']) assert.ok(page.includes(id), id);
});

test('sounding line: nothing a client writes goes into the page as markup', () => {
  const source = read('assets/sounding-line/sounding-line.js');
  assert.doesNotMatch(source, /\$\{[dm]\.(title|intro|unit|bottom|text|at|to|from)\}/, 'wrap it in esc()');
});

test('words from the client are never read as HTML', () => {
  for (const id of KIT) {
    const code = read(`assets/${id}/${id}.js`);
    assert.match(code, /const esc = /, id);
    for (const [, field] of code.matchAll(/\$\{((?:c|d|p|m)\.(?:title|text|alt|after|intro|bottom|picture))\}/g)) assert.fail(`${id}: ${field} goes in raw`);
  }
});

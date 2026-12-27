import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { pictures } from '../plugins/valyrian-design/skills/design-pieces/assets/contact-sheet/gallery.js';
import { perStrip } from '../plugins/valyrian-design/skills/design-pieces/assets/contact-sheet/contact-sheet.js';
import { justify } from '../plugins/valyrian-design/skills/design-pieces/assets/light-table/light-table.js';
import { wrap } from '../plugins/valyrian-design/skills/design-pieces/assets/sample-book/sample-book.js';

const ASSETS = new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const GALLERIES = ['contact-sheet', 'light-table', 'sample-book'];

test('galleries share one full view, byte for byte', () => {
  const [first, ...rest] = GALLERIES.map((g) => readFileSync(new URL(`${g}/gallery.js`, ASSETS), 'utf8'));
  for (const copy of rest) assert.equal(copy, first);
});

test('galleries list every file they need and stay light', () => {
  for (const g of GALLERIES) {
    const dir = new URL(`${g}/`, ASSETS), piece = JSON.parse(readFileSync(new URL('piece.json', dir), 'utf8'));
    for (const f of piece.files) assert.ok(statSync(new URL(f, dir)).size > 0, `${g}: ${f}`);
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) assert.ok(piece.files.includes(f), `${g}: ${f} is not listed`);
    assert.ok(readdirSync(dir).reduce((n, f) => n + statSync(new URL(f, dir)).size, 0) < 600_000, `${g} is over 600 KB`);
  }
});

test('pictures: a bare address works, and every picture ends up with words', () => {
  const [a, b] = pictures(['one.webp', { src: 's.webp', large: 'l.webp', caption: 'Harbour', width: 4, height: 5 }]);
  assert.deepEqual([a.src, a.large, a.alt, a.caption, a.aspect], ['one.webp', 'one.webp', 'Picture 1', '', 0]);
  assert.deepEqual([b.large, b.alt, b.aspect], ['l.webp', 'Harbour', 0.8]);
  assert.deepEqual(pictures(null), []);
});

test('contact sheet: three to a strip on a phone, and as few blanks as possible', () => {
  for (const n of [1, 3, 7, 8, 40]) assert.equal(perStrip(390, n), 3);
  assert.equal(perStrip(1440, 8), 4);
  assert.equal(perStrip(1440, 40), 5);
  assert.equal(perStrip(1440, 12), 6);
});

test('light table: rows fill the width and nothing is wider than the glass', () => {
  for (const n of [1, 3, 40]) for (const width of [260, 700, 1200]) {
    const aspects = Array.from({ length: n }, (_, i) => [1.5, 0.67, 1, 3.2][i % 4]);
    const widths = justify(aspects, width, 200, 10, 140);
    assert.equal(widths.length, n);
    for (const w of widths) assert.ok(w <= width && w >= 140, `${w} in ${width}`);
  }
});

test('sample book: captions wrap, break a long word and end with an ellipsis', () => {
  const measure = (t) => t.length * 10;
  assert.deepEqual(wrap('A table laid', 200, measure), ['A table laid']);
  const long = wrap('Donaudampfschifffahrtsgesellschaftskapitän im Hafen am Morgen', 150, measure);
  assert.equal(long.length, 2);
  for (const line of long) assert.ok(measure(line) <= 150, line);
  assert.ok(long[1].endsWith('…'));
  assert.deepEqual(wrap('', 100, measure), []);
});

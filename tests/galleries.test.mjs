import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { pictures } from '../plugins/valyrian-design/skills/design-pieces/assets/contact-sheet/gallery.js';
import { perStrip } from '../plugins/valyrian-design/skills/design-pieces/assets/contact-sheet/contact-sheet.js';
import { justify } from '../plugins/valyrian-design/skills/design-pieces/assets/light-table/light-table.js';
import { wrap } from '../plugins/valyrian-design/skills/design-pieces/assets/sample-book/sample-book.js';
import { dividers, matches } from '../plugins/valyrian-design/skills/design-pieces/assets/slide-drawer/slide-drawer.js';
import { turnOf } from '../plugins/valyrian-design/skills/design-pieces/assets/turning-slats/turning-slats.js';

const ASSETS = new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const GALLERIES = ['contact-sheet', 'light-table', 'sample-book', 'slide-drawer', 'turning-slats'];

test('galleries share one full view, byte for byte', () => {
  const [first, ...rest] = GALLERIES.map((g) => readFileSync(new URL(`${g}/gallery.js`, ASSETS), 'utf8'));
  for (const copy of rest) assert.equal(copy, first);
});

test('galleries list every file they need and stay light', () => {
  for (const g of GALLERIES) {
    const dir = new URL(`${g}/`, ASSETS), piece = JSON.parse(readFileSync(new URL('piece.json', dir), 'utf8'));
    for (const f of piece.files) assert.ok(statSync(new URL(f, dir)).size > 0, `${g}: ${f}`);
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) assert.ok(piece.files.includes(f), `${g}: ${f} is not listed`);
    assert.ok(readdirSync(dir).reduce((n, f) => n + statSync(new URL(f, dir)).size, 0) < 500_000, `${g} is over 500 KB`);
    // the sample pictures are shared, for the demos only: an installed piece carries none
    assert.ok(!readdirSync(dir).some((f) => /^sample-.*\.webp$/.test(f)), `${g} carries sample pictures`);
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.js'))) assert.ok(!readFileSync(new URL(f, dir), 'utf8').includes('_shared/'), `${g}/${f} must not need the shared folder`);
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

test('light table: rows fit the glass, and no row holds a lone picture', () => {
  for (const n of [1, 2, 3, 4, 7, 8, 9, 13, 40]) for (const width of [260, 500, 700, 900, 1200]) for (const shapes of [[1.5, 0.8, 1, 1.33], [1.5, 1.33, 0.8, 0.8, 1.6], [3.2, 0.67]]) {
    const aspects = Array.from({ length: n }, (_, i) => shapes[i % shapes.length]);
    const rows = justify(aspects, width, 200, 10, 140);
    assert.equal(rows.flat().length, n);
    for (const row of rows) assert.ok(row.reduce((t, w) => t + w, 10 * (row.length - 1)) <= width, `${row} in ${width}`);
    if (n > 1 && width >= 700) for (const row of rows) assert.ok(row.length > 1, `${n} in ${width}: ${JSON.stringify(rows.map((r) => r.length))}`);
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

test('slide drawer: dividers from groups, or in tens, and a search that wants every word', () => {
  const items = pictures([{ src: 'a', caption: 'The hall', group: 'Rooms' }, { src: 'b', caption: 'A table laid', group: 'Kitchen' }, { src: 'c', caption: 'The back room', group: 'Rooms' }]);
  assert.deepEqual(dividers(items), [{ name: 'Rooms', at: 0 }, { name: 'Kitchen', at: 1 }]);
  const forty = pictures(Array.from({ length: 40 }, (_, i) => `${i}.webp`));
  assert.deepEqual(dividers(forty).map((d) => d.name), ['1–10', '11–20', '21–30', '31–40']);
  assert.deepEqual(dividers(forty.slice(0, 8)), []);
  assert.deepEqual(matches(items, 'ROOM'), [0, 2]);
  assert.deepEqual(matches(items, 'room back'), [2]);
  assert.deepEqual(matches(items, '  '), []);
  assert.deepEqual(matches(forty, '40'), [39]);
});

test('turning slats: all before at 0, all after at 1, and a wave from the left between', () => {
  for (const n of [9, 22]) {
    for (let i = 0; i < n; i++) { assert.equal(turnOf(0, i, n), 0); assert.equal(turnOf(1, i, n), 1); }
    const half = Array.from({ length: n }, (_, i) => turnOf(0.5, i, n));
    assert.deepEqual(half, [...half].sort((a, b) => b - a));
    assert.ok(half.some((t) => t > 0.05 && t < 0.95), 'some slats are mid-turn');
  }
});

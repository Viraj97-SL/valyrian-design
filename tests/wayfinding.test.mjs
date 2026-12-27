import assert from 'node:assert/strict';
import { test } from 'node:test';

const A = '../plugins/valyrian-design/skills/design-pieces/assets';
const { index, search, sentence, mend, fold, budget, distance } = await import(`${A}/proof-search/search.js`);
const { aim, parseDate, formatDate, sortEvents, ticks, place, gathered, closer } = await import(`${A}/time-rule/scale.js`);
const { countWords, minutes, readingLine, fractions, current, rows } = await import(`${A}/stitch-contents/reading.js`);
const { isNarrow, lean } = await import(`${A}/fold-menu/fold-menu.js`);
const { spot, crowded } = await import(`${A}/relief-map/relief-map.js`);

const PAGES = [
  { title: 'Opening hours', section: 'Visit' }, { title: 'Family history', section: 'Learn' }, { title: 'Café', section: 'Visit' },
  { title: 'Reserve a title', section: 'Borrow' }, { title: 'විවෘත වේලාවන්', section: 'Visit' }, { title: 'Straße und Weg', section: 'Visit' },
];
const DATA = index(PAGES);
const titles = (q) => search(DATA, q).hits.map((h) => h.page.title);

test('search: one or two slips are forgiven and marked', () => {
  const r = search(DATA, 'opnening hors');
  assert.equal(r.hits[0].page.title, 'Opening hours');
  assert.equal(r.slips, 2);
  assert.equal(r.meant, 'opening hours');
  assert.deepEqual(r.fixes.map((f) => f.marks.map((m) => m.kind)), [['extra'], ['missing']]);
  assert.equal(titles('hsitory')[0], 'Family history');
});
test('search: three or more slips find nothing', () => {
  for (const q of ['opnenign horz', 'xqzv', 'adres reserev libary']) assert.deepEqual(titles(q), [], q);
  assert.match(sentence('xqzv', search(DATA, 'xqzv')), /^Nothing close/);
});
test('search: accents, other scripts and ß', () => {
  assert.equal(titles('cafe')[0], 'Café');
  assert.equal(titles('CAFÉ')[0], 'Café');
  assert.equal(titles('විවෘත')[0], 'විවෘත වේලාවන්');
  assert.equal(titles('strasse')[0], 'Straße und Weg');
  assert.equal(fold('Éàü'), 'eau');
  assert.equal(fold('කි'), 'කි', 'a vowel sign is not an accent');
});
test('search: empty, punctuation only and short words', () => {
  for (const q of ['', '   ', '?!']) assert.deepEqual(titles(q), []);
  assert.equal(budget(2), 0); assert.equal(budget(3), 1); assert.equal(budget(6), 2);
  assert.equal(distance('ab', 'ac', 0), null);
});
test('mend: every kind of slip, and marks that rebuild the word', () => {
  const apply = (typed, marks) => {
    const c = [...typed];
    for (const m of [...marks].reverse()) {
      if (m.kind === 'extra') c.splice(m.at, 1);
      else if (m.kind === 'missing') c.splice(m.at, 0, m.ch);
      else if (m.kind === 'wrong') c[m.at] = m.ch;
      else [c[m.at], c[m.at + 1]] = [c[m.at + 1], c[m.at]];
    }
    return c.join('');
  };
  for (const [a, b] of [['opnening', 'opening'], ['hors', 'hours'], ['recieve', 'receive'], ['libary', 'library'], ['bok', 'book'], ['histpry', 'history'], ['tset', 'test']]) assert.equal(apply(a, mend(a, b)), b, a);
  assert.deepEqual(mend('same', 'same'), []);
});
test('search: a thousand pages answer quickly', () => {
  const words = ['river', 'harbour', 'garden', 'market', 'library', 'window', 'ferry', 'lantern', 'orchard', 'station'];
  const many = index(Array.from({ length: 1000 }, (_, i) => ({ title: `${words[i % 10]} ${words[(i * 7) % 10]} ${i}`, text: `page number ${i} about the ${words[(i * 3) % 10]}` })));
  const start = performance.now();
  for (const q of ['harbuor', 'libary garden', 'orchrd', 'page']) assert.ok(search(many, q).hits.length, q);
  assert.ok((performance.now() - start) / 4 < 100, 'under 100ms a query even on a slow runner');
});

test('dates: years, months, days, and nonsense refused', () => {
  assert.equal(formatDate(parseDate('1953')), '1953');
  assert.equal(formatDate(parseDate('1953-02')), 'February 1953');
  assert.equal(formatDate(parseDate('1953-02-01')), '1 February 1953');
  for (const bad of ['1953-02-30', '1953-13', 'soon', '']) assert.equal(parseDate(bad), null, bad);
  assert.equal(parseDate('0099').y, 99, 'two-digit years are not moved into the 1900s');
  assert.deepEqual(sortEvents([{ date: '1990' }, { date: 'x' }, { date: '1801-05' }]).map((e) => e.date), ['1801-05', '1990']);
});
test('ticks: labels keep their distance at every zoom', () => {
  for (const [from, to] of [[1800, 2000], [1940, 1945], [1942, 1943], [1942, 1942.05], [-0 + 1, 3000]]) {
    const big = ticks(from, to, 1200).filter((t) => t.major);
    assert.ok(big.length >= 1, `${from} to ${to}`);
    for (let i = 1; i < big.length; i++) assert.ok((big[i].t - big[i - 1].t) / (to - from) * 1200 > 60, `${from} to ${to}`);
  }
});
test('placement: pins stay true, tags never overlap, nothing is lost', () => {
  const lanes = [{ side: -1, level: 1 }, { side: 1, level: 0 }, { side: -1, level: 0 }, { side: 1, level: 1 }];
  const events = sortEvents(Array.from({ length: 80 }, (_, i) => ({ date: String(1800 + ((i * 37) % 200)), title: `e${i}` })));
  for (const length of [260, 700, 1300]) {
    const groups = place(events, { from: 1800, to: 2000, length, size: 208, lanes, gap: 14, pad: 30 });
    assert.equal(groups.reduce((n, g) => n + g.events.length, 0), 80);
    for (const g of groups) assert.ok(Math.abs(g.pos - (g.events[0].when.t - 1800) / 200 * length) < 1e-6);
    lanes.forEach((_, k) => { const l = groups.filter((g) => g.lane === k); for (let i = 1; i < l.length; i++) assert.ok(l[i].at >= l[i - 1].at + 208); });
  }
});
test('gathered tags say what they hold and part on zoom', () => {
  const e = sortEvents([{ date: '1942-01-14' }, { date: '1942-04' }]);
  assert.equal(gathered(e), '2 events, 1942');
  const v = closer(e);
  assert.ok(v.from < e[0].when.t && v.to > e[1].when.t);
  assert.equal(closer(sortEvents([{ date: '1942' }, { date: '1942' }])), null);
});

test('reading: words, minutes and progress', () => {
  assert.equal(countWords('A wet dough, don’t bully it.'), 6);
  assert.equal(countWords(''), 0);
  assert.equal(minutes(0), 0); assert.equal(minutes(10), 1); assert.equal(minutes(2200), 10);
  assert.deepEqual(fractions([100, 300], 700, 200), [0.5, 0]);
  assert.deepEqual(fractions([100, 300], 700, 900), [1, 1]);
  assert.equal(current([1, 0.2, 0]), 1); assert.equal(current([0, 0]), 0);
  assert.equal(readingLine(1000, 800, 1800), 1800, 'at the foot of the page the line reaches the end');
  assert.equal(readingLine(0, 800, 9000), 200);
});
test('reading: rows are in proportion, with a floor', () => {
  const r = rows([100, 300, 1], 600, 48);
  assert.ok(Math.abs(r.reduce((a, b) => a + b, 0) - 600) < 1e-6);
  assert.equal(r[2], 48);
  assert.ok(Math.abs(r[1] / r[0] - 3) < 1e-9);
  assert.deepEqual(rows([0, 0], 100, 48), [48, 48]);
});

test('menu and map helpers', () => {
  assert.ok(isNarrow(390, 5)); assert.ok(!isNarrow(1440, 7)); assert.ok(isNarrow(1024, 7));
  assert.ok(lean(0, 270) < 0 && lean(1, 270) > 0); assert.equal(lean(0, 0), 0);
  assert.deepEqual(spot({ x: 0.5, y: 2 }), { left: '50%', top: '100%' });
  assert.deepEqual(crowded([[0, 0, 50, 20], [10, 5, 50, 20], [200, 0, 50, 20]], [[0, 0, 1, 1], [500, 0, 1, 1], [900, 0, 1, 1]]), [false, true, false]);
});

test('zooming in never lands on an empty stretch', () => {
  const events = sortEvents([{ date: '1804', title: 'a' }, { date: '1942', title: 'b' }]);
  for (let half = 100, mid = 1898; half > 0.1; half /= 2) {
    mid = aim(events, mid, half / 2);
    assert.ok(events.some((e) => Math.abs(e.when.t - mid) <= half / 2), `nothing in view at ${half / 2}`);
  }
  assert.equal(aim([], 1900, 5), 1900);
});

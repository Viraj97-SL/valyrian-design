// The logic behind the seven "endings" pieces: footers, lost pages, the empty order rail and the maintenance page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { closest, distance, words } from '../plugins/valyrian-design/skills/design-pieces/assets/lost-signpost/match.js';
import { back, inWords, moment } from '../plugins/valyrian-design/skills/design-pieces/assets/wet-paint/countdown.js';
import { estimate } from '../plugins/valyrian-design/skills/design-pieces/assets/tide-footer/tide.js';
import { status } from '../plugins/valyrian-design/skills/design-pieces/assets/hours-footer/hours.js';
import { clock, spansOn, structured, week } from '../plugins/valyrian-design/skills/design-pieces/assets/hours-footer/week.js';
import { total } from '../plugins/valyrian-design/skills/design-pieces/assets/order-rail/total.js';
import { ratio, textOn } from '../plugins/valyrian-design/skills/design-pieces/assets/ink-colophon/contrast.js';

const DIR = new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const read = (p) => readFileSync(new URL(p, DIR), 'utf8');
const at = (iso) => new Date(iso);

test('files shared by copying are the same in every endings piece', () => {
  const same = (name, ids) => assert.equal(new Set(ids.map((id) => read(`${id}/${name}`))).size, 1, name);
  same('nd.js', ['lost-signpost', 'returned-letter', 'wet-paint', 'tide-footer', 'hours-footer', 'order-rail', 'ink-colophon']);
  same('match.js', ['lost-signpost', 'returned-letter']);
  same('hours.js', ['door-sign', 'hours-footer']);
});

const pages = [{ title: 'Prices', path: '/prices', words: ['pricing'] }, { title: 'Autumn menu', path: '/menus/autumn' }, { title: 'Contact', path: '/contact' }, { title: 'Café', path: '/cafe' }];
const first = (path) => closest(path, pages)[0]?.title;

test('a typing mistake still finds the page', () => {
  assert.equal(first('/pricng'), 'Prices');
  assert.equal(first('/PRICES.html?ref=1#top'), 'Prices');
  assert.equal(first('/contcat'), 'Contact');
  assert.equal(first('/autum-menu'), 'Autumn menu');
  assert.equal(first('/menu/autumn'), 'Autumn menu');
  assert.equal(first('/caf%C3%A9'), 'Café');
  assert.equal(distance('contact', 'contcat'), 1, 'two swapped letters are one slip');
});
test('when nothing is close, nothing is offered', () => {
  for (const path of ['/', '', '/wp-login', '/zzzz', '/%', '/a']) assert.deepEqual(closest(path, pages), [], path);
  assert.deepEqual(closest('/prices', []), []);
  assert.deepEqual(closest('/prices', undefined), []);
});
test('hostile and very long addresses are only words', () => {
  assert.ok(words('/<img src=x onerror=alert(1)>').every((w) => /^[\p{L}\p{N}]+$/u.test(w)));
  assert.ok(words(`/${'a-'.repeat(5000)}`).length <= 12);
});
test('the typed address is never written into a page as HTML', () => {
  for (const f of ['lost-signpost/lost-signpost.js', 'returned-letter/returned-letter.js']) assert.doesNotMatch(read(f), /innerHTML|insertAdjacentHTML|document\.write/, f);
});

const london = { until: '2027-01-04T15:00', timeZone: 'Europe/London' };
test('wet paint: the time is read in the named zone, summer and winter', () => {
  assert.equal(moment('2027-01-04T15:00', 'Europe/London').toISOString(), '2027-01-04T15:00:00.000Z');
  assert.equal(moment('2027-07-05T15:00', 'Europe/London').toISOString(), '2027-07-05T14:00:00.000Z');
  assert.equal(moment('2027-01-04T15:00', 'Asia/Colombo').toISOString(), '2027-01-04T09:30:00.000Z');
  assert.equal(moment('2027-01-04T15:00+02:00', 'Europe/London').toISOString(), '2027-01-04T13:00:00.000Z');
  assert.throws(() => moment('three o clock'), RangeError);
});
test('wet paint: counts down, then admits it is late', () => {
  assert.equal(inWords(back(london, at('2027-01-04T14:20:00Z'))), 'in 40 minutes');
  assert.equal(inWords(back(london, at('2027-01-04T14:59:30Z'))), 'in 1 minute');
  assert.equal(inWords(back(london, at('2027-01-04T12:30:00Z'))), 'in 2 hours and 30 minutes');
  assert.equal(inWords(back(london, at('2027-01-02T13:00:00Z'))), 'in 2 days and 2 hours');
  assert.equal(back(london, at('2027-01-04T15:00:00Z')).passed, true);
});
test('wet paint: the page is complete without its script, and says the same moment', () => {
  const page = read('wet-paint/index.html');
  for (const words_ of ['<h1>Wet paint</h1>', 'datetime="2027-01-04T15:00+00:00"', 'London time', 'href="tel:', 'href="mailto:', '503', 'Retry-After']) assert.ok(page.includes(words_), words_);
});

const turns = [{ at: '2027-01-04T03:12Z', height: .9 }, { at: '2027-01-04T09:28Z', height: 4.6 }, { at: '2027-01-04T15:40Z', height: 1.1 }, { at: '2027-01-04T21:55Z', height: 4.4 }];
test('tide: at the turns, half way, and an hour after low water', () => {
  assert.equal(estimate(turns, at('2027-01-04T09:28Z')).height, 4.6);
  const half = estimate(turns.slice(2), at('2027-01-04T18:47:30Z'));
  assert.ok(Math.abs(half.height - 2.75) < 1e-9);
  const sample = estimate(turns, at('2027-01-04T16:40Z'));
  assert.equal(sample.height.toFixed(1), '1.3');
  assert.equal(sample.rising, true);
  assert.equal(estimate(turns, at('2027-01-04T12:00Z')).rising, false);
});
test('tide: never guesses outside the turns it was given', () => {
  assert.equal(estimate(turns, at('2027-01-04T03:00Z')), null);
  assert.equal(estimate(turns, at('2027-01-05T03:00Z')), null);
  assert.equal(estimate([], at('2027-01-04T12:00Z')), null);
  assert.equal(estimate([turns[0]], at('2027-01-04T03:12Z')), null);
  assert.ok(estimate([...turns].reverse(), at('2027-01-04T16:40Z')), 'order does not matter');
});

const shop = { timeZone: 'Europe/London', hours: { tue: [['08:00', '12:00'], ['13:00', '17:00']], fri: [['17:00', '01:00']] }, holidays: ['2027-01-05', { date: '2027-01-12', hours: [['10:00', '11:00']] }] };
test('hours: two openings, past midnight, holidays', () => {
  assert.deepEqual(spansOn(shop, Date.UTC(2027, 0, 19)).spans, [[480, 720], [780, 1020]]);
  assert.deepEqual(spansOn(shop, Date.UTC(2027, 0, 8)).spans, [[1020, 1500]]);
  assert.deepEqual(spansOn(shop, Date.UTC(2027, 0, 5)), { holiday: true, spans: [] });
  assert.deepEqual(spansOn(shop, Date.UTC(2027, 0, 12)).spans, [[600, 660]]);
});
test('hours: after midnight the thread stays on the night it belongs to', () => {
  const night = week(shop, at('2027-01-09T00:30Z'));
  assert.equal(night.rows.find((r) => r.today).key, 'fri');
  assert.equal(night.minute, 1470);
  assert.equal(clock(night.minute), '00:30');
  assert.ok(night.to >= 1500);
  assert.equal(status(shop, at('2027-01-09T00:30Z')).open, true);
  assert.equal(week(shop, at('2027-01-09T01:30Z')).rows.find((r) => r.today).key, 'sat');
});
test('hours: the shop clock decides, across a clock change, wherever the visitor is', () => {
  // 07:30 UTC is 08:30 in London in summer: open, although the same UTC time in winter is not.
  assert.equal(status(shop, at('2027-07-06T07:30Z')).open, true);
  assert.equal(status(shop, at('2027-01-19T07:30Z')).open, false);
  assert.equal(week(shop, at('2027-07-06T07:30Z')).minute, 510);
  assert.equal(week({ ...shop, timeZone: 'Pacific/Auckland' }, at('2027-01-04T23:00Z')).rows.find((r) => r.today).key, 'tue');
});
test('hours: structured data says the same as the page', () => {
  const d = structured({ name: 'x', rules: shop });
  assert.equal(d.openingHoursSpecification.length, 3);
  assert.deepEqual(d.specialOpeningHoursSpecification.map((s) => [s.validFrom, s.opens, s.closes]), [['2027-01-05', '00:00', '00:00'], ['2027-01-12', '10:00', '11:00']]);
});

test('order rail adds up in whole pence', () => {
  assert.equal(total([{ qty: 1, price: .1 }, { qty: 1, price: .2 }]), .3);
  assert.equal(total([{ qty: 2, price: 3.4 }, { qty: 1, price: 7.5 }]), 14.3);
  assert.equal(total([]), 0);
});

test('colophon: contrast, and black or white always reaches 4.5', () => {
  assert.equal(ratio('#000', '#fff'), 21);
  assert.equal(textOn('#22345c').name, 'white');
  assert.equal(textOn('#e9d9c3').name, 'black');
  for (let v = 0; v < 256; v++) { const h = `#${v.toString(16).padStart(2, '0').repeat(3)}`; assert.ok(textOn(h).ratio >= 4.5, h); }
  assert.throws(() => textOn('red'), RangeError);
});

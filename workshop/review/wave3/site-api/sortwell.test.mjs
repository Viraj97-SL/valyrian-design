// node --test workshop/review/wave3/site-api/sortwell.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../../../plugins/valyrian-design/skills/design-templates/assets/sites/developer-api/sortwell.js';

const S = globalThis.Sortwell;

const SAMPLE = 'flat 2 , 14 harbour  rd\nbrindlemore  qx7 4tb (blue door!)';

test('cleans the sample address and keeps the note apart', () => {
  const { http, body } = S.clean(SAMPLE);
  assert.equal(http, 200);
  assert.deepEqual(body.address, { line1: 'Flat 2, 14 Harbour Road', town: 'Brindlemoor', postcode: 'QX7 4TB' });
  assert.equal(body.route, 7);
  assert.equal(body.courier_note, 'blue door!');
  assert.deepEqual(body.fixed, ['abbreviation', 'town spelling', 'postcode format', 'note moved']);
});

test('the digit after QX is always the route', () => {
  for (const e of S.DIRECTORY) {
    const line = [e.name, e.number, e.street, e.town, e.postcode].filter(Boolean).join(' ');
    const { body } = S.clean(line);
    assert.equal(body.status, 'clean', line);
    assert.equal(body.route, Number(e.postcode[2]), line);
  }
});

test('holds what it cannot be sure of, with no route', () => {
  for (const [input, reason] of [
    ['9 nowhere lane, marlstead qx3 8kd', 'house_number_not_found'],
    ['5 nowhere street, marlstead qx3 8kd', 'street_not_found'],
    ['14 harbour road, brindlemoor qx7 9zz', 'postcode_not_found'],
    ['14 harbour road, somewhere else entirely qx7 4tb', 'unrecognised_words'],
  ]) {
    const { http, body } = S.clean(input);
    assert.equal(http, 200, input);
    assert.equal(body.status, 'held', input);
    assert.equal(body.reason, reason, input);
    assert.equal('route' in body, false);
  }
});

test('rejects malformed input', () => {
  for (const [input, code] of [
    ['', 'empty_address'], ['   ', 'empty_address'], [undefined, 'empty_address'], ['x'.repeat(201), 'address_too_long'],
    ['<script>14 harbour road qx7 4tb', 'bad_characters'], ['14 harbour road', 'no_postcode'],
    ['qx7 4tb and qx3 8kd', 'two_postcodes'],
  ]) {
    const r = S.clean(input);
    assert.equal(r.http, 400, String(input));
    assert.equal(r.body.error, code, String(input));
  }
});

test('words that are object property names do not break abbreviation handling', () => {
  assert.equal(S.clean('constructor __proto__ toString qx7 4tb').body.status, 'held');
});

test('rate limiter: five in ten seconds, then 429 until the window moves', () => {
  const take = S.limiter(5, 10000);
  for (let i = 0; i < 5; i++) assert.equal(take(i * 100).ok, true);
  assert.deepEqual(take(600), { ok: false, remaining: 0, retryAfter: 10 });
  assert.equal(take(9999).ok, false);
  assert.equal(take(10000).ok, true);
});

test('prices: free thousand, two bands, lines add up', () => {
  assert.equal(S.price(0).total, 0);
  assert.equal(S.price(1000).total, 0);
  assert.equal(S.price(2000).total, 60);
  assert.equal(S.price(100000).total, 5940);
  assert.equal(S.price(1000000).total, 5940 + 36000);
  for (const n of [1, 999, 1001, 54321, 100001, 5000000]) {
    const p = S.price(n);
    assert.equal(p.lines.reduce((a, l) => a + l.cost, 0), p.total);
    assert.equal(p.lines.reduce((a, l) => a + l.count, 0), n);
  }
});

test('latency percentiles match the sample buckets', () => {
  assert.equal(S.LATENCY.counts.reduce((a, b) => a + b, 0), 1000);
  assert.deepEqual([50, 95, 99].map((p) => S.percentile(S.LATENCY, p)), [53, 140, 208]);
});

test('status figures are consistent', () => {
  const days = S.history('2026-12-27');
  assert.equal(days.length, 90);
  assert.equal(days.at(-1).date, '2026-12-27');
  assert.equal(days.filter((d) => d.note).length, 2);
  const b = S.budget(days, 99.9);
  assert.equal(b.bad, 88 * 40 + 4100 + 2500);
  assert.equal(b.allowed, 18000);
  assert.equal(b.success.toFixed(2), '99.94');
  assert.equal(Math.round(b.used), 56);
});

test('snippets quote the address safely', () => {
  const nasty = `14 O'Brien "Road"\nqx7 4tb`;
  assert.match(S.snippet('curl', nasty), /O'\\''Brien/);
  for (const lang of ['javascript', 'python']) assert.ok(S.snippet(lang, nasty).includes(JSON.stringify(nasty)), lang);
});

test('swapped letters count once, so the spelling example on the page is cleaned', () => {
  assert.equal(S.distance('raod', 'road'), 1);
  const { body } = S.clean('14 harbor raod, brindlmoor qx7 4tb');
  assert.equal(body.status, 'clean');
  assert.deepEqual(body.fixed, ['street spelling', 'town spelling', 'postcode format']);
});

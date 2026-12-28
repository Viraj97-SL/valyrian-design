// node --test examples/cinema/circuit-city/estimate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../examples/cinema/circuit-city/estimate.js';
const { estimate, invalid, FIELDS } = globalThis.Estimate;
const base = { perDay: 1000, days: 30, retry: 0, inTokens: 2000, outTokens: 500, cached: 0, priceIn: 1, priceCached: 0.1, priceOut: 5 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a month, worked by hand', () => {
  const r = estimate(base);
  near(r.calls, 30000); near(r.input, 6e7); near(r.output, 1.5e7);
  near(r.costFresh, 60); near(r.costOutput, 75); near(r.month, 135); near(r.year, 1620); near(r.each, 0.0045);
});
test('cached input moves from the full price to the cached price', () => {
  const r = estimate({ ...base, cached: 50 });
  near(r.fresh, 3e7); near(r.cached, 3e7); near(r.costFresh, 30); near(r.costCached, 3); near(r.month, 108);
});
test('retries add calls, and the cost of each request asked for goes up', () => {
  const r = estimate({ ...base, retry: 10 });
  near(r.calls, 33000); near(r.month, 148.5); near(r.each, 148.5 / 30000);
});
test('the parts always add up to the whole', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    const v = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.min + rand() * (f.max - f.min)]));
    const r = estimate(v);
    assert.ok(Number.isFinite(r.month) && r.month >= 0);
    assert.ok(Math.abs(r.costFresh + r.costCached + r.costOutput - r.month) <= r.month * 1e-12);
    assert.ok(Math.abs(r.fresh + r.cached - r.input) <= r.input * 1e-12);
  }
});
test('nothing asked for costs nothing', () => near(estimate({ ...base, perDay: 0 }).each, 0));
test('empty, negative and absurd values are named, not calculated', () => {
  assert.deepEqual(invalid({ ...base, perDay: NaN, cached: 101, priceOut: -1 }), ['perDay', 'cached', 'priceOut']);
  assert.throws(() => estimate({ ...base, days: 0 }), /days/);
  assert.throws(() => estimate({ ...base, inTokens: '2000' }), /inTokens/);
});

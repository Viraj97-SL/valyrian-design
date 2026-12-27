import assert from 'node:assert/strict';
import { test } from 'node:test';
import { money, price, readRules, weigh } from '../../../../../plugins/valyrian-design/skills/design-pieces/assets/price-scale/price.js';

const flat = { base: '12.00', included: 10000, per: 1000, tiers: [{ price: '0.80' }] };
const tiers = { base: '10', included: 1000, per: 1000, tiers: [{ upTo: 10000, price: '2.00' }, { upTo: 50000, price: '1.00' }, { price: '0.50' }] };
const adds = (b) => assert.equal(b.lines.reduce((s, l) => s + l.amount, 0), b.total, 'the receipt must add up');

test('the sample bill', () => { const b = price(flat, 40000); assert.equal(b.total, 3600); adds(b); });
test('nothing over the allowance costs only the base', () => {
  for (const u of [0, 1, 9999, 10000]) assert.equal(price(flat, u).total, 1200, String(u));
  assert.equal(price(flat, 10000).lines.length, 1);
});
test('graduated: each band at its own price, at the edges', () => {
  assert.equal(price(tiers, 1001).total, 1000, '0.2p rounds to nothing');
  assert.equal(price(tiers, 10000).total, 1000 + 1800);
  assert.equal(price(tiers, 10001).total, 1000 + 1800 + 0);
  assert.equal(price(tiers, 50000).total, 1000 + 1800 + 4000);
  const b = price(tiers, 60000); assert.equal(b.total, 1000 + 1800 + 4000 + 500); assert.equal(b.lines.length, 4); adds(b);
});
test('volume: one price for every chargeable unit', () => {
  const v = { ...tiers, mode: 'volume' };
  assert.equal(price(v, 10000).total, 1000 + 1800);
  assert.equal(price(v, 10001).total, 1000 + 900);
  assert.equal(price(v, 60000).total, 1000 + 2950);
});
test('started blocks are charged in full', () => {
  const s = { ...flat, blocks: 'started' };
  assert.equal(price(s, 10001).total, 1280);
  assert.equal(price(s, 11000).total, 1280);
  assert.equal(price(s, 11001).total, 1360);
});
test('no float drift: amounts that binary fractions get wrong', () => {
  assert.equal(price({ per: 1, tiers: [{ price: '0.1' }] }, 3).total, 30);
  assert.equal(price({ per: 1, tiers: [{ price: '1.005' }] }, 1).total, 101, 'half a penny rounds up');
  assert.equal(price({ per: 1, tiers: [{ price: '0.000001' }] }, 123456789).total, 12346);
  assert.equal(price({ per: 3, tiers: [{ price: '1' }] }, 2).total, 67);
});
test('a minimum charge is its own line', () => {
  const b = price({ per: 1, minimum: '5', tiers: [{ price: '0.01' }] }, 100);
  assert.equal(b.total, 500); assert.equal(b.lines.at(-1).kind, 'minimum'); adds(b);
});
test('many random amounts: adds up and never falls as usage grows (graduated)', () => {
  let last = 0;
  for (let u = 0; u < 200000; u += 997) { const b = price(tiers, u); adds(b); assert.ok(b.total >= last, String(u)); last = b.total; }
});
test('currencies keep their own decimals', () => {
  assert.equal(price({ currency: 'JPY', base: '500', tiers: [{ price: '1.5' }] }, 3).total, 505);
  assert.equal(money(505, 'JPY', 'en-GB'), 'JP¥505');
  assert.equal(price({ currency: 'KWD', base: '1', tiers: [{ price: '0.0005' }] }, 1).total, 1001);
  assert.equal(money(3600), '£36.00'); assert.equal(money(5), '£0.05'); assert.equal(money(0), '£0.00');
});
test('bad rules are refused, not guessed', () => {
  for (const bad of [{}, { tiers: [] }, { tiers: [{ price: 0.8 + 0.0000001 }] }, { tiers: [{ price: '-1' }] }, { tiers: [{ upTo: 5, price: '1' }] },
    { tiers: [{ upTo: 9, price: '1' }, { upTo: 5, price: '1' }, { price: '1' }] }, { per: 0, tiers: [{ price: '1' }] }, { mode: 'x', tiers: [{ price: '1' }] }])
    assert.throws(() => readRules(bad), RangeError, JSON.stringify(bad));
  for (const u of [-1, 1.5, NaN, Infinity, '5']) assert.throws(() => price(flat, u), RangeError, String(u));
});
test('weights: largest first, remainder reported', () => {
  assert.deepEqual(weigh(43500, [1000, 10000]), { counts: [[10000, 4], [1000, 3]], left: 500 });
});

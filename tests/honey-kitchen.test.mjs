import test from 'node:test';
import assert from 'node:assert/strict';
import '../examples/cinema/honey/kitchen.js';
const K = globalThis.Kitchen;

test('every pair of answers names a honey', () => {
  for (const s of ['light', 'middle', 'deep']) for (const u of ['bread', 'tea', 'cook']) assert.ok(K.recommend(s, u)?.name);
});
test('every honey can be reached', () => {
  const seen = new Set();
  for (const s of ['light', 'middle', 'deep']) for (const u of ['bread', 'tea', 'cook']) seen.add(K.recommend(s, u).id);
  assert.equal(seen.size, K.HONEYS.length);
});
test('totals multiply and jars stay between 1 and 12', () => {
  const h = K.HONEYS[0];
  assert.equal(K.money(K.total(h, 0, 3)), '£16.50');
  assert.equal(K.total(h, 0, 0), h.price[0]);
  assert.equal(K.total(h, 0, 99), h.price[0] * 12);
  assert.equal(K.total(h, 0, 'x'), h.price[0]);
});
test('a bigger jar never costs more per gram', () => {
  for (const h of K.HONEYS) {
    const per = h.price.map((p, i) => p / parseInt(K.SIZES[i], 10));
    assert.ok(per[0] > per[1] && per[1] > per[2], h.name);
  }
});
test('sugar to honey: three quarters, a quarter of that out of the liquid', () => {
  assert.deepEqual(K.convert(16), { sugar: 16, honey: 12, less: 3, soda: .1875 });
  assert.equal(K.convert(-4).sugar, 1);
  assert.equal(K.convert(500).sugar, 32);
});
test('spoons are written in quarters', () => {
  assert.equal(K.spoons(.75), '¾');
  assert.equal(K.spoons(12), '12');
  assert.equal(K.spoons(2.26), '2¼');
  assert.equal(K.spoons(0), '0');
});

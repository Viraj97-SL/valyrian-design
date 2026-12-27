// Run from this folder: node --test pattern.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './pattern.js';

const P = globalThis.Pattern;

const M = { bust: 92, waist: 74, hips: 100 };

test('both ends of every range are accepted, in both units', () => {
  for (const unit of ['cm', 'in']) for (const key of Object.keys(P.LIMITS)) {
    const [lo, hi] = P.range(key, unit);
    assert.ok(P.read(key, String(lo), unit).cm >= P.LIMITS[key][0]);
    assert.ok(P.read(key, String(hi), unit).cm <= P.LIMITS[key][1]);
    assert.ok(P.read(key, String(lo - 0.1), unit).error);
    assert.ok(P.read(key, String(hi + 0.1), unit).error);
  }
});

test('bad input gets a message that names the field and the range', () => {
  for (const bad of ['', '  ', 'abc', '9e1', '-80', '80cm', 'Infinity', '8 0']) {
    assert.equal(P.read('waist', bad, 'cm').error, 'Waist: enter a number from 55 to 150 cm.', bad);
  }
});

test('a decimal comma is read, and inches convert', () => {
  assert.equal(P.read('bust', '92,5', 'cm').cm, 92.5);
  assert.equal(P.read('bust', '36', 'in').cm, 36 * 2.54);
  assert.equal(P.show(36 * 2.54, 'in'), '36');
});

test('every combination gives a sensible quote', () => {
  const corners = [];
  for (const b of P.LIMITS.bust) for (const w of P.LIMITS.waist) for (const h of P.LIMITS.hips) corners.push({ bust: b, waist: w, hips: h });
  for (const m of corners) for (const length of Object.keys(P.LENGTHS)) for (const lining of Object.keys(P.LININGS)) {
    const q = P.quote(m, length, lining);
    assert.ok(q.silk > 0.8 && q.silk < 9, `${q.silk} m`);
    assert.ok(q.price > 250 && q.price < 900, `£${q.price}`);
    assert.ok([...q.front.points, ...q.back.points].every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
    assert.equal(q.lined === 0, lining === 'none');
  }
});

test('longer dresses and bigger measurements never need less cloth', () => {
  const order = ['knee', 'midi', 'floor', 'train'].map(l => P.quote(M, l, 'none'));
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i].silk > order[i - 1].silk);
    assert.ok(order[i].price > order[i - 1].price);
  }
  for (const key of ['bust', 'waist', 'hips']) {
    assert.ok(P.quote({ ...M, [key]: M[key] + 20 }, 'floor', 'silk').silk >= P.quote(M, 'floor', 'silk').silk);
  }
});

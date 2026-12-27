// node --test workshop/review/wave3/site-homes/logic.test.mjs
// Tests the money, bed-fit and filter functions exactly as the page ships them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../../../plugins/valyrian-design/skills/design-templates/assets/sites/homes-agent/index.html', import.meta.url), 'utf8');
const src = page.split('/*logic-start*/')[1].split('/*logic-end*/')[0];
const L = new Function(src + ';return {monthlyPayment,yearly,fitBed,wholeM2,sqft,perM2,readFilters,writeFilters,filterHomes};')();
const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('monthly payment matches published annuity values', () => {
  near(L.monthlyPayment(100000, 6, 30), 599.55);
  near(L.monthlyPayment(200000, 5, 25), 1169.18);
});
test('a zero rate divides the loan evenly, and no loan costs nothing', () => {
  assert.equal(L.monthlyPayment(12000, 0, 10), 100);
  assert.equal(L.monthlyPayment(0, 5, 25), 0);
});
test('the yearly schedule repays exactly the loan, for every slider extreme', () => {
  for (const loan of [185000, 327000, 365000]) for (const rate of [1, 4.6, 9]) for (const term of [10, 25, 35]) {
    const ys = L.yearly(loan, rate, term), m = L.monthlyPayment(loan, rate, term);
    assert.equal(ys.length, term);
    near(ys.reduce((a, y) => a + y.capital, 0), loan, 0.01);
    near(ys.at(-1).owed, 0, 0.01);
    near(ys.reduce((a, y) => a + y.capital + y.interest, 0), m * term * 12, 0.05);
    assert.ok(ys.some(y => y.capital > y.interest), 'capital overtakes interest in some year');
  }
});
test('bed fit: both sides, one side, or not at all, in either orientation', () => {
  assert.equal(L.fitBed(4.18, 3.9, 160), 'both');
  assert.equal(L.fitBed(2.9, 3.18, 160), 'both');
  assert.equal(L.fitBed(2.9, 3.18, 180), 'both');
  assert.equal(L.fitBed(3.18, 2.9, 180), 'both');
  assert.equal(L.fitBed(2.66, 1.58, 90), 'one');
  assert.equal(L.fitBed(2.66, 1.48, 90), 'no');
  assert.equal(L.fitBed(2.0, 2.4, 180), 'one');
});
test('area figures are rounded once, then converted', () => {
  assert.equal(L.wholeM2(63.58), 64);
  assert.equal(L.sqft(63.58), 689);
  assert.equal(L.perM2(385000, 63.58), 6020);
});
test('filters survive a round trip through the URL and ignore rubbish', () => {
  const f = { beds: '2', max: '400000', out: '1' };
  assert.deepEqual(L.readFilters(L.writeFilters(f)), f);
  assert.equal(L.writeFilters({ beds: '', max: '', out: '' }), '');
  assert.deepEqual(L.readFilters('?beds=9&max=abc&out=yes'), { beds: '', max: '', out: '' });
});
test('filtering', () => {
  const homes = [{ beds: 0, price: 235000, outside: 'Terrace' }, { beds: 2, price: 425000, outside: '' }, { beds: 1, price: 298000, outside: '' }];
  const run = f => L.filterHomes(homes, { beds: '', max: '', out: '', ...f }).length;
  assert.equal(run({}), 3); assert.equal(run({ beds: '0' }), 1); assert.equal(run({ max: '300000' }), 2);
  assert.equal(run({ out: '1' }), 1); assert.equal(run({ beds: '2', max: '400000' }), 0);
});

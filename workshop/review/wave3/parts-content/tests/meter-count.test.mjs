import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, checkSource, drumCount, drums, format, formatDate, rollMs, startUnits, toUnits } from '../../../../../plugins/valyrian-design/skills/design-pieces/assets/meter-count/meter-logic.js';

test('a number needs a named source and a real date', () => {
  for (const s of [undefined, null, {}, { name: 'Log' }, { date: '2026-01-01' }, { name: '  ', date: '2026-01-01' },
    { name: 'Log', date: '30/11/2026' }, { name: 'Log', date: '2026-02-30' }, { name: 'Log', date: '2026-13-01' }]) assert.equal(checkSource(s).ok, false, JSON.stringify(s));
  assert.deepEqual(checkSource({ name: ' Log ', date: '2024-02-29' }), { ok: true, name: 'Log', date: '2024-02-29', url: '' });
});
test('a source link cannot carry script', () => {
  assert.equal(checkSource({ name: 'a', date: '2026-01-01', url: 'javascript:alert(1)' }).url, '');
  assert.equal(checkSource({ name: 'a', date: '2026-01-01', url: '/meters' }).url, '/meters');
});
test('values become exact units of the last decimal place', () => {
  assert.equal(toUnits(0), 0);
  assert.equal(toUnits(1.005, 2), 100); // binary floating point: 1.005 is just under
  assert.equal(toUnits(4.35, 2), 435);
  for (const bad of [-1, NaN, Infinity, '12', null, 1e10]) assert.equal(toUnits(bad), null, String(bad));
});
test('the roll starts from a known value and never from zero by itself', () => {
  assert.equal(startUnits(500, null, undefined), 500);
  assert.equal(startUnits(500, 450, 480), 450);
  assert.equal(startUnits(500, null, 480), 480);
  assert.equal(startUnits(500, -3, NaN), 500);
  assert.equal(startUnits(500, 0), 0, 'zero is allowed only when it really was the last reading');
});
test('between runs from one value to the other and ends exactly', () => {
  assert.equal(between(47930, 48215, 0), 47930);
  assert.equal(between(47930, 48215, 1), 48215);
  assert.equal(between(10, 5, 1), 5);
  for (let t = 0, last = 47930; t <= 1; t += .05) { const v = between(47930, 48215, t); assert.ok(v >= last && v <= 48215); last = v; }
  assert.equal(rollMs(5, 5), 0);
  assert.ok(rollMs(0, 1e9) <= 2800);
});
test('drums carry like a mechanical counter', () => {
  assert.deepEqual(drums(48215, 5), [4, 8, 2, 1, 5]);
  assert.deepEqual(drums(42, 4), [0, 0, 4, 2]);
  assert.deepEqual(drums(14.5, 2), [1, 4.5]);
  assert.deepEqual(drums(19.5, 2), [1.5, 9.5]);
  assert.deepEqual(drums(999.5, 4), [.5, 9.5, 9.5, 9.5]);
  assert.deepEqual(drums(99999.5, 5), [9.5, 9.5, 9.5, 9.5, 9.5]);
});
test('enough drums for either end, and the words are formatted', () => {
  assert.equal(drumCount(5, 7), 5);
  assert.equal(drumCount(999999, 5), 6);
  assert.equal(drumCount(1, 1, 3, 1), 4);
  assert.equal(format(48215), '48,215');
  assert.equal(format(435, 2), '4.35');
  assert.equal(formatDate('2026-11-30'), '30 November 2026');
});

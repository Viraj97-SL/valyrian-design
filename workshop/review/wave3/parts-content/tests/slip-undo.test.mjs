import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countdown, fill, sand, seconds } from '../../../../../plugins/valyrian-design/skills/design-pieces/assets/slip-undo/undo-timer.js';

const clock = (ms = 20000) => { let t = 0; const c = countdown(ms, () => t); return { c, go: x => { t += x; } }; };

test('counts down and ends at zero', () => {
  const { c, go } = clock();
  go(5000); assert.equal(c.remaining(), 15000); assert.equal(c.spent(), .25); assert.equal(c.done, false);
  go(60000); assert.equal(c.remaining(), 0); assert.equal(c.spent(), 1); assert.equal(c.done, true);
});
test('no time passes while anything holds it', () => {
  const { c, go } = clock();
  go(2000); c.hold('pointer'); go(9000); c.hold('focus'); go(9000);
  c.release('pointer'); go(9000); assert.equal(c.remaining(), 18000, 'focus still holds');
  c.release('focus'); go(1000); assert.equal(c.remaining(), 17000); assert.equal(c.held, false);
});
test('holding twice or releasing something unheld changes nothing', () => {
  const { c, go } = clock();
  c.hold('hidden'); c.hold('hidden'); c.release('nothing'); go(500); c.release('hidden'); c.release('hidden');
  assert.equal(c.remaining(), 20000);
});
test('more time adds a whole turn and turns the timer over, as often as asked', () => {
  const { c, go } = clock();
  go(15000); assert.equal(c.extend(), true); assert.equal(c.remaining(), 25000); assert.equal(c.spent(), 0);
  for (let i = 0; i < 10; i++) assert.equal(c.extend(), true);
  assert.equal(c.remaining(), 225000);
});
test('extending while held keeps it held', () => {
  const { c, go } = clock();
  c.hold('focus'); c.extend(); go(99999); assert.equal(c.remaining(), 40000);
});
test('time that has run out cannot be brought back', () => {
  const { c, go } = clock();
  go(20000); assert.equal(c.extend(), false); assert.equal(c.done, true);
});
test('a slip can be kept for ever', () => {
  const { c, go } = clock(Infinity);
  go(1e9); assert.equal(c.done, false); assert.equal(c.spent(), 0); assert.equal(c.extend(), false);
});
test('a silly short time becomes a second', () => assert.equal(clock(1).c.remaining(), 1000));
test('words and pictures', () => {
  assert.equal(seconds(1), 1); assert.equal(seconds(19001), 20);
  assert.equal(fill('{seconds} seconds', 20000), '20 seconds');
  assert.deepEqual(sand(0, 13), { low: 0, high: 1, mix: 0 });
  assert.deepEqual(sand(1, 13), { low: 11, high: 12, mix: 1 });
  assert.equal(sand(.5, 13).low, 6);
});

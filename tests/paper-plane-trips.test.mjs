// node --test examples/cinema/paper-plane/trips.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../examples/cinema/paper-plane/index.html', import.meta.url), 'utf8');
const TRIPS = new Function(`${/<script id="trips">([\s\S]*?)<\/script>/.exec(page)[1]};return TRIPS`)();

test('every place has five mornings with a price and a time', () => {
  TRIPS.PLACES.forEach((_, p) => {
    const list = TRIPS.mornings(p);
    assert.equal(list.length, 5);
    for (const d of list) assert.ok(d.price > 0 && d.minutes > 0 && d.share > 0 && d.share <= 1);
  });
});
test('the tags mark the lowest price and the best direct flight', () => {
  TRIPS.PLACES.forEach((_, p) => {
    const list = TRIPS.mornings(p), low = Math.min(...list.map((d) => d.price));
    assert.ok(list.filter((d) => d.tag === 'Lowest price').every((d) => d.price === low));
    assert.ok(list.filter((d) => d.tag === 'Best direct').every((d) => d.changes === 0));
  });
});
test('hours read as hours and minutes', () => {
  assert.equal(TRIPS.hours(95), '1 h 35 min');
  assert.equal(TRIPS.hours(120), '2 h 00 min');
});
test('lines fit, long words are cut and nothing is lost', () => {
  const width = (t) => t.length * 10;
  const lines = TRIPS.wrap('come and see the sea\n' + 'x'.repeat(30), 100, width);
  assert.ok(lines.every((l) => width(l) <= 100));
  assert.equal(lines.join('').replace(/ /g, ''), 'comeandseethesea' + 'x'.repeat(30));
  assert.deepEqual(TRIPS.wrap('', 100, width), ['']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// visit.js is a classic browser script, so hand it a module object.
const src = fs.readFileSync(new URL('../plugins/valyrian-design/skills/design-templates/assets/sites/small-museum/visit.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', src)(mod);
const V = mod.exports;

const today = '2027-01-01'; // a Friday
const openSlot = date => V.SLOTS.find(s => V.left(date, s) >= V.MAX_PARTY) ?? V.SLOTS.find(s => V.left(date, s) > 0);

test('closed on Monday and Tuesday, open the other five days', () => {
  assert.deepEqual(['2027-01-04', '2027-01-05'].map(V.isOpen), [false, false]);
  assert.deepEqual(['2027-01-02', '2027-01-03', '2027-01-06'].map(V.isOpen), [true, true, true]);
  assert.equal(V.openDates(today).length, 20);
});
test('dates cross the spring clock change without slipping', () => {
  assert.equal(V.addDays('2027-03-27', 1), '2027-03-28');
  assert.equal(V.addDays('2027-03-28', 1), '2027-03-29');
});
test('totals', () => {
  assert.equal(V.total({ adult: 2, concession: 1, child: 3, companion: 1 }), 24);
  assert.equal(V.people({ adult: 2, concession: 1, child: 3, companion: 1 }), 7);
});
test('availability is stable and in range', () => {
  for (const d of V.openDates(today)) for (const s of V.SLOTS) {
    const n = V.left(d, s);
    assert.equal(n, V.left(d, s));
    assert.ok(n >= 0 && n <= V.CAPACITY);
  }
});
test('each thing that stops a booking says why', () => {
  const date = today, slot = openSlot(date), book = (party, extra = {}) => V.problem({ date, slot, party, ...extra }, today);
  assert.match(book({ adult: 1 }, { date: '' }), /Choose a day/);
  assert.match(book({ adult: 1 }, { date: '2027-01-04' }), /closed/);
  assert.match(book({ adult: 1 }, { slot: undefined }), /Choose a time/);
  assert.match(book({}), /at least one/);
  assert.match(book({ adult: 9 }), /Up to 8/);
  assert.match(book({ child: 1 }), /with an adult/);
  assert.match(book({ adult: 1, companion: 2 }), /companion/);
  assert.equal(book({ adult: 1 }), '');
});
test('a full time and a nearly full time', () => {
  const all = V.openDates(today).flatMap(d => V.SLOTS.map(s => [d, s, V.left(d, s)]));
  const full = all.find(x => x[2] === 0), tight = all.find(x => x[2] > 0 && x[2] < V.MAX_PARTY);
  assert.match(V.problem({ date: full[0], slot: full[1], party: { adult: 1 } }, today), /full/);
  assert.match(V.problem({ date: tight[0], slot: tight[1], party: { adult: tight[2] + 1 } }, today), /left/);
});
test('turning wraps both ways', () => {
  assert.deepEqual([-1, 0, 12, 13, -13, 2.4].map(V.frameAt), [11, 0, 0, 1, 11, 2]);
});
test('a time that has started today cannot be booked', () => {
  const sunday = '2026-12-27';
  assert.equal(V.past(sunday, '10:00', sunday, '10:00'), true);
  assert.equal(V.past(sunday, '11:30', sunday, '10:00'), false);
  assert.equal(V.past('2026-12-30', '10:00', sunday, '23:00'), false);
  assert.match(V.problem({ date: sunday, slot: '10:00', party: { adult: 1 } }, sunday, '12:00'), /passed/);
});
test('today drops out of the list once the last entry has gone', () => {
  assert.equal(V.openDates('2026-12-27', '15:59')[0], '2026-12-27');
  assert.equal(V.openDates('2026-12-27', '16:00')[0], '2026-12-30');
});

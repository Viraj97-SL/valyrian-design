// node --test plugins/valyrian-design/skills/design-pieces/assets/door-sign/hours.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instant, status, when } from '../plugins/valyrian-design/skills/design-pieces/assets/door-sign/hours.js';

const week = { mon: [['09:00', '17:30']], tue: [['09:00', '17:30']], wed: [['09:00', '17:30']], thu: [['09:00', '17:30']], fri: [['09:00', '17:30']], sat: [['10:00', '13:00']] };
const london = { timeZone: 'Europe/London', hours: week };
const at = iso => new Date(iso);
const iso = d => d && d.toISOString().slice(0, 16) + 'Z';

test('open and closed on the minute', () => {
  assert.equal(status(london, at('2027-01-04T08:59:59Z')).open, false);
  assert.equal(status(london, at('2027-01-04T09:00:00Z')).open, true);
  assert.equal(iso(status(london, at('2027-01-04T12:00:00Z')).closesAt), '2027-01-04T17:30Z');
  assert.equal(status(london, at('2027-01-04T17:30:00Z')).open, false);
});
test('the next opening skips Sunday', () => {
  assert.equal(iso(status(london, at('2027-01-02T14:00:00Z')).opensAt), '2027-01-04T09:00Z');
});
test('summer time: the same clock time is an hour earlier in UTC', () => {
  assert.equal(status(london, at('2027-07-05T08:30:00Z')).open, true);
  assert.equal(status(london, at('2027-01-04T08:30:00Z')).open, false);
});
test('the weekend the clocks go forward, and the one they go back', () => {
  assert.equal(iso(status(london, at('2027-03-27T20:00:00Z')).opensAt), '2027-03-29T08:00Z');
  assert.equal(iso(status(london, at('2027-10-30T20:00:00Z')).opensAt), '2027-11-01T09:00Z');
});
test('a time that never happens, and one that happens twice', () => {
  // 01:30 on 28 March 2027 does not exist in London; 01:30 on 31 October 2027 happens twice.
  assert.equal(iso(instant(Date.UTC(2027, 2, 28, 1, 30), 'Europe/London')), '2027-03-28T01:30Z');
  assert.equal(iso(instant(Date.UTC(2027, 9, 31, 1, 30), 'Europe/London')), '2027-10-31T00:30Z');
  assert.equal(iso(instant(Date.UTC(2027, 9, 31, 1, 30), 'Europe/London', true)), '2027-10-31T01:30Z');
});
test('a night that runs past midnight, across the change of clocks', () => {
  const bar = { timeZone: 'Europe/London', hours: { sat: [['20:00', '03:00']] } };
  assert.equal(status(bar, at('2027-03-28T00:30:00Z')).open, true);
  assert.equal(iso(status(bar, at('2027-03-28T00:30:00Z')).closesAt), '2027-03-28T02:00Z');
  assert.equal(iso(status(bar, at('2027-10-31T01:30:00Z')).closesAt), '2027-10-31T03:00Z');
});
test('exactly midnight', () => {
  const late = { timeZone: 'Europe/London', hours: { mon: [['18:00', '00:00']], tue: [['00:00', '02:00']] } };
  assert.equal(status(late, at('2027-01-05T00:00:00Z')).open, true, 'spans that touch are one');
  assert.equal(iso(status(late, at('2027-01-04T23:00:00Z')).closesAt), '2027-01-05T02:00Z');
  const round = { timeZone: 'UTC', hours: Object.fromEntries('sun mon tue wed thu fri sat'.split(' ').map(d => [d, [['00:00', '24:00']]])) };
  assert.deepEqual(status(round, at('2027-01-05T00:00:00Z')), { open: true, closesAt: null, opensAt: null });
});
test('a bank holiday closes the shop, or gives it other hours', () => {
  const closed = { ...london, holidays: ['2027-08-30'] };
  assert.equal(status(closed, at('2027-08-30T11:00:00Z')).open, false);
  assert.equal(iso(status(closed, at('2027-08-30T11:00:00Z')).opensAt), '2027-08-31T08:00Z');
  const short = { ...london, holidays: [{ date: '2027-08-30', hours: [['10:00', '12:00']] }] };
  assert.equal(iso(status(short, at('2027-08-30T09:30:00Z')).closesAt), '2027-08-30T11:00Z');
});
test('the shop decides, wherever the visitor is', () => {
  const saved = process.env.TZ;
  for (const zone of ['Pacific/Auckland', 'America/Los_Angeles', 'Asia/Kolkata']) {
    process.env.TZ = zone;
    assert.equal(iso(status(london, at('2027-01-04T12:00:00Z')).closesAt), '2027-01-04T17:30Z', zone);
  }
  process.env.TZ = saved;
  assert.equal(status({ timeZone: 'Asia/Kolkata', hours: week }, at('2027-01-04T03:30:00Z')).open, true);
});
test('a shop that never opens', () => {
  assert.deepEqual(status({ timeZone: 'UTC', hours: {} }, at('2027-01-04T12:00:00Z')), { open: false, closesAt: null, opensAt: null });
});
test('a bad time is refused, not guessed', () => {
  assert.throws(() => status({ hours: { mon: [['9am', '17:00']] } }, at('2027-01-04T12:00:00Z')), RangeError);
});
test('how a time is said', () => {
  const now = at('2027-01-02T14:00:00Z');
  assert.equal(when(at('2027-01-02T16:00:00Z'), now, 'Europe/London'), '16:00');
  assert.equal(when(at('2027-01-03T10:00:00Z'), now, 'Europe/London'), 'tomorrow 10:00');
  assert.equal(when(at('2027-01-04T09:00:00Z'), now, 'Europe/London'), 'Monday 09:00');
  assert.match(when(at('2027-01-18T09:00:00Z'), now, 'Europe/London'), /Monday 18 January 09:00/);
});

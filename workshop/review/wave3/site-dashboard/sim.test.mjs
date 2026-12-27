// node --test workshop/review/wave3/site-dashboard/sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../../../../plugins/valyrian-design/skills/design-templates/assets/sites/cold-store-dashboard/sim.js';

const data = sim.simulate();
const room = id => data.rooms.find(r => r.id === id);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('the same seed gives the same building', () => assert.deepEqual(sim.simulate(), data));

test('48 hours at five minutes, ending at 07:35', () => {
  assert.equal(data.rooms[0].temp.length, sim.N);
  assert.equal(sim.clock(sim.NOW), '07:35');
  assert.equal(sim.when(0), 'Two days ago 07:35');
});

test('the dairy door is open now and the dairy is in breach', () => {
  assert.equal(sim.status(room('D'), sim.NOW), 'breach');
  assert.equal(room('D').door[sim.NOW], 1);
  assert.deepEqual(sim.alarms(data).filter(a => a.ongoing).map(a => a.room), ['D']);
});

test('Frozen 2 warms only while its compressor is stopped, then recovers', () => {
  const c = room('C'), from = sim.NOW - sim.FAULT.from / 5, to = sim.NOW - sim.FAULT.to / 5;
  assert.ok(c.running.slice(from, to + 1).every(v => v === 0));
  assert.ok(Math.max(...c.temp.slice(from, to + 1)) > -16);
  assert.ok(c.temp[sim.NOW] < sim.limitOf(c));
});

test('a silent sensor reads as no reading, never as a number', () => {
  const e = room('E'), i = sim.NOW - (sim.GAP.from + sim.GAP.to) / 2 / 5;
  assert.equal(e.temp[i], null);
  assert.equal(sim.status(e, i), 'offline');
  assert.ok(sim.lastReading(e, i).i < i);
});

test('a wider margin never adds time over the limit', () => {
  for (const r of data.rooms) {
    let last = Infinity;
    for (let m = .5; m <= 9; m += .5) { const v = sim.minutesOver(r, m); assert.ok(v <= last); last = v; }
  }
});

test('energy agrees between rooms, hours and the flow diagram', () => {
  const rooms = data.rooms.reduce((a, r) => a + sim.energy(r), 0);
  const hours = sim.hourly(data).reduce((a, h) => a + h.kwh, 0);
  const flows = sim.flows(data);
  const grid = flows.filter(l => l.source === 'grid').reduce((a, l) => a + l.value, 0);
  const toRooms = flows.filter(l => l.source !== 'grid').reduce((a, l) => a + l.value, 0);
  near(rooms, hours); near(rooms, grid); near(rooms, toRooms);
});

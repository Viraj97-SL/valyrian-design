import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// logic.js is a classic browser script in a package that is otherwise ES modules.
const src = fs.readFileSync(new URL('../plugins/valyrian-design/skills/design-templates/assets/sites/night-train/logic.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', src)(mod);
const L = mod.exports;

test('the clock runs from 19:40 to 07:35 across midnight', () => {
  assert.equal(L.clock(0), '19:40');
  assert.equal(L.clock(260), '00:00');
  assert.equal(L.clock(L.RUN), '07:35');
  assert.equal(L.STOPS.at(-1).at, L.RUN);
  assert.ok(L.STOPS.every((s, i) => !i || s.at > L.STOPS[i - 1].at), 'stops in order');
});

test('each stop shows the light it names', () => {
  for (const s of L.STOPS) {
    const { night, dawn } = L.light(s.at);
    assert.equal(dawn >= .5 ? 'dawn' : night >= .5 ? 'night' : 'dusk', s.hour, s.name);
  }
});

test('the cabin light follows the clock, and only one hour has rain', () => {
  const at = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return (h * 60 + m - L.DEPART + 1440) % 1440; };
  assert.deepEqual(L.light(at('19:40')), { night: 0, late: 0, moon: 0, dawn: 0, morning: 0, rain: 0 });
  assert.equal(L.light(at('00:20')).late, 1);
  assert.equal(L.light(at('00:20')).rain, 1);
  assert.equal(L.light(at('02:45')).moon, 1);
  assert.equal(L.light(at('02:45')).rain, 0);
  assert.equal(L.light(at('07:35')).morning, 1);
  for (let t = 1; t <= L.RUN; t++) for (const k of ['night', 'late', 'moon', 'dawn', 'morning']) {
    assert.ok(L.light(t)[k] >= L.light(t - 1)[k], `${k} never goes back, minute ${t}`);
  }
});

test('every berth has its own id and a fare for every day of the week', () => {
  const all = [...L.berths('A'), ...L.berths('B')];
  assert.equal(new Set(all.map((b) => b.id)).size, all.length);
  assert.equal(all.length, 2 * (1 + 4 * 2 + 2));
  for (const b of all) for (let d = 4; d <= 10; d++) {
    const iso = `2027-01-${String(d).padStart(2, '0')}`; // 4 January 2027 is a Monday
    const weekend = d === 8 || d === 9;
    assert.equal(L.fare(b.type, iso), L.TYPES[b.type].price + (weekend ? L.WEEKEND : 0), `${b.id} ${iso}`);
  }
});

test('availability is stable, mixed, and differs from night to night', () => {
  const ids = L.berths('A').map((b) => b.id);
  const on = (iso) => ids.map((id) => L.taken(iso, id)).join();
  assert.equal(on('2027-01-04'), on('2027-01-04'));
  assert.notEqual(on('2027-01-04'), on('2027-01-05'));
  let full = 0;
  for (let d = 1; d <= 28; d++) if (ids.every((id) => L.taken(`2027-01-${String(d).padStart(2, '0')}`, id))) full++;
  assert.equal(full, 0, 'the sample never shows a whole coach sold');
});

test('money back follows the published bands at each edge', () => {
  const edges = [[0, 0], [29, 0], [30, 25], [59, 25], [60, 50], [119, 50], [120, 100], [600, 100]];
  for (const [mins, back] of edges) assert.equal(L.refund(mins), back, `${mins} min`);
});

test('the sentence under the chart matches the data', () => {
  const r = L.record();
  assert.equal(r.nights, 60);
  assert.equal(r.withinTen, L.LATE.filter((m) => m <= 10).length);
  assert.equal(r.refunded, 3);
  assert.equal(r.worst, 74);
});

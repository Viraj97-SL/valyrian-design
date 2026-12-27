import test from 'node:test';
import assert from 'node:assert/strict';
import '../plugins/valyrian-design/skills/design-templates/assets/sites/learning-machines/net.js';

const { Net } = globalThis;
const data = Net.beads();

test('sample data: half and half, inside the tray, same every time', () => {
  assert.equal(data.length, 80);
  assert.equal(data.filter((d) => d.y === 1).length, 40);
  assert.ok(data.every((d) => Math.abs(d.x1) <= 1 && Math.abs(d.x2) <= 1));
  assert.deepEqual(data, Net.beads());
  for (const d of data) assert.ok(d.y ? Math.hypot(d.x1, d.x2) <= 0.401 : Math.hypot(d.x1, d.x2) >= 0.699);
});

test('gradient matches the numerical one for all 13 parameters, at many points', () => {
  const e = 1e-6;
  for (let seed = 1; seed <= 25; seed++) {
    const p = Net.start(seed).map((v) => v * (1 + (seed % 5)));
    const g = Net.gradient(p, data);
    assert.equal(g.length, Net.PARAMS);
    for (let i = 0; i < Net.PARAMS; i++) {
      const up = p.slice(), down = p.slice();
      up[i] += e; down[i] -= e;
      const numerical = (Net.loss(up, data) - Net.loss(down, data)) / (2 * e);
      assert.ok(Math.abs(g[i] - numerical) < 1e-7, `seed ${seed}, parameter ${i}: ${g[i]} vs ${numerical}`);
    }
  }
});

test('loss stays finite for very large weights', () => {
  assert.ok(Number.isFinite(Net.loss(new Array(13).fill(500), data)));
});

test('it really trains: every starting seed from 1 to 40 sorts every bead', () => {
  const report = [];
  for (let seed = 1; seed <= 40; seed++) {
    let p = Net.start(seed), n = 0;
    while (Net.correct(p, data) < data.length && n < 5000) { p = Net.step(p, data, 1); n++; }
    report.push([seed, n, Net.correct(p, data)]);
  }
  const failed = report.filter(([, , c]) => c < data.length);
  assert.deepEqual(failed, []);
});

test('the one-dial machine: slope matches the numerical one, and there is one best setting', () => {
  const { one } = Net;
  for (let w = -6; w <= 6; w += 0.5) {
    const numerical = (one.loss(w + 1e-6) - one.loss(w - 1e-6)) / 2e-6;
    assert.ok(Math.abs(one.slope(w) - numerical) < 1e-7, `w = ${w}`);
  }
  let w = -4;
  for (let n = 0; n < 500; n++) w -= 1 * one.slope(w);
  assert.ok(Math.abs(one.slope(w)) < 1e-6 && w > 0 && w < 6, String(w));
});

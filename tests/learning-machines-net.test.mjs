import test from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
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

// ---------- what the lesson says, checked against the code ----------
const site = '../plugins/valyrian-design/skills/design-templates/assets/sites/learning-machines/';
const file = (name) => readFileSync(new URL(site + name, import.meta.url), 'utf8');
const lesson = file('lesson.html');

const train = (seed, rate, steps = 2000) => {
  let p = Net.start(seed);
  for (let n = 0; n < steps; n++) {
    p = Net.step(p, data, rate);
    if (n % 20 === 19 && Net.correct(p, data) === data.length) break;
  }
  return p;
};

test('the hand-set fence of step 2 sorts every bead, and its worked numbers are right', () => {
  const fence = Net.fence();
  assert.equal(Net.correct(fence, data), 80);
  const near = Net.forward(fence, 0, 0), far = Net.forward(fence, 0, 0.8);
  assert.deepEqual(near.h.map((h) => h.toFixed(3)), ['0.874', '0.874', '0.874']);
  assert.deepEqual([near.z.toFixed(2), near.out.toFixed(2)], ['1.87', '0.87']);
  assert.deepEqual(far.h.map((h) => h.toFixed(3)), ['-0.782', '0.988', '0.988']);
  assert.deepEqual([far.z.toFixed(2), far.out.toFixed(2)], ['-2.42', '0.08']);
});

test('the one bead followed through the lesson: every number printed there', () => {
  const p = [2, -1, -1, 2, -1, -1, 0.5, 0.5, 0.5, 2, 2, 2, -1], bead = [{ x1: 0.3, x2: 0.4, y: 1 }];
  const f = Net.forward(p, 0.3, 0.4), g = Net.gradient(p, bead), after = Net.step(p, bead, 1);
  const printed = {
    'tanh(0.7) = 0.604': Math.tanh(0.7).toFixed(3) === '0.604',
    '0.604, 0.762 and −0.197': f.h.map((h) => h.toFixed(3)).join() === '0.604,0.762,-0.197',
    '= 1.337': f.z.toFixed(3) === '1.337',
    '= 0.792': f.out.toFixed(3) === '0.792',
    '−ln 0.792 = 0.233': Net.loss(p, bead).toFixed(3) === '0.233',
    '−ln 0.1 = 2.303': (-Math.log(0.1)).toFixed(3) === '2.303',
    'error = 0.792 − 1 = −0.208': (f.out - 1).toFixed(3) === '-0.208',
    '= −0.208 × 0.604 = −0.126': g[9].toFixed(3) === '-0.126',
    '× 0.3 = −0.079': g[0].toFixed(3) === '-0.079',
    '= 2.079': after[0].toFixed(3) === '2.079',
    'to 0.962': Net.forward(after, 0.3, 0.4).out.toFixed(3) === '0.962',
    'to 0.039': Net.loss(after, bead).toFixed(3) === '0.039',
  };
  for (const [text, right] of Object.entries(printed)) {
    assert.ok(right, `the number in "${text}" is wrong`);
    assert.ok(lesson.includes(text), `the lesson no longer says "${text}"`);
  }
});

test('the failure table: the stuck start, and the counts for the two usable rates over 1000 starts', () => {
  const stuck = train(473, 1);
  assert.equal(Net.correct(stuck, data), 39);
  assert.ok(Math.abs(Net.loss(stuck, data) - Math.LN2) < 0.01);
  const rates = process.env.SLOW ? { 0.1: 652, 1: 3, 3: 2, 10: 897, 30: 1000 } : { 1: 3, 3: 2 };
  for (const [rate, failures] of Object.entries(rates)) {
    let failed = 0;
    for (let seed = 1; seed <= 1000; seed++) if (Net.correct(train(seed, +rate), data) < 80) failed++;
    assert.equal(failed, failures, `rate ${rate}`);
    assert.ok(lesson.includes(`<th scope="row">${rate}</th><td>${failures} of 1000</td>`), `table row for rate ${rate}`);
  }
});

const numpy = spawnSync('python3', ['-c', 'import numpy']).status === 0;
test('the Python in the lesson gives the same losses as the page', { skip: !numpy && 'numpy is not installed' }, () => {
  const code = lesson.match(/<code id="py">([\s\S]*?)<\/code>/)[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const run = spawnSync('python3', ['-c', code.replace('print(step, loss,', 'print(step, repr(float(loss)),')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const [first, last] = run.stdout.trim().split('\n').map((line) => line.split(' ').map(Number));
  let p = Net.start(3);
  assert.ok(Math.abs(first[1] - Net.loss(p, data)) < 1e-12);
  assert.equal(first[2], Net.correct(p, data));
  for (let n = 0; n < 100; n++) p = Net.step(p, data, 1);
  assert.ok(Math.abs(last[1] - Net.loss(p, data)) < 1e-9);
  assert.equal(last[2], 80);
  for (const [value] of [first.slice(1), last.slice(1)]) assert.ok(lesson.includes(value.toFixed(9)), `the lesson should print ${value.toFixed(9)}`);
});

test('the needles sit where the photographs have their dials, and are big enough on a phone', async () => {
  await import(`${site}board.js`);
  const scene = file('scene.py');
  const block = scene.slice(scene.indexOf('DIALS = [('), scene.indexOf('TRAINED'));
  const inScene = [...block.matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)].map((m) => [+m[1], +m[2]]);
  assert.deepEqual(globalThis.Board.DIALS, inScene);
  const upright = globalThis.Board.flat(true);
  const wide = +upright.view.split(' ')[2];
  for (const r of upright.radius) assert.ok((2 * r * 390) / wide >= 44, `a dial is under 44 px on a 390 px phone`);
  await import(`${site}hero-map.js`);
  for (const map of Object.values(globalThis.HERO)) assert.deepEqual([map.dials.length, map.lamps.length], [13, 4]);
});

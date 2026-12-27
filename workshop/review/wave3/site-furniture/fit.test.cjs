// node --test workshop/review/wave3/site-furniture/fit.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// fit.js is a classic browser script in a package that is otherwise ES modules,
// so hand it a module object rather than requiring it.
const src = fs.readFileSync(path.join(__dirname, '../../../../plugins/valyrian-design/skills/design-templates/assets/sites/furniture-shop/fit.js'), 'utf8');
const mod = { exports: {} };
new Function('module', src)(mod);
const Fit = mod.exports;

const { PIECES, doorway, bestAngle, assess, hitsDoor, doorZone, parse, format, clamp, footprint } = Fit;
const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];

// Carver (1956): does a p x q rectangle (p >= q) fit inside an a x b one (a >= b)?
function carver(p, q, a, b) {
  if (p < q) [p, q] = [q, p];
  if (a < b) [a, b] = [b, a];
  if (p <= a) return q <= b;
  return q <= b && ((a + b) / (p + q)) ** 2 + ((a - b) / (p - q)) ** 2 >= 2;
}

test('rotated rectangles agree with Carver\'s exact condition', () => {
  let tilted = 0, checked = 0;
  for (let p = 40; p <= 240; p += 7) for (let q = 10; q <= 100; q += 9)
    for (const [a, b] of [[198, 76], [200, 60], [180, 90], [100, 100]]) {
      const got = bestAngle(rect(p, q), b, a);
      // stay a millimetre away from the boundary, where rounding decides
      if (Math.abs(got.over) < .15) continue;
      checked++;
      assert.equal(got.over <= 0, carver(p, q, a, b), `${p}x${q} in ${a}x${b}`);
      if (got.over <= 0 && got.tilt > 1 && got.tilt < 89) tilted++;
    }
  assert.ok(checked > 800);
  assert.ok(tilted > 0, 'some rectangles only pass on the slant');
});

test('every piece passes a common 76 x 198 door', () => {
  for (const id of Object.keys(PIECES)) assert.ok(doorway(PIECES[id], 76, 198).passes, id);
});

test('the armchair is 4 cm too wide for a 70 cm door', () => {
  const r = doorway(PIECES.chair, 70, 198);
  assert.equal(r.passes, false);
  assert.equal(r.missing, 4);
});

test('the armchair goes through at exactly its width, and says it is tight', () => {
  const r = doorway(PIECES.chair, 74, 198);
  assert.ok(r.passes && r.tight);
  assert.equal(doorway(PIECES.chair, 73, 198).passes, false);
});

test('the shelf goes through a narrow door by its side', () => {
  const r = doorway(PIECES.shelf, 40, 198);
  assert.ok(r.passes);
  assert.ok(r.w <= 40.2 && r.h <= 198.2);
});

test('a low hatch can need a tilt, and the tilt is reported', () => {
  const beam = { front: rect(100, 10), side: rect(100, 10), top: rect(100, 10) };
  const r = doorway(beam, 80, 90);
  assert.ok(r.passes);
  assert.ok(r.tilt > 20 && r.tilt < 70);
});

test('a missing height is measured too', () => {
  const r = doorway(PIECES.chair, 90, 60);
  assert.equal(r.passes, false);
  assert.ok(r.missing >= 14);
});

test('outlines match the stated sizes', () => {
  for (const p of Object.values(PIECES)) {
    const max = (poly, i) => Math.max(...poly.map(v => v[i]));
    for (const [view, x, y] of [['front', p.w, p.h], ['side', p.d, p.h], ['top', p.w, p.d]]) {
      assert.ok(Math.abs(max(p[view], 0) - x) <= .6, `${p.name} ${view} across`);
      assert.ok(Math.abs(max(p[view], 1) - y) <= .6, `${p.name} ${view} up`);
    }
  }
});

const room = { w: 360, l: 300 }, door = { w: 76, h: 198 };

test('door swing is a quarter circle, not a square', () => {
  const z = doorZone(room, door);
  assert.equal(hitsDoor({ x: z.hx + 10, y: room.l - 30, w: 20, d: 30 }, z), true);
  // inside the square around the arc but beyond the arc itself
  assert.equal(hitsDoor({ x: z.hx + 60, y: room.l - 100, w: 20, d: 36 }, z), false);
  // behind the hinge
  assert.equal(hitsDoor({ x: 0, y: room.l - 40, w: z.hx, d: 40 }, z), false);
});

test('states: fits, door, overlap, room, doorway', () => {
  const chair = { id: 'chair', x: 200, y: 20, turn: 0 };
  assert.equal(assess(room, door, [chair])[0].state, 'fits');
  assert.equal(assess(room, door, [{ ...chair, x: 30, y: 220 }])[0].state, 'door');
  const two = assess(room, door, [chair, { id: 'shelf', x: 210, y: 30, turn: 0 }]);
  assert.deepEqual(two.map(r => r.state), ['overlap', 'overlap']);
  assert.equal(assess({ w: 100, l: 300 }, door, [{ id: 'table', x: 0, y: 0, turn: 0 }])[0].state, 'room');
  assert.equal(assess({ w: 100, l: 300 }, door, [{ id: 'table', x: 0, y: 0, turn: 90 }])[0].state !== 'room', true);
  assert.equal(assess(room, { w: 70, h: 198 }, [chair])[0].state, 'doorway');
  assert.equal(Fit.worst(assess(room, { w: 70, h: 198 }, [{ id: 'shelf', x: 0, y: 0, turn: 0 }, chair])).id, 'chair');
});

test('touching pieces do not overlap', () => {
  const r = assess(room, door, [{ id: 'chair', x: 100, y: 0, turn: 0 }, { id: 'shelf', x: 174, y: 0, turn: 0 }]);
  assert.deepEqual(r.map(x => x.state), ['fits', 'fits']);
});

test('quarter turns swap the footprint, and clamp keeps pieces indoors', () => {
  assert.deepEqual(footprint({ id: 'table', x: 0, y: 0, turn: 90 }), { x: 0, y: 0, w: 75, d: 140 });
  const c = clamp({ id: 'table', x: 999, y: -5, turn: 0 }, room);
  assert.deepEqual([c.x, c.y], [220, 0]);
});

test('lengths parse in both units and reject nonsense', () => {
  assert.equal(parse('76', 'cm', 40, 300), 76);
  assert.equal(parse(' 30 ', 'in', 40, 300), 76.2);
  assert.equal(parse('2,5', 'cm', 1, 10), 2.5);
  for (const bad of ['', 'abc', '-5', '1e3', '7 6', '5000']) assert.equal(parse(bad, 'cm', 40, 300), null, bad);
  assert.equal(format(76.2, 'in'), '30 in');
  assert.equal(format(76, 'cm'), '76 cm');
});

test('the pose shown is never upside down', () => {
  for (const id of Object.keys(PIECES)) for (let w = 40; w <= 200; w += 2) {
    const r = doorway(PIECES[id], w, 198);
    assert.ok(r.deg >= -90 && r.deg <= 90, `${id} at ${w}: ${r.deg}`);
  }
});

test('a wider door never turns a yes into a no', () => {
  for (const id of Object.keys(PIECES)) {
    let passed = false;
    for (let w = 30; w <= 200; w += 1) {
      const ok = doorway(PIECES[id], w, 198).passes;
      assert.ok(ok || !passed, `${id} passes a narrower door than ${w} but not ${w}`);
      passed = passed || ok;
    }
    assert.ok(passed);
  }
});

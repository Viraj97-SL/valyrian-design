import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// optics.js is a classic browser script, so hand it a module object.
const src = fs.readFileSync(new URL('../plugins/valyrian-design/skills/design-templates/assets/sites/small-museum/optics.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', src)(mod);
const O = mod.exports;

const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const sin = d => Math.sin(d * Math.PI / 180);
const level = d => { close(d[0], 1); close(d[1], 0); };
// is point p on the segment a to b?
const along = (p, a, b) => {
  const ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]];
  const t = (ab[0] * ap[0] + ab[1] * ap[1]) / (ab[0] ** 2 + ab[1] ** 2);
  return Math.abs(ab[0] * ap[1] - ab[1] * ap[0]) < 1e-9 && t > 0 && t < 1;
};

test('critical angle for n = 1.5', () => close(O.critical(1.5), 41.810314895778596));

test('a ray past the critical angle does not get out, one just inside it does', () => {
  const at = d => O.refract([Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)], [1, 0], 1.5, 1);
  assert.ok(at(41.8));
  assert.equal(at(41.82), null);
});

test('every ring obeys Snell at both faces and sends the ray out level', () => {
  for (let a = 1; a <= O.PRISM_FROM; a += .5) {
    const r = O.bend(a);
    close(sin(r.inside[0]), 1.5 * sin(r.inside[1]));
    close(1.5 * sin(r.out[0]), sin(r.out[1]));
    assert.ok(r.out[0] < O.critical());
    level(r.dirs[2]);
  }
});

test('the further from the middle, the steeper the face and the nearer the limit', () => {
  let before = O.bend(1);
  for (let a = 2; a <= O.PRISM_FROM; a++) {
    const r = O.bend(a);
    assert.ok(r.tilt > before.tilt && r.out[0] > before.out[0]);
    before = r;
  }
});

test('every prism bends in, reflects beyond the critical angle, bends out level', () => {
  for (let a = O.PRISM_FROM + .5; a <= O.MAX; a += .5) {
    const p = O.prism(a);
    close(sin(p.inside[0]), 1.5 * sin(p.inside[1]));
    assert.ok(p.atMirror > O.critical(), `${a}: ${p.atMirror}`);
    close(1.5 * sin(p.out[0]), sin(p.out[1]));
    level(p.dirs[3]);
    // the path really meets the three faces of the triangle that is drawn
    const [x, y, z] = O.corners(p), [, q1, q2, q3] = p.points;
    assert.ok(along(q1, z, x), 'underside'); assert.ok(along(q2, x, y), 'back'); assert.ok(along(q3, y, z), 'front');
  }
});

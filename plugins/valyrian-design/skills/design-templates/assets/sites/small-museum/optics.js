/* How a ray from the flame leaves level: Snell's law and total internal reflection in a flat slice.
 * The flame is at (0,0). x runs towards the sea, y upwards. Lengths are in lens units (flame to ring = 1).
 * The lens here is a simplified drawing, not a survey of a real one. */
(function (root) {
  'use strict';
  const N = 1.5;                 // a typical round value for the refractive index of glass
  const FACE = 1;                // distance from the flame to the flat face of the rings
  const DEPTH = .06;             // thinnest part of a ring
  const PRISM_FROM = 45;         // above this angle (degrees) the drawing uses prisms
  const MAX = 70;
  const TILT = 15;               // tilt of a prism's way out, degrees

  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const unit = a => [Math.cos(a), Math.sin(a)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const critical = (n = N) => deg(Math.asin(1 / n));

  /** Vector form of Snell's law. d: unit ray, m: unit normal pointing along the ray's side of travel.
   *  Returns null when the ray cannot get out (total internal reflection). */
  function refract(d, m, from, to) {
    const c = dot(d, m), r = from / to, k = 1 - r * r * (1 - c * c);
    if (k < 0) return null;
    const s = Math.sqrt(k) - r * c;
    return [r * d[0] + s * m[0], r * d[1] + s * m[1]];
  }
  const reflect = (d, m) => { const c = 2 * dot(d, m); return [d[0] - c * m[0], d[1] - c * m[1]]; };
  /** Angle between a ray and a surface normal, in degrees, from 0 to 90. */
  const between = (d, m) => deg(Math.acos(Math.min(1, Math.abs(dot(d, m)))));
  /** Where the line p + t d crosses the line through q with normal m. */
  function hit(p, d, q, m) {
    const t = dot([q[0] - p[0], q[1] - p[1]], m) / dot(d, m);
    return [p[0] + t * d[0], p[1] + t * d[1]];
  }

  /** Tilt of a ring's outer face (degrees) that sends a ray leaving the flame at `angle` out level. */
  function slope(angle, n = N) {
    const inside = Math.asin(Math.sin(rad(angle)) / n);
    return deg(Math.atan2(n * Math.sin(inside), n * Math.cos(inside) - 1));
  }

  /** One bending ring: flat face towards the flame, sloped face towards the sea. */
  function bend(angle, n = N, top = Math.tan(rad(angle)) + .05) {
    const flat = [FACE, 0], d0 = unit(rad(angle));
    const a = hit([0, 0], d0, flat, [1, 0]);
    const d1 = refract(d0, [1, 0], 1, n);
    const tilt = slope(angle, n), m = unit(rad(tilt));
    const outer = [FACE + DEPTH, top];               // the face's thin upper edge
    const b = hit(a, d1, outer, m);
    const d2 = refract(d1, m, n, 1);
    return { kind: 'bend', angle, tilt, points: [[0, 0], a, b], dirs: [d0, d1, d2], normals: [[1, 0], m],
      inside: [between(d0, [1, 0]), between(d1, [1, 0])], out: [between(d1, m), between(d2, m)] };
  }

  /** One prism: bend in through the underside, reflect off the back, bend out through the front. */
  function prism(angle, n = N, r = 1.28) {
    const d0 = unit(rad(angle)), a = [r * d0[0], r * d0[1]];
    const inFace = [0, 1];                              // flat underside
    const d1 = refract(d0, inFace, 1, n);
    const outM = unit(rad(TILT));                       // front face, leaning a little
    const d2 = refract([1, 0], outM, 1, n);             // trace the level ray backwards through it
    const mirror = [d2[0] - d1[0], d2[1] - d1[1]], len = Math.hypot(...mirror);
    const mm = [mirror[0] / len, mirror[1] / len];
    const b = [a[0] + .07 * d1[0], a[1] + .07 * d1[1]];
    const c = [b[0] + .075 * d2[0], b[1] + .075 * d2[1]];
    return { kind: 'prism', angle, points: [[0, 0], a, b, c], dirs: [d0, d1, reflect(d1, mm), refract(d2, outM, n, 1)],
      normals: [inFace, mm, outM], inside: [between(d0, inFace), between(d1, inFace)],
      atMirror: between(d1, mm), out: [between(d2, outM), between([1, 0], outM)] };
  }
  const trace = (angle, n = N) => angle > PRISM_FROM ? prism(angle, n) : bend(angle, n);

  /** The three corners of a prism's cross-section. */
  function corners(p) {
    const [, a, b, c] = p.points, faces = p.normals.map((m, i) => ({ q: [a, b, c][i], m }));
    const cross = (f, g) => hit(f.q, [-f.m[1], f.m[0]], g.q, g.m);
    return [cross(faces[0], faces[1]), cross(faces[1], faces[2]), cross(faces[2], faces[0])];
  }

  const api = { N, FACE, DEPTH, PRISM_FROM, MAX, critical, refract, reflect, between, slope, bend, prism, trace, corners };
  if (typeof module !== 'undefined') module.exports = api; else root.Optics = api;
})(typeof window !== 'undefined' ? window : globalThis);

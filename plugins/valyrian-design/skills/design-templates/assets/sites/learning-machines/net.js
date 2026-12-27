/* A 2-3-1 network that learns by gradient descent. No library. Works as a plain script and in Node.
   Parameters, in order (13):
   w[j][i] = p[2j+i]   input i to hidden unit j   (6)
   b[j]    = p[6+j]    bias of hidden unit j      (3)
   v[j]    = p[9+j]    hidden unit j to output    (3)
   c       = p[12]     bias of the output         (1) */
(function (root) {
  'use strict';
  const PARAMS = 13;

  // A small seeded generator, so the same seed always gives the same run.
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Sample data: blue beads (y = 1) in the middle of a tray, red beads (y = 0) round the edge.
  // Coordinates run from -1 to 1. A gap between the two rings keeps the problem solvable.
  function beads(n = 80, seed = 7) {
    const r = random(seed), out = [];
    for (let k = 0; k < n; k++) {
      const y = k % 2, turn = (Math.floor(k / 2) + r() * 0.6) / (n / 2) * 2 * Math.PI;
      const radius = y ? 0.40 * Math.sqrt(r()) : 0.70 + 0.22 * r();
      out.push({ x1: +(radius * Math.cos(turn)).toFixed(4), x2: +(radius * Math.sin(turn)).toFixed(4), y });
    }
    return out;
  }

  const start = (seed = 1) => {
    const r = random(seed);
    return Array.from({ length: PARAMS }, () => +(r() * 2 - 1).toFixed(4));
  };

  const sigmoid = (z) => 1 / (1 + Math.exp(-z));

  function forward(p, x1, x2) {
    const h = [0, 1, 2].map((j) => Math.tanh(p[2 * j] * x1 + p[2 * j + 1] * x2 + p[6 + j]));
    const z = p[9] * h[0] + p[10] * h[1] + p[11] * h[2] + p[12];
    return { h, z, out: sigmoid(z) };
  }

  // Mean cross-entropy, written from z so it never takes the logarithm of zero.
  function loss(p, data) {
    let s = 0;
    for (const d of data) {
      const { z } = forward(p, d.x1, d.x2);
      s += Math.max(z, 0) - z * d.y + Math.log1p(Math.exp(-Math.abs(z)));
    }
    return s / data.length;
  }

  // The chain rule, by hand. Returns d(loss)/d(parameter) for all 13.
  function gradient(p, data) {
    const g = new Array(PARAMS).fill(0);
    for (const d of data) {
      const { h, out } = forward(p, d.x1, d.x2);
      const delta = (out - d.y) / data.length;
      for (let j = 0; j < 3; j++) {
        const back = delta * p[9 + j] * (1 - h[j] * h[j]);
        g[2 * j] += back * d.x1;
        g[2 * j + 1] += back * d.x2;
        g[6 + j] += back;
        g[9 + j] += delta * h[j];
      }
      g[12] += delta;
    }
    return g;
  }

  // One step downhill. Returns a new list; the old one is left alone.
  const step = (p, data, rate) => {
    const g = gradient(p, data);
    return p.map((value, i) => value - rate * g[i]);
  };

  const correct = (p, data) => data.filter((d) => (forward(p, d.x1, d.x2).out > 0.5 ? 1 : 0) === d.y).length;

  // The smallest possible machine, for the front page: one dial w, one input, out = sigmoid(w * x).
  // Sample points: two of them disagree with the rest, so the best setting is not at the end of the scale.
  const one = {
    data: [[-2, 0], [-1.5, 0], [-1, 0], [-0.5, 1], [0.5, 0], [1, 1], [1.5, 1], [2, 1]].map(([x, y]) => ({ x, y })),
    loss(w) {
      return this.data.reduce((s, { x, y }) => s + Math.max(w * x, 0) - w * x * y + Math.log1p(Math.exp(-Math.abs(w * x))), 0) / this.data.length;
    },
    slope(w) {
      return this.data.reduce((s, { x, y }) => s + (sigmoid(w * x) - y) * x, 0) / this.data.length;
    },
  };

  // Three hand-set units whose lines make a triangle round the middle of the tray: the worked example of lesson 1.
  // Each unit says about +1 on the inner side of its line and -1 outside; the output asks for more than 2 in total.
  function fence(steepness = 3, inner = 0.45) {
    const lines = [90, 210, 330].map((deg) => [-steepness * Math.cos(deg * Math.PI / 180), -steepness * Math.sin(deg * Math.PI / 180)]);
    return [...lines.flat(), steepness * inner, steepness * inner, steepness * inner, 3, 3, 3, -6];
  }

  root.Net = { fence, one, PARAMS, random, beads, start, forward, loss, gradient, step, correct };
})(globalThis);

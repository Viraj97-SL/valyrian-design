/* Draws live needles and lamps over a photograph of the board. The positions must match scene.py. */
(function (root) {
  'use strict';
  const DIALS = [[-2.3, 2.05], [-1.47, 1.19], [-2.94, 1.02], [-2.94, -1.02], [-1.47, -1.19], [-2.3, -2.05],
    [1.05, 3.05], [1.05, -0.72], [1.05, -3.05], [2.2, 1.25], [2.2, 0], [2.2, -1.25], [4.4, -1.45]];
  const SMALL = [6, 7, 8, 12];
  const HIDDEN = [[0, 2.5], [0, 0], [0, -2.5]];
  const OUT = [4.4, 0];
  const NAMES = ['w11', 'w12', 'w21', 'w22', 'w31', 'w32', 'b1', 'b2', 'b3', 'v1', 'v2', 'v3', 'c'];
  const SAYS = ['weight from x1 to hidden unit 1', 'weight from x2 to hidden unit 1', 'weight from x1 to hidden unit 2',
    'weight from x2 to hidden unit 2', 'weight from x1 to hidden unit 3', 'weight from x2 to hidden unit 3',
    'bias of hidden unit 1', 'bias of hidden unit 2', 'bias of hidden unit 3',
    'weight from hidden unit 1 to the output', 'weight from hidden unit 2 to the output', 'weight from hidden unit 3 to the output', 'bias of the output'];

  // The dial face is not evenly spaced: small values get more room. 140 degrees means 12 or beyond.
  const angle = (v) => Math.sign(v) * Math.sqrt(Math.min(Math.abs(v), 12) / 12) * 140;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const node = document.createElementNS(NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  };

  // The board seen from straight above: lying down (wide screens) or standing up (phones).
  function flat(upright) {
    const at = ([x, y]) => (upright ? [-y * 100, -x * 100] : [x * 100, -y * 100]);
    return {
      view: upright ? '-370 -542.5 740 1140' : '-640 -400 1280 800',
      dials: DIALS.map((p) => `translate(${at(p)})`),
      radius: DIALS.map((_, i) => (SMALL.includes(i) ? (upright ? 47 : 42) : 56.5)),
      lamps: [...HIDDEN, OUT].map((p, i) => [...at(p), i === 3 ? 66 : 46, i === 3 ? 66 : 46]),
    };
  }

  // A board seen at an angle, from the numbers that scene.py writes into hero-map.js.
  const angled = (map) => ({
    view: `0 0 ${map.w} ${map.h}`,
    dials: map.dials.map((m) => `matrix(${m.join(' ')})`),
    radius: DIALS.map((_, i) => (SMALL.includes(i) ? 42 : 56.5)),
    lamps: map.lamps,
  });

  let count = 0;
  function draw(svg, layout) {
    svg.textContent = '';
    svg.setAttribute('viewBox', layout.view);
    const id = `glow${count++}`;
    const gradient = el('radialGradient', { id }, el('defs', {}, svg));
    el('stop', { offset: '0', 'stop-color': '#fff0c2' }, gradient);
    el('stop', { offset: '.55', 'stop-color': '#ffab34' }, gradient);
    el('stop', { offset: '1', 'stop-color': '#ff8a00', 'stop-opacity': '0' }, gradient);
    const lamps = layout.lamps.map(([cx, cy, rx, ry]) => ({
      halo: el('ellipse', { cx, cy, rx: rx * 2.1, ry: ry * 2.1, fill: `url(#${id})`, opacity: 0, style: 'mix-blend-mode:screen;pointer-events:none' }, svg),
      core: el('ellipse', { cx, cy, rx: rx * 1.02, ry: ry * 1.02, fill: `url(#${id})`, opacity: 0, style: 'pointer-events:none' }, svg),
    }));
    const dials = layout.dials.map((transform, i) => {
      const r = layout.radius[i];
      const g = el('g', { class: 'dial', transform }, svg);
      el('circle', { class: 'hit', r: r * 1.04 }, g);
      const shape = `M ${-r * 0.085} ${r * 0.24} L ${-r * 0.13} 0 L ${-r * 0.018} ${-r * 0.77} L ${r * 0.018} ${-r * 0.77} L ${r * 0.13} 0 L ${r * 0.085} ${r * 0.24} Z`;
      const shadow = el('path', { d: shape, class: 'needle-shadow' }, el('g', { transform: `translate(${r * 0.09} ${r * 0.11})` }, g));
      const needle = el('path', { d: shape, class: 'needle' }, g);
      el('circle', { r: r * 0.095, class: 'pin' }, g);
      return { g, needle, shadow };
    });
    return {
      dials,
      set(params) {
        params.forEach((v, i) => {
          const turn = `rotate(${angle(v).toFixed(2)})`;
          dials[i].needle.setAttribute('transform', turn);
          dials[i].shadow.setAttribute('transform', turn);
        });
      },
      // values: how strongly each lamp is lit, 0 to 1 (three hidden units, then the output).
      light(values) {
        values.forEach((v, i) => {
          const on = Math.max(0, Math.min(1, v));
          lamps[i].halo.setAttribute('opacity', (on * on * 0.8).toFixed(3));
          lamps[i].core.setAttribute('opacity', (on * 0.9).toFixed(3));
        });
      },
    };
  }

  root.Board = { DIALS, NAMES, SAYS, angle, flat, angled, draw };
})(globalThis);

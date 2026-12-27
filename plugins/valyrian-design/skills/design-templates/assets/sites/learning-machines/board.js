/* Draws the live needles and lamps over the photograph of the board (images/board.webp).
   The positions must match DIALS, IN, HID and OUTN in scene.py. */
(function (root) {
  'use strict';
  const DIALS = [[-2.3, 2.05], [-1.47, 1.19], [-2.94, 1.02], [-2.94, -1.02], [-1.47, -1.19], [-2.3, -2.05],
    [1.05, 3.05], [1.05, -0.72], [1.05, -3.05], [2.2, 1.25], [2.2, 0], [2.2, -1.25], [4.4, -1.45]];
  const SMALL = [6, 7, 8, 12];
  const HIDDEN = [[0, 2.5], [0, 0], [0, -2.5]];
  const OUT = [4.4, 0];
  const NAMES = ['w₁₁', 'w₁₂', 'w₂₁', 'w₂₂', 'w₃₁', 'w₃₂', 'b₁', 'b₂', 'b₃', 'v₁', 'v₂', 'v₃', 'c'];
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

  function draw(svg) {
    svg.setAttribute('viewBox', '-640 -400 1280 800');
    const defs = el('defs', {}, svg);
    const glow = el('radialGradient', { id: 'glow' }, defs);
    el('stop', { offset: '0', 'stop-color': '#ffd27a' }, glow);
    el('stop', { offset: '.6', 'stop-color': '#ff9d2e' }, glow);
    el('stop', { offset: '1', 'stop-color': '#ff9d2e', 'stop-opacity': '0' }, glow);
    const lamp = ([x, y], r) => el('circle', { cx: x * 100, cy: -y * 100, r, fill: 'url(#glow)', opacity: 0, style: 'mix-blend-mode:multiply' }, svg);
    const lamps = HIDDEN.map((at) => lamp(at, 46));
    lamps.push(lamp(OUT, 66));
    const dials = DIALS.map(([x, y], i) => {
      const r = SMALL.includes(i) ? 42 : 56.5;
      const g = el('g', { class: 'dial', transform: `translate(${x * 100} ${-y * 100})` }, svg);
      el('circle', { class: 'hit', r: r * 1.04 }, g);
      const shape = `M ${-r * 0.075} ${r * 0.24} L ${-r * 0.11} 0 L ${-r * 0.015} ${-r * 0.77} L ${r * 0.015} ${-r * 0.77} L ${r * 0.11} 0 L ${r * 0.075} ${r * 0.24} Z`;
      const shadow = el('path', { d: shape, class: 'needle-shadow' }, el('g', { transform: `translate(${r * 0.09} ${r * 0.11})` }, g));
      const needle = el('path', { d: shape, class: 'needle' }, g);
      el('circle', { r: r * 0.085, class: 'pin' }, g);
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
      light(values) { values.forEach((v, i) => lamps[i].setAttribute('opacity', (Math.max(0, v) * 0.85).toFixed(3))); },
    };
  }

  root.Board = { DIALS, NAMES, SAYS, angle, draw };
})(globalThis);

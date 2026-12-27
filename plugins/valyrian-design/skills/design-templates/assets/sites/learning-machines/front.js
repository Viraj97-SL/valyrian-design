/* The one-dial machine on the front page. */
(function () {
  'use strict';
  const { one } = globalThis.Net;
  const $ = (id) => document.getElementById(id);
  const input = $('w'), svg = $('curve'), say = $('say');
  const NS = 'http://www.w3.org/2000/svg';
  const add = (tag, attrs, text) => {
    const node = document.createElementNS(NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (text) node.textContent = text;
    svg.appendChild(node);
    return node;
  };
  const X = (w) => 20 + (w + 4) / 10 * 560;
  const Y = (l) => 260 - l / 4.8 * 220;

  add('line', { x1: 20, x2: 580, y1: 260, y2: 260, stroke: '#ffffff66' });
  for (let w = -4; w <= 6; w += 2) add('text', { x: X(w), y: 284, fill: '#cfe0d8', 'text-anchor': 'middle', 'font-size': 17 }, String(w).replace('-', '−'));
  add('text', { x: 20, y: 20, fill: '#cfe0d8', 'font-size': 17 }, 'loss (how wrong)');
  let d = '';
  for (let w = -4; w <= 6.001; w += 0.1) d += `${d ? 'L' : 'M'}${X(w).toFixed(1)} ${Y(one.loss(w)).toFixed(1)}`;
  add('path', { d, fill: 'none', stroke: '#e3bd63', 'stroke-width': 4 });
  const tangent = add('line', { stroke: '#fff', 'stroke-width': 2.5 });
  const dot = add('circle', { r: 12, fill: '#f5d88f', stroke: '#0a342a', 'stroke-width': 4 });
  const num = (v) => v.toFixed(2).replace('-', '−');

  function show() {
    const w = +input.value, loss = one.loss(w), slope = one.slope(w);
    dot.setAttribute('cx', X(w));
    dot.setAttribute('cy', Y(loss));
    const dx = 0.8;
    for (const [key, value] of [['x1', X(w - dx)], ['y1', Y(loss - slope * dx)], ['x2', X(w + dx)], ['y2', Y(loss + slope * dx)]]) tangent.setAttribute(key, value);
    $('o-w').textContent = num(w);
    $('o-loss').textContent = num(loss);
    $('o-slope').textContent = num(slope);
  }
  function words() {
    const slope = one.slope(+input.value);
    say.textContent = Math.abs(slope) < 0.02 ? 'The slope is almost flat. This is as good as one dial gets: two examples disagree with the rest.'
      : slope < 0 ? 'The slope is negative, so turning the dial up lowers the loss.' : 'The slope is positive, so turning the dial down lowers the loss.';
  }
  input.addEventListener('input', () => { show(); words(); });
  $('go').addEventListener('click', () => {
    const w = +input.value;
    input.value = Math.max(-4, Math.min(6, w - 2 * one.slope(w)));
    show(); words();
  });
  $('back').addEventListener('click', () => { input.value = -3; show(); words(); });
  show(); words();
})();

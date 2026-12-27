/* The front page: the live network in the first screen, and the one-dial machine. */
(function () {
  'use strict';
  const { Net, Board, HERO } = globalThis;
  const $ = (id) => document.getElementById(id);
  const data = Net.beads();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia($('narrow').media);
  const middle = [0, 0], edge = [0.8, 0];
  let seed = 13, params, steps, running = false, board;

  function show() {
    board.set(params);
    const near = Net.forward(params, ...middle), far = Net.forward(params, ...edge);
    board.light([...near.h, near.out]);
    const right = Net.correct(params, data);
    const text = `Step ${steps}: ${right} of ${data.length} beads right. The big lamp says a bead in the middle is ${Math.round(near.out * 100)}% blue, and one near the edge ${Math.round(far.out * 100)}%.`;
    // A screen reader hears the result, not every step on the way.
    $('hero-status').setAttribute('aria-live', running ? 'off' : 'polite');
    $('hero-status').textContent = text;
  }
  const build = () => { board = Board.draw($('live'), Board.angled(narrow.matches ? HERO.narrow : HERO.wide)); show(); };
  const done = () => Net.correct(params, data) === data.length && Net.loss(params, data) < 0.05;
  function halt() {
    running = false;
    $('hero-train').textContent = done() ? 'Trained. Start over' : 'Train it';
    show();
  }
  let last = 0;
  function frame(time) {
    if (!running) return;
    if (time - last >= (still.matches ? 600 : 50)) {
      last = time;
      const count = still.matches ? 100 : steps < 40 ? 1 : 5;
      for (let k = 0; k < count && !done(); k++) { params = Net.step(params, data, 1); steps++; }
      show();
      if (done() || steps >= 2000) { halt(); return; }
    }
    requestAnimationFrame(frame);
  }
  const restart = () => { params = Net.start(seed); steps = 0; };
  $('hero-train').addEventListener('click', () => {
    if (running) { halt(); return; }
    if (done() || steps >= 2000) restart();
    running = true;
    $('hero-train').textContent = 'Pause';
    requestAnimationFrame(frame);
  });
  $('hero-again').addEventListener('click', () => { seed++; restart(); halt(); });
  narrow.addEventListener('change', build);
  restart();
  build();
  $('hero-train').hidden = $('hero-again').hidden = false;
})();

/* The one-dial machine. */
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

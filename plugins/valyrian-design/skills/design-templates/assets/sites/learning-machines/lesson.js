/* The experiment and the question of lesson 1. The maths is in net.js, the dials in board.js. */
(function () {
  'use strict';
  const { Net, Board, Tray } = globalThis;
  const $ = (id) => document.getElementById(id);

  $('quiz').addEventListener('submit', (event) => {
    event.preventDefault();
    for (const n of [1, 2, 3]) {
      const choice = event.target.querySelector(`input[name=q${n}]:checked`);
      $(`a${n}`).textContent = choice ? choice.dataset.say : 'Choose an answer first.';
    }
  });

  const data = Net.beads();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = $('needles'), canvas = $('tray'), chart = $('chart'), upright = matchMedia('(max-width:700px)');
  let board;
  let seed = 3, params, history, steps, running = false, chosen = 0;
  const probe = { x1: 0, x2: 0 };
  const num = (v, places = 2) => (Math.abs(v) < 0.5 / 10 ** places ? 0 : v).toFixed(places).replace('-', '−');
  const rate = () => +$('rate').value;

  function reset() {
    params = Net.start(seed);
    history = [Net.loss(params, data)];
    steps = 0;
    render();
  }
  function advance(count) {
    for (let k = 0; k < count; k++) {
      params = Net.step(params, data, rate());
      steps++;
      history.push(Net.loss(params, data));
    }
  }

  function drawTray() {
    Tray.paint(canvas, (x1, x2) => Net.forward(params, x1, x2).out);
    const ctx = canvas.getContext('2d'), x = (probe.x1 + 1) * 200, y = (1 - probe.x2) * 200;
    ctx.strokeStyle = '#0c231e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 2 * Math.PI);
    ctx.moveTo(x - 17, y); ctx.lineTo(x - 6, y); ctx.moveTo(x + 6, y); ctx.lineTo(x + 17, y);
    ctx.moveTo(x, y - 17); ctx.lineTo(x, y - 6); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 17);
    ctx.stroke();
  }

  function drawChart() {
    const top = Math.max(0.8, ...history), n = history.length - 1, span = Math.max(20, n);
    const stride = Math.max(1, Math.ceil(history.length / 300));
    const X = (i) => 34 + i / span * 276, Y = (v) => 150 - v / top * 138;
    let d = '';
    for (let i = 0; i <= n; i += stride) d += `${d ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(history[i]).toFixed(1)}`;
    d += `L${X(n).toFixed(1)} ${Y(history[n]).toFixed(1)}`;
    chart.innerHTML = `<g stroke="#c6d2cc" fill="none"><path d="M34 12V150H310"/><path d="M34 ${Y(0.69)}H310" stroke-dasharray="4 4"/></g>
      <g fill="#3f5a53" font-size="12"><text x="0" y="154">${Y(0.69) < 138 ? 0 : ''}</text><text x="0" y="${Y(0.69) + 4}">0.69</text><text x="34" y="168">start</text><text x="310" y="168" text-anchor="end">${span} steps</text><text x="310" y="${Y(0.69) - 6}" text-anchor="end">pure guessing</text></g>
      <path d="${d}" fill="none" stroke="#0f4a3c" stroke-width="3"/><circle cx="${X(n)}" cy="${Y(history[n])}" r="4.5" fill="#0f4a3c"/>`;
  }

  function lamps() {
    const { h, out } = Net.forward(params, probe.x1, probe.x2);
    board.light([...h, out]);
    $('probe').innerHTML = `At x<sub>1</sub> = ${num(probe.x1)}, x<sub>2</sub> = ${num(probe.x2)} the network says ${Math.round(out * 100)}% blue.`;
  }

  function render() {
    board.set(params);
    lamps();
    drawTray();
    drawChart();
    const gradient = Net.gradient(params, data);
    const loss = history[history.length - 1], right = Net.correct(params, data);
    $('loss').textContent = loss.toFixed(3);
    let said = `${right} of ${data.length} beads right after ${steps} ${steps === 1 ? 'step' : 'steps'}.`;
    if (right === data.length) said += ' Every bead is sorted.';
    else if (steps >= 300 && loss > 0.68) said += ' Stuck: the answers are no better than guessing, and the slopes are too small to move. Press “New random start”.';
    if (steps && loss > history[history.length - 2] + 1e-6) said += ' The loss went up on the last step: the step was too large.';
    if (!running) $('score').textContent = said;
    $('d-name').textContent = Board.NAMES[chosen];
    $('d-says').textContent = `The ${Board.SAYS[chosen]}.`;
    $('pick').value = chosen;
    $('d-value').textContent = num(params[chosen]);
    $('d-slope').textContent = num(gradient[chosen], 4);
    $('d-change').textContent = num(-rate() * gradient[chosen], 4);
    $('d-steps').textContent = steps;
    board.dials.forEach(({ g }, i) => {
      g.classList.toggle('on', i === chosen);
      g.setAttribute('aria-valuenow', params[i].toFixed(2));
    });
    if (document.querySelector('.bench details').open) {
      $('rows').innerHTML = params.map((v, i) => `<tr><th scope="row">${Board.NAMES[i]}</th><td>${Board.SAYS[i]}</td><td>${num(v)}</td><td>${num(gradient[i], 4)}</td></tr>`).join('');
    }
  }

  let limit = 3000;
  function stop() {
    running = false;
    $('train').textContent = 'Train';
    render();
  }
  let last = 0;
  function frame(time) {
    if (!running) return;
    const wait = still.matches ? 500 : 60;
    if (time - last >= wait) {
      last = time;
      // Slow at first, so that the first moves can be seen; faster later.
      const count = still.matches ? 40 : steps < 30 || rate() >= 10 ? 1 : 6;
      advance(Math.min(count, limit - steps));
      render();
      if (steps >= limit || (Net.correct(params, data) === data.length && history[history.length - 1] < 0.05)) { stop(); return; }
    }
    requestAnimationFrame(frame);
  }

  function run(upTo) {
    limit = upTo;
    running = true;
    $('train').textContent = 'Pause';
    $('score').textContent = 'Training…';
    requestAnimationFrame(frame);
  }
  $('train').addEventListener('click', () => {
    if (running) { stop(); return; }
    if (steps >= 3000) { history = [history[history.length - 1]]; steps = 0; }
    run(steps >= limit && limit < 3000 ? steps + limit : 3000);
  });
  // The two ways it goes wrong: a rate far too large, and a start (473) that ends on flat ground.
  function show(start, pace, upTo) {
    running = false;
    seed = start;
    $('rate').value = pace;
    reset();
    $('needles').scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
    run(upTo);
  }
  $('big').addEventListener('click', () => show(3, '30', 60));
  $('stuck').addEventListener('click', () => show(473, '1', 600));
  $('one').addEventListener('click', () => { running = false; advance(1); stop(); });
  $('again').addEventListener('click', () => { running = false; seed++; limit = 3000; reset(); stop(); });
  $('rate').addEventListener('change', render);
  document.querySelector('.bench details').addEventListener('toggle', render);

  function turn(i, value) {
    chosen = i;
    params = params.slice();
    params[i] = Math.max(-12, Math.min(12, value));
    history.push(Net.loss(params, data));
    render();
  }
  Board.NAMES.forEach((name, i) => $('pick').add(new Option(`${name}, ${Board.SAYS[i]}`, i)));
  $('pick').addEventListener('change', () => { chosen = +$('pick').value; render(); });
  $('down').addEventListener('click', () => { running = false; $('train').textContent = 'Train'; turn(chosen, params[chosen] - 0.5); });
  $('up').addEventListener('click', () => { running = false; $('train').textContent = 'Train'; turn(chosen, params[chosen] + 0.5); });

  // The board is drawn again when a phone is turned or a window narrowed.
  function build() {
    board = Board.draw(svg, Board.flat(upright.matches));
    board.dials.forEach(({ g }, i) => {
      for (const [key, value] of Object.entries({ tabindex: 0, role: 'slider', 'aria-label': `${Board.NAMES[i]}, ${Board.SAYS[i]}`, 'aria-valuemin': -12, 'aria-valuemax': 12 })) g.setAttribute(key, value);
      g.addEventListener('focus', () => { chosen = i; render(); });
      g.addEventListener('keydown', (e) => {
        const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        turn(i, params[i] + by);
      });
      // A tap chooses the dial. A sideways drag turns it, so that an upward swipe still scrolls the page on a phone.
      g.addEventListener('pointerdown', (e) => {
        chosen = i;
        const x = e.clientX, y = e.clientY, from = params[i], touch = e.pointerType === 'touch';
        if (!touch) g.setPointerCapture(e.pointerId);
        render();
        const move = (ev) => turn(i, from + (touch ? ev.clientX - x : y - ev.clientY) / 20);
        const end = () => { for (const type of ['pointermove', 'pointerup', 'pointercancel']) g.removeEventListener(type, type === 'pointermove' ? move : end); };
        g.addEventListener('pointermove', move);
        g.addEventListener('pointerup', end);
        g.addEventListener('pointercancel', end);
      });
    });
  }
  upright.addEventListener('change', () => { build(); render(); });

  function setProbe(x1, x2) {
    probe.x1 = x1; probe.x2 = x2;
    $('px').value = x1; $('py').value = x2;
    lamps(); drawTray();
  }
  const point = (e) => {
    const r = canvas.getBoundingClientRect(), clamp = (v) => Math.max(-1, Math.min(1, v));
    setProbe(clamp((e.clientX - r.left) / r.width * 2 - 1), clamp(1 - (e.clientY - r.top) / r.height * 2));
  };
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  for (const id of ['px', 'py']) $(id).addEventListener('input', () => setProbe(+$('px').value, +$('py').value));

  build();
  reset();
})();

/* The experiment and the question of lesson 1. The maths is in net.js, the dials in board.js. */
(function () {
  'use strict';
  const { Net, Board } = globalThis;
  const $ = (id) => document.getElementById(id);

  $('quiz').addEventListener('submit', (event) => {
    event.preventDefault();
    const choice = new FormData(event.target).get('q');
    $('answer').textContent = !choice ? 'Choose an answer first.'
      : choice === 'b' ? 'Yes. The change is −0.5 × 0.4 = −0.2, so 1.5 becomes 1.3.'
        : choice === 'a' ? 'Not quite. A positive slope means turning up makes the loss larger, so the step goes down: 1.5 − 0.5 × 0.4.'
          : 'Not quite. 1.1 is what a step size of 1 would give. Here the change is 0.5 × 0.4.';
  });

  const data = Net.beads();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = $('needles'), board = Board.draw(svg), canvas = $('tray'), ctx = canvas.getContext('2d'), chart = $('chart');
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

  const FIELD = 50;
  const small = document.createElement('canvas');
  small.width = small.height = FIELD;
  function drawTray() {
    const sctx = small.getContext('2d'), image = sctx.createImageData(FIELD, FIELD);
    for (let row = 0; row < FIELD; row++) {
      for (let col = 0; col < FIELD; col++) {
        const p = Net.forward(params, (col + 0.5) / FIELD * 2 - 1, 1 - (row + 0.5) / FIELD * 2).out;
        const to = p > 0.5 ? [122, 160, 230] : [236, 146, 128], k = Math.abs(p - 0.5) * 2, i = (row * FIELD + col) * 4;
        for (let c = 0; c < 3; c++) image.data[i + c] = 240 + (to[c] - 240) * k;
        image.data[i + 3] = 255;
      }
    }
    sctx.putImageData(image, 0, 0);
    ctx.drawImage(small, 0, 0, 400, 400);
    const at = (d) => [(d.x1 + 1) * 200, (1 - d.x2) * 200];
    for (const d of data) {
      const [x, y] = at(d);
      ctx.beginPath();
      if (d.y) ctx.arc(x, y, 6, 0, 2 * Math.PI);
      else { ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath(); }
      ctx.fillStyle = d.y ? '#1b4aab' : '#b22d1a';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.fill(); ctx.stroke();
    }
    const [x, y] = at(probe);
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
      <g fill="#3f5a53" font-size="12"><text x="0" y="154">0</text><text x="0" y="${Y(0.69) + 4}">0.69</text><text x="34" y="168">start</text><text x="310" y="168" text-anchor="end">${span} steps</text><text x="310" y="${Y(0.69) - 6}" text-anchor="end">pure guessing</text></g>
      <path d="${d}" fill="none" stroke="#0f4a3c" stroke-width="3"/><circle cx="${X(n)}" cy="${Y(history[n])}" r="4.5" fill="#0f4a3c"/>`;
  }

  function lamps() {
    const { h, out } = Net.forward(params, probe.x1, probe.x2);
    board.light([...h, out]);
    $('probe').textContent = `At x₁ = ${num(probe.x1)}, x₂ = ${num(probe.x2)} the network says ${Math.round(out * 100)}% blue.`;
  }

  function render() {
    board.set(params);
    lamps();
    drawTray();
    drawChart();
    const gradient = Net.gradient(params, data);
    const loss = history[history.length - 1], right = Net.correct(params, data);
    $('loss').textContent = loss.toFixed(3);
    const said = `${right} of ${data.length} beads right after ${steps} ${steps === 1 ? 'step' : 'steps'}.${right === data.length ? ' Every bead is sorted.' : ''}`;
    if (!running || right === data.length) $('score').textContent = said;
    $('d-name').textContent = Board.NAMES[chosen];
    $('d-wrt').textContent = Board.NAMES[chosen];
    $('d-says').textContent = `The ${Board.SAYS[chosen]}.`;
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
      advance(still.matches ? 40 : steps < 30 ? 1 : 6);
      render();
      if (steps >= 3000 || (Net.correct(params, data) === data.length && history[history.length - 1] < 0.05)) { stop(); return; }
    }
    requestAnimationFrame(frame);
  }

  $('train').addEventListener('click', () => {
    if (running) { stop(); return; }
    running = true;
    $('train').textContent = 'Pause';
    if (steps >= 3000) { history = [history[history.length - 1]]; steps = 0; }
    requestAnimationFrame(frame);
  });
  $('one').addEventListener('click', () => { running = false; advance(1); stop(); });
  $('again').addEventListener('click', () => { running = false; seed++; reset(); stop(); });
  $('rate').addEventListener('change', render);
  document.querySelector('.bench details').addEventListener('toggle', render);

  function turn(i, value) {
    chosen = i;
    params = params.slice();
    params[i] = Math.max(-12, Math.min(12, value));
    history.push(Net.loss(params, data));
    render();
  }
  board.dials.forEach(({ g }, i) => {
    for (const [key, value] of Object.entries({ tabindex: 0, role: 'slider', 'aria-label': `${Board.NAMES[i]}, ${Board.SAYS[i]}`, 'aria-valuemin': -12, 'aria-valuemax': 12 })) g.setAttribute(key, value);
    g.addEventListener('focus', () => { chosen = i; render(); });
    g.addEventListener('keydown', (e) => {
      const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      turn(i, params[i] + by);
    });
    g.addEventListener('pointerdown', (e) => {
      chosen = i;
      g.setPointerCapture(e.pointerId);
      const y = e.clientY, from = params[i];
      render();
      const move = (ev) => turn(i, from + (y - ev.clientY) / 20);
      const end = () => { g.removeEventListener('pointermove', move); g.removeEventListener('lostpointercapture', end); };
      g.addEventListener('pointermove', move);
      g.addEventListener('lostpointercapture', end);
    });
  });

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

  reset();
})();

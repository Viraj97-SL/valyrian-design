/* The small live figures beside the four steps of the theory, and the tray picture that the bench shares. */
(function () {
  'use strict';
  const { Net } = globalThis;
  const $ = (id) => document.getElementById(id);
  const data = Net.beads();
  const num = (v, places = 2) => (Math.abs(v) < 0.5 / 10 ** places ? 0 : v).toFixed(places).replace('-', '−');

  // Shade the tray by the chance of "blue" everywhere, then lay the beads on it.
  const FIELD = 80;
  const small = document.createElement('canvas');
  small.width = small.height = FIELD;
  function paint(canvas, chance) {
    const sctx = small.getContext('2d'), image = sctx.createImageData(FIELD, FIELD), ctx = canvas.getContext('2d');
    for (let row = 0; row < FIELD; row++) {
      for (let col = 0; col < FIELD; col++) {
        const p = chance((col + 0.5) / FIELD * 2 - 1, 1 - (row + 0.5) / FIELD * 2);
        const to = p > 0.5 ? [122, 160, 230] : [236, 146, 128], k = Math.abs(p - 0.5) * 2, i = (row * FIELD + col) * 4;
        for (let c = 0; c < 3; c++) image.data[i + c] = 240 + (to[c] - 240) * k;
        image.data[i + 3] = 255;
      }
    }
    sctx.putImageData(image, 0, 0);
    ctx.drawImage(small, 0, 0, 400, 400);
    for (const d of data) {
      const x = (d.x1 + 1) * 200, y = (1 - d.x2) * 200;
      ctx.beginPath();
      if (d.y) ctx.arc(x, y, 6, 0, 2 * Math.PI);
      else { ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath(); }
      ctx.fillStyle = d.y ? '#1b4aab' : '#b22d1a';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.fill(); ctx.stroke();
    }
  }
  // The line where w1*x1 + w2*x2 + b = 0, drawn across the tray.
  function line(canvas, w1, w2, b, label, dashed) {
    if (!w1 && !w2) return;
    const ctx = canvas.getContext('2d');
    const at = (x1, x2) => [(x1 + 1) * 200, (1 - x2) * 200];
    const n = w1 * w1 + w2 * w2, x = -b * w1 / n, y = -b * w2 / n, len = 4 / Math.sqrt(n);
    ctx.save();
    ctx.strokeStyle = '#0c231e';
    ctx.lineWidth = dashed ? 1.5 : 3.5;
    ctx.setLineDash(dashed ? [8, 8] : []);
    ctx.beginPath();
    ctx.moveTo(...at(x - w2 * len, y + w1 * len));
    ctx.lineTo(...at(x + w2 * len, y - w1 * len));
    ctx.stroke();
    if (label) {
      const [px, py] = at(x, y);
      ctx.fillStyle = '#0c231e'; ctx.beginPath(); ctx.arc(px, py, 12, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 16px Madefor, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, px, py + 1);
    }
    ctx.restore();
  }
  globalThis.Tray = { paint, line };

  // Figure 1: one unit, one line.
  function one() {
    const [w1, w2, b] = ['f1-w1', 'f1-w2', 'f1-b'].map((id) => +$(id).value);
    for (const id of ['f1-w1', 'f1-w2', 'f1-b']) $(`${id}-o`).textContent = num(+$(id).value, 1);
    paint($('f1'), (x, y) => (Math.tanh(w1 * x + w2 * y + b) + 1) / 2);
    line($('f1'), w1, w2, b);
    const right = data.filter((d) => (w1 * d.x1 + w2 * d.x2 + b > 0 ? 1 : 0) === d.y).length;
    $('f1-say').textContent = `This line puts ${right} of 80 beads on the correct side.`;
  }

  // Figure 2: three units with fixed lines; the visitor says which take part and where the bar is.
  const fence = Net.fence();
  function three() {
    const on = [0, 1, 2].map((j) => $(`f2-u${j + 1}`).checked);
    const bar = +$('f2-bar').value;
    $('f2-bar-o').textContent = num(bar, 1);
    const sum = (x, y) => Net.forward(fence, x, y).h.reduce((s, h, j) => s + (on[j] ? h : 0), 0);
    const chance = (x, y) => 1 / (1 + Math.exp(-3 * (sum(x, y) - bar)));
    paint($('f2'), chance);
    for (let j = 0; j < 3; j++) line($('f2'), fence[2 * j], fence[2 * j + 1], fence[6 + j], String(j + 1), !on[j]);
    const right = data.filter((d) => (chance(d.x1, d.x2) > 0.5 ? 1 : 0) === d.y).length;
    $('f2-say').textContent = `${on.filter(Boolean).length} of 3 lines in use: ${right} of 80 beads correct.`;
  }

  const NS = 'http://www.w3.org/2000/svg';
  const plot = (svg, fn, { from, to, top, at, ticks, xlabel }) => {
    const X = (v) => 36 + (v - from) / (to - from) * 344, Y = (v) => 230 - Math.min(v, top) / top * 200;
    let d = '';
    for (let i = 0; i <= 160; i++) { const v = from + (to - from) * i / 160; if (fn(v) <= top) d += `${d ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(fn(v)).toFixed(1)}`; }
    svg.setAttribute('viewBox', '0 0 400 270');
    svg.innerHTML = `<path d="M36 20V230H384" fill="none" stroke="#c6d2cc"/>
      <g fill="#3f5a53" font-size="14">${ticks.map((t) => `<text x="${X(t)}" y="248" text-anchor="middle">${num(t, t % 1 ? 1 : 0)}</text>`).join('')}
      <text x="36" y="14">loss</text><text x="380" y="266" text-anchor="end">${xlabel}</text><text x="28" y="234" text-anchor="end">0</text><text x="28" y="${Y(top) + 6}" text-anchor="end">${top}</text></g>
      <path d="${d}" fill="none" stroke="#0f4a3c" stroke-width="3.5"/>
      <circle cx="${X(at)}" cy="${Y(fn(at))}" r="8" fill="#e3bd63" stroke="#0c231e" stroke-width="3"/>`;
    return { X, Y };
  };

  // Figure 3: the loss of one bead as the network's answer moves.
  function lossFigure() {
    const blue = $('f3-blue').checked, p = +$('f3-p').value;
    const loss = (v) => -Math.log(blue ? v : 1 - v);
    plot($('f3'), loss, { from: 0.01, to: 0.99, top: 5, at: p, ticks: [0.1, 0.5, 0.9], xlabel: 'p, the chance it gave to blue' });
    $('f3-p-o').textContent = num(p);
    $('f3-say').textContent = `The bead is ${blue ? 'blue' : 'red'} and the network says ${Math.round(p * 100)}% blue. Loss = −ln(${num(blue ? p : 1 - p)}) = ${num(loss(p))}.`;
  }

  // Figure 4: the loss over all 80 beads as one dial turns, the other twelve held still.
  let trained = Net.start(3);
  for (let i = 0; i < 100; i++) trained = Net.step(trained, data, 1);
  function four() {
    const i = +$('f4-dial').value, value = +$('f4-v').value;
    const at = (v) => { const p = trained.slice(); p[i] = v; return p; };
    const loss = (v) => Net.loss(at(v), data);
    const slope = Net.gradient(at(value), data)[i];
    const nudged = (loss(value + 0.001) - loss(value - 0.001)) / 0.002;
    const { X, Y } = plot($('f4'), loss, { from: -8, to: 8, top: 3, at: value, ticks: [-8, -4, 0, 4, 8], xlabel: 'the value on the dial' });
    const tangent = document.createElementNS(NS, 'path');
    tangent.setAttribute('d', `M${X(value - 2)} ${Y(Math.max(0, loss(value) - 2 * slope))}L${X(value + 2)} ${Y(Math.max(0, loss(value) + 2 * slope))}`);
    tangent.setAttribute('stroke', '#b22d1a'); tangent.setAttribute('stroke-width', '2.5');
    $('f4').appendChild(tangent);
    $('f4-v-o').textContent = num(value, 1);
    $('f4-say').textContent = `Loss ${num(loss(value), 3)}. Slope by the chain rule ${num(slope, 4)}. Slope by nudging the dial by 0.001 each way ${num(nudged, 4)}.`;
  }

  const wire = (ids, draw) => { for (const id of ids) $(id).addEventListener('input', draw); draw(); };
  wire(['f1-w1', 'f1-w2', 'f1-b'], one);
  wire(['f2-u1', 'f2-u2', 'f2-u3', 'f2-bar'], three);
  wire(['f3-blue', 'f3-red', 'f3-p'], lossFigure);
  $('f4-dial').addEventListener('input', () => { $('f4-v').value = trained[+$('f4-dial').value]; four(); });
  $('f4-v').value = trained[9];
  wire(['f4-v'], four);
})();

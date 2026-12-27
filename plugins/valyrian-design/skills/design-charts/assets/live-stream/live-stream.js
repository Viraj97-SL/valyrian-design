// Live stream as a drum recorder: a pen on moving chart paper, a state ribbon, and a stale state.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, grain } from '../_ml-shared/ui.js';

const font = (f) => new URL(f, import.meta.url).href;

export const clock = (t) => {
  const s = Math.floor(((t % 86400) + 86400) % 86400);
  return [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
};

/** Unbroken runs of one state. A gap in time longer than `gap` seconds ends a run. */
export function stateRuns(points, gap = 2) {
  const runs = [];
  for (const p of points) {
    const last = runs[runs.length - 1];
    if (last && last.state === p.state && p.t - last.to <= gap) last.to = p.t;
    else {
      if (last && p.t - last.to <= gap) last.to = p.t;
      runs.push({ state: p.state, from: p.t, to: p.t });
    }
  }
  return runs;
}

export function streamFinding(points, { now, staleAfter = 5, states = {}, unit = '' } = {}) {
  if (!points.length) return 'Waiting for the first reading.';
  const last = points[points.length - 1];
  const age = (now ?? last.t) - last.t;
  if (age > staleAfter) return `No new reading for ${age < 120 ? `${num(age)} seconds` : `${num(age / 60)} minutes`}. The last was at ${clock(last.t)}.`;
  const runs = stateRuns(points);
  const run = runs[runs.length - 1];
  const name = (s) => states[s] ?? s;
  // A slow stretch that runs straight into an outage is one spell, not two.
  const bad = runs.filter((r, i) => r.state !== 'ok' && (!i || runs[i - 1].state === 'ok')).length;
  if (run.state !== 'ok') return `${name(run.state)} since ${clock(run.from)}${last.value === null ? '' : `, now ${num(last.value)} ${unit}`}.`;
  if (!bad) return `${name('ok')}: ${`${num(last.value)} ${unit}`.trim()}, with no trouble in this window.`;
  return `${name('ok')} again since ${clock(run.from)}, after ${bad} spell${bad === 1 ? '' : 's'} of trouble in this window.`;
}

const css = `
.mlc-live{--case:#e6e8e4;--caseink:#1d2426;--casemute:#4a5456;--paper:#f2ead6;--ink:#2a241a;--mute:#5d5443;--grid:rgba(150,70,40,.2);--grid2:rgba(150,70,40,.42);--pen:#173a8c;--ok:#d7ceb6;--slow:#c9801b;--down:#8f1d12;--focus:#8a4b00;--bezel:#9aa2a5;
 color:var(--caseink);background:var(--grain),linear-gradient(104deg,#fbfcfa 0%,#e6e8e4 40%,#cdd1cd 100%);padding:clamp(.9rem,2.6vw,1.8rem) clamp(.7rem,2.4vw,1.8rem) clamp(.7rem,2vw,1.2rem);border-radius:14px;box-shadow:inset 2px 2px 0 #fff,inset -2px -2px 3px rgba(60,75,80,.3),22px 30px 48px -20px rgba(10,40,45,.55),5px 7px 14px -6px rgba(10,40,45,.4);font-family:'Space Mono ML',ui-monospace,monospace}
.mlc-live[data-theme=dark]{--case:#2d4450;--caseink:#f0f2ef;--casemute:#c0ced3;--focus:#ffcf70;--bezel:#6d7c83;background:var(--grain),linear-gradient(104deg,#3c5966 0%,#2d4450 40%,#1c2d36 100%);box-shadow:inset 1px 1px 0 rgba(255,255,255,.25),22px 30px 48px -20px #000;--paper:#2b2820;--ink:#ece3cc;--mute:#b5ab95;--grid:rgba(240,190,150,.13);--grid2:rgba(240,190,150,.3);--pen:#9cc0ff;--ok:#5a5446;--slow:#e3a23f;--down:#ff7a66}
.mlc-live .kicker{font-size:.8rem;color:var(--casemute)}
.mlc-live .finding{font:700 clamp(1.15rem,.85rem + 1.2vw,1.7rem)/1.25 'Space Mono ML',ui-monospace,monospace;letter-spacing:-.02em;margin:.25rem 0 .3rem;min-height:2.5em}
.mlc-live .sub{font-size:.8rem;color:var(--casemute)}
.mlc-live .drum{position:relative;margin-top:.8rem;border-radius:4px;background:var(--grain2),var(--paper);box-shadow:0 0 0 5px var(--bezel),0 0 0 6px rgba(0,0,0,.35),inset 0 0 0 1px rgba(0,0,0,.3);overflow:hidden;outline-offset:8px}
/* The paper turns over a drum: it falls into shadow at top and bottom. */
.mlc-live .drum::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(100deg,rgba(255,250,235,.28),rgba(255,250,235,0) 35%,rgba(30,20,5,.16)),linear-gradient(rgba(20,10,0,.2),transparent 12%,transparent 86%,rgba(20,10,0,.26))}
.mlc-live .drum.stale{filter:grayscale(1)}
.mlc-live .stamp{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%) rotate(-6deg);z-index:1;font-weight:700;font-size:clamp(1.2rem,3vw,2.2rem);letter-spacing:.16em;color:var(--down);border:4px double var(--down);padding:.2rem 1rem;background:var(--paper);white-space:nowrap}
.mlc-live text{font-family:'Space Mono ML',ui-monospace,monospace;font-size:12.5px;fill:var(--mute)}
.mlc-live text.hand{font-family:'Caveat ML',cursive;font-size:20px;font-weight:600;fill:var(--ink)}
.mlc-live .controls{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;margin:1rem 0 .2rem;font-size:.82rem}
.mlc-live button{font:700 .82rem 'Space Mono ML',ui-monospace,monospace;color:#1d1609;background:linear-gradient(#f0d9a0,#b8934c);border:0;border-radius:4px;padding:.3rem .9rem;min-height:32px;cursor:pointer;box-shadow:0 2px 0 #6c5325,0 3px 6px rgba(0,0,0,.5)}
.mlc-live .key{display:flex;flex-wrap:wrap;gap:.3rem 1rem;color:var(--casemute)}
.mlc-live .key i{display:inline-block;width:14px;height:10px;margin-right:.4rem;border:1px solid var(--casemute)}
.mlc-live .reading{min-height:1.5em;font-size:.8rem}
.mlc-live summary,.mlc-live table{color:var(--caseink)}
.mlc-live .foot{color:var(--casemute);--rule:rgba(239,232,216,.18);--ink:var(--caseink)}
.mlc-live[data-plain] .drum{background:transparent;box-shadow:0 0 0 1px var(--rule)}
.mlc-live[data-plain] .drum::after{display:none}
.mlc-live .note{font-size:.78rem;max-width:64em}
`;

const WINDOW = 180;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const unit = data.unit ?? '';
  const states = { ok: 'OK', slow: 'Slow', down: 'Down', ...data.states };
  const all = data.points.filter((p) => Number.isFinite(p.t));
  if (!all.length) throw new Error('No reading has a time.');
  const last = all[all.length - 1];
  const now = data.now ?? last.t;
  const points = all.filter((p) => p.t > now - WINDOW);
  const narrow = width < 600;
  const stale = now - last.t > (data.staleAfter ?? 5);
  ctx.say(streamFinding(all.filter((p) => p.t > last.t - WINDOW), { now, staleAfter: data.staleAfter, states, unit }),
    `${data.name ?? 'Value'} in ${unit}, the last ${num(WINDOW / 60)} minutes. The pen is at the right-hand edge.`);

  const H = narrow ? 300 : 390, ribbon = 26;
  const right = narrow ? 14 : 26, left = 44;
  const x = scaleLinear([now - WINDOW, now], [left, width - right]);
  const values = all.slice(-WINDOW).map((p) => p.value).filter(Number.isFinite);
  const limit = Number.isFinite(data.limit) ? data.limit : null;
  const top = Math.max(limit ?? 0, ...values, 1), bottom = Math.min(0, ...values);
  const y = scaleLinear([bottom, top * 1.08], [H - ribbon - 30, 14]).nice(4);

  const s = svg('svg', { width, height: H, 'aria-hidden': 'true' });
  // Printed chart paper: fine lines, heavier every fifth, moving with time.
  for (const v of y.ticks(20)) s.append(svg('line', { x1: 0, x2: width, y1: y(v), y2: y(v), style: 'stroke:var(--grid)' }));
  for (const v of y.ticks(4)) s.append(svg('line', { x1: 0, x2: width, y1: y(v), y2: y(v), style: 'stroke:var(--grid2)' }), svg('text', { x: 4, y: y(v) - 3 }, num(v)));
  for (let t = Math.ceil((now - WINDOW) / 6) * 6; t <= now; t += 6) {
    const major = t % 30 === 0;
    s.append(svg('line', { x1: x(t), x2: x(t), y1: 0, y2: H - 22, style: `stroke:var(${major ? '--grid2' : '--grid'})` }));
    if (t % (narrow ? 60 : 30) === 0 && x(t) > left + 24 && x(t) < width - right - 24) s.append(svg('text', { x: x(t), y: H - 7, 'text-anchor': 'middle' }, clock(t)));
  }
  if (limit !== null) s.append(svg('line', { x1: left, x2: width, y1: y(limit), y2: y(limit), style: 'stroke:var(--down);stroke-width:1.3;stroke-dasharray:8 5' }), svg('text', { class: 'hand', x: left + 6, y: y(limit) - 6, style: 'fill:var(--down)' }, `limit ${num(limit)} ${unit}`));
  let d = '', pen = false, prev = null;
  for (const p of points) {
    if (!Number.isFinite(p.value) || (prev !== null && p.t - prev > 2)) pen = false;
    prev = p.t;
    if (!Number.isFinite(p.value)) continue;
    d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.value).toFixed(1)}`;
    pen = true;
  }
  s.append(svg('path', { d, style: 'fill:none;stroke:var(--pen);stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round' }));
  // The state ribbon along the foot. Slow is hatched and down is solid with its name written in.
  const uid = (options.uid ??= `v${Math.random().toString(36).slice(2, 7)}`);
  s.append(svg('defs', {}, svg('pattern', { id: `${uid}-h`, patternUnits: 'userSpaceOnUse', width: 5, height: 5, patternTransform: 'rotate(45)' }, svg('rect', { width: 5, height: 5, style: 'fill:var(--slow)' }), svg('line', { x1: 0, y1: 0, x2: 0, y2: 5, style: 'stroke:var(--paper);stroke-width:1.6' }))));
  const ry = H - ribbon - 22;
  for (const run of stateRuns(points)) {
    const a = Math.max(left, x(run.from)), b = x(run.to);
    const fill = run.state === 'ok' ? 'var(--ok)' : run.state === 'slow' ? `url(#${uid}-h)` : 'var(--down)';
    s.append(svg('rect', { x: a, y: ry, width: Math.max(1, b - a), height: ribbon - 8, style: `fill:${fill}` }));
    if (run.state !== 'ok' && b - a > states[run.state].length * 8 + 8) s.append(svg('text', { x: (a + b) / 2, y: ry + 13, 'text-anchor': 'middle', style: 'fill:var(--paper);font-weight:700;paint-order:stroke;stroke:var(--down);stroke-width:3px' }, states[run.state]));
  }
  // The pen arm and nib.
  const tip = [...points].reverse().find((p) => Number.isFinite(p.value));
  if (tip && !stale && Number.isFinite(last.value)) {
    s.append(svg('path', { d: `M${width} ${y(tip.value) - 7}L${x(tip.t)} ${y(tip.value)}L${width} ${y(tip.value) + 7}Z`, style: 'fill:#b8934c;stroke:#5a431a;stroke-width:.8' }),
      svg('circle', { cx: x(tip.t), cy: y(tip.value), r: 3, style: 'fill:var(--pen)' }));
  }

  const drum = el('div', { class: `drum${stale ? ' stale' : ''}`, tabindex: '0', role: 'group', 'data-key': 'drum', 'aria-label': `${data.name ?? 'Value'} strip chart. Left and right arrows step through the readings.` }, s, stale ? el('div', { class: 'stamp' }, 'STALE') : null);
  const reading = el('p', { class: 'reading' }, options.reading ?? 'Point at the paper, or focus it and use the arrow keys, to read a moment.');
  const cursor = svg('line', { y1: 0, y2: H - 22, style: 'stroke:var(--ink);display:none' });
  s.append(cursor);
  const show = (t) => {
    let best = points[0];
    for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
    if (!best) return;
    options.at = best.t;
    cursor.setAttribute('x1', x(best.t));
    cursor.setAttribute('x2', x(best.t));
    cursor.style.display = '';
    reading.textContent = options.reading = `${clock(best.t)}: ${Number.isFinite(best.value) ? `${num(best.value)} ${unit}` : 'no reading'}, ${states[best.state] ?? best.state}.`;
  };
  for (const type of ['pointermove', 'pointerdown']) drum.addEventListener(type, (e) => show(x.invert(e.clientX - drum.getBoundingClientRect().left)));
  drum.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageDown: -30, PageUp: 30, Home: -WINDOW, End: WINDOW }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    show(Math.max(now - WINDOW, Math.min(now, (options.at ?? now) + move)));
  });

  const key = el('div', { class: 'key' }, ['ok', 'slow', 'down'].map((id) => el('span', {}, el('i', { style: id === 'ok' ? 'background:var(--ok)' : id === 'slow' ? 'background:repeating-linear-gradient(45deg,var(--slow) 0 3px,var(--paper) 3px 4px)' : 'background:var(--down)' }), states[id])));
  const toggle = options.onToggle ? el('button', { type: 'button', 'data-key': 'pause', 'aria-pressed': String(!!options.paused), onclick: () => root.dispatchEvent(new CustomEvent('toggle')) }, options.paused ? 'Run' : 'Pause') : null;
  plot.append(drum, el('div', { class: 'controls' }, toggle, key), reading);

  const rows = stateRuns(points).map((r) => {
    const v = points.filter((p) => p.t >= r.from && p.t <= r.to && p.state === r.state).map((p) => p.value).filter(Number.isFinite);
    return [clock(r.from), clock(r.to), states[r.state] ?? r.state, v.length ? `${num(Math.min(...v))} to ${num(Math.max(...v))}` : 'no reading'];
  });
  ctx.table(['From', 'To', 'State', unit], rows);
}

/**
 * mount(element, {data: {points: [{t, value, state}], now, limit, states, staleAfter}, theme, source})
 * `source` is an optional function (now) => point for the next reading; it is called once a second.
 * Without it, call update({data}) yourself and set data.now so that staleness can be seen.
 */
export function mount(element, options = {}) {
  let current = options.data, timer = 0, now = null;
  const handle = chart(element, {
    id: 'live',
    css,
    label: 'Live stream',
    fontList: [['Space Mono ML', font('spacemono.woff2')], ['Caveat ML', font('caveat.woff2'), { weight: '400 700' }]],
    isEmpty: (d) => !d.points?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'caseink', 'casemute', 'pen', 'down', 'slow', 'focus'], surface: ['paper', 'case'], tint: { grid: 0.1, grid2: 0.22, ok: 0.3 } },
  }, { ...options, paused: false, onToggle: !!options.source });
  handle.element.style.setProperty('--grain', grain(51, 0.045, 200, 3));
  handle.element.style.setProperty('--grain2', grain(52, 0.06));
  const base = handle.update;
  let paused = false, source = options.source ?? null;
  const tick = () => {
    if (!source || !current?.points?.length) return;
    now = (now ?? current.now ?? current.points[current.points.length - 1].t) + 1;
    // Paused: time moves on and nothing new is drawn, so the chart says it is stale.
    const points = paused ? current.points : [...current.points, source(now)].slice(-WINDOW * 2);
    current = { ...current, points, now };
    base({ data: current });
  };
  const start = () => { clearInterval(timer); if (source) timer = setInterval(tick, 1000); };
  handle.element.addEventListener('toggle', () => { paused = !paused; base({ paused }); });
  handle.update = (next) => {
    if ('data' in next) { current = next.data; now = null; }
    if ('source' in next) { source = next.source; next = { ...next, onToggle: !!source }; start(); }
    base(next);
  };
  const destroy = handle.destroy;
  handle.destroy = () => { clearInterval(timer); destroy(); };
  start();
  return handle;
}

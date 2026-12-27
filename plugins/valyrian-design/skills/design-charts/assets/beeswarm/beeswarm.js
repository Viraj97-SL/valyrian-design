// Beeswarm that regroups into a histogram: one pin per case, pushed into green felt.
import { scaleLinear, scaleLog } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain } from '../_ml-shared/ui.js';
import { mean, quantile, rng } from '../_ml-shared/stats.js';

const font = (f) => new URL(f, import.meta.url).href;

/** A duration in minutes in plain words; other units are just numbers. */
export function amount(v, unit = 'minutes') {
  if (unit !== 'minutes') return `${num(v, Math.abs(v) < 10 ? 1 : 0)} ${unit}`.trim();
  if (v < 90) return `${num(v, v < 10 && v % 1 ? 1 : 0)} min`;
  return `${num(v / 60, v < 600 && v % 60 ? 1 : 0)} h`;
}

export function swarmFinding(values, { unit = 'minutes', items = 'cases', limit = null } = {}) {
  const v = values.filter(Number.isFinite);
  if (!v.length) return `There are no ${items} to show.`;
  if (v.length === 1) return `The one reading is ${amount(v[0], unit)}.`;
  const m = mean(v), med = quantile(v, 0.5);
  const near = v.filter((x) => x >= m / 2 && x <= m * 2).length / v.length;
  const over = limit === null ? '' : ` ${pct(v.filter((x) => x > limit).length / v.length)} wait longer than ${amount(limit, unit)}.`;
  if (m > 0 && (near < 0.25 || m > med * 3)) return `The mean is ${amount(m, unit)}, but half of ${items} take ${amount(med, unit)} or less and only ${pct(near)} are anywhere near the mean.${over}`;
  return `Half of ${items} take ${amount(med, unit)} or less; the mean is ${amount(m, unit)}.${over}`;
}

/**
 * Places dots of radius r along x without overlap, as close to the centre line as they fit.
 * Returns one y offset per x, in the order given.
 */
export function dodge(xs, r) {
  const order = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const ys = new Array(xs.length).fill(0);
  const d = 2 * r, near = [];
  let first = 0;
  for (const [x, i] of order) {
    while (first < near.length && near[first][0] < x - d) first++;
    const blocked = [];
    for (let k = first; k < near.length; k++) {
      const dx = x - near[k][0];
      if (dx >= d) continue;
      const reach = Math.sqrt(d * d - dx * dx);
      blocked.push([near[k][1] - reach, near[k][1] + reach]);
    }
    // Join the blocked stretches; if the centre line is inside one, its nearer end is the spot.
    blocked.sort((a, b) => a[0] - b[0]);
    let start = null, end = null, best = 0;
    for (const [from, to] of blocked) {
      if (start !== null && from < end - 1e-7) { end = Math.max(end, to); continue; }
      if (start !== null && start < 0 && end > 0) break;
      start = from;
      end = to;
    }
    if (start !== null && start < -1e-7 && end > 1e-7) best = -start <= end ? start : end;
    ys[i] = best;
    near.push([x, best]);
  }
  return ys;
}

/** A floor under the half-height any swarm of radius r must reach, found without building it. */
export function swarmFloor(sortedXs, r) {
  let most = 0;
  for (let i = 0, j = 0; i < sortedXs.length; i++) {
    while (sortedXs[i] - sortedXs[j] > r) j++;
    most = Math.max(most, i - j + 1);
  }
  // Dots within r of each other along x need at least sqrt(3) r between their centres in y.
  return ((most - 1) * Math.sqrt(3) * r) / 2;
}

/** Above this many, laying pins out one by one would hold up the page: the histogram is shown instead. */
export const SWARM_LIMIT = 5000;

/** Stacks dots into equal columns across [x0, x1]. Returns positions, the column counts and the tallest stack. */
export function stacks(xs, x0, x1, columns, r, floor) {
  const counts = new Array(columns).fill(0);
  const cw = (x1 - x0) / columns;
  const across = Math.max(1, Math.floor((cw - 2) / (2 * r)));
  const at = xs.map((x) => {
    const c = Math.max(0, Math.min(columns - 1, Math.floor((x - x0) / cw)));
    const k = counts[c]++;
    return { x: x0 + c * cw + (cw - across * 2 * r) / 2 + r + (k % across) * 2 * r, y: floor - r - Math.floor(k / across) * 2 * r, c };
  });
  return { at, counts, tallest: Math.max(0, ...counts.map((c) => Math.ceil(c / across) * 2 * r)) };
}

const css = `
.mlc-bee{--paper:#285341;--ink:#f6f2e4;--mute:#d2ddd4;--rule:rgba(246,242,228,.18);--hair:rgba(246,242,228,.65);--calm:#f1e9d2;--late:#ff8668;--focus:#ffd27a;
 color:var(--ink);background:var(--grain),radial-gradient(130% 100% at 10% 0%,#346a53,#285341 55%,#1b3b2e);padding:clamp(1rem,3vw,2rem) clamp(.8rem,3vw,2.3rem) clamp(.8rem,2vw,1.3rem);border:clamp(7px,1.3vw,14px) solid;border-image:linear-gradient(135deg,#b08354,#7a5332 40%,#946a40 65%,#573921) 1;box-shadow:inset 3px 5px 14px rgba(0,0,0,.35),18px 26px 46px -20px rgba(0,0,0,.6);font-family:'Karla ML',system-ui,sans-serif}
.mlc-bee[data-theme=dark]{--paper:#132a22;--ink:#e9e4d3;--mute:#a9bbb0;--calm:#d9cfb4;--late:#f4795c;background:var(--grain),radial-gradient(130% 100% at 10% 0%,#1d3d31,#132a22 55%,#0b1a15)}
.mlc-bee .kicker{font-size:.85rem;font-weight:700;color:var(--mute)}
.mlc-bee .finding{font-size:clamp(1.3rem,.9rem + 1.5vw,1.95rem);font-weight:700;line-height:1.16;margin:.25rem 0 .4rem;max-width:36em;letter-spacing:-.012em}
.mlc-bee .sub{font-size:.92rem;color:var(--mute)}
.mlc-bee .tools{display:flex;gap:.35rem;margin:.8rem 0 .2rem}
.mlc-bee .tools button{font:700 .9rem 'Karla ML',system-ui,sans-serif;color:var(--ink);background:transparent;border:1.5px solid var(--hair);border-radius:99px;padding:.2rem .9rem;min-height:30px;cursor:pointer}
.mlc-bee .tools button:disabled{opacity:.45;cursor:default}
.mlc-bee .tools button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.mlc-bee canvas{display:block}
.mlc-bee .stage{position:relative}
.mlc-bee .stage svg{position:absolute;inset:0;pointer-events:none}
.mlc-bee text{font-family:'Karla ML',system-ui,sans-serif;font-size:13px;fill:var(--mute)}
.mlc-bee text.big{font-size:14px;font-weight:700;fill:var(--ink)}
.mlc-bee .halo{paint-order:stroke;stroke:var(--paper);stroke-width:5px;stroke-linejoin:round}
.mlc-bee .reading{min-height:1.5em;font-size:.9rem;margin-top:.3rem}
.mlc-bee .note{font-size:.82rem;max-width:64em}
.mlc-bee .foot{margin-top:.6rem}
`;

// A pin head seen from above, lit from the top left, with the shadow it throws on the felt.
function sprite(colour, r, scale) {
  const c = document.createElement('canvas');
  const size = Math.ceil(r * 6 * scale);
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const m = r * 3;
  const shadow = g.createRadialGradient(m + r * 0.7, m + r * 0.9, r * 0.2, m + r * 0.7, m + r * 0.9, r * 1.5);
  shadow.addColorStop(0, 'rgba(0,0,0,.42)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = shadow;
  g.fillRect(0, 0, r * 6, r * 6);
  g.beginPath();
  g.arc(m, m, r * 0.97, 0, 7);
  g.fillStyle = colour;
  g.fill();
  const shade = g.createRadialGradient(m - r * 0.35, m - r * 0.4, 0, m, m, r);
  shade.addColorStop(0, 'rgba(255,255,255,.75)');
  shade.addColorStop(0.28, 'rgba(255,255,255,.12)');
  shade.addColorStop(0.7, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.34)');
  g.fillStyle = shade;
  g.fill();
  return c;
}

function draw(ctx) {
  const { plot, width, data, options, root, reduced } = ctx;
  const unit = data.unit ?? '';
  const values = data.values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!values.length) throw new Error('None of the values is a number.');
  const limit = Number.isFinite(data.limit) ? data.limit : null;
  const items = data.items ?? 'cases';
  const many = values.length > SWARM_LIMIT;
  const view = many ? 'histogram' : options.view ?? 'swarm';
  const narrow = width < 560;
  ctx.say(swarmFinding(values, { unit, items, limit }), `${num(values.length)} ${items}, one pin each.${limit === null ? '' : ` Red pins are past the ${data.limitLabel ?? 'limit'}.`}`);

  const H = options.height ?? (narrow ? 330 : 420);
  const pad = 12, axis = 34;
  let lo = values[0], hi = values[values.length - 1];
  if (lo === hi) { lo = lo > 0 ? lo / 2 : lo - 1; hi = hi > 0 ? hi * 2 : hi + 1; }
  const log = lo > 0 && hi / lo > 50;
  const x = (log ? scaleLog : scaleLinear)([lo, hi], [pad, width - pad]);
  const xs = values.map((v) => x(v)); // ascending, as the values are
  const centre = (H - axis) / 2 + 8;
  const columns = narrow ? 18 : 36;
  // The pins are made as large as they can be while both arrangements still fit.
  let r = 7, swarm, piles;
  for (; ; r *= 0.88) {
    const last = r < 1.3;
    piles = stacks(xs, pad, width - pad, columns, r + 0.25, H - axis);
    if (!last && (piles.tallest >= H - axis - 24 || (!many && swarmFloor(xs, r + 0.25) + r >= centre - 24))) continue;
    swarm = many ? [] : dodge(xs, r + 0.25);
    const tall = swarm.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    if (last || tall + r < centre - 24) break;
  }
  // Too many to fit even at the smallest size: squeeze, and say that pins now overlap.
  const squeeze = (most, room) => (most > room ? room / most : 1);
  const tall = swarm.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  const inSwarm = squeeze(tall, centre - 24 - r), inPiles = squeeze(piles.tallest, H - axis - 24);
  if (inSwarm < 1) swarm = swarm.map((v) => v * inSwarm);
  if (inPiles < 1) piles.at = piles.at.map((p) => ({ ...p, y: H - axis - (H - axis - p.y) * inPiles }));
  if (many) ctx.note(`${data.note ? `${data.note} ` : ''}Above ${num(SWARM_LIMIT)} ${items} only the histogram is drawn.${inPiles < 1 ? ' Its columns are squeezed, so read them for shape.' : ''}`);
  else if ((view === 'swarm' ? inSwarm : inPiles) < 1) ctx.note(`${data.note ? `${data.note} ` : ''}Too many to show one by one at this size: pins overlap here, so read the histogram table for counts.`);
  const target = view === 'swarm' ? xs.map((px, i) => ({ x: px, y: centre + swarm[i] })) : piles.at;

  const stage = el('div', { class: 'stage', tabindex: '0', role: 'group', 'data-key': 'pins', 'aria-label': `${num(values.length)} ${items} from ${amount(values[0], unit)} to ${amount(values[values.length - 1], unit)}. Left and right arrows step through them in order.`, style: `height:${H}px` });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * scale;
  canvas.height = H * scale;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${H}px`;
  const g = canvas.getContext('2d');
  const style = getComputedStyle(root);
  const calm = sprite(style.getPropertyValue('--calm').trim(), r, scale), late = sprite(style.getPropertyValue('--late').trim(), r, scale);
  const order = values.map((_, i) => i);

  const s = svg('svg', { width, height: H, 'aria-hidden': 'true' });
  const ticks = log ? [0.1, 0.3, 1, 3, 10, 30, 60, 180, 360, 720, 1440, 4320, 10080].filter((t) => t >= lo && t <= hi) : x.ticks(narrow ? 4 : 8);
  let last = -99;
  for (const t of ticks.length > 1 ? ticks : [lo, hi]) {
    if (x(t) - last < (narrow ? 46 : 58)) continue;
    last = x(t);
    s.append(svg('line', { x1: x(t), x2: x(t), y1: H - axis + 3, y2: H - axis + 9, style: 'stroke:var(--hair)' }),
      svg('text', { x: x(t), y: H - axis + 24, 'text-anchor': x(t) < 30 ? 'start' : x(t) > width - 30 ? 'end' : 'middle' }, unit === 'minutes' ? amount(t, unit) : num(t)));
  }
  s.append(svg('line', { x1: pad, x2: width - pad, y1: H - axis + 3, y2: H - axis + 3, style: 'stroke:var(--hair)' }));
  const mark = (v, label, y, dash) => {
    if (v === null || v < lo || v > hi) return;
    const end = x(v) > width * 0.66;
    s.append(svg('line', { x1: x(v), x2: x(v), y1: y - 11, y2: H - axis + 3, style: 'stroke:var(--ink);stroke-width:1.2;opacity:.7', 'stroke-dasharray': dash }),
      svg('text', { class: 'big halo', x: x(v) + (end ? -7 : 7), y, 'text-anchor': end ? 'end' : 'start' }, label));
  };
  const med = quantile(values, 0.5), avg = mean(values);
  mark(med, `median ${amount(med, unit)}`, 14, '2 3');
  mark(avg, `mean ${amount(avg, unit)}`, 33, null);
  if (limit !== null) mark(limit, data.limitLabel ?? amount(limit, unit), narrow ? 52 : 14, '7 4');

  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, 'Point at a pin, or focus the felt and use the arrow keys, to read one.');
  let chosen = -1;
  const paint = (positions) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const i of order) {
      const p = positions[i];
      g.drawImage(limit !== null && values[i] > limit ? late : calm, (p.x - 3 * r) * scale, (p.y - 3 * r) * scale);
    }
    if (chosen >= 0) {
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.beginPath();
      g.arc(positions[chosen].x, positions[chosen].y, r + 4, 0, 7);
      g.lineWidth = 2;
      g.strokeStyle = style.getPropertyValue('--ink').trim();
      g.stroke();
    }
  };

  // Regrouping: the same pins travel from the old arrangement to the new one.
  const from = options.places?.length === target.length && options.placesWidth === width && !reduced ? options.places : null;
  options.places = target;
  options.placesWidth = width;
  cancelAnimationFrame(options.frame);
  if (from && from.some((p, i) => Math.abs(p.x - target[i].x) + Math.abs(p.y - target[i].y) > 0.5)) {
    const random = rng(2), delay = values.map(() => random() * 180);
    const start = performance.now();
    const step = (now) => {
      let moving = false;
      paint(target.map((p, i) => {
        const t = Math.max(0, Math.min(1, (now - start - delay[i]) / 600));
        if (t < 1) moving = true;
        const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        return { x: from[i].x + (p.x - from[i].x) * e, y: from[i].y + (p.y - from[i].y) * e };
      }));
      if (moving && canvas.isConnected) options.frame = requestAnimationFrame(step);
    };
    paint(from);
    options.frame = requestAnimationFrame(step);
  } else paint(target);

  const choose = (i) => {
    chosen = Math.max(0, Math.min(values.length - 1, i));
    paint(target);
    reading.textContent = `${amount(values[chosen], unit)}: number ${num(chosen + 1)} of ${num(values.length)} in order, longer than ${pct(values.length > 1 ? chosen / (values.length - 1) : 0)} of ${items}.`;
  };
  stage.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageDown: -50, PageUp: 50, Home: -values.length, End: values.length }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    choose((chosen < 0 ? Math.floor(values.length / 2) : chosen) + move);
  });
  for (const type of ['pointermove', 'pointerdown']) stage.addEventListener(type, (e) => {
    const box = stage.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
    let best = -1, near = (r + 10) ** 2;
    target.forEach((p, i) => { const d = (p.x - px) ** 2 + (p.y - py) ** 2; if (d < near) { near = d; best = i; } });
    if (best >= 0) choose(best);
  });

  stage.append(canvas, s);
  const tools = el('div', { class: 'tools', role: 'group', 'aria-label': 'Arrangement' }, [['swarm', 'Every one'], ['histogram', 'Histogram']].map(([id, name]) =>
    el('button', { type: 'button', 'data-key': id, 'aria-pressed': String(id === view), disabled: many && id === 'swarm', onclick: () => root.dispatchEvent(new CustomEvent('view', { detail: id })) }, name)));
  plot.append(tools, stage, reading);

  const rows = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 1].map((q) => [q === 0 ? 'Shortest' : q === 1 ? 'Longest' : `${q * 100}th percentile`, amount(quantile(values, q), unit)]);
  rows.push(['Mean', amount(avg, unit)]);
  if (limit !== null) rows.push([`Over ${amount(limit, unit)}`, num(values.filter((v) => v > limit).length)]);
  ctx.table(['Measure', unit === 'minutes' ? 'Time' : unit], rows);
}

/** mount(element, {data: {values, unit, items, limit}, theme, view: 'swarm'|'histogram', height, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'bee',
    css,
    label: 'Beeswarm',
    fontList: [['Karla ML', font('karla.woff2'), { weight: '200 800' }]],
    isEmpty: (d) => !d.values?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'calm', 'late', 'focus'], surface: ['paper'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(61, 0.11, 200, 2));
  handle.element.addEventListener('view', (e) => handle.update({ view: e.detail }));
  return handle;
}

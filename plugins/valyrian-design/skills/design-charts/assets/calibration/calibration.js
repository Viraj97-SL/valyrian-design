// Calibration: when the model says 90%, is it right 90% of the time? Set on a machinist's steel plate.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain } from '../_ml-shared/ui.js';
import { calibrationBins, ece, wilson, bootstrapCI } from '../_ml-shared/stats.js';

const font = (f) => new URL(f, import.meta.url).href;
const WORDS = { item: 'answer', right: 'right' };

/** The answers the model is surest of, and whether that sureness is earned. */
export function calibrationFinding(labels, probs, words = WORDS, from = 0.9, atLeast = 30) {
  const w = { ...WORDS, ...words };
  let n = 0, pos = 0, sum = 0, all = 0;
  for (let i = 0; i < labels.length; i++) {
    const p = probs[i];
    if (!Number.isFinite(p) || p < 0 || p > 1 || (labels[i] !== 0 && labels[i] !== 1)) continue;
    all++;
    if (p >= from) { n++; pos += labels[i]; sum += p; }
  }
  if (!all) return `There are no scored ${w.item}s.`;
  if (n < atLeast) {
    const error = ece(labels, probs);
    return `Only ${num(n)} ${w.item}${n === 1 ? ' claims' : 's claim'} ${pct(from)} or more. Over all ${num(all)}, confidence is off by ${num(error * 100, 1)} points on average.`;
  }
  const claimed = sum / n, ci = wilson(pos, n);
  const says = `When the model is ${pct(from)} sure or more, it is ${w.right} ${pct(pos / n)} of the time`;
  if (claimed > ci.hi) return `${says}, not the ${pct(claimed)} it claims.`;
  if (claimed < ci.lo) return `${says}, more often than the ${pct(claimed)} it claims.`;
  return `${says}, in line with the ${pct(claimed)} it claims.`;
}

/** Calibration error with a bootstrap interval. No interval under 50 items. */
export function eceWithInterval(labels, probs, bins, { B = 300, seed = 1 } = {}) {
  const value = ece(labels, probs, bins);
  if (value === null) return null;
  const items = labels.map((y, i) => [y, probs[i]]);
  const ci = items.length < 50 ? null : bootstrapCI(items, (s) => ece(s.map((d) => d[0]), s.map((d) => d[1]), bins), { B, seed });
  return { value, ci };
}

const css = `
.mlc-cal{--paper:#c6cbce;--face:#d9dddf;--ink:#14181b;--mute:#343c42;--rule:rgba(20,24,27,.17);--hair:rgba(20,24,27,.55);--etch-hi:rgba(255,255,255,.75);--gap:#9c1b12;--over:#1d4f73;--focus:#9c1b12;--block:#aab1b6;--block-hi:#eef1f2;
 color:var(--ink);background:var(--grain),linear-gradient(112deg,#b4babf 0%,#e4e7e9 24%,#bfc4c8 47%,#dde0e2 72%,#adb3b8 100%);padding:clamp(1.1rem,3vw,2rem) clamp(.9rem,3vw,2.4rem) clamp(.9rem,2vw,1.4rem);border-radius:6px;box-shadow:inset 0 1px 0 #fff,inset 0 -1px 0 rgba(0,0,0,.35),18px 26px 44px -20px rgba(0,0,0,.65),3px 4px 8px -3px rgba(0,0,0,.5);font-family:'Chivo ML',system-ui,sans-serif}
.mlc-cal[data-theme=dark]{--paper:#262b30;--face:#2c3238;--ink:#e9edf0;--mute:#b6c0c7;--rule:rgba(233,237,240,.14);--hair:rgba(233,237,240,.55);--etch-hi:rgba(0,0,0,.8);--gap:#ff8d7c;--over:#8cc6ee;--focus:#ff8d7c;--block:#59636b;--block-hi:#939da5;background:var(--grain),linear-gradient(112deg,#1d2226 0%,#384047 24%,#242a2f 47%,#323940 72%,#1b1f23 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),18px 26px 44px -20px #000}
.mlc-cal .screw{position:absolute;width:13px;height:13px;border-radius:50%;background:linear-gradient(var(--a),transparent 42%,rgba(0,0,0,.65) 43% 57%,transparent 58%),radial-gradient(circle at 35% 30%,#f4f6f7,#8d959b 60%,#535b61);box-shadow:0 1px 2px rgba(0,0,0,.55)}
.mlc-cal .kicker{font-size:.82rem;font-weight:600;color:var(--mute);text-shadow:0 1px 0 var(--etch-hi)}
.mlc-cal .finding{font-size:clamp(1.3rem,.9rem + 1.5vw,1.95rem);font-weight:700;letter-spacing:-.015em;line-height:1.15;margin:.25rem 0 .4rem;max-width:32em;text-shadow:0 1px 0 var(--etch-hi)}
.mlc-cal .sub{font-size:.9rem;color:var(--mute);max-width:62em}
.mlc-cal .layout{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1.6rem;margin-top:.8rem;align-items:start}
.mlc-cal.narrow .layout{grid-template-columns:minmax(0,1fr);gap:.8rem}
.mlc-cal text{font-family:'Chivo ML',system-ui,sans-serif;font-size:12.5px;fill:var(--mute)}
.mlc-cal text.big{font-size:14px;font-weight:700;fill:var(--ink)}
.mlc-cal .halo{paint-order:stroke;stroke:var(--face);stroke-width:4px;stroke-linejoin:round}
.mlc-cal .panel{display:flex;flex-direction:column;gap:1rem;font-size:.9rem}
.mlc-cal .gauge{padding:.8rem 1rem;border-radius:4px;background:var(--face);box-shadow:inset 0 2px 4px rgba(0,0,0,.35),0 1px 0 var(--etch-hi)}
.mlc-cal .gauge b{display:block;font-size:clamp(2rem,1.5rem + 1.6vw,2.8rem);font-weight:800;letter-spacing:-.03em;line-height:1.05}
.mlc-cal .gauge span{color:var(--mute);font-size:.85rem}
.mlc-cal .bins{display:flex;align-items:center;gap:.35rem;flex-wrap:wrap;color:var(--mute)}
.mlc-cal .bins button{font:700 .85rem 'Chivo ML',system-ui,sans-serif;color:var(--ink);min-width:2.6rem;min-height:30px;border-radius:3px;border:0;cursor:pointer;background:linear-gradient(var(--block-hi),var(--block));box-shadow:0 1px 2px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.6)}
.mlc-cal .bins button[aria-pressed=true]{background:var(--ink);color:var(--face);box-shadow:inset 0 2px 4px rgba(0,0,0,.6)}
.mlc-cal .key{display:grid;grid-template-columns:auto 1fr;gap:.45rem .6rem;align-items:center;color:var(--mute);font-size:.85rem}
.mlc-cal .key i{width:22px;height:12px;display:block}
.mlc-cal .reading{min-height:3.9em;font-size:.85rem}
.mlc-cal .note{font-size:.8rem;max-width:64em}
.mlc-cal .foot{margin-top:.8rem}
.mlc-cal[data-plain] .gauge{background:transparent;box-shadow:none;border:1px solid var(--rule)}
@media (max-width:560px){.mlc-cal{padding-top:2rem;padding-bottom:2rem}}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const w = { ...WORDS, ...data.words };
  const { labels, probs } = data;
  const count = options.bins ?? 10;
  const bins = calibrationBins(labels, probs, count);
  const total = bins.reduce((a, b) => a + b.n, 0);
  if (!total) throw new Error('No answer has both a confidence between 0 and 1 and a 0 or 1 label.');
  const narrow = width < 720;
  root.classList.toggle('narrow', narrow);
  ctx.say(calibrationFinding(labels, probs, w), `Each mark is one bin of confidence. On the diagonal, claimed and observed agree. Below it the model is overconfident.`);

  const size = narrow ? width : Math.min(640, width * 0.64);
  const left = 52, right = 10, top = 12;
  const side = Math.min(size - left - right, 400);
  const plotW = size - left - right;
  const x = scaleLinear([0, 1], [left, left + plotW]);
  const y = scaleLinear([0, 1], [top + side, top]);
  const HIST = 90;
  const hy = top + side + 60;
  const H = hy + HIST + 22;
  const s = svg('svg', { width: size, height: H, role: 'img', 'aria-label': `${calibrationFinding(labels, probs, w)} Reliability diagram with ${count} bins and a histogram of confidence.` });
  const uid = (options.uid ??= `c${Math.random().toString(36).slice(2, 7)}`);
  s.append(svg('defs', {},
    svg('linearGradient', { id: `${uid}-b`, x1: 0, x2: 0, y1: 0, y2: 1 }, svg('stop', { offset: 0, style: 'stop-color:var(--block-hi)' }), svg('stop', { offset: 1, style: 'stop-color:var(--block)' }))));
  s.append(svg('rect', { x: left, y: top, width: plotW, height: side, style: 'fill:var(--face)' }),
    svg('path', { d: `M${left} ${top + side}V${top}H${left + plotW}`, style: 'fill:none;stroke:rgba(0,0,0,.45);stroke-width:1.5' }));
  // Graduations, as on a steel rule: every 2%, longer every 10%.
  for (let i = 0; i <= 50; i++) {
    const v = i / 50, long = i % 5 === 0;
    s.append(svg('path', { d: `M${x(v)} ${y(0)}v${long ? -10 : -5}M${x(0)} ${y(v)}h${long ? 10 : 5}`, style: 'stroke:var(--hair);stroke-width:1' }));
  }
  for (const v of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    s.append(svg('line', { x1: x(v), x2: x(v), y1: y(0), y2: y(1), style: 'stroke:var(--rule)' }), svg('line', { x1: x(0), x2: x(1), y1: y(v), y2: y(v), style: 'stroke:var(--rule)' }),
      svg('text', { x: left - 8, y: y(v) + 4.5, 'text-anchor': 'end' }, pct(v)),
      svg('text', { x: x(v), y: y(0) + 18, 'text-anchor': v === 0 ? 'start' : v === 1 ? 'end' : 'middle' }, pct(v)));
  }
  s.append(svg('text', { class: 'big', x: left + plotW / 2, y: y(0) + 37, 'text-anchor': 'middle' }, 'Claimed confidence'),
    svg('text', { class: 'big', transform: `translate(12 ${top + side / 2}) rotate(-90)`, 'text-anchor': 'middle' }, `Share ${w.right}`));
  s.append(svg('line', { x1: x(0), y1: y(0), x2: x(1), y2: y(1), style: 'stroke:var(--ink);stroke-width:1.4' }),
    svg('text', { class: 'halo', transform: `translate(${x(0.6) - 9} ${y(0.6) - 13}) rotate(${(-Math.atan2(y(0) - y(1), x(1) - x(0)) * 180) / Math.PI})`, 'text-anchor': 'middle' }, 'perfectly calibrated'));

  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, 'Point at a bin, or tab to the plot and use the arrow keys, to read its counts.');
  const describe = (b) => (b.n ? `Claimed ${pct(b.lo)} to ${pct(b.hi)}: ${num(b.n)} ${w.item}s, mean claim ${pct(b.meanProb, 1)}, ${w.right} ${pct(b.rate, 1)} (95% ${pct(b.ci.lo)} to ${pct(b.ci.hi)}).` : `Claimed ${pct(b.lo)} to ${pct(b.hi)}: no ${w.item}s.`);
  const bw = plotW / count;
  const most = Math.max(...bins.map((b) => b.n));
  const cursor = svg('rect', { y: top, height: hy + HIST - top, width: bw, style: 'fill:var(--ink);opacity:.08;display:none;pointer-events:none' });
  s.append(cursor);
  for (const b of bins) {
    const bx = x(b.lo);
    if (b.n) {
      // Slip gauges: one steel block per bin, its height the number of answers.
      const h = Math.max(2, (b.n / most) * (HIST - 16));
      s.append(svg('rect', { x: bx + 1.5, y: hy + HIST - h, width: bw - 3, height: h, rx: 1, style: `fill:url(#${uid}-b);stroke:var(--hair);stroke-width:.8` }));
      if (bw > 34) s.append(svg('text', { x: bx + bw / 2, y: hy + HIST - h - 4, 'text-anchor': 'middle' }, num(b.n)));
      // The gap, inlaid in enamel from the diagonal to what was observed.
      const px = x(b.meanProb), over = b.rate < b.meanProb;
      const bar = Math.max(4, Math.min(16, bw * 0.4));
      s.append(svg('rect', { x: px - bar / 2, y: Math.min(y(b.rate), y(b.meanProb)), width: bar, height: Math.abs(y(b.rate) - y(b.meanProb)), style: `fill:var(${over ? '--gap' : '--over'});opacity:.85` }),
        svg('path', { d: `M${px - 4} ${y(b.ci.lo)}h8M${px} ${y(b.ci.lo)}V${y(b.ci.hi)}M${px - 4} ${y(b.ci.hi)}h8`, style: 'stroke:var(--ink);stroke-width:1;fill:none' }),
        svg('circle', { cx: px, cy: y(b.rate), r: 5.5, style: b.n < 10 ? 'fill:var(--face);stroke:var(--ink);stroke-width:1.8' : 'fill:var(--ink);stroke:var(--face);stroke-width:1.5' }));
    }
  }
  s.append(svg('line', { x1: left, x2: left + plotW, y1: hy + HIST, y2: hy + HIST, style: 'stroke:var(--ink)' }),
    svg('text', { class: 'big', x: left, y: hy + 2 }, `How often each confidence occurs`),
    svg('text', { x: left, y: hy + HIST + 17 }, '0%'), svg('text', { x: left + plotW, y: hy + HIST + 17, 'text-anchor': 'end' }, '100%'));

  let at = bins.length - 1;
  const show = (i) => {
    at = Math.max(0, Math.min(bins.length - 1, i));
    cursor.setAttribute('x', x(bins[at].lo));
    cursor.style.display = '';
    reading.textContent = describe(bins[at]);
  };
  const holder = el('div', { tabindex: '0', role: 'group', 'data-key': 'bins', 'aria-label': 'Read bins with the left and right arrow keys.', style: `width:${size}px` }, s);
  for (const type of ['pointermove', 'pointerdown']) holder.addEventListener(type, (e) => show(Math.floor(x.invert(e.clientX - holder.getBoundingClientRect().left) * count)));
  holder.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, Home: -count, End: count }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    show(at + move);
  });

  options.cache ??= new Map();
  const key = `${count}|${total}`;
  if (options.cache.get('data') !== data) options.cache = new Map([['data', data]]);
  if (!options.cache.has(key)) options.cache.set(key, eceWithInterval(labels, probs, count));
  const e = options.cache.get(key);
  const swatch = (style) => el('i', { style });
  const panel = el('div', { class: 'panel' },
    el('div', { class: 'gauge' }, el('span', {}, 'Expected calibration error'), el('b', {}, `${num(e.value * 100, 1)} pts`), el('span', {}, e.ci ? `95% bootstrap interval ${num(e.ci.lo * 100, 1)} to ${num(e.ci.hi * 100, 1)}, ${count} equal-width bins` : `${count} equal-width bins; too few ${w.item}s for an interval`)),
    el('div', { class: 'bins', role: 'group', 'aria-label': 'Number of bins' }, el('span', {}, 'Bins'), [5, 10, 20].map((n) => el('button', { type: 'button', 'data-key': `b${n}`, 'aria-pressed': String(n === count), onclick: () => root.dispatchEvent(new CustomEvent('bins', { detail: n })) }, String(n)))),
    el('div', { class: 'key' }, swatch('background:var(--gap)'), el('span', {}, 'claims more than it delivers'), swatch('background:var(--over)'), el('span', {}, 'delivers more than it claims'),
      swatch('height:12px;width:12px;border-radius:50%;border:2px solid var(--ink);margin-left:5px'), el('span', {}, `hollow: under 10 ${w.item}s, do not lean on it`)),
    reading);
  plot.append(el('div', { class: 'layout' }, holder, panel));

  ctx.table(['Claimed', `${w.item[0].toUpperCase()}${w.item.slice(1)}s`, 'Mean claim', `Share ${w.right}`, '95% interval'],
    bins.map((b) => [`${pct(b.lo)} to ${pct(b.hi)}`, num(b.n), pct(b.meanProb, 1), pct(b.rate, 1), b.ci ? `${pct(b.ci.lo, 1)} to ${pct(b.ci.hi, 1)}` : 'none']));
}

/** mount(element, {data: {labels, probs}, theme, bins: 5|10|20, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'cal',
    css,
    label: 'Calibration',
    fontList: [['Chivo ML', font('chivo.woff2'), { weight: '100 900' }]],
    isEmpty: (d) => !d.labels?.length || !d.probs?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'gap', 'over', 'focus'], surface: ['paper', 'face'], tint: { block: 0.22, 'block-hi': 0.1 } },
  }, options);
  handle.element.style.setProperty('--grain', grain(17, 0.055, 240, 90));
  for (const [t, l, a] of [['9px', '9px', '24deg'], ['9px', 'calc(100% - 22px)', '-61deg'], ['calc(100% - 22px)', '9px', '78deg'], ['calc(100% - 22px)', 'calc(100% - 22px)', '-12deg']]) {
    handle.element.append(el('i', { class: 'screw', 'aria-hidden': 'true', style: `top:${t};left:${l};--a:${a}` }));
  }
  handle.element.addEventListener('bins', (e) => handle.update({ bins: e.detail }));
  return handle;
}

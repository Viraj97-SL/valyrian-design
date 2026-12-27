// Streamgraph of a changing mix, laid out as lengths of dyed silk.
import { scaleLinear, stack, area, curveMonotoneX, stackOffsetWiggle, stackOrderInsideOut } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain } from '../_ml-shared/ui.js';

const font = (f) => new URL(f, import.meta.url).href;

/** Each series' share of the total at the first and last period that have anything in them. */
export function shareChange(periods, series) {
  const value = (s, i) => Math.max(0, Number(s.values[i]) || 0);
  const totals = periods.map((_, i) => series.reduce((a, s) => a + value(s, i), 0));
  const first = totals.findIndex((t) => t > 0), last = totals.findLastIndex((t) => t > 0);
  if (first < 0) return null;
  return {
    first, last, totals,
    changes: series.map((s) => ({ name: s.name, from: value(s, first) / totals[first], to: value(s, last) / totals[last] })),
  };
}

export function streamMixFinding(periods, series) {
  const c = shareChange(periods, series);
  if (!c) return 'There is nothing to show in any period.';
  if (c.first === c.last) return `Only ${periods[c.first]} has data, so there is no change to show.`;
  const top = [...c.changes].sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0];
  if (Math.abs(top.to - top.from) < 0.03) return `The mix barely changed between ${periods[c.first]} and ${periods[c.last]}.`;
  return `${top.name} went from ${pct(top.from)} to ${pct(top.to)} of the total between ${periods[c.first]} and ${periods[c.last]}, the biggest shift in the mix.`;
}

// Dyes: a light set for pale linen and a lighter set for dark velvet, each at 3:1 or better.
const css = `
.mlc-silk{--paper:#e7e0d8;--ink:#271d22;--mute:#584a52;--rule:rgba(39,29,34,.16);--d0:#2d3f7a;--d1:#a32c3b;--d2:#8a5a00;--d3:#1e6a63;--d4:#6b3774;--d5:#6a625c;--focus:#a32c3b;--on:#fdf8f2;
 color:var(--ink);background:var(--grain),radial-gradient(130% 110% at 12% 0%,#f4efe8,#e7e0d8 50%,#d3cac1);padding:clamp(1rem,3vw,2rem) clamp(.7rem,3vw,2.2rem) clamp(.8rem,2vw,1.4rem);box-shadow:20px 28px 46px -20px rgba(20,8,8,.65),3px 4px 8px -3px rgba(20,8,8,.45);border-radius:3px;font-family:'Newsreader ML',Georgia,serif}
.mlc-silk[data-theme=dark]{--paper:#17111a;--ink:#f1e8ee;--mute:#bcaeb8;--rule:rgba(241,232,238,.13);--d0:#8ea4ee;--d1:#f07b86;--d2:#e2b04c;--d3:#5cc4b6;--d4:#c795d6;--d5:#a99f98;--focus:#e2b04c;--on:#17111a;background:var(--grain),radial-gradient(130% 110% at 12% 0%,#2a1f2e,#17111a 55%,#0e0a10)}
.mlc-silk .kicker{font-size:1rem;color:var(--mute)}
.mlc-silk .finding{font-size:clamp(1.4rem,.95rem + 1.7vw,2.15rem);font-weight:550;line-height:1.14;letter-spacing:-.01em;margin:.2rem 0 .35rem;max-width:34em}
.mlc-silk .sub{color:var(--mute)}
.mlc-silk text{font-family:'Newsreader ML',Georgia,serif;font-size:14px;fill:var(--mute)}
.mlc-silk text.band{font-size:17px;font-weight:650;fill:var(--on);paint-order:stroke;stroke-width:3px;stroke-linejoin:round;pointer-events:none}
.mlc-silk .tools{display:flex;flex-wrap:wrap;gap:.35rem .4rem;margin:.8rem 0 .3rem}
.mlc-silk button{font:550 .95rem 'Newsreader ML',Georgia,serif;color:var(--ink);background:transparent;border:1px solid var(--rule);border-radius:99px;min-height:30px;padding:.1rem .8rem;cursor:pointer;display:inline-flex;align-items:center;gap:.4rem}
.mlc-silk button[aria-pressed=true]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
.mlc-silk button i{width:11px;height:11px;border-radius:50%}
.mlc-silk .gapx{flex:1 1 1rem}
.mlc-silk .reading{min-height:1.5em}
.mlc-silk .note{font-size:.92rem;max-width:62em}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const { periods } = data;
  const series = data.series.map((s, i) => ({ ...s, i }));
  const c = shareChange(periods, series);
  if (!c) throw new Error('Every period is empty.');
  const mode = options.view ?? 'stream';
  const chosen = series.some((s) => s.name === options.highlight) ? options.highlight : null;
  const narrow = width < 600;
  ctx.say(streamMixFinding(periods, series), mode === 'stream' ? `Height is the number of ${data.unit ?? 'items'}; the whole cloth is the total.` : 'Each month fills the same height: the shares of the total.');

  const rows = periods.map((_, p) => Object.fromEntries(series.map((s) => {
    const v = Math.max(0, Number(s.values[p]) || 0);
    return [s.i, mode === 'share' ? (c.totals[p] ? v / c.totals[p] : 0) : v];
  })));
  const layout = stack().keys(series.map((s) => s.i));
  if (mode === 'stream' && periods.length > 2) layout.offset(stackOffsetWiggle).order(stackOrderInsideOut);
  const layers = layout(rows);
  let lo = Infinity, hi = -Infinity;
  for (const layer of layers) for (const [a, b] of layer) { lo = Math.min(lo, a); hi = Math.max(hi, b); }

  const H = options.height ?? (narrow ? 340 : 430);
  const x = scaleLinear([0, Math.max(1, periods.length - 1)], [2, width - 2]);
  const y = scaleLinear([lo, hi || 1], [H - 26, 8]);
  const shape = area().x((_, p) => x(p)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(curveMonotoneX);
  const uid = (options.uid ??= `s${Math.random().toString(36).slice(2, 7)}`);
  const s = svg('svg', { width, height: H, role: 'img', 'aria-label': `${streamMixFinding(periods, series)} Stream of ${series.length} topics over ${periods.length} periods.` });
  // Silk: fine threads and a slow sheen, the same over every dye so that no band looks larger than it is.
  s.append(svg('defs', {},
    svg('pattern', { id: `${uid}-w`, patternUnits: 'userSpaceOnUse', width: 3, height: 3 }, svg('path', { d: 'M0 .5H3', style: 'stroke:#fff;stroke-width:.7;opacity:.16' }), svg('path', { d: 'M.5 0V3', style: 'stroke:#000;stroke-width:.6;opacity:.14' })),
    svg('linearGradient', { id: `${uid}-g`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: width * 0.34, y2: H * 0.5, spreadMethod: 'reflect' },
      svg('stop', { offset: 0, style: 'stop-color:#fff;stop-opacity:.16' }), svg('stop', { offset: 0.5, style: 'stop-color:#fff;stop-opacity:0' }), svg('stop', { offset: 1, style: 'stop-color:#000;stop-opacity:.12' }))));
  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, 'Point at the cloth, or focus it and use the arrow keys, to read a month.');
  const labels = [];
  layers.forEach((layer) => {
    const item = series[layer.key];
    const dim = chosen && chosen !== item.name;
    const d = shape(layer);
    const g = svg('g', { style: `opacity:${dim ? 0.22 : 1}` },
      svg('path', { d, style: `fill:var(--d${item.i % 6});stroke:var(--paper);stroke-width:1.6` }),
      svg('path', { d, style: `fill:url(#${uid}-g)` }), svg('path', { d, style: `fill:url(#${uid}-w)` }));
    g.addEventListener('click', () => root.dispatchEvent(new CustomEvent('highlight', { detail: chosen === item.name ? null : item.name })));
    s.append(g);
    // The name goes inside the band where it is thickest, if it fits there.
    const half = item.name.length * 4.6 + 8;
    let best = null;
    for (let p = 0; p < periods.length; p++) {
      const cx = Math.max(half, Math.min(width - half, x(p)));
      const near = layer.filter((_, q) => Math.abs(x(q) - cx) <= half);
      if (!near.length) continue;
      const top = Math.max(...near.map((v) => y(v[1]))), bottom = Math.min(...near.map((v) => y(v[0])));
      if (!best || bottom - top > best.room) best = { room: bottom - top, x: cx, y: (top + bottom) / 2 };
    }
    if (best && best.room >= 19 && !dim) labels.push(svg('text', { class: 'band', x: best.x, y: best.y + 5.5, 'text-anchor': 'middle', style: `stroke:var(--d${item.i % 6})` }, item.name));
  });
  s.append(...labels);
  const every = Math.max(1, Math.ceil(periods.length / (narrow ? 4 : 8)));
  periods.forEach((p, i) => { if (i % every === 0) s.append(svg('text', { x: x(i), y: H - 6, 'text-anchor': i ? (i === periods.length - 1 ? 'end' : 'middle') : 'start' }, p)); });
  const cursor = svg('line', { y1: 4, y2: H - 22, style: 'stroke:var(--ink);stroke-width:1.4;display:none;pointer-events:none' });
  s.append(cursor);

  let at = periods.length - 1;
  const show = (p) => {
    at = Math.max(0, Math.min(periods.length - 1, p));
    cursor.setAttribute('x1', x(at));
    cursor.setAttribute('x2', x(at));
    cursor.style.display = '';
    const parts = series.filter((q) => !chosen || q.name === chosen).map((q) => `${q.name} ${num(Math.max(0, Number(q.values[at]) || 0))} (${pct(c.totals[at] ? (Number(q.values[at]) || 0) / c.totals[at] : null)})`);
    reading.textContent = `${periods[at]}, ${num(c.totals[at])} in all: ${parts.join(' · ')}`;
  };
  const holder = el('div', { tabindex: '0', role: 'group', 'data-key': 'cloth', 'aria-label': 'Read months with the left and right arrow keys.' }, s);
  for (const type of ['pointermove', 'pointerdown']) holder.addEventListener(type, (e) => show(Math.round(x.invert(e.clientX - holder.getBoundingClientRect().left))));
  holder.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, Home: -periods.length, End: periods.length }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    show(at + move);
  });

  const send = (type, detail) => root.dispatchEvent(new CustomEvent(type, { detail }));
  const tools = el('div', { class: 'tools' },
    series.map((q) => el('button', { type: 'button', 'data-key': `n${q.i}`, 'aria-pressed': String(chosen === q.name), onclick: () => send('highlight', chosen === q.name ? null : q.name) }, el('i', { style: `background:var(--d${q.i % 6})` }), q.name)),
    el('span', { class: 'gapx' }),
    [['stream', 'Counts'], ['share', 'Shares']].map(([id, name]) => el('button', { type: 'button', 'data-key': id, 'aria-pressed': String(mode === id), onclick: () => send('view', id) }, name)));
  plot.append(tools, holder, reading);

  ctx.table(['Period', ...series.map((q) => q.name), 'Total'], periods.map((p, i) => [p, ...series.map((q) => num(q.values[i])), num(c.totals[i])]));
}

/** mount(element, {data: {periods, series: [{name, values}]}, theme, view: 'stream'|'share', highlight: name, height, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'silk',
    css,
    label: 'Changing mix',
    fontList: [['Newsreader ML', font('newsreader.woff2'), { weight: '200 800' }]],
    isEmpty: (d) => !d.periods?.length || !d.series?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'focus'], surface: ['paper', 'on'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(71, 0.08, 200, 4));
  handle.element.addEventListener('highlight', (e) => handle.update({ highlight: e.detail }));
  handle.element.addEventListener('view', (e) => handle.update({ view: e.detail }));
  return handle;
}

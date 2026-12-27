// Drift ridgeline: one layer of cut paper per period, each against the reference.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain, add } from '../_ml-shared/ui.js';
import { psi, quantile } from '../_ml-shared/stats.js';

const font = (f) => new URL(f, import.meta.url).href;
const finite = (a) => a.filter(Number.isFinite);

/**
 * Bin edges holding equal shares of the reference. Repeated values give fewer, wider bins, and then
 * one more edge just above the reference's largest value, so that new, higher values are not hidden.
 */
export function quantileEdges(reference, bins = 10) {
  const edges = [];
  for (let i = 1; i < bins; i++) {
    const e = quantile(reference, i / bins);
    if (e !== null && e !== edges[edges.length - 1]) edges.push(e);
  }
  if (edges.length && edges.length < bins - 1) {
    const max = finite(reference).reduce((a, v) => Math.max(a, v), -Infinity);
    edges.push(max + Math.max(1, Math.abs(max)) * 1e-9);
  }
  return edges;
}

/** Counts per bin; a value equal to an edge goes in the bin above it. */
export function binCounts(values, edges) {
  const counts = new Array(edges.length + 1).fill(0);
  for (const v of finite(values)) {
    let i = 0;
    while (i < edges.length && v >= edges[i]) i++;
    counts[i]++;
  }
  return counts;
}

/** PSI of each period against the reference. Under 100 values either side it is mostly noise: null. */
export function driftScores(reference, periods, { bins = 10, minN = 100 } = {}) {
  const ref = finite(reference);
  const edges = quantileEdges(ref, bins);
  const expected = binCounts(ref, edges);
  return periods.map((p) => {
    const values = finite(p.values);
    const score = ref.length < minN || values.length < minN || !edges.length ? null : psi(expected, binCounts(values, edges));
    return { label: p.label, n: values.length, psi: score, median: quantile(values, 0.5), level: score === null ? 'unknown' : score >= 0.25 ? 'large' : score >= 0.1 ? 'some' : 'small' };
  });
}

export function driftFinding(scores, referenceMedian, { what = 'the value', unit = '' } = {}) {
  const known = scores.filter((s) => s.psi !== null);
  if (!known.length) return 'There is too little data to measure drift.';
  const last = known[known.length - 1];
  const first = known.find((s, i) => s.psi >= 0.1 && known.slice(i).every((t) => t.psi >= 0.1));
  const Name = what[0].toUpperCase() + what.slice(1);
  if (!first) return `${Name} still looks like the reference: PSI is ${num(last.psi, 2)} in ${last.label}.`;
  return `${Name} has drifted since ${first.label}: by ${last.label} PSI is ${num(last.psi, 2)} and the median is ${num(last.median)} ${unit}, against ${num(referenceMedian)}.`.replace('  ', ' ');
}

/** Share of values in each of `bins` equal steps over [lo, hi], lightly smoothed. Values outside are not drawn. */
export function density(values, lo, hi, bins = 60) {
  const counts = new Array(bins).fill(0);
  const v = finite(values);
  for (const x of v) if (x >= lo && x <= hi) counts[Math.min(bins - 1, Math.floor(((x - lo) / (hi - lo)) * bins))]++;
  return counts.map((c, i) => (v.length ? (0.25 * (counts[i - 1] ?? c) + 0.5 * c + 0.25 * (counts[i + 1] ?? c)) / v.length : 0));
}

const css = `
.mlc-drift{--paper:#e9e4da;--ink:#22201d;--mute:#57514a;--rule:rgba(34,32,29,.16);--c0:#d9d2c3;--c1:#e8a33d;--c2:#c04a2b;--ref:#22201d;--focus:#a2381b;--edge:rgba(255,255,255,.6);
 color:var(--ink);background:var(--grain),var(--paper);padding:clamp(1rem,3vw,2rem) clamp(.8rem,3vw,2.3rem) clamp(.8rem,2vw,1.4rem);box-shadow:0 1px 0 rgba(255,255,255,.8) inset,4px 5px 0 -1px #cfc7b6,8px 10px 0 -2px #b9af9b,20px 28px 44px -18px rgba(30,20,10,.6);border-radius:2px;font-family:'Work ML',system-ui,sans-serif}
.mlc-drift[data-theme=dark]{--paper:#232220;--ink:#efeae0;--mute:#b9b2a6;--rule:rgba(239,234,224,.14);--c0:#48453e;--c1:#a86f22;--c2:#8f3b26;--ref:#efeae0;--focus:#ff9b7a;--edge:rgba(255,255,255,.14);box-shadow:0 1px 0 rgba(255,255,255,.08) inset,4px 5px 0 -1px #1b1a18,8px 10px 0 -2px #141312,20px 28px 44px -18px #000}
.mlc-drift .kicker{font-size:.85rem;font-weight:600;color:var(--mute)}
.mlc-drift .finding{font-size:clamp(1.3rem,.9rem + 1.6vw,2rem);font-weight:650;line-height:1.14;letter-spacing:-.015em;margin:.25rem 0 .35rem;max-width:34em}
.mlc-drift .sub{font-size:.9rem;color:var(--mute);max-width:62em}
.mlc-drift text{font-family:'Work ML',system-ui,sans-serif;font-size:13px;fill:var(--mute)}
.mlc-drift text.name{font-weight:600;fill:var(--ink)}
.mlc-drift .layer{outline:none}
.mlc-drift .layer:focus-visible .ring{stroke:var(--focus);stroke-width:2}
.mlc-drift .reading{min-height:2.9em;font-size:.88rem}
.mlc-drift .note{font-size:.82rem;max-width:66em}
`;

function draw(ctx) {
  const { plot, width, data, options } = ctx;
  const unit = data.unit ?? '';
  const what = data.what ?? 'the value';
  const reference = finite(data.reference?.values ?? []);
  if (!reference.length) throw new Error('The reference set has no numbers.');
  const scores = driftScores(reference, data.periods);
  const median = quantile(reference, 0.5);
  const narrow = width < 620;

  const everything = reference.concat(...data.periods.map((p) => finite(p.values)));
  const lo = quantile(everything, 0), hi0 = quantile(everything, 0.998);
  const hi = hi0 > lo ? hi0 : lo + 1;
  ctx.say(driftFinding(scores, median, { what, unit }), `Each layer is one period’s spread of ${what}. The dashed line on every layer is the ${(data.reference.label ?? 'reference').toLowerCase()}. Colour and the figure at the right give the population stability index (PSI).${everything.some((v) => v > hi) ? ` The longest ${pct(everything.filter((v) => v > hi).length / everything.length, 1)} are off the right edge; they still count in PSI.` : ''}`);
  const left = narrow ? 58 : 96, right = narrow ? 58 : 112;
  const step = narrow ? 38 : 40, tall = step * 2.1;
  const top = tall - step + 8;
  const H = top + data.periods.length * step + 34;
  const x = scaleLinear([lo, hi], [left, width - right]);
  const bins = narrow ? 40 : 64;
  const refShape = density(reference, lo, hi, bins);
  const shapes = data.periods.map((p) => density(p.values, lo, hi, bins));
  const peak = Math.max(1e-9, ...refShape, ...shapes.flat());
  const px = (i) => x(lo + ((i + 0.5) / bins) * (hi - lo));
  const line = (shape, base) => shape.map((v, i) => `L${px(i).toFixed(1)} ${(base - (v / peak) * tall).toFixed(1)}`).join('');

  const uid = (options.uid ??= `r${Math.random().toString(36).slice(2, 7)}`);
  const s = svg('svg', { width, height: H, role: 'group', 'aria-label': `${driftFinding(scores, median, { what, unit })} Each period is focusable.` });
  s.append(svg('defs', {},
    svg('filter', { id: `${uid}-s`, x: '-5%', y: '-40%', width: '110%', height: '180%' }, svg('feDropShadow', { dx: 0, dy: -3, stdDeviation: 3.5, 'flood-color': '#140a02', 'flood-opacity': 0.34 })),
    svg('pattern', { id: `${uid}-h`, patternUnits: 'userSpaceOnUse', width: 6, height: 6, patternTransform: 'rotate(45)' }, svg('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: 'stroke:var(--ink);stroke-width:1.3;opacity:.28' }))));
  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, 'Point at a layer, or tab through them, to read it.');
  const tones = { small: 'var(--c0)', some: 'var(--c1)', large: 'var(--c2)', unknown: 'var(--paper)' };
  data.periods.forEach((p, i) => {
    const score = scores[i];
    const base = top + (i + 1) * step;
    const d = `M${left} ${base}${line(shapes[i], base)}L${width - right} ${base}Z`;
    const describe = `${p.label}: ${num(score.n)} values, median ${num(score.median)} ${unit}. ${score.psi === null ? 'Too few for a PSI.' : `PSI ${num(score.psi, 3)}, ${score.level} shift.`}`;
    const g = svg('g', { class: 'layer', tabindex: 0, role: 'img', 'data-key': `p${i}`, 'aria-label': describe });
    add(g, svg('path', { d, filter: `url(#${uid}-s)`, style: `fill:${tones[score.level]};stroke:var(--edge);stroke-width:1.2` }),
      // Large shifts are hatched too, so they stand out in greyscale.
      score.level === 'large' ? svg('path', { d, style: `fill:url(#${uid}-h)` }) : null,
      svg('path', { d: `M${left} ${base}${line(refShape, base)}`, style: 'fill:none;stroke:var(--ref);stroke-width:1.2;stroke-dasharray:4 3;opacity:.85' }),
      svg('rect', { class: 'ring', x: 1, y: base - step + 3, width: width - 2, height: step - 6, rx: 3, style: 'fill:transparent' }),
      svg('text', { class: 'name', x: 6, y: base - 6 }, p.label),
      svg('text', { class: 'name', x: width - 4, y: base - 6, 'text-anchor': 'end' }, score.psi === null ? 'too few' : `${narrow ? '' : 'PSI '}${num(score.psi, 2)}`));
    for (const event of data.events ?? []) {
      if (event.period !== p.label) continue;
      const ex = x(lo + (hi - lo) * 0.62);
      g.append(svg('path', { d: `M${ex} ${base - 9}h${narrow ? 0 : 14}`, style: 'stroke:var(--ink)' }),
        svg('text', { class: 'name', x: ex + (narrow ? 0 : 20), y: base - 5 }, `▸ ${event.label}`));
    }
    const show = () => { reading.textContent = describe; };
    for (const type of ['pointerenter', 'pointerdown', 'focus']) g.addEventListener(type, show);
    s.append(g);
  });
  const base = top + data.periods.length * step;
  for (const t of x.ticks(narrow ? 4 : 8)) s.append(svg('path', { d: `M${x(t)} ${base}v5`, style: 'stroke:var(--mute)' }), svg('text', { x: x(t), y: base + 19, 'text-anchor': 'middle' }, num(t)));
  s.append(svg('text', { x: width - right + 8, y: base + 19 }, unit));
  plot.append(s, reading);

  ctx.table(['Period', 'Values', `Median ${unit}`, `95th percentile ${unit}`, 'PSI', 'Shift'],
    scores.map((q, i) => [q.label, num(q.n), num(q.median), num(quantile(finite(data.periods[i].values), 0.95)), q.psi === null ? 'none' : num(q.psi, 3), q.level]));
}

/** mount(element, {data: {reference: {label, values}, periods: [{label, values}], events}, theme, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'drift',
    css,
    label: 'Drift by period',
    fontList: [['Work ML', font('worksans.woff2'), { weight: '100 900' }]],
    isEmpty: (d) => !d.periods?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'ref', 'focus'], surface: ['paper'], tint: { c0: 0.14, edge: 0.6 } },
  }, options);
  handle.element.style.setProperty('--grain', grain(93, 0.075, 220, 3));
  return handle;
}

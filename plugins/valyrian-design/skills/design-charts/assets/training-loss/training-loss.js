// Training loss with seed bands, drawn as an engraved plate.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, signed, grain, add } from '../_ml-shared/ui.js';
import { mean, movingAverage, seedBand, minMaxDecimate } from '../_ml-shared/stats.js';

const comma = (v) => num(v);
const font = (f) => new URL(f, import.meta.url).href;

/**
 * What happened, as numbers. Each seed is summed up as its mean over a window of steps, so
 * "clear of each other" means every seed of one run sits below every seed of the other.
 */
export function lossSummary(data, window = 2000) {
  const { steps, runs } = data;
  const [hero, base] = [runs.find((r) => r.role === 'hero') ?? runs[0], runs.find((r) => r.role === 'baseline')];
  const last = steps[steps.length - 1];
  const restart = data.events?.[0]?.step ?? null;
  const at = (run, from, to) => run.seeds
    .map((s) => mean(s.filter((_, i) => steps[i] > from && steps[i] <= to)))
    .filter((v) => v !== null);
  const compare = (from, to) => {
    const h = at(hero, from, to), b = base ? at(base, from, to) : [];
    if (!h.length) return null;
    if (!b.length) return { hero: mean(h), base: null, gap: null, clear: false, seeds: h.length };
    return { hero: mean(h), base: mean(b), gap: mean(h) - mean(b), clear: Math.max(...h) < Math.min(...b) || Math.min(...h) > Math.max(...b), seeds: Math.min(h.length, b.length) };
  };
  return {
    hero: hero.name, base: base?.name ?? null, restart, last,
    before: restart === null ? null : compare(restart - window - 1, restart - 1),
    end: compare(last - window, last),
  };
}

export function lossFinding(s) {
  const e = s.end;
  if (!e) return `${s.hero} has no readings at the end of the run.`;
  if (e.gap === null) return `${s.hero} ends at a loss of ${num(e.hero, 2)}, with no baseline to compare.`;
  const size = num(Math.abs(e.gap), 2);
  const sure = e.seeds < 2 ? 'on one seed each' : e.clear ? 'in every seed' : 'but the seeds overlap';
  const level = Math.abs(e.gap) < 0.005;
  const now = level ? `${s.hero} and ${s.base} end level` : `${s.hero} ends ${size} ${e.gap > 0 ? 'behind' : 'ahead of'} ${s.base}, ${sure}`;
  const b = s.before;
  if (!b || b.gap === null || Math.abs(b.gap) < 0.005 || level || Math.sign(b.gap) === Math.sign(e.gap)) return `${now}.`;
  return b.gap < 0
    ? `${s.hero} led until the restart at step ${comma(s.restart)}. It now ends ${size} behind ${s.base}, ${sure}.`
    : `${s.hero} trailed until the restart at step ${comma(s.restart)}. It now ends ${size} ahead of ${s.base}, ${sure}.`;
}

const css = `
.mlc-loss{--paper:#ede5d3;--ink:#221c13;--mute:#5b5140;--rule:rgba(60,45,20,.17);--hair:rgba(60,45,20,.34);--hero:#97301a;--base:#2f4156;--focus:#97301a;--emboss-hi:rgba(255,255,255,.85);--emboss-lo:rgba(90,66,30,.28);
 color:var(--ink);background:var(--grain),radial-gradient(120% 90% at 30% 0%,#f4eddd,var(--paper) 70%);padding:clamp(.7rem,2.2vw,1.35rem);box-shadow:0 1px 1px rgba(40,25,5,.3),0 18px 40px -22px rgba(40,25,5,.55);font-family:'EB Garamond ML',Georgia,serif}
.mlc-loss[data-theme=dark]{--paper:#181510;--ink:#ece3cd;--mute:#aca18a;--rule:rgba(236,227,205,.14);--hair:rgba(236,227,205,.34);--hero:#ff8c66;--base:#9fbbd6;--focus:#ff8c66;--emboss-hi:rgba(255,240,210,.10);--emboss-lo:rgba(0,0,0,.75);background:var(--grain),radial-gradient(120% 90% at 30% 0%,#221e17,var(--paper) 70%)}
.mlc-loss .pressed{border-radius:3px;padding:clamp(.9rem,2.6vw,2rem) clamp(.7rem,2.6vw,2.1rem) clamp(.7rem,1.6vw,1.2rem);box-shadow:inset 1px 2px 3px var(--emboss-lo),inset -1px -2px 2px var(--emboss-hi)}
.mlc-loss .kicker{font:italic 1.02rem/1.3 'EB Garamond ML',Georgia,serif;color:var(--mute)}
.mlc-loss .finding{font-size:clamp(1.4rem,.9rem + 1.7vw,2.05rem);line-height:1.13;margin:.15rem 0 .35rem;max-width:34em;letter-spacing:-.006em}
.mlc-loss .sub{color:var(--mute);font-size:1rem}
.mlc-loss .tools{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;margin:.8rem 0 .2rem;color:var(--mute);font-style:italic}
.mlc-loss .tools button{font:500 .95rem 'EB Garamond ML',Georgia,serif;color:var(--ink);background:none;border:1px solid var(--rule);border-radius:2px;padding:.12rem .6rem;min-height:28px;cursor:pointer}
.mlc-loss .tools button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.mlc-loss text{font-family:'EB Garamond ML',Georgia,serif;fill:var(--mute);font-size:14px}
.mlc-loss text.name{font-size:19px;font-weight:600}
.mlc-loss text.ital{font-style:italic;font-size:15px}
.mlc-loss .halo{paint-order:stroke;stroke:var(--paper);stroke-width:5px;stroke-linejoin:round}
.mlc-loss .note{font-style:italic;font-size:.92rem;max-width:46em}
.mlc-loss .foot{margin-top:.6rem}
.mlc-loss .reading{min-height:1.5em;font-size:1rem;color:var(--ink)}
@media (max-width:560px){.mlc-loss text{font-size:13px}.mlc-loss text.name{font-size:16px}}
`;

// Window sizes in logged points.
const SMOOTH = [1, 10, 50];

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const narrow = width < 560;
  const steps = data.steps;
  const window = options.smooth ?? 10;
  const runs = data.runs.slice().sort((a) => (a.role === 'hero' ? 1 : -1));
  const series = runs.map((run) => {
    const band = seedBand(run.seeds);
    const raw = band.map((b) => b.mean);
    return { run, band, raw, smooth: movingAverage(raw, window), tone: run.role === 'hero' ? 'var(--hero)' : 'var(--base)', hero: run.role === 'hero' };
  });
  const summary = lossSummary(data);
  ctx.say(lossFinding(summary), summary.restart === null
    ? `Lower is better. Mean of ${data.runs[0].seeds.length} seeds.`
    : `Lower is better. The lower panel is ${summary.hero} minus ${summary.base}, step by step.`);

  const all = series.flatMap((s) => s.band).filter((b) => b.n);
  if (!all.length) throw new Error('Every reading is missing.');
  let yLo = Infinity, yHi = -Infinity, xLo = steps[0], xHi = steps[steps.length - 1];
  for (const b of all) { yLo = Math.min(yLo, b.lo); yHi = Math.max(yHi, b.hi); }
  if (yLo === yHi) { yLo -= 0.5; yHi += 0.5; }
  if (xLo === xHi) { xLo -= 1; xHi += 1; }

  const left = narrow ? 30 : 46, right = narrow ? 6 : 12;
  const H = options.height ?? (narrow ? 300 : Math.min(400, Math.max(330, width * 0.4)));
  const x = scaleLinear([xLo, xHi], [left, width - right]);
  const y = scaleLinear([yLo, yHi], [H - 26, 12]).nice(5);

  // A path from [index, value] pairs; missing values break the line.
  const path = (values, sx, sy, buckets) => {
    let d = '', pen = false;
    for (const [i, v] of minMaxDecimate(values, buckets)) {
      if (v === null) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${sx(steps[i]).toFixed(1)} ${sy(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const area = (band, sx, sy) => {
    const buckets = Math.ceil((width - left - right) / 2);
    const lo = minMaxDecimate(band.map((b) => b.lo), buckets).filter((p) => p[1] !== null);
    const hi = minMaxDecimate(band.map((b) => b.hi), buckets).filter((p) => p[1] !== null);
    if (!lo.length) return '';
    return `M${hi.map(([i, v]) => `${sx(steps[i]).toFixed(1)} ${sy(v).toFixed(1)}`).join('L')}L${lo.reverse().map(([i, v]) => `${sx(steps[i]).toFixed(1)} ${sy(v).toFixed(1)}`).join('L')}Z`;
  };

  const uid = (options.uid ??= `l${Math.random().toString(36).slice(2, 7)}`);
  const hatch = (id, angle, gap, tone) => svg('pattern', { id: `${uid}-${id}`, patternUnits: 'userSpaceOnUse', width: gap, height: gap, patternTransform: `rotate(${angle})` },
    svg('line', { x1: 0, y1: 0, x2: 0, y2: gap, style: `stroke:${tone};stroke-width:1.15` }));

  const main = svg('svg', { width, height: H, role: 'img', 'aria-label': `${lossFinding(summary)} Line chart of loss by training step.` });
  main.append(svg('defs', {}, hatch('h', 45, 4, 'var(--hero)'), hatch('b', -20, 6.5, 'var(--base)'),
    svg('clipPath', { id: `${uid}-c` }, svg('rect', { x: left, y: 0, width: width - left - right, height: H - 26 }))));

  for (const t of y.ticks(narrow ? 4 : 5)) {
    main.append(svg('line', { x1: left, x2: width - right, y1: y(t), y2: y(t), style: 'stroke:var(--rule)' }),
      svg('text', { x: left - 7, y: y(t) + 4.5, 'text-anchor': 'end' }, num(t, 1)));
  }
  const xt = x.ticks(narrow ? 3 : 6);
  for (const t of xt) {
    main.append(svg('line', { x1: x(t), x2: x(t), y1: H - 26, y2: H - 20, style: 'stroke:var(--hair)' }),
      svg('text', { x: x(t), y: H - 5, 'text-anchor': t === xLo ? 'start' : t === xHi ? 'end' : 'middle' }, t >= 1000 ? `${num(t / 1000)}k` : num(t)));
  }
  // A ruler of fine ticks along the foot, as on an engraved scale.
  for (const t of x.ticks(60)) main.append(svg('line', { x1: x(t), x2: x(t), y1: H - 26, y2: H - 23, style: 'stroke:var(--rule)' }));
  main.append(svg('line', { x1: left, x2: width - right, y1: H - 26, y2: H - 26, style: 'stroke:var(--hair)' }));

  const marks = svg('g', { 'clip-path': `url(#${uid}-c)` });
  for (const s of series) {
    marks.append(
      svg('path', { d: area(s.band, x, y), style: `fill:${s.tone};opacity:.24` }),
      svg('path', { d: area(s.band, x, y), style: `fill:url(#${uid}-${s.hero ? 'h' : 'b'});stroke:${s.tone};stroke-width:.8` }),
      window > 1 ? svg('path', { d: path(s.raw, x, y, width - left), style: `fill:none;stroke:${s.tone};stroke-width:.7;opacity:.55` }) : null);
  }
  for (const s of series) {
    const d = path(s.smooth, x, y, width - left);
    marks.append(svg('path', { d, style: 'fill:none;stroke:var(--paper);stroke-width:4.5;stroke-linejoin:round' }),
      svg('path', { d, style: `fill:none;stroke:${s.tone};stroke-width:2.1;stroke-linejoin:round`, 'stroke-dasharray': s.hero ? null : '7 3' }));
  }
  main.append(marks);

  // Events: a fine rule with its note.
  for (const ev of data.events ?? []) {
    if (ev.step < xLo || ev.step > xHi) continue;
    const flip = x(ev.step) > width * 0.62;
    add(main, svg('line', { x1: x(ev.step), x2: x(ev.step), y1: 6, y2: H - 26, style: 'stroke:var(--ink);stroke-width:1;stroke-dasharray:1.5 3' }),
      svg('path', { d: `M${x(ev.step) - 4} 4h8l-4 7z`, style: 'fill:var(--ink)' }),
      narrow ? null : svg('text', { class: 'ital halo', x: x(ev.step) + (flip ? -9 : 9), y: 14, 'text-anchor': flip ? 'end' : 'start', style: 'fill:var(--ink)' }, `${ev.label}, step ${comma(ev.step)}`));
    if (narrow) main.append(svg('text', { class: 'ital halo', x: x(ev.step) - 6, y: 16, 'text-anchor': 'end', style: 'fill:var(--ink)' }, 'Restart'));
  }

  // Direct names at the right-hand end: the higher line is labelled above, the lower below.
  const ends = series.map((s) => ({ s, i: s.smooth.findLastIndex((v) => v !== null) })).filter((e) => e.i >= 0)
    .sort((a, b) => b.s.smooth[b.i] - a.s.smooth[a.i]);
  ends.forEach(({ s, i }, k) => {
    const near = s.band.slice(Math.floor(i * 0.9), i + 1).filter((b) => b.n);
    const edge = k === 0 ? y(Math.max(...near.map((b) => b.hi))) - 8 : y(Math.min(...near.map((b) => b.lo))) + 23;
    main.append(svg('text', { class: 'name halo', x: width - right, y: Math.min(H - 29, edge), 'text-anchor': 'end', style: `fill:${s.tone}` }, `${s.run.name} ${num(s.smooth[i], 2)}`));
  });

  // The magnified detail: the end of the run, in the empty upper right of the plate.
  const tailFrom = summary.restart === null ? xLo + (xHi - xLo) * 0.66 : Math.max(xLo, summary.restart - (xHi - summary.restart) * 0.35);
  if (!narrow && series.length > 1) {
    const w = Math.min(470, width * 0.44), h = Math.min(190, H * 0.47);
    const ix = width - right - w - 4, iy = 30;
    const tail = series.flatMap((s) => [...s.smooth.filter((v, i) => v !== null && steps[i] >= tailFrom), ...s.band.filter((b, i) => b.n && steps[i] >= tailFrom).flatMap((b) => [b.lo, b.hi])]);
    const xi = scaleLinear([tailFrom, xHi], [ix + 36, ix + w - 8]);
    const yi = scaleLinear([Math.min(...tail) - 0.02, Math.max(...tail) + 0.02], [iy + h - 14, iy + 34]).nice(3);
    const inset = svg('g', {});
    inset.append(svg('rect', { x: ix, y: iy, width: w, height: h, style: 'fill:var(--paper);stroke:var(--hair)' }),
      svg('rect', { x: ix + 3, y: iy + 3, width: w - 6, height: h - 6, style: 'fill:none;stroke:var(--rule)' }),
      svg('text', { class: 'ital', x: ix + 12, y: iy + 18 }, `Detail: from step ${comma(Math.round(tailFrom / 1000) * 1000)}`));
    for (const t of yi.ticks(3)) inset.append(svg('line', { x1: ix + 36, x2: ix + w - 8, y1: yi(t), y2: yi(t), style: 'stroke:var(--rule)' }), svg('text', { x: ix + 30, y: yi(t) + 4.5, 'text-anchor': 'end' }, num(t, 1)));
    inset.append(svg('clipPath', { id: `${uid}-i` }, svg('rect', { x: ix + 36, y: iy + 6, width: w - 44, height: h - 12 })));
    const lines = svg('g', { 'clip-path': `url(#${uid}-i)` });
    for (const s of series) lines.append(svg('path', { d: area(s.band.map((b, i) => (steps[i] >= tailFrom ? b : { lo: null, hi: null })), xi, yi), style: `fill:url(#${uid}-${s.hero ? 'h' : 'b'});stroke:${s.tone};stroke-width:.5` }));
    for (const s of series) lines.append(svg('path', { d: path(s.smooth.map((v, i) => (steps[i] >= tailFrom ? v : null)), xi, yi, w * 2), style: `fill:none;stroke:${s.tone};stroke-width:1.9`, 'stroke-dasharray': s.hero ? null : '7 3' }));
    if (summary.restart !== null) lines.append(svg('line', { x1: xi(summary.restart), x2: xi(summary.restart), y1: iy + 6, y2: iy + h, style: 'stroke:var(--ink);stroke-dasharray:1.5 3' }));
    inset.append(lines);
    // The region that is magnified, joined to its enlargement by two leader lines.
    const box = { x0: x(tailFrom), x1: x(xHi), y0: y(Math.max(...tail)) - 6, y1: y(Math.min(...tail)) + 6 };
    if (box.y0 > iy + h + 8) {
      main.append(svg('path', { d: `M${box.x0} ${box.y0}L${ix} ${iy + h}M${box.x1} ${box.y0}L${ix + w} ${iy + h}`, style: 'fill:none;stroke:var(--ink);stroke-width:.9;opacity:.7' }));
    }
    main.append(svg('rect', { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0, style: 'fill:none;stroke:var(--ink);stroke-width:1.3' }), inset);
  }

  // The gap panel: hero minus baseline, above zero hatched (worse), below zero solid (better).
  const G = narrow ? 104 : 112;
  let gapSvg = null;
  const gap = series.length > 1
    ? steps.map((_, i) => {
      const h = series.find((s) => s.hero).smooth[i], b = series.find((s) => !s.hero).smooth[i];
      return h === null || b === null ? null : h - b;
    })
    : null;
  if (gap) {
    const known = gap.filter((v) => v !== null);
    const reach = Math.max(0.05, ...gap.filter((v, i) => v !== null && steps[i] > xLo + (xHi - xLo) * 0.15).map(Math.abs));
    const g = scaleLinear([-reach, reach], [G - 8, 22]);
    gapSvg = svg('svg', { width, height: G, role: 'img', 'aria-label': `Gap between ${summary.hero} and ${summary.base} by step; it ends at ${signed(known[known.length - 1], 2)}.` });
    const zero = g(0);
    const shape = `M${x(xLo)} ${zero}${path(gap, x, g, width - left).replace('M', 'L')}L${x(xHi)} ${zero}Z`;
    gapSvg.append(svg('defs', {}, hatch('g', 45, 3.6, 'var(--hero)'),
      svg('clipPath', { id: `${uid}-up` }, svg('rect', { x: left, y: 16, width: width - left - right, height: zero - 16 })),
      svg('clipPath', { id: `${uid}-dn` }, svg('rect', { x: left, y: zero, width: width - left - right, height: G - zero }))),
    svg('path', { d: shape, 'clip-path': `url(#${uid}-up)`, style: `fill:url(#${uid}-g);stroke:var(--hero);stroke-width:1` }),
    svg('path', { d: shape, 'clip-path': `url(#${uid}-dn)`, style: 'fill:var(--ink);opacity:.62' }),
    svg('line', { x1: left, x2: width - right, y1: zero, y2: zero, style: 'stroke:var(--ink);stroke-width:1' }),
    svg('line', { x1: left, x2: width - right, y1: 2, y2: 2, style: 'stroke:var(--hair)' }),
    svg('text', { class: 'ital', x: left, y: 17 }, `Gap: above the line, ${summary.hero} is worse`),
    ...[reach, 0, -reach].map((t) => svg('text', { x: left - 7, y: g(t) + 4.5, 'text-anchor': 'end' }, t ? signed(t, narrow ? 1 : 2) : '0')));
    for (const ev of data.events ?? []) gapSvg.append(svg('line', { x1: x(ev.step), x2: x(ev.step), y1: 2, y2: G - 4, style: 'stroke:var(--ink);stroke-dasharray:1.5 3' }));
  }

  // Reading values: pointer or arrow keys move one cursor through both panels.
  const hair = [main, gapSvg].filter(Boolean).map((s, k) => {
    const line = svg('line', { y1: 4, y2: k ? G : H - 26, style: 'stroke:var(--ink);stroke-width:1;display:none' });
    s.append(line);
    return line;
  });
  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, narrow ? 'Touch the plot to read a step.' : 'Point at the plot, or focus it and use the arrow keys, to read a step.');
  const stack = el('div', { tabindex: '0', 'data-key': 'cursor', role: 'group', 'aria-label': 'Read values: left and right arrows move by one logged step, Page Up and Page Down by twenty.' }, main, gapSvg);
  let at = steps.length - 1;
  const show = (i) => {
    at = Math.max(0, Math.min(steps.length - 1, i));
    for (const l of hair) { l.setAttribute('x1', x(steps[at])); l.setAttribute('x2', x(steps[at])); l.style.display = ''; }
    reading.textContent = `Step ${comma(steps[at])}: ${series.slice().reverse().map((s) => (s.band[at].n ? `${s.run.name} ${num(s.raw[at], 3)} (seeds ${num(s.band[at].lo, 2)} to ${num(s.band[at].hi, 2)})` : `${s.run.name} no reading`)).join(' · ')}`;
  };
  const point = (e) => {
    const step = x.invert(e.clientX - stack.getBoundingClientRect().left);
    let lo = 0, hi = steps.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (steps[m] < step) lo = m; else hi = m; }
    show(step - steps[lo] < steps[hi] - step ? lo : hi);
  };
  stack.addEventListener('pointermove', point);
  stack.addEventListener('pointerdown', point);
  stack.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageUp: 20, PageDown: -20, Home: -Infinity, End: Infinity }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    show(move === -Infinity ? 0 : move === Infinity ? steps.length : at + move);
  });

  const tools = el('div', { class: 'tools', role: 'group', 'aria-label': 'Smoothing' }, el('span', {}, narrow ? 'Smoothing' : 'Smoothing (trailing mean, so it lags)'),
    SMOOTH.map((n) => el('button', { type: 'button', 'data-key': `s${n}`, 'aria-pressed': String(n === window), onclick: () => root.dispatchEvent(new CustomEvent('smooth', { detail: n })) }, n === 1 ? 'none' : `${comma(n * (steps[1] - steps[0] || 1))} steps`)));
  plot.append(tools, stack, reading);

  const every = Math.max(1, Math.floor(steps.length / 30));
  const rows = [];
  for (let i = 0; i < steps.length; i += every) rows.push(i);
  if (rows[rows.length - 1] !== steps.length - 1) rows.push(steps.length - 1);
  ctx.table(['Step', ...data.runs.flatMap((r) => [`${r.name} mean`, `${r.name} lowest`, `${r.name} highest`])],
    rows.map((i) => [comma(steps[i]), ...data.runs.flatMap((r) => {
      const b = series.find((s) => s.run === r).band[i];
      return [num(b.mean, 3), num(b.lo, 3), num(b.hi, 3)];
    })]));
}

/** mount(element, {data, theme: 'auto'|'light'|'dark', frame: false, background, smooth: 1|10|50, height, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'loss',
    css,
    label: 'Training loss',
    fontList: [['EB Garamond ML', font('ebgaramond.woff2'), { weight: '400 800' }], ['EB Garamond ML', font('ebgaramond-italic.woff2'), { weight: '400 800', style: 'italic' }]],
    isEmpty: (d) => !d.steps?.length || !d.runs?.some((r) => r.seeds?.length),
    draw,
    plain: { fg: ['ink', 'mute', 'hero', 'base', 'focus'], surface: ['paper'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(5, 0.055));
  // The head, plot and foot sit inside the plate mark.
  const pressed = el('div', { class: 'pressed' });
  pressed.append(...handle.element.childNodes);
  handle.element.append(pressed);
  handle.element.addEventListener('smooth', (e) => handle.update({ smooth: e.detail }));
  return handle;
}

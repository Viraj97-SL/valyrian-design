// Threshold explorer: one slider drives the score histogram, ROC, precision-recall, counts and cost.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain } from '../_ml-shared/ui.js';
import { confusion, rocCurve, prCurve, auc, averagePrecision, rankMetricCI, cheapestThreshold } from '../_ml-shared/stats.js';

const font = (f) => new URL(f, import.meta.url).href;
const WORDS = { positive: 'positive', negative: 'negative', item: 'case', flagged: 'flagged', passed: 'passed' };

/** "At 0.50 it catches 83% of fraud, and 7 in 10 of the payments blocked are honest." */
export function thresholdFinding(c, t, words = WORDS) {
  const w = { ...WORDS, ...words };
  const at = `At ${num(t, 2)}`;
  const flagged = c.tp + c.fp, positives = c.tp + c.fn;
  if (!flagged) return `${at} nothing is ${w.flagged}${positives ? `, so all ${num(positives)} ${w.positive} cases get through` : ''}.`;
  if (!positives) return `${at}, ${num(c.fp)} ${w.item}${c.fp === 1 ? ' is' : 's are'} ${w.flagged} and the data holds no ${w.positive} at all.`;
  const caught = `${at} the model catches ${pct(c.recall)} of ${w.positive} cases`;
  if (!c.fp) return `${caught}, and every ${w.item} ${w.flagged} is ${w.positive}.`;
  const wrong = c.fp / flagged;
  const share = wrong >= 0.95 || wrong < 0.1 ? pct(wrong) : wrong >= 0.45 && wrong < 0.55 ? 'half' : `${Math.round(wrong * 10)} in 10`;
  return `${caught}. About ${share} of the ${w.item}s ${w.flagged} are ${w.negative}.`;
}

export function costSentence(c, t, costs, best, words = WORDS, currency = '') {
  const w = { ...WORDS, ...words };
  const money = (v) => `${currency}${num(v)}`;
  const cost = c.fn * costs.fn + c.fp * costs.fp;
  const gain = cost - best.cost;
  const tail = gain <= 0
    ? 'No threshold is cheaper on this data.'
    : best.t === Infinity
      ? `${w.flagged[0].toUpperCase()}${w.flagged.slice(1)} nothing would be cheaper, at ${money(best.cost)}.`
      : `At ${num(best.t, 3)} it would cost ${money(best.cost)}, the least on this data.`;
  return `${num(c.fn)} ${w.positive} ${c.fn === 1 ? 'case gets' : 'cases get'} through and ${num(c.fp)} ${w.negative} ${w.item}${c.fp === 1 ? ' is' : 's are'} ${w.flagged}: ${money(cost)} in all. ${tail}`;
}

const scored = new WeakMap();
function summary(data) {
  if (!scored.has(data)) {
    const { labels, scores } = data;
    scored.set(data, {
      roc: rocCurve(labels, scores), pr: prCurve(labels, scores),
      auc: auc(labels, scores), ap: averagePrecision(labels, scores),
      aucCI: rankMetricCI(labels, scores, auc), apCI: rankMetricCI(labels, scores, averagePrecision),
    });
  }
  return scored.get(data);
}

const css = `
.mlc-thr{--paper:#17191a;--face:#0f1112;--ink:#eee7d6;--mute:#a8a293;--rule:rgba(238,231,214,.11);--hair:rgba(238,231,214,.34);--brass:#d9b26a;--pos:#ff9d62;--neg:#8fb9c9;--focus:#f2cc80;--screw:#6d6658;
 color:var(--ink);background:var(--grain),linear-gradient(165deg,#24272a,#141617 45%,#101112);padding:clamp(1rem,2.6vw,1.9rem) clamp(.8rem,2.6vw,2rem) clamp(.8rem,2vw,1.2rem);border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 -2px 3px rgba(0,0,0,.6),0 0 0 1px #050505,22px 30px 48px -18px rgba(25,12,2,.7),6px 8px 14px -6px rgba(25,12,2,.55);font-family:'Instrument Sans ML',system-ui,sans-serif}
.mlc-thr[data-theme=light]{--paper:#e9e5da;--face:#f6f3ea;--ink:#1c1d1b;--mute:#585850;--rule:rgba(28,29,27,.11);--hair:rgba(28,29,27,.42);--brass:#74561a;--pos:#a3410c;--neg:#2b6076;--focus:#74561a;--screw:#aaa594;background:var(--grain),linear-gradient(165deg,#f3f0e7,#e4e0d4 60%,#d8d3c5);box-shadow:inset 0 1px 0 #fff,inset 0 -2px 3px rgba(80,70,40,.25),0 0 0 1px #9e988a,0 26px 50px -26px rgba(40,30,10,.6)}
.mlc-thr .kicker{font-size:.8rem;letter-spacing:.14em;text-transform:uppercase;color:var(--brass)}
.mlc-thr .finding{font-size:clamp(1.25rem,.95rem + 1.25vw,1.8rem);line-height:1.18;letter-spacing:-.012em;margin:.3rem 0 .35rem;min-height:2.36em}
.mlc-thr .sub{color:var(--mute);font-size:.98rem;min-height:1.4em;max-width:80em}
.mlc-thr .plot{margin-top:.5rem}
.mlc-thr text{font-family:'Space Mono ML',ui-monospace,monospace;font-size:12.5px;fill:var(--mute)}
.mlc-thr text.head{font-family:'Instrument Sans ML',system-ui,sans-serif;font-size:13.5px;font-weight:600;fill:var(--ink)}
.mlc-thr .halo{paint-order:stroke;stroke:var(--face);stroke-width:4px;stroke-linejoin:round}
.mlc-thr .dial{background:var(--face);border-radius:8px;box-shadow:inset 0 2px 7px rgba(0,0,0,.45),0 1px 0 rgba(255,255,255,.09);padding:.6rem .6rem .4rem}
.mlc-thr[data-theme=light] .dial{box-shadow:inset 0 2px 6px rgba(70,60,30,.22),0 1px 0 #fff}
.mlc-thr .row{display:grid;gap:.8rem;grid-template-columns:1.12fr 1fr 1fr;margin-top:.8rem}
.mlc-thr.narrow .row{grid-template-columns:1fr 1fr}
.mlc-thr.narrow .counts{grid-column:1/-1}
.mlc-thr.tiny .row{grid-template-columns:1fr}
.mlc-thr .counts{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;align-content:stretch}
.mlc-thr .count{display:flex;flex-direction:column;justify-content:center;gap:.15rem;padding:.55rem .7rem;min-width:0}
.mlc-thr .count b{font:400 clamp(1.5rem,1rem + 1.6vw,2.25rem)/1 'Space Mono ML',ui-monospace,monospace;letter-spacing:-.04em}
.mlc-thr .count span{font-size:.9rem;color:var(--mute);line-height:1.25}
.mlc-thr .count.pos b{color:var(--pos)}.mlc-thr .count.neg b{color:var(--neg)}
.mlc-thr .count.wrong{background:repeating-linear-gradient(135deg,var(--rule) 0 1px,transparent 1px 6px),var(--face)}
.mlc-thr input[type=range]{-webkit-appearance:none;appearance:none;background:transparent;height:34px;margin:0;display:block;cursor:ew-resize}
.mlc-thr input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:var(--hair)}
.mlc-thr input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:var(--hair)}
.mlc-thr input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-12px;border-radius:50%;border:1px solid #4a3812;background:radial-gradient(circle at 50% 50%,#5c4618 0 2px,transparent 3px),repeating-conic-gradient(from 0deg,rgba(255,255,255,.22) 0 6deg,rgba(0,0,0,.14) 6deg 12deg),radial-gradient(circle at 35% 30%,#ffe9b4,#c39a4c 55%,#8a6a2c);box-shadow:0 3px 6px rgba(0,0,0,.5),inset 0 0 0 3px rgba(255,235,190,.35)}
.mlc-thr input[type=range]::-moz-range-thumb{width:28px;height:28px;border-radius:50%;border:1px solid #4a3812;background:radial-gradient(circle at 35% 30%,#ffe9b4,#c39a4c 55%,#8a6a2c);box-shadow:0 3px 6px rgba(0,0,0,.5)}
.mlc-thr .costs{display:flex;flex-wrap:wrap;gap:.5rem 1.3rem;margin-top:.8rem;font-size:.95rem;color:var(--ink);align-items:center}
.mlc-thr .costs label{display:flex;align-items:center;gap:.4rem}
.mlc-thr .costs input{width:5.5rem;min-height:28px;font:400 .95rem 'Space Mono ML',ui-monospace,monospace;color:var(--ink);background:var(--face);border:1px solid var(--hair);border-radius:4px;padding:.1rem .4rem}
.mlc-thr[data-plain] .dial{background:transparent;box-shadow:none;border:1px solid var(--rule)}
.mlc-thr[data-plain] .count.wrong{background:repeating-linear-gradient(135deg,var(--rule) 0 1px,transparent 1px 6px)}
.mlc-thr .note{font-size:.9rem;max-width:64em}
.mlc-thr .foot{margin-top:.7rem;font-size:.95rem}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const w = { ...WORDS, ...data.words };
  const currency = data.currency ?? '';
  const s = summary(data);
  const narrow = width < 760, tiny = width < 330;
  root.classList.toggle('narrow', narrow);
  root.classList.toggle('tiny', tiny);
  const { labels, scores } = data;
  let lo = 0, hi = 1;
  for (const v of scores) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const step = (hi - lo) / 100;
  const costs = { ...{ fp: 1, fn: 1 }, ...data.costs, ...options.costs };
  let t = options.threshold ?? data.threshold ?? (lo + hi) / 2;

  // --- the score rail ---
  const pad = 14; // the slider thumb is 28px wide, so the scale is inset by half of that
  const railW = width - (narrow ? 20 : 24);
  const HH = narrow ? 70 : 67; // height of each half
  const CH = 52;
  const x = scaleLinear([lo, hi], [pad, railW - pad]);
  const bins = narrow ? 40 : 80;
  const hist = [new Array(bins).fill(0), new Array(bins).fill(0)];
  for (let i = 0; i < labels.length; i++) if (Number.isFinite(scores[i]) && (labels[i] === 0 || labels[i] === 1)) hist[labels[i]][Math.min(bins - 1, Math.floor(((scores[i] - lo) / (hi - lo)) * bins))]++;
  const rail = svg('svg', { width: railW, height: 2 * HH + 22, role: 'img', 'aria-label': `Histogram of model scores. ${w.positive} above the line and ${w.negative} below, each half on its own square-root scale.` });
  const veil = svg('rect', { y: 0, height: 2 * HH + 4, style: 'fill:var(--brass);opacity:.09' });
  rail.append(veil);
  const mid = HH + 2;
  const bars = [[], []];
  for (const cls of [1, 0]) {
    const max = Math.max(1, ...hist[cls]);
    const bw = (x(hi) - x(lo)) / bins;
    hist[cls].forEach((n, i) => {
      if (!n) return;
      // Square-root heights, so that the thin tails where the two classes meet can still be seen.
      const h = Math.max(1.5, Math.sqrt(n / max) * (HH - 18));
      const bar = svg('rect', { x: x(lo) + i * bw + 0.5, y: cls ? mid - 1 - h : mid + 1, width: Math.max(1, bw - 1), height: h, style: `fill:var(${cls ? '--pos' : '--neg'});stroke:var(${cls ? '--pos' : '--neg'});stroke-width:.6` });
      bars[cls].push([bar, lo + (i + 0.5) * ((hi - lo) / bins)]);
      rail.append(bar);
    });
    rail.append(svg('text', { class: 'head', x: cls && narrow ? railW - 2 : pad, y: cls ? 12 : 2 * HH + 1, 'text-anchor': cls && narrow ? 'end' : 'start', style: `fill:var(${cls ? '--pos' : '--neg'})` }, `${cls ? w.positive : w.negative}, tallest bar ${num(max)}${cls || narrow ? '' : ' (bar heights are square roots of counts)'}`));
  }
  rail.append(svg('line', { x1: x(lo), x2: x(hi), y1: mid, y2: mid, style: 'stroke:var(--hair)' }));
  for (const v of x.ticks(narrow ? 5 : 20)) {
    rail.append(svg('line', { x1: x(v), x2: x(v), y1: 2 * HH + 6, y2: 2 * HH + 10, style: 'stroke:var(--hair)' }));
    if (narrow || Math.round(v * 100) % 10 === 0) rail.append(svg('text', { x: x(v), y: 2 * HH + 21, 'text-anchor': 'middle' }, num(v, 1)));
  }
  const blade = svg('g', {}, svg('line', { y1: 0, y2: 2 * HH + 10, style: 'stroke:var(--brass);stroke-width:2' }),
    svg('path', { d: 'M-6 0H6L0 9Z', style: 'fill:var(--brass)' }),
    svg('text', { class: 'head halo', y: 12, style: 'fill:var(--brass)' }, `${w.flagged} →`));
  rail.append(blade);

  const slider = el('input', { type: 'range', min: lo, max: hi, step, value: t, 'data-key': 'threshold', 'aria-label': `Threshold: a score at or above it is ${w.flagged}`, style: `width:${railW}px` });

  // Cost against threshold, on the same scale.
  const costSvg = svg('svg', { width: railW, height: CH, role: 'img' });
  const costDot = svg('circle', { r: 4.5, style: 'fill:var(--brass);stroke:var(--face);stroke-width:1.5' });

  // --- ROC and precision-recall ---
  const inner = tiny ? width - 20 : narrow ? (width - 13) / 2 - 20 : (width - 26) / 3.12 - 20;
  const size = Math.max(110, Math.min(inner, 320));
  const square = (title, xName, yName, value, curve, stepped, guide, guideText) => {
    const h = Math.min(size, narrow ? size : 214);
    const g = svg('svg', { width: size, height: h + 42, role: 'img', 'aria-label': `${title} curve, ${value}` });
    const px = scaleLinear([0, 1], [46, size - 8]), py = scaleLinear([0, 1], [h + 8, 28]);
    g.append(svg('text', { class: 'head', x: 0, y: 12 }, title), svg('text', { x: size, y: 12, 'text-anchor': 'end', style: 'fill:var(--ink)' }, value));
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      g.append(svg('line', { x1: px(v), x2: px(v), y1: py(0), y2: py(1), style: 'stroke:var(--rule)' }), svg('line', { x1: px(0), x2: px(1), y1: py(v), y2: py(v), style: 'stroke:var(--rule)' }));
      if (v === 0 || v === 1 || v === 0.5) g.append(svg('text', { x: px(v), y: py(0) + 15, 'text-anchor': v === 1 ? 'end' : 'middle' }, num(v, v === 0.5 ? 1 : 0)), svg('text', { x: px(0) - 5, y: py(v) + 4, 'text-anchor': 'end' }, num(v, v === 0.5 ? 1 : 0)));
    }
    // Axis names sit clear of the plot: across the foot, and turned on their side up the left.
    const midY = (py(0) + py(1)) / 2;
    g.append(svg('text', { x: px(0.5), y: py(0) + 31, 'text-anchor': 'middle' }, xName), svg('text', { transform: `translate(11 ${midY}) rotate(-90)`, 'text-anchor': 'middle' }, yName));
    if (guide) {
      g.append(svg('line', { x1: px(0), y1: py(guide[0]), x2: px(1), y2: py(guide[1]), style: 'stroke:var(--hair);stroke-dasharray:4 4' }),
        svg('text', { x: px(0) + 6, y: py(guide[1]) + (guide[1] > 0.5 ? 18 : -5), class: 'halo' }, guideText));
    }
    let d = '';
    if (curve) {
      curve.forEach((p, i) => {
        const [a, b] = p;
        d += !i ? (stepped ? `M${px(0)} ${py(b)}L${px(a)} ${py(b)}` : `M${px(a)} ${py(b)}`) : stepped ? `V${py(b)}H${px(a)}` : `L${px(a)} ${py(b)}`;
      });
      g.append(svg('path', { d, style: 'fill:none;stroke:var(--ink);stroke-width:1.8;stroke-linejoin:round' }));
    } else g.append(svg('text', { class: 'halo', x: px(0.5), y: py(0.5), 'text-anchor': 'middle' }, 'needs both classes'));
    const hairs = svg('path', { style: 'fill:none;stroke:var(--brass);stroke-width:1' });
    const dot = svg('g', {}, svg('circle', { r: 7, style: 'fill:none;stroke:var(--brass);stroke-width:2' }), svg('circle', { r: 2.2, style: 'fill:var(--brass)' }));
    g.append(hairs, dot);
    const move = (a, b) => {
      const ok = a !== null && b !== null;
      dot.style.display = hairs.style.display = ok ? '' : 'none';
      if (!ok) return;
      dot.setAttribute('transform', `translate(${px(a)} ${py(b)})`);
      hairs.setAttribute('d', `M${px(0)} ${py(b)}H${px(a) - 7}M${px(a)} ${py(0)}V${py(b) + 7}`);
    };
    return { g, move };
  };
  const totals = confusion(labels, scores, lo);
  const base = (totals.tp + totals.fn) / Math.max(1, totals.tp + totals.fn + totals.fp + totals.tn);
  const roc = square('ROC', `false alarm rate`, `${w.positive} caught`, s.auc === null ? 'no area' : `area ${num(s.auc, 3)}`,
    s.roc?.map((p) => [p.fpr, p.tpr]), false, [0, 1], '');
  const pr = square('PR curve', `recall`, `precision`, s.ap === null ? 'none' : `AP ${num(s.ap, 3)}`,
    s.pr?.map((p) => [p.recall, p.precision]), true, [base, base], `guessing ${pct(base)}`);

  const counter = (key, cls, label, wrong) => {
    const b = el('b');
    return { key, b, box: el('div', { class: `count dial ${cls}${wrong ? ' wrong' : ''}` }, b, el('span', {}, label)) };
  };
  const counters = [
    counter('tp', 'pos', `${w.positive} ${w.flagged}: caught`),
    counter('fn', 'pos', `${w.positive} ${w.passed}: missed`, true),
    counter('fp', 'neg', `${w.negative} ${w.flagged}: false alarm`, true),
    counter('tn', 'neg', `${w.negative} ${w.passed}`),
  ];

  const costInput = (key, label) => el('label', {}, currency ? `${label}, ${currency}` : label, el('input', {
    type: 'number', min: 0, step: 'any', value: costs[key], 'data-key': `cost-${key}`,
    oninput: (e) => { const v = Number(e.target.value); if (e.target.value !== '' && v >= 0) { costs[key] = v; options.costs = { ...costs }; drawCost(); set(t); } },
  }));

  let best;
  const costOf = (v) => { const c = confusion(labels, scores, v); return c.fn * costs.fn + c.fp * costs.fp; };
  let cy;
  function drawCost() {
    best = cheapestThreshold(labels, scores, costs);
    const values = Array.from({ length: 101 }, (_, i) => costOf(lo + i * step));
    // The curve is capped so that the valley stays readable when flagging everything is far dearer.
    const cap = Math.min(Math.max(...values), Math.max(1, best.cost * 2.2));
    cy = scaleLinear([0, cap || 1], [CH - 4, 22]).clamp(true);
    costSvg.replaceChildren(svg('text', { class: 'head', x: railW - pad, y: 11, 'text-anchor': 'end' }, `Total cost by threshold${Math.max(...values) > cap ? ' (top cut off)' : ''}`),
      svg('path', { d: values.map((v, i) => `${i ? 'L' : 'M'}${x(lo + i * step)} ${cy(v)}`).join(''), style: 'fill:none;stroke:var(--ink);stroke-width:1.5' }),
      svg('line', { x1: x(lo), x2: x(hi), y1: CH - 1, y2: CH - 1, style: 'stroke:var(--rule)' }), costDot);
    if (Number.isFinite(best.t)) {
      costSvg.append(svg('path', { d: `M${x(best.t)} ${cy(best.cost) - 3}l-5 -8h10z`, style: 'fill:var(--ink)' }),
        svg('text', { class: 'halo', x: x(best.t) + 9, y: cy(best.cost) - 8 }, `cheapest ${num(best.t, 3)}`));
    }
    costSvg.setAttribute('aria-label', `Total cost against threshold, lowest ${currency}${num(best.cost)}.`);
  }

  function set(value) {
    t = value;
    options.threshold = value;
    const c = confusion(labels, scores, value);
    const ci = (v, i) => (v === null ? 'none' : `${num(v, 3)}${i ? ` (95% ${num(i.lo, 3)} to ${num(i.hi, 3)})` : ''}`);
    ctx.say(thresholdFinding(c, value, w), costSentence(c, value, costs, best, w, currency));
    for (const k of counters) k.b.textContent = num(c[k.key]);
    const px = x(value);
    blade.setAttribute('transform', `translate(${px} 0)`);
    const label = blade.lastChild;
    const flip = px > railW - 110;
    label.setAttribute('x', flip ? -8 : 8);
    label.setAttribute('text-anchor', flip ? 'end' : 'start');
    label.setAttribute('y', 11);
    veil.setAttribute('x', px);
    veil.setAttribute('width', Math.max(0, x(hi) - px));
    // Cases that are passed are drawn hollow, so the two sides differ without colour.
    for (const cls of bars) for (const [bar, v] of cls) bar.style.fillOpacity = v >= value ? 1 : 0.22;
    costDot.setAttribute('cx', px);
    costDot.setAttribute('cy', cy(c.fn * costs.fn + c.fp * costs.fp));
    roc.move(c.fpr, c.tpr);
    pr.move(c.tp + c.fn ? c.recall : null, c.precision);
    slider.setAttribute('aria-valuetext', `${num(value, 2)}: ${num(c.tp)} caught, ${num(c.fn)} missed, ${num(c.fp)} false alarms`);
    ranking.textContent = `ROC area ${ci(s.auc, s.aucCI)}. Average precision ${ci(s.ap, s.apCI)}.`;
  }

  const ranking = el('span');
  slider.addEventListener('input', () => set(Number(slider.value)));
  plot.append(
    el('div', { class: 'dial' }, rail, slider, costSvg),
    el('div', { class: 'row' }, el('div', { class: 'counts' }, counters.map((k) => k.box)), el('div', { class: 'dial' }, roc.g), el('div', { class: 'dial' }, pr.g)),
    el('div', { class: 'costs' }, costInput('fn', `Cost per ${w.positive} missed`), costInput('fp', 'Cost per false alarm'), ranking));
  drawCost();
  set(t);

  const rows = [];
  for (let i = 0; i <= 20; i++) {
    const v = lo + (i * (hi - lo)) / 20, c = confusion(labels, scores, v);
    rows.push([num(v, 2), num(c.tp), num(c.fn), num(c.fp), num(c.tn), pct(c.recall, 1), pct(c.precision, 1), `${currency}${num(c.fn * costs.fn + c.fp * costs.fp)}`]);
  }
  ctx.table(['Threshold', 'Caught', 'Missed', 'False alarms', 'Passed', 'Recall', 'Precision', 'Cost'], rows);
}

/** mount(element, {data, theme: 'auto'|'light'|'dark', frame: false, background, threshold, costs: {fp, fn}, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'thr',
    css,
    label: 'Threshold explorer',
    fontList: [['Space Mono ML', font('spacemono.woff2')], ['Instrument Sans ML', font('instrumentsans.woff2'), { weight: '400 700' }]],
    isEmpty: (d) => !d.labels?.length || !d.scores?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'brass', 'pos', 'neg', 'focus'], surface: ['paper', 'face'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(41, 0.035, 200, 40));
  return handle;
}

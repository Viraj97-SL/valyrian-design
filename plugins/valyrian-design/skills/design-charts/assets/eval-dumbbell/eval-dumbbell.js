// Evaluation comparison: two versions, task by task, set out like a page of field notes.
import { scaleLinear } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, signed, pct, grain, add } from '../_ml-shared/ui.js';
import { pairedComparison } from '../_ml-shared/stats.js';

const font = (f) => new URL(f, import.meta.url).href;
const MARK = { worse: '▼ worse', better: '▲ better', unclear: 'unclear', 'too-few': 'too few' };

/** Each task with its accuracies, paired interval and verdict: clear regressions first, then by change, "too few" last. */
const rank = (t) => (t.verdict === 'worse' ? 0 : t.verdict === 'too-few' ? 2 : 1);

export function compareTasks(tasks, options) {
  return tasks.map((t, i) => ({ name: t.name, ...pairedComparison(t, { seed: i + 1, ...options }) }))
    .filter((t) => t.n)
    .sort((a, b) => rank(a) - rank(b) || a.diff - b.diff || a.name.localeCompare(b.name));
}

export function comparisonFinding(rows, from, to) {
  if (!rows.length) return 'No task has any scored items.';
  const worse = rows.filter((r) => r.verdict === 'worse');
  const better = rows.filter((r) => r.verdict === 'better');
  const of = `${rows.length} task${rows.length === 1 ? '' : 's'}`;
  if (worse.length) {
    const w = worse[0];
    return `${w.name} fell from ${pct(w.oldAcc)} to ${pct(w.newAcc)} with ${to}. Of ${of}, ${better.length} got clearly better and ${worse.length} clearly worse.`;
  }
  if (better.length) return `${to} is clearly better than ${from} on ${better.length} of ${of}, and clearly worse on none.`;
  if (rows.every((r) => r.verdict === 'too-few')) return 'There are too few items to say whether anything changed.';
  return `No task out of ${rows.length} shows a clear change from ${from} to ${to}.`;
}

const points = (v) => signed(v * 100, 0);

const css = `
.mlc-dumb{--paper:#e8e8da;--ink:#17262b;--mute:#4b5a5a;--rule:rgba(30,70,80,.16);--hair:rgba(23,38,43,.4);--bad:#a11f14;--good:#17262b;--margin:rgba(161,31,20,.4);--focus:#a11f14;--wash:rgba(161,31,20,.07);
 color:var(--ink);background:var(--grain),linear-gradient(100deg,rgba(0,0,0,.09),transparent 26px),var(--paper);padding:clamp(1rem,3vw,2.2rem) clamp(.8rem,3vw,2.3rem) clamp(.8rem,2vw,1.4rem);border-radius:3px 9px 9px 3px;box-shadow:0 1px 1px rgba(0,0,0,.28),3px 3px 0 -1px #d6d6c6,3px 3px 1px rgba(0,0,0,.3),0 22px 44px -24px rgba(0,0,0,.6);font-family:'DM Mono ML',ui-monospace,monospace}
.mlc-dumb[data-theme=dark]{--paper:#131b1d;--ink:#e4e9df;--mute:#9fb0ac;--rule:rgba(190,225,220,.12);--hair:rgba(228,233,223,.42);--bad:#ff8a73;--good:#e4e9df;--margin:rgba(255,138,115,.45);--focus:#ff8a73;--wash:rgba(255,120,95,.09);box-shadow:0 1px 1px #000,3px 3px 0 -1px #0c1213,0 22px 44px -24px #000}
.mlc-dumb .kicker{font-size:.82rem;color:var(--mute)}
.mlc-dumb .finding{font:600 clamp(1.6rem,1.1rem + 1.9vw,2.3rem)/1.04 'Caveat ML',cursive;margin:.2rem 0 .45rem;max-width:36em}
.mlc-dumb .sub{font-size:.82rem;color:var(--mute);max-width:72em}
.mlc-dumb .plot{margin-top:.8rem}
.mlc-dumb text{font-family:'DM Mono ML',ui-monospace,monospace;font-size:12.5px;fill:var(--mute)}
.mlc-dumb text.task{font-size:13px;fill:var(--ink)}
.mlc-dumb text.hand{font-family:'Caveat ML',cursive;font-size:19px;font-weight:600}
.mlc-dumb .row{outline:none;cursor:default}
.mlc-dumb .row .ring{fill:none;stroke:none}
.mlc-dumb .row:focus-visible .ring{stroke:var(--focus);stroke-width:2}
.mlc-dumb .row:hover .wash{fill:var(--rule)}
.mlc-dumb .reading{font-size:.82rem;min-height:3em;margin:.35rem 0;color:var(--ink)}
.mlc-dumb .note{font-size:.8rem;max-width:56em}
`;

function draw(ctx) {
  const { plot, width, data, options } = ctx;
  const from = data.from ?? 'Before', to = data.to ?? 'After';
  const rows = compareTasks(data.tasks, options);
  const narrow = width < 640;
  const small = rows.filter((r) => r.verdict === 'too-few').length;
  ctx.say(comparisonFinding(rows, from, to), `Share of items passed. ${narrow ? 'Each change is in points; it is' : 'The right-hand column is the change in points with its 95% interval (paired bootstrap): an interval that crosses zero is'} ${narrow ? 'unclear when its 95% interval crosses zero.' : 'unclear.'}${rows.length > 1 ? ' With many tasks, one can look clearly changed by chance alone.' : ''}${small ? ' Under 20 items gets no verdict.' : ''}`);
  if (!rows.length) return;

  const rowH = narrow ? 58 : 36, top = 46;
  const H = top + rows.length * rowH + 4;
  const nameW = narrow ? 0 : 172;
  const changeW = narrow ? 0 : Math.min(250, width * 0.24);
  const verdictW = narrow ? 0 : 84;
  const x0 = nameW + 14, x1 = width - changeW - verdictW - (narrow ? 14 : 30);
  const lows = rows.flatMap((r) => [r.oldCI.lo, r.newCI.lo]);
  const lo = Math.max(0, Math.floor((Math.min(...lows) - 0.02) * 10) / 10);
  const x = scaleLinear([lo, 1], [x0, x1]);
  const reach = Math.max(0.05, ...rows.map((r) => Math.max(Math.abs(r.diff), r.lo === null ? 0 : Math.abs(r.lo), r.hi === null ? 0 : Math.abs(r.hi))));
  // The zero line sits in the middle, so left is always worse and right always better.
  const cx0 = width - changeW - verdictW + 6, cx1 = width - verdictW - 12;
  const c = scaleLinear([-Math.min(1, reach), Math.min(1, reach)], [cx0, cx1]).nice(4);

  const root = svg('svg', { width, height: H, role: 'group', 'aria-label': `${from} and ${to} compared on ${rows.length} tasks. Use the up and down arrow keys to read each.` });
  const uid = (options.uid ??= `d${Math.random().toString(36).slice(2, 7)}`);
  root.append(svg('defs', {}, svg('pattern', { id: `${uid}-h`, patternUnits: 'userSpaceOnUse', width: 5, height: 5, patternTransform: 'rotate(45)' }, svg('line', { x1: 0, y1: 0, x2: 0, y2: 5, style: 'stroke:var(--bad);stroke-width:1.1;opacity:.28' }))));

  // Column heads and key.
  const ring = (cx, cy) => svg('circle', { cx, cy, r: 5.2, style: 'fill:var(--paper);stroke:var(--ink);stroke-width:1.6' });
  const disc = (cx, cy, tone = 'var(--ink)') => svg('circle', { cx, cy, r: 5.6, style: `fill:${tone};stroke:var(--paper);stroke-width:1.2` });
  const fromW = from.length * 7.3 + 30;
  root.append(ring(x0 + 6, 11), svg('text', { class: 'task', x: x0 + 17, y: 15.5 }, from),
    disc(x0 + 17 + fromW, 11), svg('text', { class: 'task', x: x0 + 28 + fromW, y: 15.5 }, to));
  for (const t of x.ticks(narrow ? 3 : 5)) {
    root.append(svg('line', { x1: x(t), x2: x(t), y1: top - 6, y2: H - 4, style: 'stroke:var(--rule)' }), svg('text', { x: x(t), y: top - 11, 'text-anchor': t === 1 ? 'end' : t === lo && narrow ? 'start' : 'middle' }, pct(t)));
  }
  if (!narrow) {
    root.append(svg('line', { x1: nameW + 2, x2: nameW + 2, y1: 0, y2: H, style: 'stroke:var(--margin)' }), svg('line', { x1: nameW + 5, x2: nameW + 5, y1: 0, y2: H, style: 'stroke:var(--margin)' }),
      svg('text', { class: 'task', x: c(0), y: 15.5, 'text-anchor': 'middle' }, 'Change, points'),
      svg('text', { x: c(0), y: top - 11, 'text-anchor': 'middle' }, '0'),
      svg('text', { x: cx0, y: top - 11 }, points(c.domain()[0])), svg('text', { x: cx1, y: top - 11, 'text-anchor': 'end' }, points(c.domain()[1])),
      svg('line', { x1: c(0), x2: c(0), y1: top - 6, y2: H - 4, style: 'stroke:var(--ink);stroke-width:1' }));
  }

  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, narrow ? 'Tap a task to read its counts.' : 'Point at a task, or tab to the list and use the arrow keys, to read its counts.');
  const describe = (r) => `${r.name}: ${from} ${pct(r.oldAcc, 1)} (${pct(r.oldCI.lo)} to ${pct(r.oldCI.hi)}), ${to} ${pct(r.newAcc, 1)} (${pct(r.newCI.lo)} to ${pct(r.newCI.hi)}), ${num(r.n)} items. Change ${points(r.diff)} points${r.lo === null ? ', too few items for an interval' : ` (${points(r.lo)} to ${points(r.hi)}): ${r.verdict}`}.`;
  const groups = [];
  let current = 0;

  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const mid = y + (narrow ? 41 : rowH / 2);
    const worse = r.verdict === 'worse';
    const tone = worse ? 'var(--bad)' : r.verdict === 'better' ? 'var(--ink)' : 'var(--mute)';
    const g = svg('g', { class: 'row', tabindex: i === current ? 0 : -1, 'data-key': `r${i}`, role: 'img', 'aria-label': describe(r) });
    add(g, svg('rect', { class: 'wash', x: 0, y, width, height: rowH, style: worse ? 'fill:var(--wash)' : 'fill:transparent' }),
      worse ? svg('rect', { x: 0, y: y + 1, width: narrow ? width : nameW - 2, height: rowH - 2, style: `fill:url(#${uid}-h)` }) : null,
      svg('line', { x1: 0, x2: width, y1: y + rowH, y2: y + rowH, style: 'stroke:var(--rule)' }),
      svg('text', { class: 'task', x: 8, y: narrow ? y + 18 : mid + 1, style: worse ? 'font-weight:500;paint-order:stroke;stroke:var(--paper);stroke-width:4px' : null }, r.name),
      narrow ? null : svg('text', { x: nameW - 8, y: mid + 4, 'text-anchor': 'end', style: 'font-size:12.5px' }, num(r.n)));
    // Whiskers: old above the line, new below it, so both can be seen where they overlap.
    for (const [ci, dy] of [[r.oldCI, -6], [r.newCI, 6]]) g.append(svg('path', { d: `M${x(ci.lo)} ${mid + dy - 2.5}v5M${x(ci.lo)} ${mid + dy}H${x(ci.hi)}M${x(ci.hi)} ${mid + dy - 2.5}v5`, style: 'stroke:var(--hair);stroke-width:1;fill:none' }));
    const a = x(r.oldAcc), b = x(r.newAcc), dir = Math.sign(b - a);
    // The stroke thickens toward the new value, so direction reads without colour.
    if (Math.abs(b - a) > 1) g.append(svg('path', { d: `M${a} ${mid - 0.6}L${b} ${mid - 3}V${mid + 3}L${a} ${mid + 0.6}Z`, style: `fill:${tone}` }));
    g.append(ring(a - (Math.abs(b - a) < 3 ? dir * 1 : 0), mid), disc(b, mid, tone));

    const verdict = MARK[r.verdict];
    if (narrow) {
      g.append(svg('text', { x: width - 8, y: y + 18, 'text-anchor': 'end', style: `fill:${tone};font-weight:500` }, `${points(r.diff)}  ${verdict}`));
    } else {
      if (r.lo !== null) {
        g.append(svg('line', { x1: c(r.lo), x2: c(r.hi), y1: mid, y2: mid, style: `stroke:${tone};stroke-width:${worse || r.verdict === 'better' ? 5 : 1.4}` }),
          svg('path', { d: `M${c(r.lo)} ${mid - 5}v10M${c(r.hi)} ${mid - 5}v10`, style: `stroke:${tone};stroke-width:1.2` }));
      }
      g.append(svg('path', { d: `M${c(r.diff)} ${mid - 6}l5 6l-5 6l-5 -6z`, style: `fill:${r.lo === null ? 'var(--paper)' : tone};stroke:${r.lo === null ? tone : 'var(--paper)'};stroke-width:1.2` }),
        svg('text', { x: width - 6, y: mid + 4, 'text-anchor': 'end', style: `fill:${tone};${worse ? 'font-weight:500' : ''}` }, verdict));
    }
    g.append(svg('rect', { class: 'ring', x: 1, y: y + 1, width: width - 2, height: rowH - 2, rx: 2 }));
    const show = () => { reading.textContent = describe(r); };
    g.addEventListener('pointerenter', show);
    g.addEventListener('pointerdown', show);
    g.addEventListener('focus', show);
    groups.push(g);
    root.append(g);
  });

  // A hand-drawn loop round the worst regression.
  const worst = rows[0];
  if (worst.verdict === 'worse' && !narrow) {
    const mid = top + rowH / 2;
    const a = x(Math.min(worst.newCI.lo, worst.oldCI.lo)) - 10, b = x(Math.max(worst.newCI.hi, worst.oldCI.hi)) + 10;
    const m = (a + b) / 2, w = (b - a) / 2;
    root.append(svg('path', { d: `M${m + w * 0.3} ${mid - 16}C${m - w * 1.3} ${mid - 22} ${m - w * 1.35} ${mid + 19} ${m} ${mid + 17}C${m + w * 1.3} ${mid + 16} ${m + w * 1.34} ${mid - 17} ${m - w * 0.15} ${mid - 18}`, style: 'fill:none;stroke:var(--bad);stroke-width:1.4;stroke-linecap:round;pointer-events:none' }));
    if (a - x0 > 150) root.append(svg('text', { class: 'hand', x: a - 10, y: mid + 6, 'text-anchor': 'end', style: 'fill:var(--bad)' }, 'look here first'));
  }

  root.addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowUp: -1, Home: -rows.length, End: rows.length }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    groups[current].setAttribute('tabindex', '-1');
    current = Math.max(0, Math.min(rows.length - 1, current + move));
    groups[current].setAttribute('tabindex', '0');
    groups[current].focus();
  });

  plot.append(root, reading);
  ctx.table(['Task', 'Items', from, to, 'Change (points)', '95% interval', 'Verdict'],
    rows.map((r) => [r.name, num(r.n), pct(r.oldAcc, 1), pct(r.newAcc, 1), signed(r.diff * 100, 1), r.lo === null ? 'none' : `${signed(r.lo * 100, 1)} to ${signed(r.hi * 100, 1)}`, r.verdict.replace('-', ' ')]));
}

/** mount(element, {data, theme: 'auto'|'light'|'dark', frame: false, background, B, level, minN, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'dumb',
    css,
    label: 'Evaluation comparison',
    fontList: [['DM Mono ML', font('dmmono.woff2')], ['Caveat ML', font('caveat.woff2'), { weight: '400 700' }]],
    isEmpty: (d) => !d.tasks?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'bad', 'good', 'focus'], surface: ['paper'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(23, 0.05));
  return handle;
}

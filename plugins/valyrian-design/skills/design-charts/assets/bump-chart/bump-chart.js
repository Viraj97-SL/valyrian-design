// Bump chart: who overtook whom, drawn as an enamel transport map.
import { chart, el, svg, num, grain } from '../_ml-shared/ui.js';

const font = (f) => new URL(f, import.meta.url).href;

/**
 * Rank in every period, higher score first. Equal scores share a rank (1, 2, 2, 4); `slot` is
 * the drawing position, with ties in name order. A missing score has no rank.
 */
export function ranks(entities, periods) {
  const out = entities.map((e) => ({ name: e.name, values: e.values, rank: new Array(periods).fill(null), slot: new Array(periods).fill(null) }));
  for (let p = 0; p < periods; p++) {
    const here = out.filter((e) => Number.isFinite(e.values[p])).sort((a, b) => b.values[p] - a.values[p] || a.name.localeCompare(b.name));
    here.forEach((e, i) => {
      e.slot[p] = i + 1;
      e.rank[p] = i && here[i - 1].values[p] === e.values[p] ? here[i - 1].rank[p] : i + 1;
    });
  }
  return out;
}

/** "tied 6th" when another line holds the same rank in that period. */
export function placing(ranked, entity, period) {
  const rank = entity.rank[period];
  return `${ranked.some((e) => e !== entity && e.rank[period] === rank) ? 'tied ' : ''}${ordinal(rank)}`;
}

/** The entity that gained most places between its first and last ranked periods. */
export function biggestClimber(ranked) {
  let best = null;
  for (const e of ranked) {
    const first = e.rank.findIndex((r) => r !== null), last = e.rank.findLastIndex((r) => r !== null);
    if (first < 0 || first === last) continue;
    const move = { name: e.name, from: e.rank[first], to: e.rank[last], first, last, gain: e.rank[first] - e.rank[last] };
    if (!best || move.gain > best.gain || (move.gain === best.gain && move.to < best.to)) best = move;
  }
  return best;
}

const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

export function bumpFinding(ranked, periods) {
  const c = biggestClimber(ranked);
  if (!c) return 'There is not enough history to compare ranks.';
  if (c.gain <= 0) return `No one climbed between ${periods[0]} and ${periods[periods.length - 1]}.`;
  return `${c.name} climbed from ${ordinal(c.from)} to ${ordinal(c.to)} between ${periods[c.first]} and ${periods[c.last]}, further than anyone else.`;
}

const css = `
.mlc-bump{--paper:#f3f2ec;--ink:#14213a;--mute:#4a5468;--rule:rgba(20,33,58,.13);--quiet:#8b8f97;--line:#c4380f;--focus:#c4380f;--stop:#fdfcf8;
 color:var(--ink);background:var(--grain),linear-gradient(118deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.7) 40%,rgba(255,255,255,0) 52%),var(--paper);padding:clamp(1.1rem,3vw,2rem) clamp(.8rem,3vw,2.3rem) clamp(.9rem,2vw,1.4rem);border-radius:18px;box-shadow:inset 0 0 0 3px var(--ink),inset 0 0 0 8px var(--paper),inset 0 0 0 9px var(--ink),18px 26px 44px -20px rgba(0,0,0,.6),3px 4px 8px -3px rgba(0,0,0,.45);font-family:'Figtree ML',system-ui,sans-serif}
.mlc-bump[data-theme=dark]{--paper:#14181f;--ink:#eceef2;--mute:#aeb6c4;--rule:rgba(236,238,242,.11);--quiet:#6b7383;--line:#ff8a3d;--focus:#ff8a3d;--stop:#14181f;background:var(--grain),linear-gradient(118deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.07) 40%,rgba(255,255,255,0) 52%),var(--paper)}
.mlc-bump .screw{position:absolute;width:14px;height:14px;border-radius:50%;background:linear-gradient(var(--a),transparent 42%,rgba(0,0,0,.6) 43% 57%,transparent 58%),radial-gradient(circle at 35% 30%,#fff,#aab0b8 55%,#656b73);box-shadow:0 1px 3px rgba(0,0,0,.55)}
.mlc-bump header,.mlc-bump .foot{padding:0 .6rem}
@media (max-width:560px){.mlc-bump{padding-top:2.2rem;padding-bottom:2.2rem}.mlc-bump header,.mlc-bump .foot{padding:0 .1rem}}
.mlc-bump .kicker{font-size:.85rem;font-weight:700;color:var(--mute)}
.mlc-bump .finding{font-size:clamp(1.3rem,.9rem + 1.6vw,2.05rem);font-weight:800;line-height:1.13;letter-spacing:-.018em;margin:.25rem 0 .35rem;max-width:32em}
.mlc-bump .sub{font-size:.92rem;color:var(--mute)}
.mlc-bump text{font-family:'Figtree ML',system-ui,sans-serif;font-size:13px;font-weight:500;fill:var(--mute)}
.mlc-bump text.name{font-size:14px;font-weight:700;fill:var(--ink)}
.mlc-bump .route{cursor:pointer;outline:none}
.mlc-bump .route:focus-visible .hit{stroke:var(--focus);stroke-opacity:.3}
.mlc-bump .reading{min-height:2.9em;font-size:.9rem;padding:0 .6rem}
.mlc-bump .note{font-size:.82rem;max-width:62em}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const periods = data.periods;
  const ranked = ranks(data.entities, periods.length);
  const climber = biggestClimber(ranked);
  const narrow = width < 640;
  const chosen = ranked.some((e) => e.name === options.highlight) ? options.highlight : climber?.name ?? ranked[0].name;
  ctx.say(bumpFinding(ranked, periods), 'Each line is one model; higher is a better rank. Choose a name to follow its line.');

  const n = Math.max(1, ...ranked.flatMap((e) => e.slot.filter(Boolean)));
  const rowH = narrow ? 34 : 42;
  const top = 30, H = top + n * rowH + 4;
  const leftW = narrow ? 24 : 128, rightW = narrow ? 92 : 128;
  const x = (p) => (periods.length > 1 ? leftW + 14 + (p * (width - leftW - rightW - 28)) / (periods.length - 1) : width / 2);
  const y = (slot) => top + (slot - 0.5) * rowH;
  const gap = periods.length > 1 ? x(1) - x(0) : 0;
  const R = Math.min(narrow ? 7.5 : 11, Math.max(3.5, gap * 0.36));

  const s = svg('svg', { width, height: H, role: 'group', 'aria-label': `${bumpFinding(ranked, periods)} Each line is a focusable button.` });
  periods.forEach((p, i) => {
    s.append(svg('line', { x1: x(i), x2: x(i), y1: top, y2: H - 4, style: 'stroke:var(--rule)' }));
    if (gap > 30 || i % 2 === (periods.length - 1) % 2) s.append(svg('text', { x: x(i), y: 16, 'text-anchor': 'middle' }, p));
  });

  const reading = el('p', { class: 'reading', 'aria-live': 'polite' }, 'Point at a station to read its score.');
  const order = [...ranked].sort((a, b) => (a.name === chosen) - (b.name === chosen));
  for (const e of order) {
    const hot = e.name === chosen;
    let d = '', prev = null;
    periods.forEach((_, p) => {
      if (e.slot[p] === null) { prev = null; return; }
      const px = x(p), py = y(e.slot[p]);
      if (!prev) d += `M${px} ${py}`;
      else if (prev[1] === py) d += `L${px} ${py}`;
      else {
        // As on a transport map: run level, turn, run on the slant, turn, arrive level.
        const lead = (px - prev[0]) * 0.22, turn = (px - prev[0]) * 0.12;
        const a = prev[0] + lead, b = px - lead, slope = (py - prev[1]) / (b - a);
        d += `L${a - turn} ${prev[1]}Q${a} ${prev[1]} ${a + turn} ${prev[1] + slope * turn}L${b - turn} ${py - slope * turn}Q${b} ${py} ${b + turn} ${py}L${px} ${py}`;
      }
      prev = [px, py];
    });
    const first = e.slot.findIndex((v) => v !== null), last = e.slot.findLastIndex((v) => v !== null);
    if (first < 0) continue;
    const summary = `${e.name}: ${placing(ranked, e, first)} in ${periods[first]}, ${placing(ranked, e, last)} in ${periods[last]}`;
    const g = svg('g', { class: 'route', tabindex: 0, role: 'button', 'data-key': `e${ranked.indexOf(e)}`, 'aria-pressed': String(hot), 'aria-label': summary });
    const tone = hot ? 'var(--line)' : 'var(--quiet)';
    g.append(svg('path', { class: 'hit', d, style: 'fill:none;stroke:transparent;stroke-width:18' }),
      svg('path', { d, style: 'fill:none;stroke:var(--paper);stroke-width:11;stroke-linejoin:round' }),
      svg('path', { d, style: `fill:none;stroke:${tone};stroke-width:${hot ? (narrow ? 7 : 9) : narrow ? 3 : 4.5};stroke-linejoin:round;stroke-linecap:round` }));
    periods.forEach((period, p) => {
      if (e.slot[p] === null) return;
      const stop = svg('circle', { cx: x(p), cy: y(e.slot[p]), r: hot ? R : R * 0.55, style: `fill:var(--stop);stroke:${hot ? 'var(--ink)' : tone};stroke-width:${hot ? 2.5 : 2}` });
      const show = () => { reading.textContent = `${e.name}, ${period}: ${placing(ranked, e, p)} with a ${data.score ?? 'score'} of ${num(e.values[p], 1)}.`; };
      stop.addEventListener('pointerenter', show);
      stop.addEventListener('pointerdown', show);
      g.append(stop);
      if (hot && R >= 7) g.append(svg('text', { x: x(p), y: y(e.slot[p]) + 4.5, 'text-anchor': 'middle', style: `fill:var(--ink);font-weight:800;font-size:${R < 9 ? 12.5 : 13}px;pointer-events:none` }, String(e.rank[p])));
    });
    const label = (p, anchor, dx, text) => svg('text', { class: 'name', x: x(p) + dx, y: y(e.slot[p]) + 5, 'text-anchor': anchor, style: hot ? 'fill:var(--line)' : null }, text);
    g.append(label(last, 'start', R + 6, narrow ? e.name : `${e.rank[last]}  ${e.name}`));
    if (!narrow) g.append(label(first, 'end', -R - 6, `${e.name}  ${e.rank[first]}`));
    else if (hot) g.append(label(first, 'end', -R - 4, String(e.rank[first])));
    const pick = () => root.dispatchEvent(new CustomEvent('highlight', { detail: e.name }));
    g.addEventListener('click', pick);
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
    s.append(g);
  }
  plot.append(s, reading);

  ctx.table(['Name', ...periods], [...ranked].sort((a, b) => (a.slot[periods.length - 1] ?? 1e9) - (b.slot[periods.length - 1] ?? 1e9))
    .map((e) => [e.name, ...periods.map((_, p) => (e.rank[p] === null ? 'none' : `${placing(ranked, e, p)} (${num(e.values[p], 1)})`))]));
}

/** mount(element, {data: {periods, entities: [{name, values}]}, theme, highlight: name, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'bump',
    css,
    label: 'Rank over time',
    fontList: [['Figtree ML', font('figtree.woff2'), { weight: '300 900' }]],
    isEmpty: (d) => !d.periods?.length || !d.entities?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'line', 'quiet', 'focus'], surface: ['paper', 'stop'] },
  }, options);
  handle.element.style.setProperty('--grain', grain(31, 0.035));
  for (const [t, l, a] of [['15px', '15px', '40deg'], ['15px', 'calc(100% - 29px)', '-20deg'], ['calc(100% - 29px)', '15px', '-70deg'], ['calc(100% - 29px)', 'calc(100% - 29px)', '15deg']]) {
    handle.element.append(el('i', { class: 'screw', 'aria-hidden': 'true', style: `top:${t};left:${l};--a:${a}` }));
  }
  handle.element.addEventListener('highlight', (e) => handle.update({ highlight: e.detail }));
  return handle;
}

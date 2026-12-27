// Embedding map drawn as a sea chart: islands are dense groups, contours their height.
import { scaleLinear, contourDensity, polygonContains } from '../_vendor/d3/d3.js';
import { chart, el, svg, num, pct, grain } from '../_ml-shared/ui.js';

const font = (f) => new URL(f, import.meta.url).href;

/** Counts per named group, largest first, and the share in groups marked as not covered. */
export function groupSummary(points, groups) {
  const counts = groups.map((g, i) => ({ ...g, i, n: 0 }));
  let total = 0;
  for (const p of points) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !counts[p[2]]) continue;
    counts[p[2]].n++;
    total++;
  }
  const named = counts.filter((g) => !g.unnamed && g.n).sort((a, b) => b.n - a.n);
  const uncovered = counts.filter((g) => g.covered === false).reduce((a, g) => a + g.n, 0);
  return { total, named, uncovered };
}

export function mapFinding({ total, named, uncovered }, items = 'items', gap = 'nothing covers') {
  if (!total) return `There are no ${items} to map.`;
  const top = named[0];
  if (!top) return `${num(total)} ${items}, in no named group.`;
  const miss = named.filter((g) => g.covered === false);
  if (miss.length) {
    const m = miss[0];
    return `${pct(m.n / total)} of ${items} are about ${m.name.toLowerCase()}, and ${gap} covers them.${m === top ? ' No other group is as large.' : ''}`;
  }
  return `${top.name} is the largest group, with ${num(top.n)} of ${num(total)} ${items} (${pct(top.n / total)}).${uncovered ? ` ${pct(uncovered / total)} are not covered.` : ''}`;
}

/** Indices of the points inside a drawn loop (screen coordinates). */
export function inLasso(screen, loop) {
  if (loop.length < 3) return [];
  return screen.reduce((out, p, i) => (p && polygonContains(loop, p) ? (out.push(i), out) : out), []);
}

const css = `
.mlc-map{--paper:#d3e0da;--sea:#cfdfda;--land:#e9ddb6;--ink:#17303a;--mute:#3f5860;--rule:rgba(23,48,58,.16);--hair:rgba(23,48,58,.6);--red:#9d2a17;--focus:#9d2a17;
 color:var(--ink);background:var(--grain),var(--paper);padding:clamp(.6rem,1.4vw,1rem);box-shadow:16px 24px 42px -20px rgba(0,0,0,.65),2px 3px 6px -2px rgba(0,0,0,.45);border-radius:2px;font-family:'Chart ML',Georgia,serif;font-size:.93rem}
.mlc-map[data-theme=dark]{--paper:#0f222b;--sea:#0d1f28;--land:#3b3a2b;--ink:#e6e2c9;--mute:#a9bcbb;--rule:rgba(230,226,201,.14);--hair:rgba(230,226,201,.55);--red:#ff957c;--focus:#ff957c}
.mlc-map .neat{border:2px solid var(--ink);outline:1px solid var(--ink);outline-offset:4px;margin:4px;padding:clamp(.7rem,2vw,1.4rem)}
.mlc-map .kicker{font-style:italic;color:var(--mute);font-size:.95rem}
.mlc-map .finding{font-size:clamp(1.3rem,.95rem + 1.4vw,1.9rem);font-weight:600;line-height:1.14;margin:.1rem 0 .3rem;max-width:34em}
.mlc-map .sub{color:var(--mute);line-height:1.25}
.mlc-map .layout{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1rem;margin-top:.7rem}
.mlc-map.narrow .layout{grid-template-columns:minmax(0,1fr)}
.mlc-map .sea{position:relative;background:var(--sea);box-shadow:inset 0 0 0 1px var(--hair);cursor:crosshair;touch-action:none}
.mlc-map canvas,.mlc-map .sea svg{position:absolute;inset:0;display:block}
.mlc-map text{font-family:'Chart ML',Georgia,serif;fill:var(--mute);font-size:15px}
.mlc-map text.name{font-size:14px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;fill:var(--ink);paint-order:stroke;stroke:var(--sea);stroke-width:5px;stroke-linejoin:round}
.mlc-map text.gap{fill:var(--red)}
.mlc-map text.small{font-style:italic;font-size:13px;paint-order:stroke;stroke:var(--sea);stroke-width:4px;stroke-linejoin:round}
.mlc-map.narrow text.name{font-size:12.5px;letter-spacing:.02em}
.mlc-map .log{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.mlc-map .names{display:flex;flex-direction:column;border-top:1px solid var(--hair)}
.mlc-map .names button{display:flex;justify-content:space-between;gap:.5rem;font:600 .9rem 'Chart ML',Georgia,serif;color:var(--ink);background:none;border:0;border-bottom:1px solid var(--rule);padding:.2rem .35rem;min-height:30px;text-align:left;cursor:pointer}
.mlc-map .names button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
.mlc-map .names button.gap span:first-child{color:var(--red)}
.mlc-map .names button[aria-pressed=true] span:first-child{color:inherit}
.mlc-map .heard{font-style:italic;line-height:1.25;min-height:8.5em}
.mlc-map .heard ul{margin:.3rem 0 0;padding:0;list-style:none}
.mlc-map .heard li{border-bottom:1px solid var(--rule);padding:.15rem 0}
.mlc-map .note{font-style:italic;max-width:56em;line-height:1.35;font-size:.85rem}
.mlc-map .foot{margin-top:.8rem}
`;

function draw(ctx) {
  const { plot, width, data, options, root } = ctx;
  const items = data.items ?? 'items';
  const summary = groupSummary(data.points, data.groups);
  if (!summary.total) throw new Error('No point has a position and a group.');
  const narrow = width < 760;
  root.classList.toggle('narrow', narrow);
  ctx.say(mapFinding(summary, items, data.gap), `Each dot is one ${data.item ?? 'item'}. Draw a loop round any of them, or choose a group by name, to read what they say.`);

  let W = Math.round(narrow ? width : width - 250 - 16);
  let H = options.height ?? Math.round(narrow ? Math.max(260, W * 0.95) : Math.min(540, W * 0.62));
  const points = data.points.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && data.groups[p[2]]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x0 === x1) { x0--; x1++; }
  if (y0 === y1) { y0--; y1++; }
  // One scale for both directions, so that distances mean the same across and down.
  // The frame follows the middle 99% of the points, so a few strays do not shrink the islands.
  const mid = (values) => {
    const v = [...values].sort((a, b) => a - b);
    const lo = v[Math.floor((v.length - 1) * 0.005)], hi = v[Math.ceil((v.length - 1) * 0.995)];
    return hi > lo ? [lo, hi] : [lo - 1, lo + 1];
  };
  [x0, x1] = mid(points.map((p) => p[0]));
  [y0, y1] = mid(points.map((p) => p[1]));
  const pad = narrow ? 18 : 34;
  // One scale for both directions, so that distances mean the same across and down. The sea is
  // then made as wide as the data needs, and the list beside it takes what is left.
  const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  if (!narrow) W = Math.round(Math.max(W * 0.72, Math.min(W, (x1 - x0) * k + 2 * pad)));
  else H = Math.round(Math.max(230, (y1 - y0) * k + 2 * pad + 40));
  const x = scaleLinear([(x0 + x1) / 2 - W / 2 / k, (x0 + x1) / 2 + W / 2 / k], [0, W]);
  const y = scaleLinear([(y0 + y1) / 2 - H / 2 / k, (y0 + y1) / 2 + H / 2 / k], [H, 0]);
  const screen = points.map((p) => [x(p[0]), y(p[1])]);
  const strays = screen.filter(([a, b]) => a < 0 || a > W || b < 0 || b > H).length;
  if (strays) ctx.say(mapFinding(summary, items, data.gap), `Each dot is one ${data.item ?? 'item'}. Draw a loop round any of them, or choose a group by name, to read what they say. ${num(strays)} far-off ${items} are outside the chart.`);

  const scale = Math.min(2, window.devicePixelRatio || 1);
  const canvas = el('canvas', { 'aria-hidden': 'true', style: `width:${W}px;height:${H}px` });
  canvas.width = W * scale;
  canvas.height = H * scale;
  const g = canvas.getContext('2d');
  const style = getComputedStyle(root);
  const tone = (name) => style.getPropertyValue(name).trim();
  const contours = contourDensity().x((p) => p[0]).y((p) => p[1]).size([W, H]).cellSize(3).bandwidth(Math.max(4, Math.min(W, H) * 0.024)).thresholds(9)(screen);
  const trace = (c) => {
    g.beginPath();
    for (const polygon of c.coordinates) for (const ring of polygon) { ring.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); }
  };

  const selected = new Set(options.picked ?? []);
  const paint = () => {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H);
    // Graticule.
    g.strokeStyle = tone('--rule');
    g.lineWidth = 1;
    for (let v = 40; v < W; v += 80) { g.beginPath(); g.moveTo(v + 0.5, 0); g.lineTo(v + 0.5, H); g.stroke(); }
    for (let v = 40; v < H; v += 80) { g.beginPath(); g.moveTo(0, v + 0.5); g.lineTo(W, v + 0.5); g.stroke(); }
    contours.forEach((c, i) => {
      trace(c);
      if (i === 0) {
        // The coast: a soft shallow-water line, then land that stands a little above the sea.
        g.strokeStyle = tone('--rule');
        g.lineWidth = 11;
        g.stroke();
        g.save();
        g.shadowColor = 'rgba(0,20,25,.45)';
        g.shadowBlur = 7 * scale;
        g.shadowOffsetX = g.shadowOffsetY = 3 * scale;
        g.fillStyle = tone('--land');
        g.fill();
        g.restore();
        g.strokeStyle = tone('--ink');
        g.lineWidth = 1.2;
        g.stroke();
      } else {
        g.fillStyle = 'rgba(120,80,20,.045)';
        g.fill();
        g.strokeStyle = tone('--hair');
        g.lineWidth = i % 4 === 0 ? 1.1 : 0.55;
        g.stroke();
      }
    });
    screen.forEach(([a, b], i) => {
      const on = selected.has(i);
      const miss = data.groups[points[i][2]].covered === false;
      g.fillStyle = tone(miss ? '--red' : '--ink');
      g.globalAlpha = selected.size && !on ? 0.2 : 0.78;
      g.beginPath();
      // Uncovered tickets are diamonds, the rest dots, so the difference survives greyscale.
      const r = on ? 2.8 : narrow ? 1.3 : 1.7;
      if (miss) { g.moveTo(a, b - r * 1.35); g.lineTo(a + r * 1.35, b); g.lineTo(a, b + r * 1.35); g.lineTo(a - r * 1.35, b); }
      else g.arc(a, b, r, 0, 7);
      g.fill();
    });
    g.globalAlpha = 1;
  };

  const chartSvg = svg('svg', { width: W, height: H, 'aria-hidden': 'true' });
  // Names go in open water near their own island, never over another name or another group's
  // middle, with a fine line back. A phone names the three largest; the list below names all.
  const centres = new Map(summary.named.map((group) => {
    const mine = screen.filter((_, i) => points[i][2] === group.i);
    const mx = mine.map((q) => q[0]).sort((a, b) => a - b)[mine.length >> 1], my = mine.map((q) => q[1]).sort((a, b) => a - b)[mine.length >> 1];
    const away = mine.map((q) => Math.hypot(q[0] - mx, q[1] - my)).sort((a, b) => a - b);
    return [group.i, { x: mx, y: my, r: away[Math.floor(away.length * 0.85)] }];
  }));
  const placed = [];
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `700 ${narrow ? 13 : 17}px 'Chart ML', Georgia, serif`;
  for (const group of summary.named.slice(0, narrow ? 3 : summary.named.length)) {
    const c = centres.get(group.i);
    const sub = narrow ? '' : `${num(group.n)}${group.covered === false ? `, ${data.gap ?? 'not covered'}` : ''}`;
    const w = Math.max(measure.measureText(group.name).width * 1.06, sub.length * 7) + 10, h = narrow ? 20 : 38;
    const spots = [];
    for (let extra = 6; extra <= 90; extra += 14) {
      for (const turn of [-90, 90, -40, -140, 40, 140, 0, 180]) {
        const a = (turn * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
        const bx = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, c.x + cos * (c.r + extra + w / 2 * Math.abs(cos))));
        const by = Math.max(h / 2 + 3, Math.min(H - h / 2 - 3, c.y + sin * (c.r + extra + h / 2 * Math.abs(sin))));
        let cost = extra + (turn === -90 ? 0 : 6);
        for (const o of placed) if (Math.abs(o.x - bx) < (o.w + w) / 2 && Math.abs(o.y - by) < (o.h + h) / 2) cost += 1000;
        for (const [other, q] of centres) {
          const dx = Math.max(0, Math.abs(q.x - bx) - w / 2), dy = Math.max(0, Math.abs(q.y - by) - h / 2);
          if (Math.hypot(dx, dy) < q.r * (other === group.i ? 0.8 : 1)) cost += 200;
        }
        spots.push({ x: bx, y: by, w, h, cost });
      }
    }
    const spot = spots.reduce((a, b) => (b.cost < a.cost ? b : a));
    placed.push(spot);
    // The line runs from the island's middle to the nearest edge of the name.
    const ex = Math.max(spot.x - w / 2, Math.min(spot.x + w / 2, c.x)), ey = Math.max(spot.y - h / 2, Math.min(spot.y + h / 2, c.y));
    const tone = group.covered === false ? 'var(--red)' : 'var(--ink)';
    chartSvg.append(svg('line', { x1: c.x, y1: c.y, x2: ex, y2: ey, style: `stroke:${tone};stroke-width:1` }),
      svg('circle', { cx: c.x, cy: c.y, r: 2.6, style: `fill:${tone};stroke:var(--sea);stroke-width:1.2` }),
      svg('text', { class: `name${group.covered === false ? ' gap' : ''}`, x: spot.x, y: spot.y + (narrow ? 5 : -2), 'text-anchor': 'middle' }, group.name),
      sub ? svg('text', { class: `small${group.covered === false ? ' gap' : ''}`, x: spot.x, y: spot.y + 15, 'text-anchor': 'middle' }, sub) : '');
  }
  // Compass rose.
  if (!narrow) {
    const rose = svg('g', { transform: `translate(${W - 46} ${H - 48})` });
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0 ? 30 : 17;
      rose.append(svg('path', { d: `M0 0L-4 -5L0 -${long}Z`, transform: `rotate(${i * 45})`, style: 'fill:var(--ink)' }), svg('path', { d: `M0 0L4 -5L0 -${long}Z`, transform: `rotate(${i * 45})`, style: 'fill:var(--sea);stroke:var(--ink);stroke-width:.6' }));
    }
    rose.append(svg('circle', { r: 21, style: 'fill:none;stroke:var(--hair)' }));
    chartSvg.append(rose);
  }
  const loopPath = svg('path', { style: 'fill:var(--red);fill-opacity:.08;stroke:var(--red);stroke-width:1.8;stroke-dasharray:6 4' });
  chartSvg.append(loopPath);

  const heard = el('div', { class: 'heard', 'aria-live': 'polite' });
  const buttons = summary.named.map((group) => el('button', {
    type: 'button', 'data-key': `g${group.i}`, 'aria-pressed': 'false', class: group.covered === false ? 'gap' : null,
    onclick: (e) => {
      const was = e.currentTarget.getAttribute('aria-pressed') === 'true';
      select(was ? [] : points.reduce((out, p, i) => (p[2] === group.i ? (out.push(i), out) : out), []), was ? null : group.i);
      loopPath.setAttribute('d', '');
    },
  }, el('span', {}, group.name), el('span', {}, num(group.n))));

  function select(list, groupIndex = null) {
    selected.clear();
    for (const i of list) selected.add(i);
    options.picked = list;
    options.pickedGroup = groupIndex;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(summary.named[j].i === groupIndex)));
    paint();
    if (!list.length) {
      heard.replaceChildren('Nothing chosen yet. What the chosen tickets say will be listed here.');
      return;
    }
    const tally = new Map();
    for (const i of list) {
      const p = points[i];
      const text = data.groups[p[2]].texts?.[p[3]] ?? (typeof p[3] === 'string' ? p[3] : null);
      if (text) tally.set(text, (tally.get(text) ?? 0) + 1);
    }
    const top = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 5);
    heard.replaceChildren(el('strong', {}, `${num(list.length)} chosen. Most common:`), el('ul', {}, top.map(([text, n]) => el('li', {}, `“${text}” (${num(n)})`))));
  }

  const sea = el('div', { class: 'sea', style: `width:${W}px;height:${H}px`, role: 'img', 'aria-label': `${mapFinding(summary, items, data.gap)} Map of ${num(summary.total)} ${items}. The group buttons beside it select the same dots without a pointer.` }, canvas, chartSvg);
  let loop = null;
  const at = (e) => { const box = sea.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
  const path = () => loopPath.setAttribute('d', loop.length > 1 ? `M${loop.join('L')}Z` : '');
  sea.addEventListener('pointerdown', (e) => { loop = [at(e)]; sea.setPointerCapture(e.pointerId); e.preventDefault(); });
  sea.addEventListener('pointermove', (e) => { if (loop) { loop.push(at(e)); path(); } });
  const end = () => {
    if (!loop) return;
    select(inLasso(screen, loop));
    if (!selected.size) loopPath.setAttribute('d', '');
    loop = null;
  };
  sea.addEventListener('pointerup', end);
  sea.addEventListener('pointercancel', end);

  plot.append(el('div', { class: 'layout' }, sea, el('div', { class: 'log' }, el('div', { class: 'names', role: 'group', 'aria-label': 'Choose a group' }, buttons), heard)));
  if (options.picked?.length && options.pickedData === data) select(options.picked.filter((i) => i < points.length), options.pickedGroup);
  else select([]);
  options.pickedData = data;

  ctx.table(['Group', items[0].toUpperCase() + items.slice(1), 'Share', 'Covered'],
    groupSummary(points, data.groups.map((q) => ({ ...q, unnamed: false }))).named.map((q) => [q.name, num(q.n), pct(q.n / summary.total, 1), q.covered === false ? 'no' : 'yes']));
}

/** mount(element, {data: {points: [[x, y, group, textIndexOrText]], groups: [{name, covered, texts, unnamed}]}, theme, height, error}) */
export function mount(element, options = {}) {
  const handle = chart(element, {
    id: 'map',
    css,
    label: 'Embedding map',
    fontList: [['Chart ML', font('besley.woff2'), { weight: '400 900' }], ['Chart ML', font('besley-italic.woff2'), { weight: '400 900', style: 'italic' }]],
    isEmpty: (d) => !d.points?.length || !d.groups?.length,
    draw,
    plain: { fg: ['ink', 'mute', 'red', 'focus'], surface: ['paper', 'sea'], tint: { land: 0.09 } },
  }, options);
  handle.element.style.setProperty('--grain', grain(77, 0.055));
  const neat = el('div', { class: 'neat' });
  neat.append(...handle.element.childNodes);
  handle.element.append(neat);
  return handle;
}

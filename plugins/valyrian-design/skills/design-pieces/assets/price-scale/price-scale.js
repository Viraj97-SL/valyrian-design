/**
 * Price scale: put your usage on the pan and the printer types the exact bill.
 *
 *   const scale = mount(element, { rules, value: 40000, unit: 'messages' });
 *   scale.setValue(12000); scale.bill; scale.destroy();
 *
 * The scene is four photographs (background, pan, two weights). Everything with words or numbers on it
 * is live HTML placed on them: the dial, the weights' labels, the receipt and the controls.
 * All money comes from price.js.
 */
import { price, money, weigh } from './price.js';

const file = (f) => new URL(f, import.meta.url).href;
const W = 1600, H = 1200;
/* Positions in the photographs, as fractions of the frame. Written by the bake script. */
const GEO = {"dial":[[0.27204,0.5644],[0.39828,0.56718],[0.39815,0.73215],[0.27321,0.72895]],"slot":[[0.59647,0.61611],[0.81057,0.62104]],"label":[0.33412,0.7801],"slots":[[0.25822,0.41262],[0.35537,0.40478],[0.44781,0.41618],[0.22836,0.44517],[0.30822,0.43539],[0.38799,0.43693],[0.46033,0.4497],[0.29294,0.47099],[0.38227,0.47278]],"panDrop":0.02569,"pan":[[0.15577,0.40761],[0.53816,0.41477]],"big":{"base":[0.3468,0.43707],"top":[0.34387,0.31615],"w":0.08241,"face":[0.34081,0.41841]},"small":{"base":[0.3468,0.43707],"top":[0.34481,0.35476],"w":0.05758,"face":[0.34266,0.42496]},"panBox":[0.15063,0.33083,0.38812,0.18917],"bigBox":[0.3025,0.31167,0.08625,0.1425],"smallBox":[0.31625,0.35167,0.06,0.09667]};

/* which places fill first */
const ORDER = [4, 5, 1, 0, 2, 3, 6, 7, 8];

const DEFAULTS = {
  rules: { currency: 'GBP', base: '12.00', included: 10000, per: 1000, tiers: [{ price: '0.80' }] },
  value: 40000, step: 1000, max: 1000000, dialMax: 60000, weights: [10000, 1000],
  unit: 'messages', unitLabel: 'Messages a month', lineLabel: 'Messages', title: 'Your bill', baseLabel: 'Plan, one month',
  note: 'Before tax', locale: 'en-GB', onChange: null,
  /* every other word on screen or read aloud; give the ones you need */
  words: {},
};

const WORDS = {
  included: 'Included', total: 'Total', minimum: 'Minimum charge', per: 'per {n}, for {units} {unit}', each: 'each, {units} {unit}',
  more: '+{n} more', over: 'over', add: 'Add {amount}', remove: 'Take off {amount}', put: 'Put {amount} on the scale', said: 'Total {total} for {amount}.',
};

const CSS = `
.pscale{container-type:inline-size;position:relative;overflow:clip;color:#1f1a12;background:#bdb6a8;font-family:'ps-slab',Georgia,serif;line-height:1.35}
@font-face{font-family:'ps-mono';src:url("${file('dmmono.woff2')}") format('woff2');font-display:swap}
@font-face{font-family:'ps-slab';src:url("${file('besley.woff2')}") format('woff2');font-weight:400 900;font-display:swap}
.pscale *{box-sizing:border-box}
.pscale-scene{position:relative;max-width:var(--pscale-width,80rem);margin:0 auto;container-type:inline-size}
.pscale-stage{position:relative;overflow:visible clip;aspect-ratio:16/11}
.pscale-world{position:absolute;left:0;width:100%;top:-6.6%;aspect-ratio:4/3;container-type:inline-size}
.pscale-world>img,.pscale-layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pscale-world>.pscale-bg{left:-50%;width:200%;max-width:none;-webkit-mask-image:linear-gradient(90deg,#0000,#000 4% 96%,#0000);mask-image:linear-gradient(90deg,#0000,#000 4% 96%,#0000)}
.pscale-world::before{content:'';position:absolute;top:0;bottom:0;left:-200%;right:-200%;background:linear-gradient(#2c5351 0 46%,#bdb6a8 46%)}
.pscale-world img{display:block;user-select:none;-webkit-user-drag:none;pointer-events:none}
.pscale-pan{position:absolute}
.pscale-dial{position:absolute;left:0;top:0;width:100px;height:100px;transform-origin:0 0;overflow:visible;font-family:'ps-slab',serif;font-weight:700}
.pscale button{font:inherit;cursor:pointer}
.pscale-w{position:absolute;padding:0;border:0;background:none;color:#1d1204;touch-action:none;pointer-events:none}
.pscale-w img{width:100%;height:100%;filter:drop-shadow(0 .25cqw .25cqw rgb(30 14 0/.55))}
.pscale-w span{position:absolute;transform:translate(-50%,-50%);font-weight:800;font-size:1.55cqw;white-space:nowrap;pointer-events:none}
.pscale-w[data-small] span{font-size:1.15cqw}
.pscale-w i{position:absolute;left:14%;right:14%;top:40%;bottom:2%;pointer-events:auto;border-radius:30%}
.pscale-w.drop{animation:pscale-drop .42s cubic-bezier(.45,0,.9,.55)}
@keyframes pscale-drop{from{translate:0 -5cqw;opacity:0}30%{opacity:1}}
.pscale-shelf{position:absolute;pointer-events:auto}
.pscale-shelf i{inset:0}
.pscale-shelf:focus-visible{outline:3px solid #ffd98a;outline-offset:2px;border-radius:1cqw}
.pscale-shelf em{position:absolute;left:50%;top:101%;translate:-50% 0;font-style:normal;font-size:max(12px,1.2cqw);color:#1f1a12;background:#efe7d6;padding:.1em .6em;border-radius:3px;white-space:nowrap;box-shadow:0 1px 3px rgb(0 0 0/.3)}
.pscale-more{position:absolute;translate:-50% -50%;background:#efe7d6;color:#1f1a12;border-radius:2em;padding:0 .7em;font-size:max(11px,1.2cqw)}
.pscale-ghost{position:fixed;z-index:9;pointer-events:none;translate:-50% -80%}
.pscale-paper{position:absolute;overflow-y:auto;scrollbar-width:thin;display:flex;flex-direction:column;justify-content:flex-start;font-family:'ps-mono',ui-monospace,monospace;color:#14161b;font-size:max(12px,1.08cqw)}
.pscale-stage::after{content:'';position:absolute;z-index:1;left:-200%;right:-200%;bottom:0;height:3.5rem;background:linear-gradient(#bdb6a800,#bdb6a8);pointer-events:none}
.pscale-paper{z-index:2}
.pscale-paper:focus-visible{outline:3px solid #fff3c9;outline-offset:3px}
.pscale-slip{margin-top:auto;background:#f7f4ec;padding:1.4em .9em 1em;box-shadow:0 .2em .8em rgb(0 0 0/.3);
 clip-path:polygon(0 .45em,4% 0,8% .45em,12% 0,16% .45em,20% 0,24% .45em,28% 0,32% .45em,36% 0,40% .45em,44% 0,48% .45em,52% 0,56% .45em,60% 0,64% .45em,68% 0,72% .45em,76% 0,80% .45em,84% 0,88% .45em,92% 0,96% .45em,100% 0,100% 100%,0 100%)}
.pscale table{width:100%;border-collapse:collapse;font:inherit;color:inherit}
.pscale caption{hyphens:manual;font-size:1.3em;letter-spacing:.06em;text-transform:uppercase;padding-bottom:.5em}
.pscale td,.pscale th{padding:.16em 0;text-align:left;vertical-align:top;font-weight:400;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.pscale td:last-child{text-align:right;white-space:nowrap;padding-left:.8em;overflow-wrap:normal}
.pscale small{display:block;font-size:max(11px,.85em);color:#444751}
.pscale tr.rule>*{border-top:1px dashed #555a66;padding-top:.45em}
.pscale tr.total>*{font-size:1.55em;border-top:2px solid #14161b;padding-top:.3em}
.pscale tr.sub td{text-align:left;white-space:normal;padding:0}
.pscale tfoot td{text-align:center!important;font-size:max(11px,.85em);color:#444751;padding-top:.6em}
.pscale tr.print{animation:pscale-print .16s steps(5) both}
@keyframes pscale-print{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.pscale-controls{position:absolute;z-index:3;left:70%;bottom:.9rem;translate:-50% 0;width:max-content;max-width:40%;display:flex;flex-wrap:wrap;gap:.3rem .6rem;align-items:center;justify-content:center}
.pscale-controls label{flex-basis:100%;text-align:center;font-size:1rem;font-weight:700}
.pscale-controls button{width:3rem;height:3rem;border-radius:50%;border:0;background:linear-gradient(#e8c98a,#a97d36);color:#231603;font-size:1.6rem;line-height:1;box-shadow:0 .15rem 0 #6d4d1c,0 .3rem .5rem rgb(0 0 0/.35)}
.pscale-controls button:active{translate:0 .12rem;box-shadow:0 .03rem 0 #6d4d1c}
.pscale-controls input{width:10ch;min-width:0;height:3rem;font:700 1.35rem 'ps-slab',serif;text-align:center;color:#1b1c20;background:#f7f4ec;border:0;border-radius:.4rem;box-shadow:inset 0 .12rem .35rem rgb(0 0 0/.35)}
.pscale-controls :focus-visible{outline:3px solid #10302f;outline-offset:3px}
.pscale-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container (max-width:819px){
 .pscale-stage{aspect-ratio:1/1.13}
 .pscale-world{width:212%;left:-17.5%;top:-30.5%}
 .pscale-controls{position:static;translate:none;width:auto;max-width:none;padding:1rem}
 .pscale-stage::after{height:1.2rem}
 .pscale-paper{position:static;width:min(22rem,calc(100% - 2rem))!important;height:auto!important;margin:1rem auto 0;font-size:14px;overflow:visible}
 .pscale-w span{font-size:1.7cqw}.pscale-w[data-small] span{font-size:1.35cqw}
}
@media (prefers-reduced-motion:reduce){.pscale *{animation:none!important}}
@media (forced-colors:active){.pscale-controls button,.pscale-controls input,.pscale-slip{border:1px solid CanvasText}}
`;

const el = (tag, cls, props) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);
const pct = (v) => `${(v * 100).toFixed(3)}%`;

/** CSS matrix3d that carries a w by h box onto four points (tl, tr, br, bl). */
function quad(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  return `matrix3d(${(x1 - x0 + g * x1) / w},${(y1 - y0 + g * y1) / w},0,${g / w},${(x3 - x0 + k * x3) / h},${(y3 - y0 + k * y3) / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const t = { ...WORDS, ...o.words }, fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);
  price(o.rules, 0); // bad rules fail here, before anything is drawn
  const number = new Intl.NumberFormat(o.locale), short = new Intl.NumberFormat(o.locale, { notation: 'compact' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  const on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const clampValue = (v) => Math.min(o.max, Math.max(0, Math.round(Number(v) || 0)));
  let value = clampValue(o.value), bill, raf = 0, timer = 0, sayTimer = 0, seen = true, dead = false, counts = [];

  if (!document.getElementById('pscale-css')) document.head.append(el('style', '', { id: 'pscale-css', textContent: CSS }));
  const root = el('div', 'pscale'), scene = el('div', 'pscale-scene'), stage = el('div', 'pscale-stage'), world = el('div', 'pscale-world');
  const img = (src, cls, box) => {
    const i = el('img', cls, { src: file(src), alt: '', draggable: false });
    if (box) Object.assign(i.style, { left: pct(box[0]), top: pct(box[1]), width: pct(box[2]), height: pct(box[3]) });
    return i;
  };
  const panLayer = el('div', 'pscale-layer'), weightLayer = el('div', 'pscale-layer'), shelf = el('div', 'pscale-layer');
  panLayer.append(img('pan.webp', 'pscale-pan', GEO.panBox));
  weightLayer.setAttribute('aria-hidden', 'true');

  // the dial: ticks, numbers and needle drawn flat, then tipped onto the face in the photograph
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (name, attrs, text) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; };
  const dial = svg('svg', { viewBox: '0 0 100 100', class: 'pscale-dial', 'aria-hidden': 'true' });
  const polar = (deg, r) => [50 + r * Math.sin(deg * Math.PI / 180), 50 - r * Math.cos(deg * Math.PI / 180)];
  for (let i = 0; i <= 60; i++) {
    const [x1, y1] = polar(-135 + i * 4.5, i % 10 ? 42 : 38), [x2, y2] = polar(-135 + i * 4.5, 46);
    dial.append(svg('line', { x1, y1, x2, y2, stroke: '#1d2127', 'stroke-width': i % 10 ? .6 : 1.3 }));
  }
  for (let k = 0; k <= 6; k++) {
    const [x, y] = polar(-135 + k * 45, 29.5);
    dial.append(svg('text', { x, y, 'font-size': 7.4, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#1d2127' }, short.format(Math.round(o.dialMax * k / 6))));
  }
  const over = svg('text', { x: 50, y: 70, 'font-size': 6.5, 'text-anchor': 'middle', fill: '#8e1c0c' });
  const needle = svg('path', { d: 'M48.2 57 L50 8 L51.8 57 Z', fill: '#a8291c' });
  dial.append(over, needle, svg('circle', { cx: 50, cy: 50, r: 4.5, fill: '#b38a44', stroke: '#6d4d1c', 'stroke-width': .8 }));

  const sizes = [...o.weights].sort((a, b) => b - a);
  const label = (n) => `${number.format(n)} ${o.unit}`;
  function sprite(size, x, y, tag = 'button') {
    const small = size !== sizes[0], g = small ? GEO.small : GEO.big, box = small ? GEO.smallBox : GEO.bigBox;
    const b = el(tag, 'pscale-w');
    if (small) b.dataset.small = '';
    b.dataset.size = size;
    const left = x - (g.base[0] - box[0]), top = y - (g.base[1] - box[1]);
    Object.assign(b.style, { left: pct(left), top: pct(top), width: pct(box[2]), height: pct(box[3]) });
    const text = el('span', '', { textContent: short.format(size) });
    Object.assign(text.style, { left: pct((g.face[0] - box[0]) / box[2]), top: pct((g.face[1] - box[1]) / box[3]) });
    b.append(img(small ? 'weight-small.webp' : 'weight.webp'), text, el('i'));
    return b;
  }
  // spare weights on the counter: press to add one, or carry it to the pan
  sizes.slice(0, 2).forEach((size, i) => {
    const b = sprite(size, .22 + i * .11, .85);
    b.classList.add('pscale-shelf'); b.type = 'button';
    b.setAttribute('aria-label', fill(t.put, { amount: label(size) }));
    b.append(el('em', '', { textContent: `+ ${short.format(size)}` }));
    shelf.append(b);
  });

  const paper = el('div', 'pscale-paper', { tabIndex: 0, lang: o.locale });
  paper.setAttribute('role', 'region'); paper.setAttribute('aria-label', o.title);
  const slip = el('div', 'pscale-slip'); paper.append(slip);

  const controls = el('div', 'pscale-controls'), id = `pscale-${Math.random().toString(36).slice(2, 8)}`;
  const minus = el('button', '', { type: 'button', textContent: '−' }), plus = el('button', '', { type: 'button', textContent: '+' });
  minus.setAttribute('aria-label', fill(t.remove, { amount: label(o.step) })); plus.setAttribute('aria-label', fill(t.add, { amount: label(o.step) }));
  const input = el('input', '', { id, type: 'text', inputMode: 'numeric', autocomplete: 'off' });
  controls.append(el('label', '', { htmlFor: id, textContent: o.unitLabel }), minus, input, plus);
  const live = el('p', 'pscale-sr'); live.setAttribute('aria-live', 'polite');

  world.append(img('bg.webp', 'pscale-bg'), panLayer, dial, weightLayer, shelf);
  stage.append(world); scene.append(stage, paper, controls); root.append(scene, live); element.append(root);

  /* the receipt */
  function rows() {
    const m = (v) => money(v, bill.currency, o.locale), n = (v) => number.format(v), per = o.rules.per ?? 1;
    const each = (p) => new Intl.NumberFormat(o.locale, { style: 'currency', currency: bill.currency, maximumFractionDigits: 6 }).format(p);
    const out = [['', o.baseLabel, m(bill.lines[0].amount)], ['rule', o.lineLabel, n(bill.units)]];
    if (o.rules.included) out.push(['', t.included, n(Math.min(bill.units, o.rules.included))]);
    for (const l of bill.lines.slice(1)) {
      if (l.kind === 'minimum') { out.push(['rule', t.minimum, m(l.amount)]); continue; }
      const amount = per === 1 ? n(l.billed) : `${n(l.billed / per)} ×`;
      out.push(['rule', `${amount} ${each(l.price)}`, m(l.amount), fill(per === 1 ? t.each : t.per, { n: n(per), units: n(l.units), unit: o.unit })]);
    }
    out.push(['total', t.total, m(bill.total)]);
    return out;
  }
  let printed = [];
  function printReceipt() {
    const next = rows(), table = el('table'), body = el('tbody'), foot = el('tfoot');
    table.append(el('caption', '', { textContent: o.title }), body, foot);
    let delay = 0;
    next.forEach(([kind, a, b, sub], i) => {
      const tr = el('tr', kind), th = el('th', '', { textContent: a, scope: 'row' }), td = el('td', '', { textContent: b });
      tr.append(th, td); body.append(tr);
      if (sub) { const extra = el('tr', 'sub'), cell = el('td', '', { colSpan: 2 }); cell.append(el('small', '', { textContent: sub })); extra.append(cell); body.append(extra); }
      // only what changed is typed again, one line after another
      if (!calm.matches && printed[i] !== next[i].join('|')) { tr.classList.add('print'); tr.style.animationDelay = `${delay}ms`; delay += 90; }
    });
    if (o.note) { const tr = el('tr'); tr.append(el('td', '', { colSpan: 2, textContent: o.note })); foot.append(tr); }
    printed = next.map((r) => r.join('|'));
    slip.replaceChildren(table);
    paper.scrollTop = paper.scrollHeight;
  }

  /* weights on the pan */
  function load(animate) {
    const { counts: c } = weigh(value, sizes), list = [];
    for (const [size, n] of c) for (let i = 0; i < Math.min(n, 99); i++) list.push(size);
    const spot = list.length === 1 ? [GEO.slots[4]] : ORDER.map((i) => GEO.slots[i]); // fill the pan evenly from the middle
    const shown = list.slice(0, spot.length);
    const nodes = shown.map((size, i) => ({ size, slot: spot[i] })).sort((a, b) => a.slot[1] - b.slot[1]).map(({ size, slot }) => {
      const b = sprite(size, slot[0], slot[1]); b.tabIndex = -1;
      if (animate && !calm.matches && counts.length < shown.length && spot.indexOf(slot) >= counts.length) b.classList.add('drop');
      return b;
    });
    if (list.length > shown.length) {
      const more = el('span', 'pscale-more', { textContent: fill(t.more, { n: number.format(list.length - shown.length) }) });
      Object.assign(more.style, { left: pct(GEO.slots[7][0] + .045), top: pct(GEO.slots[7][1] + .012) });
      nodes.push(more);
    }
    counts = shown; weightLayer.replaceChildren(...nodes);
  }

  /* the needle and the pan share one spring */
  let x = 0, v = 0, last = 0;
  const target = () => Math.min(1.03, value / o.dialMax);
  function pose() {
    needle.setAttribute('transform', `rotate(${(-135 + 270 * x).toFixed(2)} 50 50)`);
    const drop = `translateY(${(GEO.panDrop * Math.min(1, Math.max(-.05, x)) * world.clientHeight).toFixed(2)}px)`;
    panLayer.style.transform = drop; weightLayer.style.transform = drop;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.033, (now - (last || now - 16)) / 1000); last = now;
    for (let i = 0; i < 2; i++) { v += (110 * (target() - x) - 9 * v) * dt / 2; x += v * dt / 2; }
    if (Math.abs(target() - x) < .0004 && Math.abs(v) < .002) { x = target(); v = 0; last = 0; pose(); return; }
    pose(); wake();
  }
  function wake() {
    if (dead) return;
    if (calm.matches || !seen || document.hidden) { x = target(); v = 0; last = 0; pose(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function update(next, from) {
    value = clampValue(next);
    bill = price(o.rules, value);
    if (from !== 'input') input.value = number.format(value);
    over.textContent = value > o.dialMax ? t.over : '';
    load(true); wake();
    clearTimeout(timer); timer = setTimeout(printReceipt, from ? 220 : 0);
    clearTimeout(sayTimer);
    if (from) sayTimer = setTimeout(() => {
      const total = money(bill.total, bill.currency, o.locale);
      live.textContent = fill(t.said, { total, amount: label(value) });
      const detail = { units: value, total: bill.total, text: total };
      element.dispatchEvent(new CustomEvent('price-scale:change', { detail, bubbles: true })); o.onChange?.(detail);
    }, 500);
  }

  const parse = (text) => { const d = String(text).replace(/\D/g, ''); return d ? Number(d) : 0; };
  on(input, 'input', () => update(parse(input.value), 'input'));
  on(input, 'change', () => { input.value = number.format(value); });
  on(input, 'keydown', (e) => {
    const by = { ArrowUp: o.step, ArrowDown: -o.step, PageUp: o.step * 10, PageDown: -o.step * 10 }[e.key];
    if (by) { e.preventDefault(); update(value + by, 'key'); }
  });
  on(minus, 'click', () => update(value - o.step, 'button'));
  on(plus, 'click', () => update(value + o.step, 'button'));

  /* drag: spare weights onto the pan, pan weights off it. A press without movement does the same. */
  let drag = null, swallow = false;
  const overPan = (e) => {
    const r = world.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    return px > GEO.pan[0][0] && px < GEO.pan[1][0] && py > GEO.pan[0][1] - .2 && py < GEO.pan[0][1] + .09;
  };
  const drop = () => { drag?.ghost?.remove(); if (drag) drag.from.style.opacity = ''; drag = null; };
  on(world, 'pointerdown', (e) => {
    const from = e.target.closest('.pscale-w');
    if (!from || e.button) return;
    drag = { from, id: e.pointerId, x: e.clientX, y: e.clientY, spare: from.classList.contains('pscale-shelf'), size: Number(from.dataset.size) };
  });
  on(window, 'pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
      const r = drag.from.getBoundingClientRect(), ghost = el('img', 'pscale-ghost', { src: drag.from.querySelector('img').src, alt: '' });
      ghost.style.width = `${r.width}px`; root.append(ghost); drag.ghost = ghost; drag.from.style.opacity = drag.spare ? '' : '0';
    }
    if (drag.ghost) Object.assign(drag.ghost.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
  });
  on(window, 'pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { ghost, spare, size } = drag, there = overPan(e); drop();
    swallow = true; setTimeout(() => { swallow = false; });
    if (spare && (!ghost || there)) update(value + size, 'weight');
    if (!spare && (!ghost || !there)) update(value - size, 'weight');
  });
  on(window, 'pointercancel', drop);
  // keyboard and screen readers arrive as clicks with no pointer before them
  on(shelf, 'click', (e) => { const b = e.target.closest('.pscale-shelf'); if (b && !swallow && e.detail === 0) update(value + Number(b.dataset.size), 'weight'); });

  const place = () => {
    const w = world.clientWidth, h = world.clientHeight;
    if (!w) return;
    dial.style.transform = quad(100, 100, GEO.dial.map(([a, b]) => [a * w, b * h]));
    pose();
    if (getComputedStyle(paper).position === 'absolute') {
      // sit the paper in the slot, growing upwards as far as the top of the picture
      const s = scene.getBoundingClientRect(), r = world.getBoundingClientRect();
      const left = r.left - s.left + GEO.slot[0][0] * w, slotY = r.top - s.top + GEO.slot[0][1] * h;
      Object.assign(paper.style, { left: `${left}px`, width: `${(GEO.slot[1][0] - GEO.slot[0][0]) * w}px`, top: '8px', height: `${slotY - 8}px` });
    } else paper.removeAttribute('style');
    paper.scrollTop = paper.scrollHeight;
  };
  const ro = new ResizeObserver(place); ro.observe(world); ro.observe(root);
  const io = new IntersectionObserver(([en]) => { seen = en.isIntersecting; wake(); }); io.observe(root);
  on(document, 'visibilitychange', wake);
  on(calm, 'change', wake);

  update(value);

  return {
    setValue(n) { update(n, 'api'); },
    get value() { return value; },
    get bill() { return bill; },
    destroy() {
      dead = true; ac.abort(); ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); raf = 0;
      clearTimeout(timer); clearTimeout(sayTimer); drop(); root.remove();
    },
  };
}

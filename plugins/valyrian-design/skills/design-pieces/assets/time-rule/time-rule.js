/**
 * Time rule: a timeline drawn to scale on a boxwood rule. The list of events is the source; the rule is drawn from it.
 *
 *   const t = mount(element, { events: [{ date: '1953-01-31', title: 'The flood', note: 'The low street is rebuilt' }] });
 *   t.view(1900, 1960); t.all(); t.destroy();
 *   element.addEventListener('time-rule:choose', e => e.detail);   // { date, title, href }
 *
 * With no `events` option it reads a list already in the element: <ol><li><time datetime="1953-01-31"></time><b>Title</b><span>Note</span></li></ol>
 *
 * How it works:
 *  1. Every pin is at its true date. Tags that will not fit are gathered ("4 events, 1942") and part when you zoom.
 *  2. The wood is one rendered strip that repeats; the marks and numbers are drawn over it for the dates in view.
 *  3. On a narrow box the rule stands upright.
 */
import { aim, closer, formatDate, gathered, parseDate, place, sortEvents, ticks, toTime, toMs } from './scale.js';

export { closer, formatDate, gathered, parseDate, place, sortEvents, ticks };
const url = f => new URL(f, import.meta.url).href;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const CSS = `
@font-face{font-family:"Time Slab";src:url("${url('zillaslab-400.woff2')}") format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Time Slab";src:url("${url('zillaslab-700.woff2')}") format("woff2");font-weight:700;font-display:swap}
.tr{font:16px/1.4 "Time Slab",Georgia,serif;color:#f3ead8;background:#3b4644;padding:clamp(16px,3vw,44px) clamp(12px,3vw,44px) 28px;min-height:100%;overflow:clip}
.tr *{box-sizing:border-box}
.tr-head{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:flex-start;justify-content:space-between}
.tr h2{margin:0;font-size:clamp(24px,3.6vw,40px);line-height:1.1;font-weight:700;hyphens:manual}
.tr-lede{margin:8px 0 0;max-width:62ch}
.tr-tools{display:flex;gap:6px;flex-wrap:wrap}
.tr button{font:700 16px "Time Slab",serif;min-width:44px;min-height:44px;padding:0 14px;border-radius:6px;border:1.5px solid #f3ead866;background:none;color:inherit;cursor:pointer}
.tr-tools button:hover:not(:disabled){background:#f3ead822}
.tr-tools button:disabled{opacity:.4;cursor:default}
.tr :is(button,a,summary,.tr-stage):focus-visible{outline:3px solid #ffd978;outline-offset:2px}
.tr-stage{position:relative;height:700px;margin-top:8px;cursor:grab;touch-action:pan-y}
.tr-stage.drag{cursor:grabbing;user-select:none}
.tr-wood{position:absolute;left:-60px;right:-60px;top:280px;height:140px;background:url("${url('wood-h.webp')}") 0 0/1200px 140px repeat-x}
.tr svg{position:absolute;left:0;top:294px;width:100%;height:112px;overflow:visible;pointer-events:none}
.tr svg text{font:700 19px "Time Slab",serif;fill:#1e1205;paint-order:stroke;stroke:#dcc29c;stroke-width:5px;stroke-linejoin:round;stroke-opacity:.82}
.tr-cap{position:absolute;top:283px;width:76px;height:164px;background:url("${url('cap.webp')}") 0 0/76px 164px;pointer-events:none}
.tr-pin{position:absolute;width:64px;height:64px;margin:-24px 0 0 -24px;background:url("${url('pin.webp')}") 0 0/64px 64px;pointer-events:none}
.tr-lead{position:absolute;width:2px;margin-left:-1px;background:linear-gradient(90deg,#e8cd8a,#9c7b3a);box-shadow:5px 4px 3px #0005;pointer-events:none}
.tr .tr-tag{position:absolute;display:block;width:208px;height:118px;padding:8px 11px;text-align:left;border:0;border-radius:3px;background:url("${url('paper.webp')}"),#e9e1d0;color:#1f1d18;box-shadow:0 1px 0 #fff8 inset,5px 8px 10px -3px #0008;font:400 15px/1.25 "Time Slab",serif;overflow:hidden;text-decoration:none;cursor:pointer}
.tr .tr-tag:hover{background-color:#f4edde}
.tr-tag b{display:block;font-size:18px;line-height:1.25}
.tr-tag span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.tr-tag em{display:block;font-style:normal;color:#4c4739;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-tag.group{box-shadow:0 1px 0 #fff8 inset,4px 4px 0 -1px #cfc6b1,8px 9px 0 -2px #b9b09b,9px 12px 12px -4px #0008}
.tr-more{position:absolute;z-index:5;width:260px;max-height:300px;overflow:auto;margin:0;padding:10px 14px 10px 28px;background:#f4edde;color:#1f1d18;border-radius:6px;box-shadow:0 12px 30px #000a;font-size:15px}
.tr details{margin-top:14px}
.tr summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700}
.tr ol.tr-list{margin:4px 0 0;padding:0;list-style:none;max-width:70ch}
.tr-list li{display:grid;grid-template-columns:11em 1fr;gap:4px 16px;padding:9px 0;border-top:1px solid #f3ead833}
.tr-list a{color:inherit}
.tr.narrow .tr-stage{touch-action:auto;cursor:default;overflow:hidden;margin-top:14px}
.tr.narrow .tr-wood{left:-10px;right:auto;top:0;bottom:0;width:100px;height:auto;background:url("${url('wood-v.webp')}") 0 0/100px 1200px repeat-y}
.tr.narrow svg{left:8px;top:0;width:64px;height:100%}
.tr.narrow svg text{font-size:13px}
.tr.narrow .tr-cap{left:2px;top:auto;transform:rotate(90deg) scale(.62);transform-origin:30px 75px;margin:-75px 0 0 10px}
.tr.narrow .tr-tag{left:96px;width:auto;right:0;height:92px;padding:6px 10px}
.tr.narrow .tr-tag span{-webkit-line-clamp:1}
.tr.narrow .tr-lead{height:2px;width:auto;margin:-1px 0 0}
.tr.narrow .tr-list li{grid-template-columns:1fr}
@media (prefers-reduced-motion:reduce){.tr *{transition:none!important}}
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
};
const svg = (tag, attrs, text) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  return n;
};
const readList = list => [...list.querySelectorAll(':scope>li')].map(li => ({
  date: li.querySelector('time')?.getAttribute('datetime'), title: li.querySelector('b,strong,a')?.textContent ?? li.textContent.trim(),
  note: li.querySelector('span,p')?.textContent, href: li.querySelector('a')?.getAttribute('href') ?? undefined,
}));

/** options: { events (or a list in the element), title, lede, from, to, height = 900 (upright rule on a narrow box) } */
export function mount(element, options = {}) {
  const source = element.querySelector(':scope>ol,:scope>ul');
  const events = sortEvents(options.events ?? (source ? readList(source) : []));
  const { title = 'Timeline', lede = 'Drawn to scale: the space between two pins is the time between them.', height = 900 } = options;
  if (!document.getElementById('time-rule-css')) document.head.append(el('style', { id: 'time-rule-css' }, CSS));
  const ac = new AbortController(), on = (t, n, f, o) => t.addEventListener(n, f, { signal: ac.signal, ...o });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const t0 = events[0]?.when.t ?? 2000, t1 = events.at(-1)?.when.t ?? 2001, spare = Math.max((t1 - t0) * .03, .02);
  const lo = parseDate(options.from)?.t ?? t0 - spare, hi = parseDate(options.to)?.t ?? t1 + spare;
  let view = { from: lo, to: hi }, narrow = false, more = null, frame = 0;

  const tool = (label, text) => el('button', { type: 'button', 'aria-label': label }, text);
  const back = tool('Earlier', '‹'), fwd = tool('Later', '›'), inB = tool('Closer', '+'), outB = tool('Further', '−'), all = el('button', { type: 'button' }, 'All');
  const stage = el('div', { class: 'tr-stage', tabindex: '0', role: 'group', 'aria-label': `${title}, drawn to scale. Arrow keys move along it, plus and minus zoom.` });
  const where = el('p', { class: 'tr-lede', role: 'status' });
  const rows = events.map(e => el('li', {}, el('time', { datetime: e.date }, formatDate(e.when)), el('div', {}, e.href ? el('a', { href: e.href }, el('strong', {}, e.title)) : el('strong', {}, e.title), e.note ? el('div', {}, e.note) : null)));
  const root = el('section', { class: 'tr', 'aria-label': title },
    el('div', { class: 'tr-head' }, el('div', {}, el('h2', {}, title), el('p', { class: 'tr-lede' }, lede)), el('div', { class: 'tr-tools' }, back, fwd, outB, inB, all)),
    stage, where, el('details', {}, el('summary', {}, `All ${events.length} events as a list`), el('ol', { class: 'tr-list' }, ...rows)));
  if (source) source.hidden = true;
  element.append(root);

  const send = (type, detail) => element.dispatchEvent(new CustomEvent(`time-rule:${type}`, { bubbles: true, cancelable: true, detail }));

  function set(from, to) {
    const span = clamp(to - from, 10 / 365.25, hi - lo), mid = (from + to) / 2;
    const a = clamp(mid - span / 2, lo, hi - span);
    view = { from: a, to: a + span };
    draw();
    send('view', { ...view });
  }
  const zoom = k => { const half = (view.to - view.from) * k / 2, mid = aim(events, (view.from + view.to) / 2, half); set(mid - half, mid + half); };
  const pan = f => { const d = (view.to - view.from) * f; set(view.from + d, view.to + d); };

  function tag(g, style) {
    const [e] = g.events, many = g.events.length > 1;
    const body = many ? [el('b', {}, gathered(g.events)), el('span', {}, e.title), el('em', {}, `and ${g.events.length - 1} more`)]
      : [el('b', {}, formatDate(e.when)), el('span', {}, e.title), e.note ? el('em', {}, e.note) : null];
    const n = el(!many && e.href ? 'a' : 'button', { class: `tr-tag${many ? ' group' : ''}`, type: !many && e.href ? null : 'button', href: !many ? e.href : null, style,
      'aria-label': many ? `${gathered(g.events)}: ${g.events.map(x => x.title).join(', ')}. ${closer(g.events) ? 'Zoom in' : 'Show them'}` : `${formatDate(e.when)}: ${e.title}. ${e.note || ''}` }, ...body);
    n.addEventListener('click', ev => {
      if (!many) { if (!send('choose', { date: e.date, title: e.title, href: e.href })) ev.preventDefault(); return; }
      const next = closer(g.events);
      if (next && next.to - next.from < (view.to - view.from) * .9) { set(next.from, next.to); stage.focus({ preventScroll: true }); return; }
      const open_ = more?.from === n; more?.node.remove(); more = null;
      if (open_) return;
      const node = el('ul', { class: 'tr-more', tabindex: '0' }, ...g.events.map(x => el('li', {}, el('b', {}, formatDate(x.when)), ' ', x.title)));
      node.style.left = `${clamp(n.offsetLeft, 0, stage.clientWidth - 260)}px`; node.style.top = `${n.offsetTop + 20}px`;
      stage.append(node); more = { node, from: n }; node.focus();
    });
    return n;
  }

  function draw() {
    cancelAnimationFrame(frame); frame = 0;
    more = null;
    const w = stage.clientWidth || 800, span = view.to - view.from;
    const nodes = [];
    stage.style.height = `${narrow ? height : 700}px`;
    const inset = narrow ? 46 : 58, length = (narrow ? height : w) - inset * 2;
    const xy = t => inset + (t - view.from) / span * length;
    const marks = ticks(view.from - span * inset / length, view.to + span * inset / length, length + inset * 2, narrow ? 70 : 96);
    const drawing = svg('svg', { 'aria-hidden': 'true' });
    const caps = [[lo, -1], [hi, 1]].filter(([t]) => t >= view.from - 1e-9 && t <= view.to + 1e-9).map(([t, side]) => xy(t) + side * (inset - (narrow ? 8 : 18)));
    const covered = p => caps.some(c => Math.abs(c - p) < (narrow ? 26 : 40));
    for (const m of marks) {
      const p = xy(m.t), L = m.major ? 26 : 12;
      if (narrow) {
        drawing.append(svg('path', { d: `M14 ${p}h${L * .8}`, stroke: '#1e1205', 'stroke-width': m.major ? 2 : 1 }));
        if (m.label && !covered(p)) drawing.append(svg('text', { transform: `translate(44 ${p}) rotate(-90)`, 'text-anchor': 'middle' }, m.label));
      } else {
        drawing.append(svg('path', { d: `M${p} 1v${L}M${p} 111v${-L * .55}`, stroke: '#1e1205', 'stroke-width': m.major ? 2 : 1 }));
        if (m.label && p > 26 && p < w - 26 && !covered(p)) drawing.append(svg('text', { x: p, y: 68, 'text-anchor': 'middle' }, m.label));
      }
    }
    const wood = el('div', { class: 'tr-wood', 'aria-hidden': 'true' });
    wood.style.backgroundPosition = narrow ? `0 ${(-view.from / span * length) % 1200}px` : `${(-view.from / span * length) % 1200}px 0`;
    nodes.push(wood, drawing);
    // brass caps where the story begins and ends
    for (const p of caps) nodes.push(el('div', { class: 'tr-cap', 'aria-hidden': 'true', style: narrow ? `top:${p}px` : `left:${p - 30}px` }));
    const lanes = narrow ? [{ side: 1, level: 0 }] : [{ side: -1, level: 1 }, { side: 1, level: 0 }, { side: -1, level: 0 }, { side: 1, level: 1 }];
    const size = narrow ? 92 : 208;
    const groups = place(events, { from: view.from, to: view.to, length, size, lanes, gap: narrow ? 10 : 14, push: narrow ? 34 : 0, pad: narrow ? 46 : inset - 4 });
    for (const g of groups) {
      const pos = inset + g.pos, at = inset + g.at, lane = lanes[g.lane];
      if (narrow) {
        const y = clamp(pos, at + 14, at + size - 14);
        const lead = el('div', { class: 'tr-lead', 'aria-hidden': 'true', style: `left:64px;top:${pos}px;width:34px;transform-origin:0 50%;transform:rotate(${Math.atan2(y - pos, 34)}rad)` });
        nodes.push(lead, el('div', { class: 'tr-pin', style: `left:64px;top:${pos}px` }), tag(g, `top:${at}px`));
      } else {
        const up = lane.side < 0, gapY = lane.level ? 164 : 26;
        const edge = up ? 294 - gapY : 406 + gapY, pinY = up ? 307 : 393;
        nodes.push(el('div', { class: 'tr-lead', 'aria-hidden': 'true', style: `left:${pos}px;top:${Math.min(edge, pinY)}px;height:${Math.abs(pinY - edge)}px` }),
          el('div', { class: 'tr-pin', style: `left:${pos}px;top:${pinY}px` }),
          tag(g, `left:${clamp(at, 0, w - 208)}px;top:${up ? edge - 118 : edge}px`));
      }
    }
    // tags come in time order, so Tab reads the rule from its early end
    const had = stage.contains(document.activeElement) && document.activeElement !== stage;
    stage.replaceChildren(...nodes);
    if (had) stage.focus({ preventScroll: true });
    const a = new Date(toMs(view.from)).getUTCFullYear(), b = new Date(toMs(view.to)).getUTCFullYear();
    const seen = events.filter(e => e.when.t >= view.from && e.when.t <= view.to).length;
    where.textContent = `${a === b ? `In ${a}` : `${a} to ${b}`}: ${seen} of ${events.length} events in view.`;
    const whole = span >= hi - lo - 1e-9;
    back.disabled = view.from <= lo + 1e-9; fwd.disabled = view.to >= hi - 1e-9; outB.disabled = all.disabled = whole; inB.disabled = span <= 10 / 365.25 + 1e-9;
  }
  const later = () => { if (!frame) frame = requestAnimationFrame(draw); };

  on(back, 'click', () => pan(-.5)); on(fwd, 'click', () => pan(.5)); on(inB, 'click', () => zoom(.5)); on(outB, 'click', () => zoom(2)); on(all, 'click', () => set(lo, hi));
  on(stage, 'keydown', e => {
    if (e.key === 'Escape' && more) { more.node.remove(); more.from.focus(); more = null; return; }
    const f = { ArrowLeft: () => pan(-.2), ArrowRight: () => pan(.2), ArrowUp: () => narrow && pan(-.2), ArrowDown: () => narrow && pan(.2), '+': () => zoom(.5), '=': () => zoom(.5), '-': () => zoom(2), Home: () => set(lo, hi), 0: () => set(lo, hi) }[e.key];
    if (!f || (!narrow && /Arrow(Up|Down)/.test(e.key))) return;
    e.preventDefault(); stage.focus({ preventScroll: true }); f();
  });
  let drag = null;
  on(stage, 'pointerdown', e => { if (!narrow && e.button === 0 && !e.target.closest('.tr-tag,.tr-more')) { drag = { x: e.clientX, from: view.from, to: view.to }; stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); } });
  on(stage, 'pointermove', e => {
    if (!drag) return;
    const d = (drag.x - e.clientX) / (stage.clientWidth - 60) * (drag.to - drag.from);
    const a = clamp(drag.from + d, lo, hi - (drag.to - drag.from)); view = { from: a, to: a + (drag.to - drag.from) }; later();
  });
  const drop = () => { if (drag) { drag = null; stage.classList.remove('drag'); send('view', { ...view }); } };
  on(stage, 'pointerup', drop); on(stage, 'pointercancel', drop);
  const ro = new ResizeObserver(() => { narrow = root.clientWidth < 760; root.classList.toggle('narrow', narrow); later(); });
  ro.observe(root);
  narrow = root.clientWidth < 760; root.classList.toggle('narrow', narrow); draw();
  document.fonts?.ready.then(() => !ac.signal.aborted && later());
  if (!calm.matches) stage.animate?.([{ opacity: 0 }, { opacity: 1 }], 240);

  return {
    element: root,
    view: (from, to) => set(typeof from === 'number' ? from : parseDate(from).t, typeof to === 'number' ? to : parseDate(to).t),
    all: () => set(lo, hi),
    get range() { return { ...view }; },
    destroy() { ac.abort(); ro.disconnect(); cancelAnimationFrame(frame); root.remove(); if (source) source.hidden = false; },
  };
}

/**
 * Meter count: one true number on the drums of a water meter, with its source and date on a card beside it.
 *
 *   const meter = mount(el, { value: 48215, previous: 47930, unit: 'Litres', label: 'rainwater reused',
 *                             since: 'since January 2026', source: { name: 'Site meter log', date: '2026-11-30' } });
 *   meter.update({ value: 48902, source: { name: 'Site meter log', date: '2026-12-21' } });
 *   meter.destroy();
 *
 * The brass, the pipes and the glass are renders; every word and digit is live HTML over them.
 * options: value, source { name, date: 'YYYY-MM-DD', url? } (both required), previous, remember (a key: the last
 *          value this visitor saw is kept and rolled from), unit, label, since, note, cardTitle, sourceWord,
 *          readWord, decimals (red drums), digits (fewest drums, 5), locale,
 *          stage: any CSS colour for the wall. edge: 'fade' melts it into the page.
 * events:  meter-count:rolled { value }, meter-count:refused { reason }
 */
import { colour, soft } from './stage-option.js';
import { checkSource, toUnits, startUnits, drumCount, drums, rollMs, between, format, formatDate } from './meter-logic.js';

const file = name => new URL(name, import.meta.url).href;
const FILES = { meter: file('./meter.webp'), frame: file('./frame.webp'), drum: file('./drum.webp'), glint: file('./glint.webp'), nail: file('./nail.webp'), grain: file('./grain.webp') };
const FONTS = [['mc-archivo', file('./archivo.woff2'), '100 900'], ['mc-besley', file('./besley.woff2'), '400 900']];

const CSS = `
.mc{container-type:inline-size;position:relative;width:100%;min-height:100%;display:grid;align-items:center;overflow:hidden;
  background:var(--mc-wall);isolation:isolate}
.mc::before{content:'';position:absolute;inset:0;background:var(--mc-grain) repeat;background-size:384px;mix-blend-mode:soft-light;opacity:.55;z-index:-1}
.mc-row{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(var(--f)*.16);padding:calc(var(--f)*.12) 16px;
  --f:min(78cqw,400px)}
@container (min-width:680px){.mc-row{flex-direction:row;gap:calc(var(--f)*.34);--f:min(40cqw,440px)}}
.mc-meter{position:relative;flex:none;width:calc(var(--f)*1.16);height:calc(var(--f)*1.16)}
.mc-pipes{position:absolute;left:50%;top:50%;width:calc(var(--f)*3.024);height:calc(var(--f)*1.512);max-width:none;transform:translate(-50%,-50%);pointer-events:none;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent),linear-gradient(#000 80%,transparent);
  mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent),linear-gradient(#000 80%,transparent);
  -webkit-mask-composite:source-in;mask-composite:intersect}
.mc-face{position:absolute;inset:calc(var(--f)*.08);border-radius:50%;color:#15181d;font-family:mc-archivo,system-ui,sans-serif;text-align:center}
.mc-unit,.mc-label,.mc-since{position:absolute;left:14%;right:14%;margin:0;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6;line-height:1.15}
.mc-unit{overflow-wrap:normal;hyphens:manual;bottom:66%;font-weight:750;font-size:calc(var(--f)*.066);letter-spacing:.14em;text-transform:uppercase}
.mc-label{top:66%;font-weight:500;font-size:calc(var(--f)*.058)}
.mc-since{position:static;font-weight:500;font-size:.8em;color:#3b4048;margin-top:.25em}
.mc-label{display:flex;flex-direction:column;left:17%;right:17%}
.mc-window{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;background:#101214;
  border:calc(var(--f)*.035) solid transparent;border-image:var(--mc-frame) 46 / 1 / 0 stretch;box-shadow:0 calc(var(--f)*.012) calc(var(--f)*.025) rgb(40 28 10/.4)}
.mc-drum{position:relative;overflow:hidden;width:var(--w);height:calc(var(--f)*.19);background:#f4f1e8;color:#14171c;margin:0 .5px;isolation:isolate}
.mc-drum.mc-red{background:#a82819;color:#fff8ee}
.mc-drum span{position:absolute;left:0;right:0;top:50%;height:1em;margin-top:-.5em;line-height:1;font-weight:800;font-size:min(calc(var(--f)*.135),calc(var(--w)*1.35));font-variant-numeric:tabular-nums;backface-visibility:hidden}
.mc-drum::after{content:'';position:absolute;inset:0;background:var(--mc-drum) center/100% 100%;mix-blend-mode:multiply}
.mc-glint{position:absolute;inset:-1%;width:102%;height:102%;mix-blend-mode:screen;opacity:.55;pointer-events:none}
.mc-card{position:relative;box-sizing:border-box;flex:none;width:min(86cqw,300px);padding:34px 24px 20px;color:#171a20;text-align:left;
  background:#efe6d0 var(--mc-grain);background-size:300px;background-blend-mode:soft-light;border-radius:2px;
  font-family:mc-besley,Georgia,serif;box-shadow:0 1px 1px rgb(30 20 5/.4),10px 16px 22px -10px rgb(30 20 5/.6);overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.mc-card::before{content:'';position:absolute;top:11px;left:50%;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;background:#2b2114;box-shadow:inset 0 1px 2px #000}
.mc-nail{position:absolute;left:50%;bottom:calc(100% - 17px);width:34px;height:55px;margin-left:-17px;pointer-events:none}
.mc-card h3{margin:0 0 10px;padding-bottom:9px;font-size:20px;line-height:1.2;font-weight:700;border-bottom:1.5px solid #9c3426}
.mc-card dl{margin:0}
.mc-card dt{margin-top:10px;font:700 11px/1.3 mc-archivo,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#4a3b2c}
.mc-card dd{margin:2px 0 0;font-size:17px;line-height:1.35}
.mc-card a{color:#14336b;text-underline-offset:3px}
.mc-card a:focus-visible{outline:2.5px solid #14336b;outline-offset:3px;border-radius:2px}
.mc-note{margin:14px 0 0;font-size:14px;color:#4a3b2c}
.mc-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (forced-colors:active){.mc-window,.mc-card{border:1px solid CanvasText}}
`;

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const img = (cls, src) => Object.assign(el('img', cls), { src, alt: '', decoding: 'async', draggable: false });

export function mount(element, options = {}) {
  let o = { unit: '', label: '', since: '', note: '', cardTitle: 'Where this comes from', sourceWord: 'Source', readWord: 'Read', decimals: 0, digits: 5, locale: 'en-GB', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  for (const [family, src, weight] of FONTS) {
    if ([...document.fonts].some(f => f.family === family)) continue;
    const face = new FontFace(family, `url("${src}")`, { weight }); document.fonts.add(face); face.load().catch(() => {});
  }
  const style = el('style', null, CSS), root = el('div', 'mc');
  root.setAttribute('role', 'group');
  for (const k of ['grain', 'frame', 'drum']) root.style.setProperty(`--mc-${k}`, `url("${FILES[k]}")`);
  const edge = soft(root, o.edge === 'fade', { wide: true, x: .07, y: .1 });
  let shown = null, raf = 0, run = null, seen = false, dead = false, cells = [], at = 0, refused = '';

  const remembered = () => { try { const v = o.remember && localStorage.getItem(`meter-count:${o.remember}`); return v == null || v === '' || v === false ? undefined : +v; } catch { return undefined; } };
  const keep = units => { try { if (o.remember) localStorage.setItem(`meter-count:${o.remember}`, String(units)); } catch { /* private mode: nothing is kept */ } };

  /** Checks value and source together. Returns what to show, or null after saying why not. */
  function read(next) {
    const source = checkSource(next.source), decimals = Math.min(3, Math.max(0, next.decimals | 0));
    const to = toUnits(next.value, decimals);
    const reason = !source.ok ? source.reason : to == null ? 'the value is not a number from zero up that fits on ten drums.' : '';
    if (!reason) return { to, decimals, source };
    refused = reason;
    console.error(`meter-count: not shown, ${reason}`);
    element.dispatchEvent(new CustomEvent('meter-count:refused', { bubbles: true, detail: { reason } }));
    return null;
  }

  function paint(v) {
    at = v;
    const positions = drums(v, cells.length), r = cells[0].drum.clientHeight * .96;
    cells.forEach(({ spans }, i) => {
      const pos = positions[i], whole = Math.floor(pos), frac = pos - whole;
      spans.forEach((span, k) => {
        const offset = k - 1 - frac, a = offset * Math.PI / 5;
        span.textContent = (whole + k - 1 + 10) % 10;
        span.style.transform = `translateY(${(Math.sin(a) * r).toFixed(2)}px) scaleY(${Math.max(0, Math.cos(a)).toFixed(3)})`;
      });
    });
  }

  function frame(now) {
    raf = 0;
    if (dead || !run || !seen || document.hidden) return;
    run.start ??= now - run.done;
    run.done = now - run.start;
    const t = run.done / run.ms;
    paint(between(run.from, run.to, t));
    if (t < 1) { raf = requestAnimationFrame(frame); return; }
    run = null; finished();
  }
  function wake() {
    if (!run) return;
    run.start = null;
    if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function finished() {
    keep(shown.to);
    element.dispatchEvent(new CustomEvent('meter-count:rolled', { bubbles: true, detail: { value: shown.to / 10 ** shown.decimals } }));
  }
  function go(from, to) {
    run = null;
    if (from === to || calm.matches) { paint(to); finished(); return; }
    paint(from);
    run = { from, to, ms: rollMs(from, to), done: 0, start: null };
    wake();
  }

  function build(data, from) {
    shown = data; refused = ''; element.removeAttribute('data-refused');
    const { to, decimals, source } = data, n = drumCount(from, to, decimals, o.digits);
    const spoken = [`${format(to, decimals, o.locale)} ${o.unit}`.trim(), o.label, o.since].filter(Boolean).join(', ');
    root.setAttribute('aria-label', spoken);
    const row = el('div', 'mc-row'), meter = el('div', 'mc-meter'), face = el('div', 'mc-face');
    const window_ = el('div', 'mc-window');
    window_.setAttribute('aria-hidden', 'true');
    window_.style.setProperty('--w', `calc(var(--f) * ${Math.min(.122, .74 / n).toFixed(4)})`);
    cells = Array.from({ length: n }, (_, i) => {
      const drum = el('div', i >= n - decimals ? 'mc-drum mc-red' : 'mc-drum'), spans = [el('span'), el('span'), el('span'), el('span')];
      drum.append(...spans); window_.append(drum);
      return { drum, spans };
    });
    const label = el('p', 'mc-label', o.label);
    if (o.since) label.append(el('span', 'mc-since', o.since));
    const unit = el('p', 'mc-unit', o.unit);
    for (const node of [unit, label]) node.setAttribute('aria-hidden', 'true');
    face.append(unit, window_, label, img('mc-glint', FILES.glint));
    meter.append(img('mc-pipes', FILES.meter), face);

    const card = el('div', 'mc-card'), dl = el('dl'), dd = el('dd');
    if (source.url) dd.append(Object.assign(el('a', null, source.name), { href: source.url, rel: 'noopener' }));
    else dd.textContent = source.name;
    const when = el('dd'); when.append(Object.assign(el('time', null, formatDate(source.date, o.locale)), { dateTime: source.date }));
    dl.append(el('dt', null, o.sourceWord), dd, el('dt', null, o.readWord), when);
    card.append(img('mc-nail', FILES.nail), el('h3', null, o.cardTitle), dl);
    if (o.note) card.append(el('p', 'mc-note', o.note));

    const said = el('p', 'mc-said', spoken);
    row.append(meter, said, card);
    root.replaceChildren(row);
    if (!root.isConnected) element.append(style, root);
    fit(unit, label);
    edge.picture(root);
    const wall = colour(o.stage) ? o.stage : '#c49a55';
    root.style.setProperty('--mc-wall', wall);
  }
  /** Long words shrink until they stay on the dial. */
  function fit(unit, label) {
    for (const node of [unit, label]) {
      node.style.fontSize = '';
      const face = node.parentElement.clientHeight;
      let size = parseFloat(getComputedStyle(node).fontSize);
      for (let i = 0; i < 12 && size > 8 && (node.offsetHeight > face * .2 || node.scrollWidth > node.clientWidth + 1); i++) node.style.fontSize = `${size *= .92}px`;
    }
  }
  function refit() {
    if (!shown || !cells.length) return;
    fit(root.querySelector('.mc-unit'), root.querySelector('.mc-label'));
    paint(at);
  }

  const first = read(o);
  if (first) {
    const from = startUnits(first.to, toUnits(o.previous, first.decimals), remembered());
    build(first, from);
    if (from === first.to) paint(first.to);
    else { paint(from); run = { from, to: first.to, ms: rollMs(from, first.to), done: 0, start: null }; if (calm.matches) { run = null; paint(first.to); finished(); } }
  } else element.setAttribute('data-refused', refused);

  const io = new IntersectionObserver(([e]) => { seen = e.intersectionRatio >= .5 || e.intersectionRect.height >= innerHeight * .5; wake(); }, { threshold: [0, .25, .5, 1] });
  io.observe(element);
  const ro = new ResizeObserver(() => refit());
  ro.observe(element);
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(() => { if (!dead) refit(); });

  return {
    /** A new reading needs its own source and date. A refused one leaves the old reading in place. */
    update(next) {
      if (dead) return false;
      const merged = { ...o, ...next, source: 'value' in next ? next.source : next.source ?? o.source };
      const data = read(merged);
      if (!data) return false;
      const from = shown && shown.decimals === data.decimals ? Math.round(at) : data.to;
      o = merged; run = null;
      build(data, from);
      go(from, data.to);
      return true;
    },
    get refused() { return refused; },
    get value() { return shown ? shown.to / 10 ** shown.decimals : null; },
    destroy() {
      if (dead) return;
      dead = true; run = null; cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', wake);
      edge.off(); root.remove(); style.remove(); element.removeAttribute('data-refused');
    },
  };
}

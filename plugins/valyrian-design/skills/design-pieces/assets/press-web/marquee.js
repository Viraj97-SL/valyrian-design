/**
 * Everything a marquee needs that has nothing to do with what it is made of: the client's items as a
 * real list, copies to fill the loop, where each one is, resting and keyboard, the pause button, the
 * still layout for reduced motion (or no WebGL), and taking it all away again.
 * The same file in each marquee piece that uses it.
 */
import { drive, wrap } from './drive.js';

const tidy = items => (Array.isArray(items) ? items : []).map(i => (typeof i === 'string' ? { title: i } : { ...i })).filter(i => i && (i.title || i.image || i.logo));
const safe = url => { try { return ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(url, document.baseURI).protocol); } catch { return false; } };
export const el = (tag, className, parent, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text != null) n.textContent = text; parent?.append(n); return n; };

const BASE = name => `
.${name}{position:relative;overflow:hidden;display:block;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab;contain:layout paint;text-align:center}
.${name}:active{cursor:grabbing}
.${name} canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.${name} ul{position:absolute;inset:0;margin:0;padding:0;list-style:none}
.${name} li{position:absolute;left:0;top:0;transform-origin:0 0;margin:0;backface-visibility:visible}
.${name} li a{color:inherit;text-decoration:none;display:block;width:100%;height:100%}
.${name} li a:hover .mq-title{text-decoration:underline;text-underline-offset:.18em;text-decoration-thickness:1px}
.${name} li a:focus-visible,.${name}:focus-visible,.${name} button:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
.${name}:focus-visible{outline-offset:-4px}
.${name} .mq-pause{position:absolute;z-index:3;right:12px;bottom:12px;width:44px;height:44px;border:0;border-radius:50%;padding:0;cursor:pointer;display:grid;place-items:center}
.${name} .mq-pause svg{width:14px;height:14px;display:block;fill:currentColor}
.${name}.still{overflow:auto;cursor:auto;contain:none;height:auto!important;touch-action:auto;user-select:auto;-webkit-user-select:auto}
.${name}.still canvas,.${name}.still .mq-pause{display:none}
.${name}.still ul{position:static;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:28px 20px;padding:28px 16px}
.${name}.still li{position:relative;transform:none!important}
`;

export function marquee(element, { name, items, css = '', speed = 34, height = 460, label = 'Highlights', gap = 24, renderer, onSelect, auto = false }) {
  const before = { html: [...element.childNodes], cls: element.className, style: element.getAttribute('style') };
  element.replaceChildren(); element.classList.add(name);
  element.setAttribute('role', 'region'); element.setAttribute('aria-label', label); element.tabIndex = 0;
  const style = el('style', '', element, BASE(name) + css);
  if (!auto && !element.clientHeight) element.style.height = `${height}px`;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let list = tidy(items), cards = [], view = null, motion = null, canvas = null, button = null, ul = null, span = 1, lead = 0, W = 0, H = 0, run = 0, still = false, dead = false, generation = 0, lost = false;

  const emit = (type, detail) => element.dispatchEvent(new CustomEvent(`${name}:${type}`, { detail, bubbles: true }));

  function card(index, copy) {
    const item = list[index], li = el('li', 'mq-item');
    if (copy) li.setAttribute('aria-hidden', 'true');
    let body = li;
    if (item.href && safe(item.href)) { body = el('a', '', li); body.href = item.href; body.draggable = false; if (copy) body.tabIndex = -1; }
    const c = { index, item, li, body, copy, w: 100, x: 0, at: 0, state: {} };
    body.addEventListener('click', () => { onSelect?.({ index, item }); emit('select', { index, item }); });
    return c;
  }
  /** Where the offset must be for this card to sit in the middle, the nearest time round. */
  const home = (c, from) => { const h = c.at + c.w / 2 - run / 2; return h + Math.round((from - h) / span) * span; };
  const snap = (from, v) => cards.length ? cards.reduce((best, c) => { const h = home(c, from + v * .25); return Math.abs(h - from - v * .25) < Math.abs(best - from - v * .25) ? h : best; }, Infinity) : from;
  const place = offset => { for (const c of cards) c.x = wrap(c.at - offset, -lead, span); };

  function frame(offset, velocity, dt, time, paused) {
    place(offset);
    return view.draw(cards, { offset, velocity, dt, time, paused, W, H });
  }

  function build() {
    const mine = ++generation;
    motion?.destroy(); motion = null; view?.destroy(); view = null; canvas?.remove(); button?.remove(); ul?.remove();
    still = calm.matches || lost;
    W = element.clientWidth; element.classList.toggle('still', still);
    H = element.clientHeight || height;
    canvas = el('canvas', '', element); canvas.setAttribute('aria-hidden', 'true');
    ul = el('ul', '', element);
    view = renderer({ element, canvas, still, redraw: () => motion?.wake(), lose: () => { lost = true; build(); } });
    if (!view) { still = true; element.classList.add('still'); view = renderer({ element, canvas, still: true, redraw() {}, lose() {} }); }
    cards = list.map((_, i) => card(i, false));
    cards.forEach(c => ul.append(c.li));
    view.size(W, still || auto ? height : H);
    run = view.window?.() ?? W;                             // how much of the row can be in sight at once
    cards.forEach(c => view.measure(c));
    if (still || !cards.length) return;
    // copies until the row is comfortably longer than the window, so the join is never in sight
    const once = cards.reduce((n, c) => n + c.w + gap, 0), widest = Math.max(...cards.map(c => c.w)) + gap;
    const times = Math.max(1, Math.ceil((run + widest * 2) / once));
    for (let k = 1; k < times; k++) list.forEach((_, i) => { const c = card(i, true); ul.append(c.li); view.measure(c); cards.push(c); });
    let x = 0; for (const c of cards) { c.at = x; x += c.w + gap; }
    span = x; lead = widest;
    button = el('button', 'mq-pause', element); button.type = 'button';
    const icon = paused => { button.setAttribute('aria-label', paused ? 'Play movement' : 'Pause movement'); button.innerHTML = `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${paused ? 'M3 1.5v11l10-5.5z' : 'M2.5 1.5h3.2v11H2.5zm5.8 0h3.2v11H8.3z'}"/></svg>`; };
    icon(false);
    motion = drive(element, { speed, snap, frame: (...a) => (mine === generation ? frame(...a) : false), onPause: p => { icon(p); emit('pause', { paused: p }); } });
    motion.jump(home(cards[0], 0));
    button.addEventListener('click', () => motion.toggle());
  }

  const step = by => {
    if (!motion || !cards.length) return;
    const from = motion.offset, homes = cards.map(c => home(c, from)).sort((a, b) => a - b);
    const next = by > 0 ? homes.find(h => h > from + 2) ?? homes[0] + span : [...homes].reverse().find(h => h < from - 2) ?? homes.at(-1) - span;
    motion.goTo(next);
  };
  const onFocus = e => {
    const c = cards.find(c => c.li.contains(e.target) && !c.copy);
    element.scrollLeft = 0; if (c && motion && e.target.matches(':focus-visible')) motion.goTo(home(c, motion.offset));
  };
  const onKey = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || !motion) return;
    e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
  };
  const onScroll = () => { if (!still) { element.scrollLeft = 0; element.scrollTop = 0; } };
  element.addEventListener('focusin', onFocus); element.addEventListener('keydown', onKey); element.addEventListener('scroll', onScroll);
  build();

  let timer = 0, dpr = devicePixelRatio;
  const resized = new ResizeObserver(() => {
    if (element.clientWidth === W && (still || (auto || element.clientHeight === H)) && devicePixelRatio === dpr) return;
    clearTimeout(timer); timer = setTimeout(() => { dpr = devicePixelRatio; if (!dead) build(); }, 120);
  });
  resized.observe(element);
  calm.addEventListener('change', build);
  document.fonts?.ready.then(() => { if (!dead && generation === 1) build(); });

  return {
    pause: () => motion?.pause(), play: () => motion?.play(), toggle: () => motion?.toggle(),
    next: () => step(1), previous: () => step(-1),
    setItems(next) { list = tidy(next); build(); },
    destroy() {
      if (dead) return; dead = true; generation++;
      clearTimeout(timer); resized.disconnect(); calm.removeEventListener('change', build);
      element.removeEventListener('focusin', onFocus); element.removeEventListener('keydown', onKey); element.removeEventListener('scroll', onScroll);
      motion?.destroy(); view?.destroy(); style.remove();
      element.replaceChildren(...before.html); element.className = before.cls;
      if (before.style == null) element.removeAttribute('style'); else element.setAttribute('style', before.style);
      for (const a of ['role', 'aria-label', 'tabindex']) element.removeAttribute(a);
    },
  };
}

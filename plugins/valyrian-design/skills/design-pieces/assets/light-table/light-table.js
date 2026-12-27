/**
 * Light table: your pictures as transparencies on a lit glass, with a brass-screwed frame round it and a
 * loupe that magnifies from the large file.
 *
 *   const table = mount(element, { items: [{ src: 'fair.jpg', large: 'fair-2400.jpg', caption: 'Autumn fair' }] });
 *   element.addEventListener('light-table:open', e => e.detail);     // { index, item }
 *   table.open(0); table.moveLoupe(x, y); table.setItems([...]); table.destroy();
 *
 * The parts that matter: the glass is one baked picture cut in nine, so it stretches to any number of
 * transparencies. The lens holds its own copies of the pictures under it, placed by the same geometry,
 * enlarged, so what it shows is the large file and not stretched screen pixels.
 */
import { pictures, view, el, styles } from './gallery.js';
import { colour } from './stage-option.js';

const url = (f) => new URL(f, import.meta.url).href;
const GLASS = url('./lightbox.webp'), RING = url('./ring.webp');
const INSIDE = 0.77;   // the lens's share of the ring picture

const CSS = `
.lt{position:relative;box-sizing:border-box;padding:clamp(0px,1.5vw,20px);background:#1d1f21;font:14px/1.35 system-ui,sans-serif;color:#eceae4;text-align:left}
.lt *{box-sizing:border-box}
.lt-table{position:relative;margin:0 auto;max-width:1400px;border-style:solid;border-width:76px;border-image:url("${GLASS}") 76 fill / 76px stretch}
.lt-prints{position:relative;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:22px 18px;margin:0;padding:14px 4px 26px;list-style:none;min-height:240px}
.lt-prints li{display:block;min-width:0}
.lt-prints li.lt-break{flex-basis:100%;height:0;margin-top:-22px}
.lt-print{display:block;width:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:zoom-in;text-align:center;touch-action:manipulation}
.lt-film{display:block;padding:4px;background:#0c0b0a;box-shadow:0 1px 2px rgb(30 24 14/.35),0 3px 9px rgb(30 24 14/.16)}
.lt-film img{display:block;width:100%;height:auto;aspect-ratio:var(--aspect);object-fit:contain;background:#1b1916}
.lt-cap{display:inline-block;max-width:100%;margin-top:5px;padding:2px 9px 3px;background:#fbf9f3;color:#221e18;font-size:14px;line-height:1.3;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto;hyphenate-limit-chars:14 6 6;box-shadow:0 1px 2px rgb(30 24 14/.3)}
.lt-print:focus-visible{outline:3px solid #14100c;outline-offset:4px;box-shadow:0 0 0 10px #ffb347}
.lt-loupe{position:absolute;z-index:4;width:var(--d);height:var(--d);margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:grab;touch-action:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.lt-loupe:active{cursor:grabbing}
.lt-loupe[hidden]{display:none}
.lt-lens{position:absolute;left:${(1 - INSIDE) * 50}%;top:${(1 - INSIDE) * 50}%;width:${INSIDE * 100}%;height:${INSIDE * 100}%;overflow:hidden;border-radius:50%;background:#e9e5da;pointer-events:none}
.lt-lens img{position:absolute;max-width:none;background:#1b1916;outline:solid #0c0b0a}
.lt-lens::after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 14px 3px rgb(10 8 6/.38)}
.lt-ring{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;filter:drop-shadow(5px 11px 9px rgb(30 22 10/.4))}
.lt-loupe:focus-visible{outline:none}
.lt-loupe:focus-visible .lt-lens{outline:4px solid #ffb347;outline-offset:1px}
.lt-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 16px;margin:10px auto 0;padding:0 10px 10px}
.lt-bar p{margin:0;color:#cdc9c0}
.lt button.lt-btn{min-height:44px;padding:6px 16px;border:1px solid #8a857c;border-radius:4px;background:#2b2e31;color:#f4f1ea;font:inherit;cursor:pointer}
.lt button.lt-btn:hover{background:#3a3e42}
.lt button.lt-btn[aria-pressed=true]{background:#f4f1ea;color:#17181a;border-color:#f4f1ea}
.lt button.lt-btn[aria-pressed=true]:hover{background:#fff}
.lt button.lt-btn:focus-visible{outline:3px solid #ffb347;outline-offset:2px}
.lt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-width:620px){.lt{padding:0}.lt-table{border-width:30px;border-image-width:30px}.lt-prints{gap:18px 10px;padding:8px 0 20px}.lt-prints li.lt-break{margin-top:-18px}}
`;

/**
 * Rows of about one height that fill the width, any shapes, any number. Where two pictures can stand side
 * by side, no row is left with only one. Returns the rows, each a list of widths.
 */
export function justify(aspects, width, height, gap, least) {
  const n = aspects.length, pairs = width >= least * 2 + gap;
  const row = (from, to) => {
    let sum = 0;
    for (let i = from; i < to; i++) sum += aspects[i];
    const h = Math.min((width - gap * (to - from - 1)) / sum, height * 1.6);
    const widths = aspects.slice(from, to).map((a) => Math.floor(Math.min(width, Math.max(least, a * h))));
    // a very tall picture is held at the least width, and the wide ones beside it give up the room
    let excess = widths.reduce((t, w) => t + w, gap * (to - from - 1)) - width;
    const spare = widths.reduce((t, w) => t + w - Math.min(w, least), 0);
    if (excess > 0 && spare >= excess) {
      for (let i = 0; i < widths.length; i++) widths[i] = Math.floor(widths[i] - (excess * (widths[i] - Math.min(widths[i], least))) / spare);
      excess = 0;
    }
    const over = excess > 0;
    const lone = to - from === 1 && pairs && n > 1;
    return { widths, cost: (over ? 1e9 : 0) + (lone ? 1e7 : 0) + ((h - height) / height) ** 2 };
  };
  // the cheapest way to break the first `to` pictures into rows
  const best = [{ cost: 0, rows: [] }];
  for (let to = 1; to <= n; to++) {
    for (let from = Math.max(0, to - 12); from < to; from++) {
      const r = row(from, to), cost = best[from].cost + r.cost;
      if (!best[to] || cost < best[to].cost) best[to] = { cost, rows: [...best[from].rows, r.widths] };
    }
  }
  return best[n].rows;
}

const tilt = (i) => [-1.3, 0.8, -0.5, 1.4, -0.9, 0.4][i % 6];

/**
 * @param {HTMLElement} element  takes its height from the pictures
 * @param {object} [options] items, label, zoom (2.6), loupe (true), stage (a CSS colour round the table), onOpen
 */
export function mount(element, { items = [], label = 'Light table', zoom = 2.6, loupe = true, stage, onOpen } = {}) {
  const drop = styles('light-table', CSS);
  const root = el('div', 'lt', element);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', label);
  if (colour(stage)) root.style.backgroundColor = stage;
  const table = el('div', 'lt-table', root);
  const list_ = el('ul', 'lt-prints', table);
  const glass = el('button', 'lt-loupe', table); glass.type = 'button';
  glass.setAttribute('aria-label', 'Loupe. Arrow keys move it, Enter opens the picture under it.');
  const lens = el('span', 'lt-lens', glass);
  const ring = el('img', 'lt-ring', glass); ring.src = RING; ring.alt = ''; ring.draggable = false;
  const bar = el('div', 'lt-bar', root);
  const toggle = el('button', 'lt-btn', bar, 'Loupe'); toggle.type = 'button';
  const hint = el('p', '', bar, 'Drag the loupe, or pick a picture to see it whole.');
  const live = el('p', 'lt-sr', root); live.setAttribute('role', 'status');

  let list = pictures(items), prints = [], viewer = null, D = 200, at = null, under = -1, said = 0, width = 0;
  const lenses = new Map();

  /** Where each picture lies, in the table's own pixels, turned as it is turned. */
  function geometry(i) {
    const { li, img } = prints[i], a = tilt(i) * Math.PI / 180;
    const cx = li.offsetLeft + li.offsetWidth / 2, cy = li.offsetTop + li.offsetHeight / 2;
    const dx = img.offsetLeft + img.offsetWidth / 2 - li.offsetWidth / 2, dy = img.offsetTop + img.offsetHeight / 2 - li.offsetHeight / 2;
    return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a), w: img.offsetWidth, h: img.offsetHeight, a };
  }
  /** The picture under a point, topmost first. */
  function hit(x, y) {
    for (let i = prints.length - 1; i >= 0; i--) {
      const g = geometry(i), c = Math.cos(-g.a), s = Math.sin(-g.a), dx = x - g.x, dy = y - g.y;
      if (Math.abs(dx * c - dy * s) <= g.w / 2 && Math.abs(dx * s + dy * c) <= g.h / 2) return i;
    }
    return -1;
  }
  function look() {
    if (glass.hidden || !at) return;
    const size = D * INSIDE, seen = new Set();
    for (let i = 0; i < prints.length; i++) {
      const g = geometry(i), reach = (size / zoom + Math.hypot(g.w, g.h)) / 2 + 6;
      if (Math.hypot(g.x - at.x, g.y - at.y) > reach) continue;
      seen.add(i);
      let img = lenses.get(i);
      if (!img) {
        img = el('img', '', null); img.alt = ''; img.draggable = false; img.src = list[i].large;
        img.style.objectFit = 'contain';
        lenses.set(i, img);
      }
      if (img.parentElement !== lens) lens.appendChild(img);
      Object.assign(img.style, {
        width: `${g.w * zoom}px`, height: `${g.h * zoom}px`, outlineWidth: `${4 * zoom}px`,
        left: `${size / 2 + (g.x - at.x) * zoom - (g.w * zoom) / 2}px`, top: `${size / 2 + (g.y - at.y) * zoom - (g.h * zoom) / 2}px`,
        transform: `rotate(${g.a}rad)`,
      });
    }
    for (const [i, img] of lenses) if (!seen.has(i)) img.remove();
    under = hit(at.x, at.y);
  }
  function move(x, y, announce) {
    const w = table.clientWidth, h = table.clientHeight;
    // it may go a little onto the frame, never off the table
    const edge = parseFloat(getComputedStyle(table).borderLeftWidth) || 0;
    at = { x: Math.max(-edge / 2, Math.min(w + edge / 2, x)), y: Math.max(-edge / 2, Math.min(h + edge / 2, y)) };
    glass.style.left = `${at.x - D / 2}px`; glass.style.top = `${at.y - D / 2}px`;
    look();
    if (announce) {
      clearTimeout(said);
      said = setTimeout(() => { live.textContent = under < 0 ? 'Bare glass.' : `Over ${list[under].alt}, ${under + 1} of ${list.length}.`; }, 350);
    }
  }

  function open(i) {
    if (!list[i] || viewer) return;
    const detail = { index: i, item: list[i] };
    element.dispatchEvent(new CustomEvent('light-table:open', { detail, bubbles: true }));
    onOpen?.(detail);
    viewer = view({ items: list, index: i, label, from: (k) => prints[k]?.img, onClose: () => { viewer = null; } });
  }

  function layout() {
    const room = list_.clientWidth - 8;
    if (room <= 0) return;
    const small = room < 520, height = small ? 150 : list.length <= 3 ? 320 : list.length > 16 ? 170 : 230;
    const rows = justify(list.map((it) => it.aspect || 1.5), room, height, small ? 10 : 18, small ? Math.min(140, room) : 150);
    for (const b of list_.querySelectorAll('.lt-break')) b.remove();
    let i = 0;
    rows.forEach((widths, r) => {
      // a break of no height, so that the rows stay as they were reckoned
      if (r) { const b = el('li', 'lt-break'); b.setAttribute('aria-hidden', 'true'); list_.insertBefore(b, prints[i].li); }
      for (const w of widths) prints[i++].li.style.width = `${w}px`;
    });
    D = table.clientWidth < 520 ? 128 : Math.round(Math.max(150, Math.min(250, table.clientWidth * 0.22)));
    glass.style.setProperty('--d', `${D}px`);
    if (!at && prints.length) {
      const g = geometry(Math.min(1, prints.length - 1));
      // whole on the glass to begin with
      move(Math.min(g.x + g.w * 0.22, table.clientWidth - D / 2), Math.max(g.y + g.h * 0.22, D / 2));
    } else if (at) move(at.x, at.y);
  }

  function build() {
    list_.replaceChildren(); lens.replaceChildren(); lenses.clear(); prints = []; at = null;
    list.forEach((it, i) => {
      const li = el('li', '', list_), button = el('button', 'lt-print', li); button.type = 'button';
      li.style.rotate = `${tilt(i)}deg`;
      const film = el('span', 'lt-film', button), img = el('img', '', film);
      img.alt = it.alt; img.loading = 'lazy'; img.decoding = 'async';
      img.style.setProperty('--aspect', it.aspect || 1.5);
      img.addEventListener('load', () => {
        if (!it.aspect && img.naturalWidth) { it.aspect = img.naturalWidth / img.naturalHeight; img.style.setProperty('--aspect', it.aspect); layout(); }
      });
      img.src = it.src;
      if (it.caption) el('span', 'lt-cap', button, it.caption);
      button.addEventListener('click', () => open(i));
      prints.push({ li, img, button });
    });
    if (!list.length) el('li', '', list_, 'No pictures on the table yet.').style.color = '#221e18';
    glass.hidden = !loupe || !list.length;
    toggle.hidden = hint.hidden = !list.length;
    toggle.setAttribute('aria-pressed', String(loupe));
    layout();
  }

  let held = null;
  glass.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button > 0) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...at }, moved: false, touch: e.pointerType !== 'mouse' };
    glass.setPointerCapture(e.pointerId);
  });
  glass.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
    held.moved = true;
    const r = table.getBoundingClientRect(), edge = table.clientLeft;
    // a finger would hide the lens, so under a finger the loupe rides above it
    if (held.touch) move(e.clientX - r.left - edge, e.clientY - r.top - table.clientTop - D / 2 - 26);
    else move(held.from.x + e.clientX - held.x, held.from.y + e.clientY - held.y);
  });
  let dragged = false;
  const let_go = (e) => { if (held && e.pointerId === held.id) { dragged = held.moved; if (held.moved) move(at.x, at.y, true); held = null; } };
  glass.addEventListener('pointerup', let_go);
  glass.addEventListener('pointercancel', let_go);
  glass.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }
    if (under >= 0) open(under); else live.textContent = 'No picture under the loupe.';
  });
  glass.addEventListener('keydown', (e) => {
    const d = e.shiftKey ? 60 : 14;
    const step = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
    if (!step) return;
    e.preventDefault(); move(at.x + step[0], at.y + step[1], true);
    glass.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  // a click on bare glass brings the loupe there
  table.addEventListener('click', (e) => {
    if (e.target !== table && e.target !== list_ || glass.hidden) return;
    const r = table.getBoundingClientRect();
    move(e.clientX - r.left - table.clientLeft, e.clientY - r.top - table.clientTop, true);
  });
  toggle.addEventListener('click', () => {
    loupe = !loupe; glass.hidden = !loupe; toggle.setAttribute('aria-pressed', String(loupe));
    if (loupe && at) move(at.x, at.y);
  });

  const watch = new ResizeObserver(() => { if (table.clientWidth !== width) { width = table.clientWidth; layout(); } });
  build(); watch.observe(table);

  return {
    open, moveLoupe: (x, y) => move(x, y),
    setItems(next) { viewer?.destroy(); list = pictures(next); build(); },
    destroy() { clearTimeout(said); watch.disconnect(); viewer?.destroy(); root.remove(); drop(); },
  };
}

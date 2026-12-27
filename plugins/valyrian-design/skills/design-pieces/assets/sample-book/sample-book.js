/**
 * Sample book: your pictures printed on the leaves of a pinked cloth swatch book, screwed together.
 *
 *   const book = mount(element, { items: [{ src: 'fair.jpg', caption: 'Autumn fair' }] });
 *   element.addEventListener('sample-book:turn', e => e.detail);      // { index, items }
 *   book.next(); book.previous(); book.go(4); book.open(0); book.setItems([...]); book.destroy();
 *
 * The parts that matter: at rest a page is ordinary elements, the picture untouched. While a leaf turns,
 * both its faces are drawn once from the same layout and bent live, strip by strip, on a canvas above, so
 * the picture bends with the cloth. A wide box shows two pages, a narrow one shows one.
 */
import { pictures, view, el, still, styles } from './gallery.js';
import { colour, ink } from './stage-option.js';

const url = (f) => new URL(f, import.meta.url).href;
const PLASTER = url('./plaster.webp'), COVER = url('./cover.webp'), SCREW = url('./screw.webp'), FONT = url('./crimsonpro.woff2');
const SHADE = 'rgb(128 76 28)', LIGHT = 'rgb(255 250 232)';
const CLOTH = '#f1ecdf', INK = '#2b2620', SERIF = '"SB Crimson Pro", Georgia, serif';
const SWATCHES = ['#b9653f', '#5f7b86', '#c4973d', '#dcd2bc'];
const TEETH = 11, TOOTH = 3.2, STRIPS = 56;

const CSS = `
@font-face{font-family:"SB Crimson Pro";src:url("${FONT}") format("woff2");font-weight:200 900;font-display:swap}
.sb{position:relative;box-sizing:border-box;padding:28px 0 12px;background:#c3bbac url("${PLASTER}") center/cover;font:14px/1.4 system-ui,sans-serif;color:#26211b;overflow:hidden;text-align:left}
.sb *{box-sizing:border-box}
.sb-book{position:relative;margin:0 auto;touch-action:pan-y pinch-zoom}
.sb-cover{position:absolute;border-style:solid;border-color:transparent;border-image:url("${COVER}") 48 fill stretch}
.sb-under{position:absolute;filter:drop-shadow(0 1px 1px rgb(40 28 14/.3))}
.sb-under span{display:block;width:100%;height:100%}
.sb-page{position:absolute;top:0;filter:drop-shadow(0 1px 1px rgb(40 28 14/.35)) drop-shadow(2px 4px 5px rgb(40 28 14/.14))}
.sb-face{position:absolute;inset:0;background-color:${CLOTH};cursor:grab}
.sb-pic{position:absolute;display:block;margin:0;padding:0;border:0;background:#d9d2c2;cursor:zoom-in}
.sb-pic img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none}
.sb-pic:focus-visible{outline:3px solid #14100c;outline-offset:3px;box-shadow:0 0 0 9px #ffb347}
.sb-line,.sb-no{position:absolute;margin:0;white-space:pre;color:${INK};font-family:${SERIF}}
.sb-no{color:#6d6254}
.sb-spine{position:absolute;z-index:3;border:11px solid transparent;border-image:url("${COVER}") 48 fill stretch;filter:drop-shadow(2px 3px 4px rgb(30 20 8/.35));pointer-events:none}
.sb-spine img{position:absolute;left:50%;width:34px;height:34px;translate:-50% -50%}
.sb-turn{position:absolute;z-index:2;pointer-events:none}
.sb-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 14px;margin:30px auto 0;padding:0 8px}
.sb-bar p{margin:0;padding:8px 12px;background:${CLOTH};color:${INK};border-radius:3px;font-variant-numeric:tabular-nums;min-width:9.5em;text-align:center}
.sb button.sb-btn{min-width:96px;min-height:44px;padding:6px 16px;border:1px solid #22403c;border-radius:4px;background:#2b4a46;color:#f6f2e8;font:inherit;cursor:pointer;box-shadow:0 2px 5px rgb(30 20 8/.28)}
.sb button.sb-btn:hover{background:#375e59}
.sb button.sb-btn:disabled,.sb button.sb-btn:disabled:hover{background:#d8d2c4;border-color:#a39b8b;color:#5f584c;box-shadow:none;cursor:default}
.sb button.sb-btn:focus-visible{outline:3px solid #14100c;outline-offset:2px;box-shadow:0 0 0 7px #ffb347}
.sb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

/** The outline of a leaf cut with pinking shears on every edge but the bound one. */
function outline(w, h, side) {
  const pts = [], run = (from, to, at) => { const n = Math.max(2, Math.round((to - from) / TEETH) * 2); for (let i = 0; i <= n; i++) pts.push(at(from + ((to - from) * i) / n, i % 2 ? TOOTH : 0)); };
  run(0, w, (x, d) => [x, d]);
  run(0, h, (y, d) => [w - d, y]);
  run(0, w, (x, d) => [w - x, h - d]);
  pts.push([0, h], [0, 0]);
  return side === 'left' ? pts.map(([x, y]) => [w - x, y]) : pts;
}
const polygon = (pts) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

/** A very fine, even weave, made once. */
let weave = null;
function cloth() {
  if (weave) return weave;
  const c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), g = c.getContext('2d');
  let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 96; i += 3) {
    g.fillStyle = `rgb(120 100 70/${0.016 + r() * 0.012})`; g.fillRect(0, i, 96, 1); g.fillRect(i, 0, 1, 96);
    g.fillStyle = 'rgb(255 255 255/.1)'; g.fillRect(0, i + 1, 96, 1);
  }
  return (weave = c);
}

/** Words into at most `most` lines no wider than `width`; a word too long for a line is broken. */
export function wrap(text, width, measure, most = 2) {
  const lines = [];
  let line = '';
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= width) { line = next; continue; }
    if (line) lines.push(line);
    while (measure(word) > width && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && measure(`${word.slice(0, n)}-`) > width) n--;
      lines.push(`${word.slice(0, n)}-`); word = word.slice(n);
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length > most) { lines.length = most; let last = lines[most - 1]; while (last && measure(`${last}…`) > width) last = last.slice(0, -1); lines[most - 1] = `${last}…`; }
  return lines;
}

/**
 * @param {HTMLElement} element  takes its height from its width
 * @param {object} [options] items, label, start (index), stage (a CSS colour for the table), duration (ms), onTurn, onOpen
 */
export function mount(element, { items = [], label = 'Sample book', start = 0, stage, duration = 700, onTurn, onOpen } = {}) {
  const drop = styles('sample-book', CSS);
  const root = el('div', 'sb', element);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', label);
  const ground = colour(stage);
  if (ground) Object.assign(root.style, { backgroundImage: 'none', backgroundColor: stage });
  const book = el('div', 'sb-book', root);
  const cover = el('div', 'sb-cover', book);
  const unders = SWATCHES.map((c) => { const u = el('div', 'sb-under', book); el('span', '', u).style.background = c; return u; });
  const leftPage = el('div', 'sb-page', book), rightPage = el('div', 'sb-page', book);
  const canvas = el('canvas', 'sb-turn', book);
  canvas.setAttribute('aria-hidden', 'true');
  const spine = el('div', 'sb-spine', book);
  for (const top of ['18%', '82%']) { const s = el('img', '', spine); s.src = SCREW; s.alt = ''; s.style.top = top; }
  const bar = el('div', 'sb-bar', root);
  const button = (text, run) => { const b = el('button', 'sb-btn', bar, text); b.type = 'button'; b.addEventListener('click', run); return b; };
  const prevB = button('Previous', () => turn(-1));
  const count = el('p', '', bar);
  const nextB = button('Next', () => turn(1));
  const live = el('p', 'sb-sr', root); live.setAttribute('role', 'status');

  let list = pictures(items), at = 0, two = true, W = 0, H = 0, viewer = null, turning = null, raf = 0;
  const cache = new Map(), measureCanvas = document.createElement('canvas').getContext('2d');

  const picture = (i) => {
    let img = cache.get(i);
    if (!img) {
      img = new Image(); img.decoding = 'async'; cache.set(i, img);
      img.addEventListener('load', () => { if (!list[i] || img !== cache.get(i)) return; if (!list[i].aspect) { list[i].aspect = img.naturalWidth / img.naturalHeight; if (!turning) show(); } });
      img.src = list[i].src;
    }
    return img;
  };

  /** Where everything on page i goes. The elements and the turning canvas both follow this. */
  function plan(i, side) {
    if (!list[i]) return null;
    // the strip that binds the leaves hides this much of the page on its bound side
    const it = list[i], inner = !two ? 18 : 22, m = Math.round((W - inner) * 0.06);
    const size = Math.max(16, Math.min(22, Math.round(W * 0.046))), lh = Math.round(size * 1.35);
    measureCanvas.font = `${size}px ${SERIF}`;
    const x0 = side === 'left' ? m : m + inner, room = W - m * 2 - inner;   // about 88% of what shows
    const lines = wrap(it.caption, room - 30, (t) => measureCanvas.measureText(t).width);
    const foot = H - Math.round(m * 0.9) - lh * 2, aspect = it.aspect || 1.5, boxH = foot - m - 12;
    const w = Math.round(Math.min(room, boxH * aspect)), h = Math.round(w / aspect);
    return {
      i, it, size, lh,
      pic: { x: Math.round(x0 + (room - w) / 2), y: Math.round(m + (boxH - h) / 2), w, h },
      lines: lines.map((text, k) => ({ text, x: x0, y: foot + k * lh })),
      no: { text: String(i + 1), x: side === 'left' ? x0 + room - measureCanvas.measureText(String(i + 1)).width : x0 + room - measureCanvas.measureText(String(i + 1)).width, y: foot },
    };
  }

  function fill(node, i, side) {
    const held = node.contains(document.activeElement);
    node.replaceChildren();
    node.hidden = i < 0;
    if (i < 0) return;
    const face = el('div', 'sb-face', node);
    face.style.clipPath = polygon(outline(W, H, side));
    face.style.backgroundImage = `url(${cloth().toDataURL()})`;
    const p = plan(i, side);
    if (!p) return;
    const pic = el('button', 'sb-pic', face); pic.type = 'button';
    pic.setAttribute('aria-label', `${p.it.alt}, page ${i + 1} of ${list.length}. Opens the picture.`);
    Object.assign(pic.style, { left: `${p.pic.x}px`, top: `${p.pic.y}px`, width: `${p.pic.w}px`, height: `${p.pic.h}px` });
    const img = el('img', '', pic); img.src = p.it.src; img.alt = '';
    pic.addEventListener('click', () => { if (!swallowed) open(i); });
    for (const [cls, row] of [...p.lines.map((l) => ['sb-line', l]), ['sb-no', p.no]]) {
      const s = el('p', cls, face, row.text);
      Object.assign(s.style, { left: `${row.x}px`, top: `${row.y}px`, fontSize: `${p.size}px`, lineHeight: `${p.lh}px` });
    }
    if (held) pic.focus({ preventScroll: true });
  }

  /** One face of a leaf, drawn once for the turn. */
  function print(i, side, dpr) {
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(W * dpr), height: Math.round(H * dpr) }), g = c.getContext('2d');
    g.scale(dpr, dpr);
    const pts = outline(W, H, side);
    g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
    // a leaf with nothing on its back shows the warm undyed side of the cloth
    g.fillStyle = list[i] ? CLOTH : '#e7d1a6'; g.fillRect(0, 0, W, H);
    g.fillStyle = g.createPattern(cloth(), 'repeat'); g.fillRect(0, 0, W, H);
    const p = plan(i, side);
    if (p) {
      const img = picture(i), { x, y, w, h } = p.pic;
      g.fillStyle = '#d9d2c2'; g.fillRect(x, y, w, h);
      if (img.complete && img.naturalWidth) {
        const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / s, sh = h / s;
        g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
      }
      g.font = `${p.size}px ${SERIF}`; g.textBaseline = 'middle';
      g.fillStyle = INK; for (const l of p.lines) g.fillText(l.text, l.x, l.y + p.lh / 2);
      g.fillStyle = '#6d6254'; g.fillText(p.no.text, p.no.x, p.no.y + p.lh / 2);
    }
    return c;
  }

  /** The same face in shadow, to be laid over it as far as the cloth stands up from the light. */
  function tinted(face, colour_) {
    const c = Object.assign(document.createElement('canvas'), { width: face.width, height: face.height }), g = c.getContext('2d');
    g.drawImage(face, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = colour_; g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  const step = () => (two ? 2 : 1);
  const clampAt = (i) => { const k = Math.max(0, Math.min(list.length - 1, i | 0)); return two ? k - (k % 2) : k; };
  const can = (d) => (d > 0 ? at + step() < list.length : at - step() >= 0);

  function status() {
    const last = Math.min(list.length, at + step());
    count.textContent = !list.length ? 'No pictures yet' : last > at + 1 ? `Pages ${at + 1}–${last} of ${list.length}` : `Page ${at + 1} of ${list.length}`;
    prevB.disabled = !can(-1); nextB.disabled = !can(1);
  }
  function show() {
    fill(leftPage, two && list.length ? at : -1, 'left');
    fill(rightPage, two ? (at + 1 < list.length ? at + 1 : -1) : list.length ? at : -1, 'right');
    if (!list.length) fill(rightPage, 0, 'right');
    status();
    // the neighbouring pictures are fetched ahead, so that a leaf never turns blank
    for (let i = at - 2; i < at + 4; i++) if (list[i]) picture(i);
  }
  function announce() {
    const detail = { index: at, items: list.slice(at, at + step()) };
    live.textContent = `${count.textContent}. ${detail.items.map((it) => it.alt).join('. ')}`;
    element.dispatchEvent(new CustomEvent('sample-book:turn', { detail, bubbles: true }));
    onTurn?.(detail);
  }

  function layout() {
    const room = root.clientWidth;
    if (!room) return;
    two = room >= 700;
    // never taller than the window, so that a whole page is in view
    const tall = Math.max(380, Math.min(innerHeight - 130, 760));
    W = Math.round(Math.max(200, two ? Math.min((room - 90) / 2, tall / 1.22, 520) : Math.min(room - 46, 520)));
    H = two ? Math.round(Math.max(W * 1.18, 320)) : Math.round(Math.max(360, Math.min(innerHeight - 170, W * 1.7)));
    const width = two ? W * 2 : W, hinge = two ? W : 0;
    book.style.width = `${width}px`; book.style.height = `${H}px`;
    // head room for a leaf coming up towards you
    root.style.paddingTop = `${Math.round(H * 0.1) + 14}px`;
    if (!two) book.style.left = '8px'; else book.style.left = '';
    Object.assign(cover.style, { left: `${two ? -20 : -24}px`, top: '-14px', width: `${width + (two ? 40 : 36)}px`, height: `${H + 30}px`, borderWidth: '22px' });
    unders.forEach((u, k) => {
      const d = (unders.length - k) * 2.6;
      Object.assign(u.style, { left: `${hinge + d}px`, top: `${d * 0.7}px`, width: `${W}px`, height: `${H}px` });
      u.firstChild.style.clipPath = polygon(outline(W, H, 'right'));
    });
    for (const [page, x] of [[leftPage, 0], [rightPage, hinge]]) Object.assign(page.style, { left: `${x}px`, width: `${W}px`, height: `${H}px` });
    Object.assign(spine.style, { left: `${hinge - (two ? 22 : 16)}px`, top: '-8px', width: `${two ? 44 : 36}px`, height: `${H + 16}px` });
    at = clampAt(at);
    show();
  }

  /** The leaf at angle `t`: 0 lies on the right, pi on the left. */
  function bend(t) {
    const { g, front, back, dpr, pad, hinge } = turning;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the foot of the leaf stays on the foot line of the book; it rises towards you from there
    const far = W * 9, foot = pad + H, lift = Math.sin(t);
    const strips = [];
    let x = 0, z = 0;
    for (let k = 0; k < STRIPS; k++) {
      // the free edge trails behind the hand, so the leaf curls
      const u = (k + 0.5) / STRIPS, a = Math.max(0, Math.min(Math.PI, t - turning.dir * lift * (u - 0.42) * 2.1));
      const nx = x + Math.cos(a) * (W / STRIPS), nz = z + Math.sin(a) * (W / STRIPS);
      strips.push({ k, a, x0: x, x1: nx, z: (z + nz) / 2 });
      x = nx; z = nz;
    }
    // soft shadow on the pages below, under wherever the leaf now hangs
    const tip = strips[STRIPS - 1].x1, reach = tip + (tip >= 0 ? 1 : -1) * (30 + 40 * lift);
    const shade = g.createLinearGradient(hinge, 0, hinge + reach, 0);
    shade.addColorStop(0, `rgb(70 42 12/${0.28 * lift})`); shade.addColorStop(0.7, `rgb(70 42 12/${0.16 * lift})`); shade.addColorStop(1, 'rgb(70 42 12/0)');
    g.fillStyle = shade; g.fillRect(Math.min(hinge, hinge + reach), pad + 3, Math.abs(reach), H - 4);
    strips.sort((p, q) => p.z - q.z);
    for (const s of strips) {
      const scale = far / (far - s.z), over = Math.cos(s.a) < 0, face = over ? back : front;
      const from = hinge + s.x0 * scale, to = hinge + s.x1 * scale, left = Math.min(from, to), width = Math.abs(to - from) + 0.7;
      const sw = face.width / STRIPS, sx = (over ? STRIPS - 1 - s.k : s.k) * sw, h = H * scale;
      g.drawImage(face, sx, 0, sw, face.height, left, foot - h, width, h);
      // light runs along the curve: bright where it turns to the window, warm shade where it turns away
      const turn = Math.sin(s.a) * Math.cos(s.a - 1.05);
      g.globalAlpha = Math.min(0.5, Math.max(0, turn) * 0.5);
      g.drawImage(over ? turning.backLit : turning.frontLit, sx, 0, sw, face.height, left, foot - h, width, h);
      g.globalAlpha = Math.sin(s.a) * (1 - Math.max(0, turn)) * 0.3;
      g.drawImage(over ? turning.backDark : turning.frontDark, sx, 0, sw, face.height, left, foot - h, width, h);
      g.globalAlpha = 1;
    }
  }

  function begin(d) {
    if (turning || !can(d)) return false;
    const dpr = Math.min(2, devicePixelRatio || 1), pad = Math.round(H * 0.14), hinge = (two ? W : 0) + pad;
    const width = (two ? W * 2 : W) + pad * 2;
    Object.assign(canvas.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${width}px`, height: `${H + pad * 2}px`, display: 'block' });
    canvas.width = width * dpr; canvas.height = (H + pad * 2) * dpr;
    const to = at + d * step();
    // the leaf that turns: its front lies on the right, its back on the left
    const frontI = two ? (d > 0 ? at + 1 : at - 1) : d > 0 ? at : to;
    const backI = two ? (d > 0 ? to : at) : -1;
    const front = print(frontI, 'right', dpr), back = print(backI, 'left', dpr);
    turning = { d, dir: d, to, dpr, pad, hinge, g: canvas.getContext('2d'), front, back, frontDark: tinted(front, SHADE), backDark: tinted(back, SHADE), frontLit: tinted(front, LIGHT), backLit: tinted(back, LIGHT), t: d > 0 ? 0 : Math.PI };
    if (two) {
      if (d > 0) fill(rightPage, to + 1 < list.length ? to + 1 : -1, 'right');
      else fill(leftPage, to, 'left');
    } else if (d > 0) fill(rightPage, to, 'right');
    bend(turning.t);
    return true;
  }
  /** Carries the leaf on to `end` (0 or pi). */
  function settle(end) {
    cancelAnimationFrame(raf);
    const from = turning.t, t0 = performance.now(), time = Math.max(160, (duration * Math.abs(end - from)) / Math.PI);
    const frame = (now) => {
      if (!turning) return;
      const p = Math.min(1, (now - t0) / time), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      turning.t = from + (end - from) * e;
      bend(turning.t);
      if (p < 1) raf = requestAnimationFrame(frame); else finish(end);
    };
    raf = requestAnimationFrame(frame);
  }
  function finish(end) {
    const done = turning.d > 0 ? end > 1 : end < 1;
    if (done) at = turning.to;
    stopTurn(); show();
    if (done) announce();
  }
  function stopTurn() { cancelAnimationFrame(raf); turning = null; canvas.style.display = 'none'; }

  function turn(d) {
    if (turning || !can(d)) return;
    if (still()) { at += d * step(); show(); announce(); return; }
    if (begin(d)) settle(d > 0 ? Math.PI : 0);
  }
  function go(i, quiet) {
    if (!list.length) return;
    stopTurn(); const next = clampAt(i);
    if (next !== at) { at = next; show(); if (!quiet) announce(); }
  }
  function open(i) {
    if (!list[i] || viewer) return;
    const detail = { index: i, item: list[i] };
    element.dispatchEvent(new CustomEvent('sample-book:open', { detail, bubbles: true }));
    onOpen?.(detail);
    viewer = view({
      items: list, index: i, label, onClose: () => { viewer = null; },
      // the book follows along underneath, so the picture goes back to its own page
      onChange: (k) => go(k),
      from: (k) => [...book.querySelectorAll('.sb-pic')].find((b) => b.getAttribute('aria-label').endsWith(`page ${k + 1} of ${list.length}. Opens the picture.`))?.firstChild,
    });
  }

  let held = null, swallowed = false;
  book.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button > 0) return;
    swallowed = false;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, last: e.clientX, v: 0 };
  });
  book.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (!held.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      swallowed = true;
      if (still() || !begin(dx < 0 ? 1 : -1)) { if (still()) turn(dx < 0 ? 1 : -1); held = null; return; }
      held.on = true; book.setPointerCapture(e.pointerId);
    }
    held.v = e.clientX - held.last; held.last = e.clientX;
    const p = Math.max(0, Math.min(1, (-dx * turning.d) / (W * 1.3)));
    turning.t = turning.d > 0 ? p * Math.PI : (1 - p) * Math.PI;
    bend(turning.t);
  });
  const release = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const was = held; held = null;
    if (!was.on || !turning) return;
    const p = turning.d > 0 ? turning.t / Math.PI : 1 - turning.t / Math.PI;
    const go_ = e.type !== 'pointercancel' && (p > 0.4 || -was.v * turning.d > 6);
    settle((turning.d > 0) === go_ ? Math.PI : 0);
  };
  book.addEventListener('pointerup', release);
  book.addEventListener('pointercancel', release);
  book.addEventListener('dragstart', (e) => e.preventDefault());
  root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (d) { e.preventDefault(); turn(d); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(list.length - 1); }
  });

  let width = 0, tallness = innerHeight;
  const relayout = () => { stopTurn(); layout(); };
  const watch = new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; relayout(); } });
  const resized = () => { if (Math.abs(innerHeight - tallness) > 120) { tallness = innerHeight; relayout(); } };
  addEventListener('resize', resized);
  at = Math.max(0, start | 0);
  width = root.clientWidth; layout(); watch.observe(root);
  let gone = false;
  document.fonts?.load(`18px "SB Crimson Pro"`).then(() => { if (!gone && !turning) layout(); }).catch(() => {});

  return {
    next: () => turn(1), previous: () => turn(-1), go, open,
    get index() { return at; },
    setItems(next) { viewer?.destroy(); stopTurn(); list = pictures(next); cache.clear(); at = 0; layout(); },
    destroy() { gone = true; stopTurn(); watch.disconnect(); removeEventListener('resize', resized); viewer?.destroy(); root.remove(); drop(); },
  };
}

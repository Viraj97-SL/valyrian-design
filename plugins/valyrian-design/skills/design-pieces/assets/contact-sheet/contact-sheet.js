/**
 * Contact sheet: your pictures as film strips on a printed sheet, marked with grease pencils.
 * A ring means favourite, a cross means out; marking the same way again clears it.
 *
 *   const sheet = mount(element, { items: [{ src: 'fair.jpg', caption: 'Autumn fair' }] });
 *   element.addEventListener('contact-sheet:mark', e => e.detail);   // { index, mark, ringed, crossed }
 *   sheet.setMark(0, 'ring'); sheet.marks(); sheet.export(); sheet.open(0); sheet.setItems([...]); sheet.destroy();
 *
 * The parts that matter: every frame is the picture itself, whole, never filtered. The marks are drawn on a
 * canvas over it, as a waxy stroke with the paper's grain knocked out of it.
 */
import { pictures, view, el, still, styles } from './gallery.js';
import { colour, ink } from './stage-option.js';

const url = (f) => new URL(f, import.meta.url).href;
const BENCH = url('./bench.webp'), RED = url('./pencil-red.webp'), WHITE = url('./pencil-white.webp');
const WAX = { ring: '#e0362a', cross: '#f4efe2' };
const NAME = { ring: 'Ringed', cross: 'Crossed' };
const HOLES = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='11' height='7'%3E%3Crect x='2.5' width='6' height='7' rx='1.6' fill='%23d8d3c8'/%3E%3C/svg%3E")`;

/** A tile of paper tooth, made once. */
let tooth = '';
function paper() {
  if (tooth) return tooth;
  const c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), g = c.getContext('2d'), r = rand(41);
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < .5 ? 'rgb(110 92 66/.07)' : 'rgb(255 255 255/.55)'; g.fillRect(r() * 160, r() * 160, r() * 1.6 + .5, r() * 1.2 + .5); }
  return (tooth = c.toDataURL());
}

/** The most frames to a strip that leave the fewest blanks at the end. */
export function perStrip(width, count) {
  const most = width < 560 ? 3 : width < 860 ? 4 : width < 1080 ? 5 : 6;
  if (count <= 3) return 3;
  let best = 3;
  for (let c = 3; c <= Math.min(most, count); c++) if ((c - (count % c)) % c <= (best - (count % best)) % best) best = c;
  return best;
}

const CSS = `
.cs{position:relative;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:clamp(10px,2vw,28px) clamp(6px,1.6vw,24px);background:#8f8c86 url("${BENCH}") center/cover;font:14px/1.35 system-ui,sans-serif;color:#2a251f;text-align:left}
.cs *{box-sizing:border-box}
.cs-sheet{width:100%;margin:0 auto;padding:clamp(10px,2.4vw,30px) clamp(6px,2vw,28px);background-color:#eeeae1;box-shadow:0 1px 1px rgb(40 24 8/.5),0 3px 7px rgb(40 24 8/.28),18px 26px 44px -12px rgb(40 24 8/.42);border-radius:1px}
.cs-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px;margin:0 0 10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
.cs-head p{margin:0;overflow-wrap:anywhere}
.cs-strips{list-style:none;margin:0;padding:0}
.cs-strip{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));margin:0 0 14px}
.cs-cell{position:relative;min-width:0;display:flex;flex-direction:column}
.cs-film{position:relative;background:linear-gradient(176deg,#1d1a18,#0c0b0a 55%,#161412);padding:13px 3px 0;box-shadow:0 1px 1px rgb(30 20 10/.5),1px 3px 5px rgb(30 20 10/.22)}
.cs-cell:first-child .cs-film{border-radius:2px 0 0 2px}
.cs-film::before{content:"";position:absolute;left:0;right:0;top:3px;height:7px;background:${HOLES} repeat-x}
.cs-frame{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:3/2;padding:0;border:0;background:#1c1917;cursor:pointer;touch-action:manipulation}
.cs-frame img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;pointer-events:none}
.cs-frame:focus-visible{outline:3px solid #ffb347;outline-offset:1px;position:relative;z-index:2}
.cs-mark{position:absolute;pointer-events:none;z-index:3}
.cs-num{display:flex;justify-content:space-between;gap:4px;padding:2px 3px 12px;color:#e2bd66;font:11px/1.2 ui-monospace,Menlo,Consolas,monospace;position:relative}
.cs-num::after{content:"";position:absolute;left:0;right:0;bottom:3px;height:7px;background:${HOLES} repeat-x}
.cs-num span:last-child{color:#f1ece0}
.cs-cap{margin:0;padding:5px 4px 0;font-size:14px;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto;hyphenate-limit-chars:14 6 6}
.cs-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:10px 18px;max-width:1100px;margin:16px auto 0}
.cs-tools{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;border:0;margin:0;padding:0}
.cs button.cs-btn{min-width:64px;min-height:44px;padding:6px 14px;border:1px solid #6b5a41;border-radius:3px;background:#efece4;color:#231d16;font:inherit;cursor:pointer;box-shadow:0 2px 6px rgb(40 24 8/.28)}
.cs button.cs-btn:hover{background:#fff}
.cs button.cs-btn[aria-pressed=true]{background:#231d16;color:#f6f2e9;border-color:#231d16}
.cs button.cs-btn[aria-pressed=true]:hover{background:#3a3027}
.cs button.cs-btn:disabled,.cs button.cs-btn:disabled:hover{background:#ddd7cb;color:#6a645a;box-shadow:none;cursor:default}
.cs button.cs-btn:focus-visible{outline:3px solid #14100c;outline-offset:2px;box-shadow:0 0 0 7px #ffb347}
.cs .cs-tools button.cs-btn{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;width:250px;max-width:100%;padding:0 4px 4px;border:0;background:none;box-shadow:none}
.cs .cs-tools button.cs-btn[data-tool=look]{width:96px}
.cs-tools img{display:block;width:100%;height:auto;transition:translate .2s cubic-bezier(.3,1.6,.5,1),filter .2s}
.cs-tools span.cs-tag{padding:4px 14px;background:#eeeae1;color:#231d16;border:1px solid #6b5a41;border-radius:2px;box-shadow:0 2px 6px rgb(40 24 8/.28)}
.cs-tools button:hover span.cs-tag{background:#fff}
.cs-tools button[aria-pressed=true] span.cs-tag{background:#231d16;color:#f6f2e9;border-color:#231d16}
.cs-tools button[aria-pressed=true] img{translate:0 -7px;filter:drop-shadow(2px 9px 4px rgb(40 24 8/.35))}
.cs-look{display:block;width:30px;height:30px;margin:0 0 2px;border-radius:50%;border:4px solid #17181a;background:radial-gradient(circle at 32% 28%,rgb(255 255 255/.85),rgb(255 255 255/.12) 34%,rgb(120 150 170/.22));box-shadow:4px 6px 7px rgb(40 24 8/.4),0 0 0 1px #8d9297 inset}
.cs .cs-tools button.cs-btn:focus-visible{outline:3px solid #14100c;outline-offset:2px;box-shadow:0 0 0 7px #ffb347}
.cs-list{display:block;width:min(100%,520px);margin:10px auto 0;min-height:120px;font:13px/1.4 ui-monospace,Menlo,monospace}
.cs-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.cs-empty{margin:0;padding:40px 10px;text-align:center}
@media (max-width:620px){.cs .cs-tools button.cs-btn{width:calc(50% - 30px)}.cs .cs-tools button.cs-btn[data-tool=look]{width:44px}.cs-tools{flex-wrap:nowrap;width:100%;min-width:0;gap:6px}.cs .cs-tools button.cs-btn{min-width:0;padding:0 0 4px}.cs-tools img{max-width:100%}.cs-tools span.cs-tag{padding:4px 6px;white-space:nowrap}.cs .cs-tools button.cs-btn[data-tool=look]{min-width:56px;flex:none}}
@media (prefers-reduced-motion:reduce){.cs-tools img{transition:none}}
@media (hover:none),(pointer:coarse),(max-width:620px){.cs-key{display:none}}
`;

/** Points along a mark, in a box w by h. `seed` makes every hand a little different. */
function strokes(kind, w, h, seed) {
  const r = rand(seed), j = (a) => (r() - .5) * a;
  if (kind === 'ring') {
    const tilt = j(.12), from = -2.4 + j(.6), pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = from + (i / 80) * 6.95, grow = 1 + (i / 80) * .05;
      const x = Math.cos(t) * w * .47 * grow, y = Math.sin(t) * h * .45 * grow + Math.sin(t * 3) * h * .012;
      pts.push([w / 2 + x * Math.cos(tilt) - y * Math.sin(tilt), h / 2 + x * Math.sin(tilt) + y * Math.cos(tilt)]);
    }
    return [pts];
  }
  return [[1, -1], [-1, 1]].map(([from]) => {
    const x0 = w / 2 - from * w * .36 + j(w * .05), x1 = w / 2 + from * w * .36 + j(w * .05);
    return Array.from({ length: 31 }, (_, i) => [x0 + (x1 - x0) * (i / 30), h * (.14 + .72 * (i / 30)) + Math.sin(i / 3 + from) * h * .015]);
  });
}
const rand = (seed) => { let s = (seed * 2654435761) % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** Draws the first `p` (0 to 1) of a mark. */
function draw(canvas, kind, p, seed) {
  const g = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), w = canvas.offsetWidth, h = canvas.offsetHeight;
  if (!w) return;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  g.scale(dpr, dpr);
  const lines = strokes(kind, w, h, seed), width = Math.max(3, w * (kind === 'ring' ? .032 : .026)), total = lines.reduce((n, l) => n + l.length - 1, 0);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = WAX[kind];
  g.shadowColor = 'rgb(0 0 0/.55)'; g.shadowBlur = 2 * dpr; g.shadowOffsetY = dpr;
  let left = p * total;
  const r = rand(seed + 5);
  for (const line of lines) {
    for (let i = 1; i < line.length && left > 0; i++, left--) {
      g.lineWidth = width * (.82 + r() * .36);
      g.beginPath(); g.moveTo(...line[i - 1]); g.lineTo(...line[i]); g.stroke();
    }
  }
  g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out';
  const grain = rand(seed + 9);
  for (let i = 0, n = (w * h) / 14; i < n; i++) g.fillRect(grain() * w, grain() * h, 1.3, 1);
}

/**
 * @param {HTMLElement} element  takes its height from the number of pictures
 * @param {object} [options]
 *   items, title, marks ({ index: 'ring' | 'cross' }), tool ('ring' | 'cross' | 'look'), stage (a CSS colour for the bench),
 *   onMark, onExport, onOpen
 */
export function mount(element, { items = [], title = 'Contact sheet', marks = {}, tool = 'ring', stage, onMark, onExport, onOpen } = {}) {
  const drop = styles('contact-sheet', CSS);
  const root = el('div', 'cs', element);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', title);
  const ground = colour(stage);
  if (ground) Object.assign(root.style, { backgroundImage: 'none', backgroundColor: stage, color: ink(ground) });
  let list = pictures(items), marked = new Map(), cols = 0, current = 0, viewer = null, frames = [], raf = 0, dead = false;
  const drawing = new Map();
  for (const [i, m] of Object.entries(marks)) if (NAME[m] && list[i]) marked.set(+i, m);

  const sheet = el('div', 'cs-sheet', root);
  // light from the window on the paper only, never on the pictures
  sheet.style.backgroundImage = `linear-gradient(128deg, rgb(255 255 255/.55), rgb(255 255 255/0) 45%, rgb(70 55 35/.09)), url("${paper()}")`;
  sheet.style.color = '#2a251f';
  const head = el('div', 'cs-head', sheet);
  el('p', '', head, title);
  const counts = el('p', '', head);
  const strips = el('ul', 'cs-strips', sheet);
  const bar = el('div', 'cs-bar', root);
  const tools = el('fieldset', 'cs-tools', bar);
  el('legend', 'cs-sr', tools, 'Grease pencil');
  const button = (parent, text, run) => { const b = el('button', 'cs-btn', parent, text); b.type = 'button'; b.addEventListener('click', run); return b; };
  const toolButtons = [['ring', 'Ring', 'R', RED], ['cross', 'Cross', 'X', WHITE], ['look', 'Look', 'O']].map(([id, text, key, pic]) => {
    const b = button(tools, null, () => choose(id));
    if (pic) { const i = el('img', '', b); i.src = pic; i.alt = ''; } else el('span', 'cs-look', b);
    el('span', 'cs-key', el('span', 'cs-tag', b, text), ` (${key})`); b.dataset.tool = id;
    return b;
  });
  const copy = button(bar, 'Copy list', async () => {
    const out = exported(); onExport?.(out);
    try { await navigator.clipboard.writeText(out.text); say('List copied.'); }
    catch { showList(out.text); say('Copying is blocked here. The list is selected below.'); }
  });
  const save = button(bar, 'Download list', () => {
    const out = exported(); onExport?.(out);
    const a = el('a', '', root); a.href = URL.createObjectURL(new Blob([out.text], { type: 'text/plain' })); a.download = 'picked-pictures.txt'; a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const live = el('p', 'cs-sr', root); live.setAttribute('role', 'status');
  const say = (text) => { live.textContent = text; };
  let box = null;
  function showList(text) {
    box ??= el('textarea', 'cs-list', root); box.readOnly = true; box.value = text; box.setAttribute('aria-label', 'Picked pictures'); box.select();
  }

  function choose(id) {
    tool = id;
    for (const b of toolButtons) b.setAttribute('aria-pressed', String(b.dataset.tool === id));
    frames.forEach(label);
  }
  const which = (kind) => [...marked].filter(([, m]) => m === kind).map(([i]) => i).sort((a, b) => a - b);
  function exported() {
    const row = (i) => ({ index: i, caption: list[i].caption, src: list[i].src });
    const out = { ringed: which('ring').map(row), crossed: which('cross').map(row) };
    out.text = [['Ringed', out.ringed], ['Crossed', out.crossed]].map(([head, rows]) => [`${head} (${rows.length})`, ...rows.map((r) => `  ${r.index + 1}. ${r.caption || r.src}  ${r.src}`)].join('\n')).join('\n\n');
    return out;
  }
  function tally() {
    const a = which('ring').length, b = which('cross').length;
    counts.textContent = `${list.length} ${list.length === 1 ? 'frame' : 'frames'} · ${a} ringed · ${b} crossed`;
    copy.disabled = save.disabled = !a && !b;
    if (box) box.value = exported().text;
  }
  function label(frame, i) {
    const m = marked.get(i), act = tool === 'look' ? 'Opens the picture.' : `${tool === 'ring' ? 'Rings' : 'Crosses'} it, or clears.`;
    frame.setAttribute('aria-label', `Frame ${i + 1} of ${list.length}: ${list[i].alt}. ${m ? NAME[m] : 'Not marked'}. ${act}`);
    frame.tabIndex = i === current ? 0 : -1;
  }

  function animate() {
    raf = 0;
    const now = performance.now();
    for (const [i, start] of drawing) {
      const p = Math.min(1, (now - start) / 420);
      paint(i, p);
      if (p === 1) drawing.delete(i);
    }
    if (drawing.size && !dead) raf = requestAnimationFrame(animate);
  }
  function paint(i, p = 1) {
    const frame = frames[i];
    if (!frame) return;
    let canvas = frame.parentElement.querySelector('.cs-mark');
    const m = marked.get(i);
    if (!m) { canvas?.remove(); return; }
    canvas ??= el('canvas', 'cs-mark', frame.parentElement);
    canvas.setAttribute('aria-hidden', 'true');
    // the pencil runs a little over the edges of the frame
    const over = frame.offsetWidth * .03;
    Object.assign(canvas.style, { left: `${frame.offsetLeft - over}px`, top: `${frame.offsetTop - over}px`, width: `${frame.offsetWidth + over * 2}px`, height: `${frame.offsetHeight + over * 2}px` });
    draw(canvas, m, p, i + 1);
  }
  function setMark(i, m, quiet) {
    if (!list[i]) return;
    if (NAME[m]) marked.set(i, m); else marked.delete(i);
    drawing.delete(i);
    if (marked.has(i) && !still() && !quiet) { drawing.set(i, performance.now()); paint(i, 0); if (!raf) raf = requestAnimationFrame(animate); }
    else paint(i);
    if (frames[i]) label(frames[i], i);
    tally();
    if (quiet) return;
    const ringed = which('ring'), crossed = which('cross');
    say(`${m ? NAME[m] : 'Cleared'}: ${list[i].alt}. ${ringed.length} ringed, ${crossed.length} crossed.`);
    const detail = { index: i, mark: m || null, ringed, crossed };
    element.dispatchEvent(new CustomEvent('contact-sheet:mark', { detail, bubbles: true }));
    onMark?.(detail);
  }
  const toggle = (i, kind) => setMark(i, marked.get(i) === kind ? null : kind);
  function open(i) {
    if (!list[i] || viewer) return;
    onOpen?.({ index: i, item: list[i] });
    viewer = view({
      items: list, index: i, label: title,
      from: (k) => frames[k]?.firstElementChild,
      actions: (k) => ['ring', 'cross'].map((kind) => ({ label: kind === 'ring' ? 'Ring' : 'Cross', pressed: marked.get(k) === kind, run: () => toggle(k, kind) })),
      onChange: (k) => { current = k; frames.forEach(label); },
      onClose: () => { viewer = null; },
    });
  }
  function focus(i) {
    current = (i + list.length) % list.length;
    frames.forEach(label);
    frames[current].focus();
  }

  function build() {
    const held = frames.indexOf(document.activeElement);
    strips.replaceChildren(); frames = [];
    sheet.style.maxWidth = `${Math.min(1600, cols * 440 + 56)}px`;
    strips.style.setProperty('--cols', cols);
    if (!list.length) el('li', 'cs-empty', strips, 'No pictures on this sheet yet.');
    let strip = null;
    list.forEach((it, i) => {
      if (i % cols === 0) strip = el('li', 'cs-strip', strips);
      const cell = el('div', 'cs-cell', strip), film = el('div', 'cs-film', cell);
      const frame = el('button', 'cs-frame', film); frame.type = 'button';
      const img = el('img', '', frame);
      img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.src = it.src;
      frame.addEventListener('click', () => (tool === 'look' ? open(i) : toggle(i, tool)));
      frame.addEventListener('focus', () => { current = i; frames.forEach(label); });
      const num = el('div', 'cs-num', film);
      el('span', '', num, `${i + 1}A`); el('span', '', num, `▸${i + 1}`).setAttribute('aria-hidden', 'true');
      if (it.caption) el('p', 'cs-cap', cell, it.caption);
      frames.push(frame);
    });
    current = Math.min(current, Math.max(0, list.length - 1));
    frames.forEach(label);
    for (const i of marked.keys()) paint(i);
    if (held >= 0) frames[held]?.focus();
    tally();
  }

  function onKey(e) {
    const i = frames.indexOf(e.target), key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (i < 0) return;
    const move = { arrowleft: -1, arrowright: 1, arrowup: -cols, arrowdown: cols }[key];
    if (move) { e.preventDefault(); if (i + move >= 0 && i + move < list.length) focus(i + move); }
    else if (key === 'home' || key === 'end') { e.preventDefault(); focus(key === 'home' ? 0 : list.length - 1); }
    else if (key === 'r') toggle(i, 'ring');
    else if (key === 'x') toggle(i, 'cross');
    else if (key === 'delete' || key === 'backspace') { e.preventDefault(); setMark(i, null); }
    else if (key === 'o') open(i);
  }
  root.addEventListener('keydown', onKey);

  const watch = new ResizeObserver(() => {
    const want = perStrip(root.clientWidth, list.length);
    if (want !== cols) { cols = want; build(); } else for (const i of marked.keys()) if (!drawing.has(i)) paint(i);
  });
  cols = 3; choose(tool); build(); watch.observe(root);

  return {
    marks: () => Object.fromEntries(marked),
    setMark: (i, m) => setMark(i, m),
    export: exported,
    open,
    setItems(next) { viewer?.destroy(); list = pictures(next); marked = new Map(); drawing.clear(); current = 0; cols = perStrip(root.clientWidth, list.length); build(); },
    destroy() {
      dead = true; cancelAnimationFrame(raf); watch.disconnect(); viewer?.destroy(); root.remove(); drop();
    },
  };
}

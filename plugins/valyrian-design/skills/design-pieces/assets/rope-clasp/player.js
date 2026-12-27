// A rendered still with a strip of rendered frames over part of it, and live HTML words placed on it.
// The same file in rope-clasp, carabiner and dough-button. Geometry is in the render's own 1200 by 900 pixels.
import { fade } from './stage-option.js';
const W = 1200, H = 900;
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

/** CSS matrix that lays a w by h box on the four corners q (top left, clockwise). */
export function matrix(w, h, q) {
  const A = [], from = [[0, 0], [w, 0], [w, h], [0, h]];
  from.forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j]; }
  }
  const [a, b, c, d, e, f, g, h_] = A.map((row, i) => row[8] / row[i]);
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${h_},0,0,1,0,${c},${f},0,1)`;
}
/** Sets the largest size up to `max` at which the words fit their box, wrapping only when they must. */
export function fit(node, max, min = max * .55) {
  node.style.whiteSpace = 'nowrap';
  const box = node.parentElement, over = () => node.scrollWidth > box.clientWidth * .92 || node.scrollHeight > box.clientHeight * .98;
  let size = max; node.style.fontSize = `${size}px`;
  while (size > min && over()) node.style.fontSize = `${--size}px`;
  if (over()) { node.style.whiteSpace = 'normal'; while (size > 9 && over()) node.style.fontSize = `${--size}px`; }
}

/**
 * stage(element, spec): the picture, scaled to fit the element, with:
 *   root (give it your controls), words (a box laid on spec.quad), hit (the object's own area),
 *   show(frame) draws frame 0..n-1, blending neighbours; play(step) runs one loop until step(ms) returns false.
 */
export function stage(element, { base, atlas, frames, cols, border, quad, hit, ground, label, stage: page, edge = 'fade', blend = true }) {
  const make = (tag, css) => { const n = document.createElement(tag); n.style.cssText = css; return n; };
  const before = element.getAttribute('style');
  Object.assign(element.style, { display: 'grid', placeItems: 'center', overflow: 'hidden', background: page || ground, containerType: 'size' });
  const root = make('div', 'position:relative;width:min(100cqw,133.333cqh);aspect-ratio:4/3;');
  const canvas = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;');
  canvas.setAttribute('aria-hidden', 'true');
  const words = make('div', `position:absolute;left:0;top:0;transform-origin:0 0;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.12;pointer-events:none;width:${label[0]}px;height:${label[1]}px;`);
  const area = make('div', 'position:absolute;cursor:pointer;touch-action:pan-y;');
  const xs = hit.map((p) => p[0]), ys = hit.map((p) => p[1]);
  Object.assign(area.style, { left: `${Math.min(...xs) / W * 100}%`, top: `${Math.min(...ys) / H * 100}%`, width: `${(Math.max(...xs) - Math.min(...xs)) / W * 100}%`, height: `${(Math.max(...ys) - Math.min(...ys)) / H * 100}%` });
  root.append(canvas, area, words); element.append(root);
  if (edge === 'fade') fade(canvas, { wide: true, x: .08, y: .06 });
  const g = canvas.getContext('2d');
  let pictures = null, frame = 0, raf = 0, step = null, last = 0, seen = true, dead = false, scale = 1;

  function paint() {
    if (!pictures) return;
    const [b, a] = pictures, [x0, y0, x1, y1] = border, fw = a.width / cols, fh = a.height / Math.ceil(frames / cols), k = canvas.width / W;
    g.globalAlpha = 1; g.drawImage(b, 0, 0, canvas.width, canvas.height); // the frames fade at their edges into this
    const at = Math.max(0, Math.min(frames - 1, frame)), f = blend ? at : Math.round(at), i = Math.floor(f), t = f - i;   // blending suits soft movement, not a hard edge
    const cell = (n) => g.drawImage(a, (n % cols) * fw, Math.floor(n / cols) * fh, fw, fh, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
    cell(i); if (t > .02 && i + 1 < frames) { g.globalAlpha = t; cell(i + 1); g.globalAlpha = 1; }
  }
  function size() {
    const w = root.clientWidth; if (!w) return;
    scale = w / W;
    canvas.width = Math.round(Math.min(W, w * Math.min(2, devicePixelRatio || 1))); canvas.height = Math.round(canvas.width * .75);
    words.style.transform = matrix(label[0], label[1], quad.map(([x, y]) => [x * scale, y * scale]));
    paint(); api.onsize?.();
  }
  function tick(now) {
    raf = 0; const dt = Math.min(50, last ? now - last : 16); last = now;
    if (step?.(dt) === false) { step = null; last = 0; }
    paint(); if (step && !raf && seen && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && step && !dead && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  const hidden = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0; } });
  ro.observe(root); io.observe(root); document.addEventListener('visibilitychange', hidden);

  const api = {
    root, words, area, canvas, onsize: null,
    get frame() { return frame; },
    show(f) { frame = f; paint(); },
    set(f) { frame = f; },
    play(fn) { step = fn; wake(); },
    ready: Promise.all([load(base), load(atlas)]).then((p) => { if (!dead) { pictures = p; size(); } }, () => { canvas.style.background = `url("${base}") center/cover`; }),
    destroy() {
      dead = true; step = null; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', hidden); root.remove();
      if (before == null) element.removeAttribute('style'); else element.setAttribute('style', before);
    },
  };
  return api;
}

/** The button the words sit in, and a polite status line. */
export function control(at, id) {
  const sheet = document.createElement('style');
  sheet.textContent = `.${id}-btn{pointer-events:auto;cursor:pointer;width:100%;height:100%;border:0;background:none;padding:0 2%;font:inherit;color:inherit;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden}
.${id}-btn:focus-visible{outline:4px solid var(--focus,#1c5bd9);outline-offset:4px}.${id}-btn[aria-busy=true]{cursor:progress}.${id}-btn>span{display:block;max-width:100%;overflow-wrap:anywhere}
.${id}-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;
  const button = document.createElement('button'), text = document.createElement('span'), say = document.createElement('span');
  button.type = 'button'; button.className = `${id}-btn`; say.className = `${id}-say`; say.setAttribute('role', 'status');
  button.append(text); at.words.append(button); at.root.append(sheet, say);
  return { button, text, say(words) { say.textContent = ''; setTimeout(() => { say.textContent = words; }, 30); } };
}

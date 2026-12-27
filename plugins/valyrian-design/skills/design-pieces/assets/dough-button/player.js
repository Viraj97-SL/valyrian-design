// Rendered pictures of one scene, things that move on top of them, and live HTML words laid on a surface.
// Geometry is in the main render's 1200 by 900 pixels.
// The same file in all four story buttons.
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
 * stage(element, spec): the picture fills the element. The 1200 by 900 render sits whole in the middle and its
 * ground carries on round it from a second, wider render of the same scene, so there is no edge to see.
 *   words: a box laid on spec.quad; area: the object's own hit area; show(frame) draws frames 0..n-1;
 *   play(step) runs one loop until step(ms) returns false; spec.draw(g, pictures) paints more on top.
 */
export function stage(element, { base, wide, atlas, extra = [], frames, cols, border, quad, hit, ground, label, draw, core = [0, 0, W, H] }) {
  const make = (tag, css) => { const n = document.createElement(tag); n.style.cssText = css; return n; };
  const before = element.getAttribute('style');
  Object.assign(element.style, { overflow: 'hidden', background: ground });
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';
  const root = make('div', 'position:absolute;inset:0;overflow:hidden;');
  const canvas = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;');
  canvas.setAttribute('aria-hidden', 'true');
  const words = make('div', `position:absolute;left:0;top:0;transform-origin:0 0;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.12;pointer-events:none;width:${label[0]}px;height:${label[1]}px;`);
  const area = make('div', 'position:absolute;cursor:pointer;touch-action:pan-y;');
  root.append(canvas, area, words); element.append(root);
  const g = canvas.getContext('2d');
  let pictures = null, frame = 0, raf = 0, step = null, last = 0, seen = true, dead = false, s = 1, ox = 0, oy = 0;
  const place = (q) => q.map(([x, y]) => [x * s + ox, y * s + oy]);

  function paint() {
    if (!pictures) return;
    const [b, far, a, ...more] = pictures, k = canvas.width / root.clientWidth;
    g.setTransform(k * s, 0, 0, k * s, k * ox, k * oy);
    g.globalAlpha = 1; g.drawImage(far, -700, -850, 2600, 2600); g.drawImage(b, 0, 0, W, H);
    if (a) {
      const [x0, y0, x1, y1] = border, fw = a.width / cols, fh = a.height / Math.ceil(frames / cols);
      const f = Math.max(0, Math.min(frames - 1, frame)), i = Math.floor(f), t = f - i;   // neighbours blend: soft movement
      const cell = (n) => g.drawImage(a, (n % cols) * fw, Math.floor(n / cols) * fh, fw, fh, x0, y0, x1 - x0, y1 - y0);
      cell(i); if (t > .02 && i + 1 < frames) { g.globalAlpha = t; cell(i + 1); g.globalAlpha = 1; }
    }
    draw?.(g, more);
  }
  function size() {
    const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
    // a tall screen fits the object and its words (core); any other fits the whole 1200 by 900
    const [x0, y0, x1, y1] = w < h ? core : [0, 0, W, H];
    s = Math.max(Math.min(w / (x1 - x0), h / (y1 - y0)), w / 2600, h / 2600); ox = w / 2 - (x0 + x1) / 2 * s; oy = h / 2 - (y0 + y1) / 2 * s;
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.5e6 / (w * h)));
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    words.style.transform = matrix(label[0], label[1], place(quad));
    const xs = place(hit).map((p) => p[0]), ys = place(hit).map((p) => p[1]);
    Object.assign(area.style, { left: `${Math.max(0, Math.min(...xs))}px`, top: `${Math.max(0, Math.min(...ys))}px`, width: `${Math.min(w, Math.max(...xs)) - Math.max(0, Math.min(...xs))}px`, height: `${Math.min(h, Math.max(...ys)) - Math.max(0, Math.min(...ys))}px` });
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
    root, words, area, canvas, onsize: null, place,
    get frame() { return frame; },
    show(f) { frame = f; paint(); },
    set(f) { frame = f; },
    paint,
    play(fn) { step = fn; wake(); },
    ready: Promise.all([base, wide, atlas, ...extra].map((u) => (u ? load(u) : null))).then((p) => { if (!dead) { pictures = p; size(); } }, () => { canvas.style.background = `url("${base}") center/contain no-repeat`; }),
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

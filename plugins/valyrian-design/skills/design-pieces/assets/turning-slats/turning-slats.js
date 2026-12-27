/**
 * Turning slats: before and after on a row of wooden prisms. Drag the brass handle and they turn in a wave.
 *
 *   const slats = mount(element, { before: 'room-before.jpg', after: 'room-after.jpg', caption: 'The north room' });
 *   mount(element, { items: [{ before: 'a.jpg', after: 'b.jpg', caption: 'One' }, ...] });   // several pairs
 *   element.addEventListener('turning-slats:change', e => e.detail);   // { position, index }, 0 before, 1 after
 *   slats.set(0.5); slats.show(1); slats.next(); slats.open(); slats.setItems([...]); slats.destroy();
 *
 * The parts that matter: each slat is a real prism in CSS 3D with a slice of each picture on two faces.
 * The face towards you lies exactly on the screen, so at rest both pictures are true, flat rectangles with
 * nothing over them. Shade, brass edges and cast shadow exist only while a slat is turning.
 */
import { pictures, view, el, still, styles } from './gallery.js';
import { colour } from './stage-option.js';

const url = (f) => new URL(f, import.meta.url).href;
const LIME = url('./lime.webp'), FRAME = url('./frame.webp'), KNOB = url('./knob.webp');

const CSS = `
.ts{position:relative;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:clamp(10px,2.5vw,28px) clamp(6px,2vw,24px);background:#cfc6b6 url("${LIME}") center/cover;font:14px/1.4 system-ui,sans-serif;color:#2b2118;text-align:left}
.ts *{box-sizing:border-box}
.ts-frame{position:relative;border:solid transparent;border-width:var(--b);border-image:url("${FRAME}") 86 stretch}
.ts-view{position:relative;overflow:hidden;background:#1a110b;perspective:1800px;cursor:ew-resize;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}
.ts-slat{position:absolute;top:0;bottom:0;transform-style:preserve-3d}
.ts-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;background-repeat:no-repeat;background-color:#8b6a46}
.ts-face i{position:absolute;inset:0}
.ts-face b{position:absolute;top:0;bottom:0;width:2px;background:linear-gradient(90deg,#fbe6b4,#b98a3c);opacity:var(--lit,0)}
.ts-face b:first-of-type{left:0}
.ts-face b:last-of-type{right:0}
.ts-wood{background:linear-gradient(90deg,#6c4526,#a87a4b 30%,#8a5f37 62%,#6b4324)}
.ts-cast{position:absolute;top:0;bottom:0;background:linear-gradient(90deg,rgb(15 8 3/.75),rgb(15 8 3/0));pointer-events:none;opacity:0}
.ts-pins{position:absolute;left:0;right:0;height:5px;background-image:radial-gradient(circle at 50% 50%,#f3d596 0 1.6px,#8a6426 2.4px,transparent 3px);pointer-events:none;z-index:2}
.ts-view:focus-visible{outline:3px solid #14100c;outline-offset:3px}
.ts-control{display:flex;align-items:center;gap:10px;width:100%;margin-top:16px}
.ts-range{flex:1;min-width:0;height:44px;margin:0;background:none;appearance:none;-webkit-appearance:none;cursor:pointer;touch-action:pan-y}
.ts-range::-webkit-slider-runnable-track{height:7px;border-radius:4px;background:#2a1d12;box-shadow:0 1px 0 rgb(255 255 255/.6),0 4px 5px rgb(40 24 8/.25)}
.ts-range::-moz-range-track{height:7px;border-radius:4px;background:#2a1d12;box-shadow:0 1px 0 rgb(255 255 255/.6),0 4px 5px rgb(40 24 8/.25)}
.ts-range::-webkit-slider-thumb{-webkit-appearance:none;width:44px;height:44px;margin-top:-19px;border:0;border-radius:50%;background:url("${KNOB}") center/contain no-repeat}
.ts-range::-moz-range-thumb{width:44px;height:44px;border:0;border-radius:50%;background:url("${KNOB}") center/contain no-repeat}
.ts-range:focus-visible{outline:3px solid #14100c;outline-offset:2px;border-radius:24px}
.ts button.ts-btn{min-width:72px;min-height:44px;padding:6px 14px;border:1px solid #5d3d22;border-radius:4px;background:#f3ede0;color:#2b2118;font:inherit;cursor:pointer;box-shadow:0 2px 5px rgb(40 24 8/.25)}
.ts button.ts-btn:hover{background:#fff}
.ts button.ts-btn[aria-pressed=true]{background:#3b2616;color:#fbf5e8;border-color:#3b2616}
.ts button.ts-btn[aria-pressed=true]:hover{background:#523823}
.ts button.ts-btn:focus-visible{outline:3px solid #14100c;outline-offset:2px;box-shadow:0 0 0 7px #ffb347}
.ts-foot{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 12px;margin-top:10px;max-width:100%}
.ts-foot p{margin:0;padding:8px 14px;background:#f3ede0;border-radius:3px;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto;text-align:center;max-width:100%}
.ts-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
`;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** How far slat `i` of `n` has turned (0 to 1) when the handle is at `p`: a wave that runs from the left. */
export function turnOf(p, i, n) {
  const length = Math.max(3, n * 0.5), t = clamp((p * (n + length) - i) / length);
  return 0.35 * t + 0.65 * t * t * (3 - 2 * t);
}

/**
 * @param {HTMLElement} element  takes its height from the pictures
 * @param {object} [options]
 *   before, after, caption, beforeLabel, afterLabel; or items: [{ before, after, caption, width, height }]
 *   position (0 to 1), aspect (width over height of the window), stage (a CSS colour for the wall), onChange
 */
export function mount(element, { items, before, after, caption, beforeLabel = 'Before', afterLabel = 'After', position = 0, aspect, stage, label = 'Before and after', onChange } = {}) {
  const drop = styles('turning-slats', CSS);
  const root = el('div', 'ts', element);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', label);
  if (colour(stage)) Object.assign(root.style, { backgroundImage: 'none', backgroundColor: stage });
  const frame = el('div', 'ts-frame', root), window_ = el('div', 'ts-view', frame);
  window_.tabIndex = -1; window_.setAttribute('role', 'img');
  const control = el('div', 'ts-control', root);
  const button = (parent, text, run) => { const b = el('button', 'ts-btn', parent, text); b.type = 'button'; b.addEventListener('click', run); return b; };
  const toBefore = button(control, beforeLabel, () => show(0));
  const range = el('input', 'ts-range', control);
  Object.assign(range, { type: 'range', min: 0, max: 100, step: 0.5 });
  range.setAttribute('aria-label', `${beforeLabel} to ${afterLabel}`);
  const toAfter = button(control, afterLabel, () => show(1));
  const foot = el('div', 'ts-foot', root);
  const prevB = button(foot, 'Previous', () => pair(at - 1));
  prevB.setAttribute('aria-label', 'Previous pair');
  const words = el('p', '', foot);
  const nextB = button(foot, 'Next', () => pair(at + 1));
  nextB.setAttribute('aria-label', 'Next pair');
  button(foot, 'Open', () => open()).setAttribute('aria-label', 'Open both pictures whole');
  const live = el('p', 'ts-sr', root); live.setAttribute('role', 'status');

  const pairs = (list) => (list ?? [{ before, after, caption }]).filter((x) => x?.before && x?.after);
  let list = pairs(items), at = 0, p = clamp(position), raf = 0, slats = [], W = 0, H = 0, viewer = null, gone = false, token = 0;
  let pics = [null, null];

  function paint() {
    const n = slats.length;
    slats.forEach(({ prism, faces, cast }, i) => {
      const t = turnOf(p, i, n), turn = -120 * t, lit = Math.sin(Math.PI * t), r = W / n / (2 * Math.sqrt(3));
      // a turning slat stands a little narrower, so that shadow shows in the gap beside it
      prism.style.transform = lit < 0.001 ? (t > 0.5 ? `translateZ(${-r}px) rotateY(-120deg)` : `translateZ(${-r}px)`) : `translateZ(${-r}px) scaleX(${1 - 0.09 * lit}) rotateY(${turn}deg)`;
      prism.style.setProperty('--lit', Math.min(1, lit * 1.8).toFixed(3));
      faces.forEach((face, k) => {
        const a = ((k * 120 + turn) * Math.PI) / 180;
        // light from the front left; a face flat to you is left exactly as it is
        const lambert = Math.max(0, -0.66 * Math.sin(a) + 0.75 * Math.cos(a)) / 0.75;
        face.shade.style.background = lit < 0.001 ? 'none' : lambert < 1 ? `rgb(16 8 2/${((1 - lambert) * 0.55).toFixed(3)})` : `rgb(255 236 200/${((lambert - 1) * 0.5).toFixed(3)})`;
      });
      if (cast) cast.style.opacity = (lit * 0.8).toFixed(3);
    });
    const pct = Math.round(p * 100);
    range.value = p * 100;
    range.setAttribute('aria-valuetext', pct === 0 ? beforeLabel : pct === 100 ? afterLabel : `${pct}% ${afterLabel}`);
    toBefore.setAttribute('aria-pressed', String(p === 0)); toAfter.setAttribute('aria-pressed', String(p === 1));
  }
  function set(value, quiet) {
    p = clamp(value);
    paint();
    if (quiet) return;
    const detail = { position: p, index: at };
    element.dispatchEvent(new CustomEvent('turning-slats:change', { detail, bubbles: true }));
    onChange?.(detail);
  }
  function show(end) {
    cancelAnimationFrame(raf);
    const to = clamp(end), from = p;
    const said = () => { live.textContent = to === 0 ? beforeLabel : to === 1 ? afterLabel : ''; };
    if (still() || to === from) { set(to); said(); return; }
    const t0 = performance.now(), time = 500 + 900 * Math.abs(to - from);
    const frame_ = (now) => {
      const k = Math.min(1, (now - t0) / time), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      set(k === 1 ? to : from + (to - from) * e);
      if (k < 1 && !gone) raf = requestAnimationFrame(frame_); else said();
    };
    raf = requestAnimationFrame(frame_);
  }

  /** Each picture covers the window by the same rule, whatever its own size. */
  function fit(img) {
    const nw = img?.naturalWidth || 4, nh = img?.naturalHeight || 3, s = Math.max(W / nw, H / nh);
    return { w: nw * s, h: nh * s, x: (W - nw * s) / 2, y: (H - nh * s) / 2 };
  }
  function build() {
    window_.replaceChildren(); slats = [];
    const it = list[at], n = Math.max(9, Math.min(22, Math.round(W / 46))), sw = W / n, r = sw / (2 * Math.sqrt(3));
    if (!it) return;
    const sides = [[it.before, fit(pics[0])], [it.after, fit(pics[1])]];
    for (let i = 0; i < n; i++) {
      const prism = el('div', 'ts-slat', window_);
      // whole pixels with a hair of overlap, so no seam shows at rest
      const left = Math.floor(i * sw), width = Math.ceil((i + 1) * sw) - left;
      Object.assign(prism.style, { left: `${left}px`, width: `${width}px` });
      const faces = [0, 1, 2].map((k) => {
        const face = el('div', `ts-face${k === 2 ? ' ts-wood' : ''}`, prism);
        face.style.transform = `rotateY(${k * 120}deg) translateZ(${r}px)`;
        if (k < 2) {
          const [src, f] = sides[k];
          Object.assign(face.style, { backgroundImage: `url("${src}")`, backgroundSize: `${f.w}px ${f.h}px`, backgroundPosition: `${f.x - left}px ${f.y}px` });
        }
        face.shade = el('i', '', face); el('b', '', face); el('b', '', face);
        return face;
      });
      slats.push({ prism, faces });
    }
    slats.forEach((s, i) => {
      if (i === n - 1) return;
      s.cast = el('div', 'ts-cast', window_);
      Object.assign(s.cast.style, { left: `${Math.floor((i + 1) * sw)}px`, width: `${sw * 0.7}px` });
    });
    for (const edge of ['top', 'bottom']) { const pins = el('div', 'ts-pins', window_); pins.style[edge] = '0'; pins.style.backgroundSize = `${sw}px 5px`; }
    paint();
  }

  function layout() {
    const room = root.clientWidth;
    if (!room || !list.length) { if (!list.length) { frame.hidden = control.hidden = true; words.textContent = 'No pictures yet'; prevB.hidden = nextB.hidden = true; } return; }
    frame.hidden = control.hidden = false;
    const border = room < 600 ? 20 : 40, pad = room < 600 ? 12 : 48;
    const natural = pics[0]?.naturalWidth ? pics[0].naturalWidth / pics[0].naturalHeight : list[at].width / list[at].height || 4 / 3;
    const shape = clamp(aspect || natural, 0.6, 2.2), tall = Math.max(300, innerHeight - 270);
    W = Math.floor(Math.min(room - pad - border * 2, 1100, tall * shape)); H = Math.round(W / shape);
    frame.style.setProperty('--b', `${border}px`);
    Object.assign(window_.style, { width: `${W}px`, height: `${H}px` });
    control.style.maxWidth = `${W + border * 2}px`;
    build();
  }
  function describe() {
    const it = list[at];
    words.textContent = `${it.caption ?? ''}${list.length > 1 ? `${it.caption ? ' · ' : ''}${at + 1} of ${list.length}` : ''}`;
    words.hidden = !words.textContent;
    prevB.hidden = nextB.hidden = list.length < 2;
    window_.setAttribute('aria-label', `${beforeLabel} and ${afterLabel}${it.caption ? `: ${it.caption}` : ''}`);
  }
  function load() {
    const it = list[at], mine = ++token;
    if (!it) { layout(); return; }
    describe();
    pics = [it.before, it.after].map((src) => {
      const img = new Image();
      img.onload = () => { if (mine === token && !gone) layout(); };
      img.src = src;
      return img;
    });
    layout();
  }
  function pair(i) {
    if (!list.length) return;
    cancelAnimationFrame(raf); at = (i + list.length) % list.length; p = 0; load();
    live.textContent = words.textContent;
  }
  function open() {
    const it = list[at];
    if (!it || viewer) return;
    const two = pictures([it.before, it.after].map((src, k) => ({ src, caption: `${[beforeLabel, afterLabel][k]}${it.caption ? `: ${it.caption}` : ''}` })));
    viewer = view({ items: two, index: p > 0.5 ? 1 : 0, label, from: () => window_, onClose: () => { viewer = null; } });
  }

  range.addEventListener('input', () => { cancelAnimationFrame(raf); set(range.value / 100); });
  range.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05, PageDown: -0.2, PageUp: 0.2 }[e.key];
    if (step == null) return;
    e.preventDefault(); cancelAnimationFrame(raf); set(Math.round((p + step) * 100) / 100);
  });
  // on the picture: a drag turns the slats with the finger, a click goes to the side that was pressed
  let held = null;
  window_.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button <= 0) held = { id: e.pointerId, x: e.clientX, y: e.clientY, from: p, moved: false }; });
  window_.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (!held.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      held.moved = true; cancelAnimationFrame(raf); window_.setPointerCapture(e.pointerId);
    }
    set(held.from + dx / (W * 0.85));
  });
  window_.addEventListener('pointerup', (e) => {
    if (!held || e.pointerId !== held.id) return;
    const r = window_.getBoundingClientRect();
    if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 8) show(e.clientX - r.left < r.width / 2 ? 0 : 1);
    held = null;
  });
  window_.addEventListener('pointercancel', () => { held = null; });

  let width = 0;
  const watch = new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; layout(); } });
  width = root.clientWidth; load(); watch.observe(root);

  return {
    set: (v) => { cancelAnimationFrame(raf); set(v); }, show, open,
    next: () => pair(at + 1), previous: () => pair(at - 1),
    get position() { return p; },
    setItems(next) { viewer?.destroy(); list = pairs(next); at = 0; p = 0; load(); },
    destroy() { gone = true; cancelAnimationFrame(raf); watch.disconnect(); viewer?.destroy(); root.remove(); drop(); },
  };
}

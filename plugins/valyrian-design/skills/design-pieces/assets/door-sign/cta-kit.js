/**
 * The small part every call-to-action piece shares, the same file in each of them: elements, the five states
 * (idle, busy, done, error, closed), running the client's callback, and one animation loop that rests.
 */
export const asset = (file, base) => new URL(file, base).href;

/** el('button', { class: 'x', type: 'button', onclick }, 'Text') */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter(c => c !== undefined && c !== null && c !== false));
  return node;
}

/** Options over defaults. `undefined` never overrides, and `labels` are merged word by word. */
export function settings(defaults, options = {}) {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(options)) if (v !== undefined) out[k] = k === 'labels' ? { ...defaults.labels, ...v } : v;
  return out;
}

/** One stylesheet per piece per document, and its fonts. */
export function dress(id, css, fonts = []) {
  if (!document.getElementById(`${id}-style`)) {
    const faces = fonts.map(([family, url, weight = '100 900']) => `@font-face{font-family:'${family}';src:url('${url}') format('woff2');font-weight:${weight};font-display:swap}`).join('');
    document.head.append(el('style', { id: `${id}-style` }, faces + BASE + css));
  }
}

const BASE = `
.cta{position:relative;display:block;width:100%;overflow:hidden;container-type:inline-size;font:400 18px/1.55 'DM Sans',system-ui,sans-serif;text-align:left;background-size:cover;background-position:center}
.cta *,.cta *::before,.cta *::after{box-sizing:border-box}
.cta>div{width:100%;min-width:0}
.cta h2,.cta p,.cta ul{margin:0;padding:0}
.cta h2,.cta p,.cta li,.cta label,.cta button,.cta a{overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.cta img{display:block;max-width:none;user-select:none;-webkit-user-drag:none}
.cta button,.cta input,.cta textarea{font:inherit;color:inherit}
.cta button{cursor:pointer}
.cta [aria-disabled='true']{cursor:default}
.cta [hidden]{display:none!important}
.cta :focus-visible{outline:3px solid var(--focus,#1d4ed8);outline-offset:3px}
.cta .cta-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.cta .cta-status:empty{display:none}
.cta .cta-small{font-size:15px;line-height:1.5}
.cta .cta-enamel,.cta .cta-plate{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:64px;max-width:100%;padding:6px 18px;border-style:solid;border-width:22px 30px;background:none;font-weight:600;line-height:1.25;text-align:center;text-decoration:none;transition:transform .12s,filter .12s}
.cta .cta-enamel,.cta .cta-plate{border-width:18px 26px;padding:0 4px;min-height:62px}
.cta .cta-enamel:hover,.cta .cta-plate:hover{filter:brightness(1.07)}
.cta .cta-enamel:active,.cta .cta-plate:active{transform:translateY(2px)}
.cta [aria-disabled='true']:is(.cta-enamel,.cta-plate){filter:saturate(.8) brightness(1.08)}
@media (prefers-reduced-motion:reduce){.cta *{transition:none!important;animation:none!important}}
`;

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The five states. The message is shown and announced, and `root` carries data-state for styling.
 * `emit` sends a CustomEvent named `<id>:<name>` from `root`.
 */
export function machine(id, root, status, onChange = () => {}) {
  let state = 'idle';
  const emit = (name, detail) => root.dispatchEvent(new CustomEvent(`${id}:${name}`, { detail, bubbles: true }));
  const set = (next, message = '') => {
    state = next;
    root.dataset.state = next;
    status.textContent = message;
    onChange(next);
    emit('state', { state: next, message });
  };
  root.dataset.state = state;
  status.setAttribute('role', 'status');
  status.classList.add('cta-status');
  /**
   * Runs the client's callback. Nothing is ever claimed to have been sent unless the callback resolved:
   * no callback, a rejection or `false` all end in the error state with the person's words untouched.
   */
  async function run(callback, argument, labels) {
    if (state === 'busy' || state === 'closed') return { ok: false, skipped: true };
    if (typeof callback !== 'function') { set('error', labels.unconnected); return { ok: false }; }
    set('busy', labels.busy);
    try {
      const value = await callback(argument);
      if (value === false) throw new Error();
      return { ok: true, value };
    } catch (error) {
      set('error', (error && error.message) || labels.error);
      return { ok: false, error };
    }
  }
  return { get state() { return state; }, set, run, emit };
}

/**
 * Keeps whole words whole: a heading or a stamp with a word too long for its column is set smaller until it
 * fits, rather than broken anywhere. Returns a function that stops watching.
 */
export function fitWords(...nodes) {
  const fit = node => {
    node.style.fontSize = '';
    node.style.overflowWrap = 'normal';
    node.style.hyphens = 'manual';
    let size = parseFloat(getComputedStyle(node).fontSize);
    // Never below two thirds: past that a readable break is better than tiny type.
    const least = Math.max(14, size * .66);
    for (let i = 0; i < 4 && node.clientWidth && node.scrollWidth > node.clientWidth + 1 && size > least; i++) {
      size = Math.max(least, size * (node.clientWidth / node.scrollWidth) * .98);
      node.style.fontSize = `${size}px`;
    }
    node.style.overflowWrap = node.style.hyphens = '';
  };
  const all = () => nodes.forEach(fit);
  const widths = new WeakMap();
  const eye = new ResizeObserver(entries => {
    for (const e of entries) if (widths.get(e.target) !== e.contentRect.width) { widths.set(e.target, e.contentRect.width); fit(e.target); }
  });
  nodes.forEach(n => eye.observe(n));
  document.fonts?.ready.then(all);
  return Object.assign(() => eye.disconnect(), { all });
}

/** One requestAnimationFrame loop. `step(dt)` returns true while something still moves; it rests off screen. */
export function loop(root, step) {
  let raf = 0, last = 0, seen = true, dead = false;
  const tick = t => {
    raf = 0;
    const dt = Math.min(.05, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    if (step(dt)) wake(); else last = 0;
  };
  function wake() { if (!raf && !dead && seen && !document.hidden) raf = requestAnimationFrame(tick); }
  const rest = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else rest(); });
  eye.observe(root);
  const hide = () => { if (document.hidden) rest(); else wake(); };
  document.addEventListener('visibilitychange', hide);
  return { wake, stop() { dead = true; rest(); eye.disconnect(); document.removeEventListener('visibilitychange', hide); } };
}

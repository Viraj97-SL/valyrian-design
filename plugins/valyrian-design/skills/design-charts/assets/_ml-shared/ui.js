// The frame every model chart sits in: finding, subtitle, plot, note, table and states.

const SVG = 'http://www.w3.org/2000/svg';

/** el('div', {class: 'x', onclick}, child, 'text') */
export function el(tag, attrs = {}, ...kids) { return build(document.createElement(tag), attrs, kids); }
export function svg(tag, attrs = {}, ...kids) { return build(document.createElementNS(SVG, tag), attrs, kids); }
/** append that leaves out the nothing of a condition that did not hold (plain append writes "null"). */
export const add = (node, ...kids) => node.append(...kids.filter(Boolean));
function build(node, attrs, kids) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : String(kid));
  return node;
}

const MINUS = '−';
export const num = (v, digits = 0) => (Number.isFinite(v)
  ? new Intl.NumberFormat('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v).replace('-', MINUS)
  : '·');
export const signed = (v, digits = 0) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${num(v, digits)}` : '·');
export const pct = (v, digits = 0) => (Number.isFinite(v) ? `${num(v * 100, digits)}%` : '·');

// --- colour, for drawing on a background this library did not choose ---

export function luminance([r, g, b]) {
  const f = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
export const mix = (a, b, share) => a.map((v, i) => Math.round(v + (b[i] - v) * share));

/** The colour, moved toward black or white only as far as it takes to reach the ratio on `ground`. */
export function ensureContrast(colour, ground, ratio = 4.5) {
  if (contrast(colour, ground) >= ratio) return colour;
  const end = contrast([0, 0, 0], ground) >= contrast([255, 255, 255], ground) ? [0, 0, 0] : [255, 255, 255];
  for (let share = 0.05; share < 1; share += 0.05) {
    const next = mix(colour, end, share);
    if (contrast(next, ground) >= ratio) return next;
  }
  return end;
}

let probe;
/** Any CSS colour as [r, g, b, alpha 0 to 1], by painting it. */
function rgba(css) {
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = 'transparent';
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}

/** The first solid background behind an element. Pictures and gradients cannot be read: pass `background`. */
function groundOf(element) {
  for (let node = element; node; node = node.parentElement) {
    const c = rgba(getComputedStyle(node).backgroundColor);
    if (c[3] > 0.5) return c.slice(0, 3);
  }
  return getComputedStyle(element).colorScheme === 'dark' ? [18, 18, 18] : [255, 255, 255];
}

/** Re-inks a chart for a plain ground: text and marks at 4.5:1, surfaces the ground itself. */
function inkOn(root, ground, { fg = [], surface = [], tint = {} }) {
  const style = getComputedStyle(root);
  const read = (name) => rgba(style.getPropertyValue(`--${name}`).trim()).slice(0, 3);
  const colours = fg.map((name) => [name, ensureContrast(read(name), ground)]);
  const ink = ensureContrast(read(fg[0]), ground, 7);
  const set = (name, c) => root.style.setProperty(`--${name}`, `rgb(${c.join(',')})`);
  for (const [name, c] of colours) set(name, c);
  for (const name of surface) set(name, ground);
  for (const [name, share] of Object.entries({ rule: 0.16, hair: 0.55, ...tint })) set(name, mix(ground, ink, share));
}

const loaded = new Map();
/** Loads fonts that sit beside a chart: [[family, url, descriptors]]. Falls back quietly. */
export function fonts(list) {
  return Promise.all(list.map(([family, url, descriptors = {}]) => {
    const key = `${family}|${url}`;
    if (!loaded.has(key)) {
      const face = new FontFace(family, `url("${url}")`, descriptors);
      document.fonts.add(face);
      loaded.set(key, face.load().catch(() => null));
    }
    return loaded.get(key);
  }));
}

/** A seeded paper or metal grain as a CSS background image. */
export function grain(seed = 7, alpha = 0.05, size = 180, stretch = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const image = g.createImageData(size, size);
  let a = seed;
  const random = () => (a = (a * 16807) % 2147483647) / 2147483647;
  let run = 0;
  for (let i = 0; i < size * size; i++) {
    if (i % stretch === 0) run = random() - 0.5;
    const v = run > 0 ? 255 : 0;
    image.data.set([v, v, v, Math.abs(run) * 2 * alpha * 255], i * 4);
  }
  g.putImageData(image, 0, 0);
  return `url(${c.toDataURL()})`;
}

const BASE = `
.mlc{box-sizing:border-box;position:relative;width:100%;min-width:0;text-align:left;line-height:1.4;font-variant-numeric:tabular-nums lining-nums;-webkit-text-size-adjust:100%}
.mlc *{box-sizing:border-box}
.mlc h2{margin:0;font-weight:500;text-wrap:balance}
.mlc p{margin:0}
.mlc svg{display:block;overflow:visible}
.mlc .plot{position:relative;width:100%;touch-action:pan-y}
.mlc :focus-visible{outline:2px solid var(--focus);outline-offset:3px}
.mlc .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mlc .foot{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;justify-content:space-between;align-items:baseline;color:var(--mute)}
.mlc summary{cursor:pointer;color:var(--ink);min-height:24px;text-underline-offset:.2em;text-decoration:underline;list-style:none}
.mlc summary::-webkit-details-marker{display:none}
.mlc details[open]{flex-basis:100%}
.mlc .scroll{max-height:20rem;overflow:auto;margin-top:.6rem}
.mlc table{border-collapse:collapse;width:100%;font-size:.8125rem;color:var(--ink)}
.mlc th,.mlc td{padding:.25rem .45rem;border-bottom:1px solid var(--rule);text-align:right;white-space:nowrap}
.mlc th:first-child,.mlc td:first-child{text-align:left}
.mlc .state{display:grid;place-content:center;min-height:18rem;text-align:center;gap:.4rem;color:var(--mute);padding:1.5rem}
.mlc .state strong{color:var(--ink);font-weight:500;font-size:1.25rem}
.mlc[data-plain]{background:transparent!important;box-shadow:none!important;border:0!important;border-image:none!important;border-radius:0!important;padding:0!important}
.mlc[data-plain] .screw{display:none}
.mlc[data-plain] .pressed,.mlc[data-plain] .neat{box-shadow:none;border:0;outline:0;margin:0;padding:0}
.mlc[data-plain] *{text-shadow:none}
`;

export function addStyle(id, css) {
  for (const [key, text] of [['mlc-base', BASE], [id, css]]) {
    if (!document.getElementById(key)) document.head.append(el('style', { id: key }, text));
  }
}

/**
 * Builds the frame and calls `draw` whenever the data, theme or width changes.
 * draw(ctx) gets {root, plot, width, data, options, theme, reduced, say(finding, sub), table(head, rows), note(text)}.
 */
export function chart(element, { id, css, fontList = [], label, isEmpty, draw, plain }, options) {
  addStyle(`mlc-${id}`, css);
  let opts = { theme: 'auto', ...options };
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const kicker = el('p', { class: 'kicker' });
  const title = el('h2', { class: 'finding' });
  const sub = el('p', { class: 'sub' });
  const plot = el('div', { class: 'plot' });
  const note = el('p', { class: 'note' });
  const scroll = el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': `${label}: table` });
  const details = el('details', {}, el('summary', {}, 'Numbers as a table'), scroll);
  const head = el('header', {}, kicker, title, sub);
  const foot = el('div', { class: 'foot' }, note, details);
  const root = el('figure', { class: `mlc mlc-${id}`, style: 'margin:0' }, head, plot, foot);
  element.replaceChildren(root);

  let width = 0, frame = 0, dead = false, inked = [];
  const state = (strong, text, busy) => {
    title.textContent = '';
    sub.textContent = '';
    plot.replaceChildren(el('div', { class: 'state', role: 'status', 'aria-busy': busy ? 'true' : null }, el('strong', {}, strong), el('span', {}, text)));
    details.hidden = true;
  };
  function render() {
    if (dead) return;
    // frame: false draws straight onto the page, so the ground decides between light and dark.
    for (const name of inked) root.style.removeProperty(name);
    inked = [];
    const ground = opts.frame === false ? (opts.background ? rgba(opts.background).slice(0, 3) : groundOf(element)) : null;
    const theme = ground ? (luminance(ground) < 0.18 ? 'dark' : 'light') : opts.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : opts.theme;
    root.dataset.theme = theme;
    root.toggleAttribute('data-plain', !!ground);
    if (ground && plain) {
      const before = new Set(root.style);
      inkOn(root, ground, plain);
      inked = [...root.style].filter((name) => !before.has(name));
    }
    kicker.textContent = opts.kicker ?? opts.data?.kicker ?? '';
    note.textContent = opts.data?.note ?? '';
    const data = opts.data;
    if (opts.error) return state('This chart could not load', String(opts.error));
    if (data === undefined || data === null) return state('Loading', 'Reading the numbers.', true);
    try {
      if (isEmpty(data)) return state('Nothing to show yet', 'The chart fills in when there is data.');
      details.hidden = false;
      width = plot.clientWidth;
      if (!width) return;
      // Keep focus on the same control across a redraw.
      const focused = plot.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      plot.replaceChildren();
      draw({
        root, plot, width, data, options: opts, theme, reduced: still.matches,
        say(finding, subtitle = '') { title.textContent = finding; sub.textContent = subtitle; },
        note(text) { note.textContent = text; },
        table(headings, rows) {
          scroll.replaceChildren(el('table', {},
            el('thead', {}, el('tr', {}, headings.map((h) => el('th', { scope: 'col' }, h)))),
            el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c, i) => el(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
        },
      });
      if (focused) plot.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
    } catch (error) {
      state('This chart could not be drawn', error.message);
      console.warn(error);
    }
  }
  const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); };
  const resize = new ResizeObserver(() => { if (plot.clientWidth !== width) later(); });
  resize.observe(plot);
  dark.addEventListener('change', later);
  still.addEventListener('change', later);
  render();
  const ready = fonts(fontList).then(() => { render(); });

  return {
    element: root,
    ready,
    update(next) { opts = { ...opts, ...next }; render(); },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      dark.removeEventListener('change', later);
      still.removeEventListener('change', later);
      element.replaceChildren();
    },
  };
}

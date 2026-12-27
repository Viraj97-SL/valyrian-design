/**
 * The small part the seven "endings" pieces share, the same file in each of them: elements, options,
 * one stylesheet per piece with its fonts, and the rules every page ending needs.
 */
export const asset = (file, base) => new URL(file, base).href;

/** el('a', { class: 'x', href: '/' }, 'Home'). Strings are always added as text, never as HTML. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== undefined && c !== null && c !== false));
  return node;
}

/** Options over defaults. `undefined` never overrides, and `labels` are merged word by word. */
export function settings(defaults, options = {}) {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(options)) if (v !== undefined) out[k] = k === 'labels' ? { ...defaults.labels, ...v } : v;
  return out;
}

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const BASE = `
.nd{position:relative;display:block;width:100%;overflow:hidden;container-type:inline-size;text-align:left;background-size:cover;background-position:center;-webkit-text-size-adjust:100%}
.nd *,.nd *::before,.nd *::after{box-sizing:border-box}
.nd h1,.nd h2,.nd h3,.nd p,.nd ul,.nd ol,.nd figure{margin:0;padding:0}
.nd ul,.nd ol{list-style:none}
.nd :where(h1,h2,h3,p,li,a,b,address,code,button,label,td,th,summary,span){overflow-wrap:anywhere}
.nd :where(h1,h2,h3){hyphens:manual;text-wrap:balance}
.nd :where(p,li){hyphens:auto;hyphenate-limit-chars:14 6 6}
.nd a{color:inherit;text-underline-offset:.2em}
.nd button,.nd input{font:inherit;color:inherit}
.nd button{cursor:pointer}
.nd img{display:block;max-width:100%;height:auto;user-select:none;-webkit-user-drag:none}
.nd [hidden]{display:none!important}
.nd :focus-visible{outline:3px solid var(--focus,#1d4ed8);outline-offset:3px}
.nd .nd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.nd .nd-links{display:flex;flex-wrap:wrap;gap:4px 18px}
.nd .nd-links a{display:inline-flex;align-items:center;min-height:44px}
@media (prefers-reduced-motion:reduce){.nd,.nd *{transition:none!important;animation:none!important}}
`;

/** fonts: [family, file] pairs, resolved against `base` (the caller's import.meta.url). */
export function dress(id, css, fonts, base) {
  if (document.getElementById(`${id}-style`)) return;
  const faces = fonts.map(([family, file]) => `@font-face{font-family:'${family}';src:url('${asset(file, base)}') format('woff2');font-weight:100 900;font-display:swap}`).join('');
  document.head.append(el('style', { id: `${id}-style` }, faces + BASE + css));
}

/**
 * Shared by the ai-kit pieces (the same file in each). Model output is untrusted: every string that
 * comes from data is set as text, never parsed as HTML.
 */
export function h(tag, attrs, ...children) {
  const el = tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return el;
}

/** Registers a font from the piece's own folder once. @font-face does not work inside a shadow root. */
export function font(family, url, weight) {
  const key = `ai-kit-font:${family}`;
  if (!globalThis.FontFace || document.fonts[key]) return;
  const face = new FontFace(family, `url("${url}")`, { weight, display: 'swap' });
  document.fonts[key] = true;
  document.fonts.add(face);
  face.load().catch(() => {});
}

const BASE = `
:host{display:flex;flex-direction:column;flex:1;container-type:inline-size;color:var(--ink);font-size:14px;line-height:1.45;text-align:left;color-scheme:light}
*{box-sizing:border-box;margin:0;padding:0}
[hidden]{display:none!important}
.stage{flex:1;position:relative;isolation:isolate;background:var(--stage);padding:clamp(10px,3cqi,40px);font-family:var(--ui)}
.stage::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(120% 90% at 12% -10%,rgba(255,250,238,.5),transparent 60%),radial-gradient(100% 100% at 100% 110%,rgba(40,30,20,.14),transparent 55%)}
.paper{position:relative;background:var(--paper);border-radius:4px;box-shadow:0 0 0 1px rgba(60,45,25,.09),0 1px 1px rgba(60,45,25,.18),3px 6px 10px -4px rgba(60,45,25,.22),14px 30px 50px -22px rgba(60,45,25,.38)}
button,input,textarea{font:inherit;color:inherit}
button{background:none;border:0;cursor:pointer;text-align:inherit;touch-action:manipulation}
button:disabled{cursor:not-allowed}
:focus-visible{outline:2px solid var(--focus,#1a5fb4);outline-offset:2px}
.btn{min-height:36px;padding:0 14px;border-radius:6px;border:1px solid rgba(40,32,20,.3);background:linear-gradient(#fffdf8,#f4efe4);box-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 1px 2px rgba(50,38,20,.18);font-weight:600;font-size:13px;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap}
.btn:active:not(:disabled){transform:translateY(1px)}
.btn.solid{background:var(--ink);color:#fbf7ee;border-color:var(--ink);box-shadow:0 1px 0 rgba(255,255,255,.14) inset,0 3px 6px -2px rgba(30,22,10,.45)}
.btn.quiet{background:none;border-color:transparent;box-shadow:none;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px;padding:0 6px}
.btn:disabled{opacity:.55}
kbd{font:600 11px var(--mono,var(--ui));border:1px solid currentColor;border-radius:3px;padding:0 4px;opacity:.75}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sample{font-size:12px;color:var(--soft)}
h1,h2,h3{line-height:1.2;text-wrap:balance}
@media (pointer:coarse){kbd,.keys{display:none!important}.btn{min-height:44px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
`;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Builds the shadow root inside a child of `element` (so destroy and a second mount work),
 * a polite live region, and an `emit` that dispatches "<id>:<name>" from `element`.
 */
export function setup(element, id, css, options = {}) {
  const host = h('div', { 'data-ai-kit': id, style: 'flex:1' });
  const root = host.attachShadow({ mode: 'open' });
  const live = h('div', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const stage = h('div', { class: 'stage' });
  root.append(h('style', null, BASE + css), stage, live);
  if (options.stage) stage.style.setProperty('--stage', options.stage);
  if (options.lang) host.lang = options.lang;
  element.append(host);
  let timer = 0;
  return {
    host, root, stage,
    say(text) { clearTimeout(timer); live.textContent = ''; timer = setTimeout(() => { live.textContent = text; }, 80); },
    emit(name, detail) { element.dispatchEvent(new CustomEvent(`${id}:${name}`, { detail, bubbles: true })); },
    remove() { clearTimeout(timer); host.remove(); },
  };
}

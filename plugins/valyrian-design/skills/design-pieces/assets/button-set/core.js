// Everyday buttons in real materials: one button. Import this file alone for the smallest load. A native <button> or <a>, dressed by one family file:
// ::before: colour and tile. ::after: baked 9-slice light, so any width works.
const FAMILIES = {
glaze:()=>import('./family-glaze.js'), anod:()=>import('./family-anod.js'), paper:()=>import('./family-paper.js'), leather:()=>import('./family-leather.js'), enamel:()=>import('./family-enamel.js'),
rubber:()=>import('./family-rubber.js'), felt:()=>import('./family-felt.js'), wood:()=>import('./family-wood.js'), frost:()=>import('./family-frost.js'), tin:()=>import('./family-tin.js'),
news:()=>import('./family-news.js'), resin:()=>import('./family-resin.js'), matt:()=>import('./family-matt.js'), ground:()=>import('./family-ground.js'), plain:()=>import('./family-plain.js'),
};
export const families = Object.keys(FAMILIES);

const BASE = `
.vb{--h:44px;--r:10px;--down:1px;--squash:1;--t:70ms;--back:240ms;--ease:cubic-bezier(.3,.7,.3,1);--sh:1px 1px 1px rgb(35 25 12/.34),2px 4px 6px -2px rgb(35 25 12/.24);--shp:0 0 1px rgb(35 25 12/.4),1px 1px 2px rgb(35 25 12/.2);--c:var(--vb-primary,var(--p));
box-sizing:border-box;position:relative;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;min-height:var(--h);min-width:var(--h);max-width:100%;margin:0;padding:6px calc(var(--h)*.48);border:0;border-radius:var(--r);background:none;
color:var(--vb-primary-ink,var(--pi));font:inherit;font-family:var(--vb-font,inherit);font-weight:600;font-size:15.5px;line-height:1.25;text-align:center;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform var(--back) var(--ease),filter .15s}
.vb[data-kind=secondary]{--c:var(--vb-secondary,var(--s));color:var(--vb-secondary-ink,var(--si))}
.vb[data-size=sm]{--h:36px;font-size:14px}.vb[data-size=lg]{--h:56px;font-size:18px}
.vb[data-icon-only]{width:var(--h);padding:0;flex:none}
.vb::before,.vb::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1}
.vb::before{background:var(--tile,linear-gradient(#0000,#0000)) 0 0/var(--tile-size,128px),var(--paint,linear-gradient(var(--c),var(--c)));box-shadow:var(--sh);transition:box-shadow var(--back) var(--ease)}
.vb::after{border-image:var(--face,none) 56 fill/calc(var(--h)/2) var(--rep,stretch)}
.vb-in{display:inline-flex;align-items:center;justify-content:center;gap:.55em;min-width:0;text-shadow:var(--ts,none);transition:opacity .15s}
.vb svg{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vb-label{display:grid;min-width:0;overflow-wrap:anywhere;hyphens:auto}.vb-label>span{grid-area:1/1;visibility:hidden}.vb-label>.on{visibility:visible}
.vb-mark{position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none}
.vb[data-mark] .vb-mark{display:flex}.vb[data-mark] .vb-in{opacity:0}
.vb .vb-mark svg{width:1.45em;height:1.45em;stroke-width:2.4}
.vb-mark .spin{animation:vb-spin .9s linear infinite}.vb-mark .draw{stroke-dasharray:30;animation:vb-draw .4s var(--ease) both}
.vb:hover{filter:brightness(1.05) saturate(1.04)}
.vb:is(:active,[data-press]):not([aria-disabled=true]){transform:translateY(var(--down)) scale(var(--squash));transition-duration:var(--t)}
.vb:is(:active,[data-press]):not([aria-disabled=true])::before{box-shadow:var(--shp);transition-duration:var(--t)}
.vb:focus-visible{outline:2.5px solid var(--vb-focus,#1c5bd9);outline-offset:3px}
.vb[data-state=busy]{cursor:progress}
.vb[data-state=failed]{animation:vb-no var(--no,.42s) ease-in-out}
.vb[data-state=done]{animation:vb-yes var(--yes,.45s) var(--ease)}
.vb:disabled,.vb[data-disabled]{cursor:not-allowed;filter:saturate(.2) contrast(.82);opacity:.62;transform:none}
.vb:is(:disabled,[data-disabled])::before{box-shadow:var(--shp)}
.vb[data-kind=quiet]{--ts:none;color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.28em;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent)}
.vb[data-kind=quiet][data-icon-only]{text-decoration:none}
.vb[data-kind=quiet]::before{opacity:0;box-shadow:none;transition:opacity .15s}.vb[data-kind=quiet]::after{opacity:0;transition:opacity .15s}
.vb[data-kind=quiet]:is(:hover,[data-hover]):not([aria-disabled=true])::before{opacity:0;background:currentColor}
.vb[data-kind=quiet]:is(:hover,[data-hover],:active,[data-press]):not([aria-disabled=true])::before{opacity:.09}
.vb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@keyframes vb-spin{to{transform:rotate(1turn)}}@keyframes vb-draw{from{stroke-dashoffset:30}}
@keyframes vb-no{20%{translate:-6px}40%{translate:5px}60%{translate:-3px}80%{translate:2px}}
@keyframes vb-yes{40%{scale:1.035}}
@media (prefers-reduced-motion:reduce){.vb,.vb *,.vb::before{animation:none!important;transition:none!important}.vb:is(:active,[data-press]){transform:none!important}}
@media (forced-colors:active){.vb{border:1px solid ButtonText}.vb[data-kind=quiet]{border-color:transparent}.vb::before,.vb::after{display:none}.vb[aria-pressed=true]{outline:2px solid Highlight}}
`;

/** Named in button-set.js. */
export const icons = { check: 'M5 13l4.500 4.500L19 7', close: 'M6 6l12 12M18 6L6 18' };
const NS = 'http://www.w3.org/2000/svg';
function svg(d, cls) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) p.setAttribute('class', cls === 'draw' ? cls : '');
  p.setAttribute('d', icons[d] ?? d); s.append(p); if (cls === 'spin') s.setAttribute('class', cls); return s;
}
export const el = (tag, cls) => Object.assign(document.createElement(tag), cls ? { className: cls } : {});

export function sheet(node, key, css, defs) {
  const root = node.getRootNode(), host = root === document ? document.head : root;
  if (!host.querySelector?.(`style[data-vb="${key}"]`)) {
    const s = el('style'); s.dataset.vb = key; s.textContent = css; host.append(s);
  }
  if (defs && !(root.querySelector?.(`[data-vb-defs="${key}"]`))) {
    const holder = el('div'); holder.dataset.vbDefs = key;
    holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`;
    (root === document ? document.body : root).append(holder);
  }
}
/** Loads one family into the document or shadow root that holds `node`. Only that family's files are fetched. */
export async function use(node, name) {
  sheet(node, 'base', BASE);
  if (!FAMILIES[name]) return console.warn(`button-set: no family called "${name}"`);
  const { default: f } = await FAMILIES[name]();
  if (node.isConnected) sheet(node, name, f.css, f.defs);
}

function says(node, text) {
  const root = node.getRootNode(), home = root === document ? document.body : root;
  let live = home.querySelector('[data-vb-live]');
  if (!live) { live = el('span', 'vb-sr'); live.dataset.vbLive = ''; live.setAttribute('role', 'status'); home.append(live); }
  live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30);
}

/** One button or link: { node, set, update, destroy }. */
export function button(host, options = {}) {
  let o = { family: 'plain', kind: 'primary', size: 'md', label: 'Continue', hold: 1600, ...options }, state = 'rest', timer = 0;
  const node = el(o.href ? 'a' : 'button', 'vb'), inner = el('span', 'vb-in'), mark = el('span', 'vb-mark');
  mark.setAttribute('aria-hidden', 'true');
  const words = { rest: 'label', busy: 'busyLabel', done: 'doneLabel', failed: 'failedLabel' };
  function draw() {
    Object.assign(node.dataset, { family: o.family, kind: o.kind, size: o.size });
    node.toggleAttribute('data-icon-only', !!o.iconOnly);
    if (o.href) node.href = o.href; else node.type = o.type ?? 'button';
    node.disabled = !!o.disabled;
    node.toggleAttribute('data-disabled', !!o.disabled);
    if (o.href && o.disabled) { node.removeAttribute('href'); node.setAttribute('role', 'link'); }
    if (o.pressed != null) node.setAttribute('aria-pressed', String(!!o.pressed));
    // every wording sits in the same grid cell, so the widest one sets the width and it never jumps
    const label = el('span', 'vb-label');
    for (const [key, field] of Object.entries(words)) {
      if (!o[field]) continue;
      const s = el('span'); s.dataset.for = key; s.textContent = o[field]; label.append(s);
    }
    inner.replaceChildren();
    if (o.icon) inner.append(svg(o.icon));
    if (o.iconOnly) node.setAttribute('aria-label', o.label);
    else { node.removeAttribute('aria-label'); inner.append(label); }
    if (o.iconAfter) inner.append(svg(o.iconAfter));
    show(state);
  }
  function show(next) {
    state = next; node.dataset.state = next;
    const own = inner.querySelector(`[data-for="${next}"]`) ? next : 'rest';
    for (const s of inner.querySelectorAll('[data-for]')) s.classList.toggle('on', s.dataset.for === own);
    mark.replaceChildren(...(next === 'busy' ? [svg('M12 3a9 9 0 1 1-9 9', 'spin')] : next === 'done' ? [svg('check', 'draw')] : next === 'failed' ? [svg('close', 'draw')] : []));
    // the mark replaces the label unless this state has words of its own
    node.toggleAttribute('data-mark', next !== 'rest' && own === 'rest');
    node.toggleAttribute('aria-busy', next === 'busy');
    if (next === 'busy') node.setAttribute('aria-disabled', 'true'); else node.removeAttribute('aria-disabled');
  }
  function set(next) {
    if (!(next in words)) return;
    clearTimeout(timer); show(next);
    if (next !== 'rest') says(node, o[words[next]] || { busy: 'Working', done: 'Done', failed: 'That did not work' }[next]);
    if ((next === 'done' || next === 'failed') && o.hold) timer = setTimeout(show, o.hold, 'rest');
  }
  const emit = (type, detail) => host.dispatchEvent(new CustomEvent(`button-set:${type}`, { bubbles: true, detail }));
  async function click(e) {
    if (state === 'busy' || o.disabled) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    emit('press', { label: o.label });
    if (!o.action) return;
    if (o.type === 'submit') { e.preventDefault(); if (node.form && !node.form.reportValidity()) return; }
    let result;
    try {
      result = o.action(e);
      if (typeof result?.then !== 'function') return;
      set('busy'); await result; set('done'); emit('done', { label: o.label });
    } catch (error) { set('failed'); emit('fail', { label: o.label, error }); }
  }
  // Space already counts as :active; Enter does not, so give it the same press
  const down = (e) => { if (e.key === 'Enter' && !e.repeat) node.dataset.press = ''; }, up = () => delete node.dataset.press;
  node.addEventListener('click', click); node.addEventListener('keydown', down); node.addEventListener('keyup', up); node.addEventListener('blur', up);
  node.append(inner, mark); host.append(node); draw();
  const ready = use(node, o.family);
  return {
    node, ready, set, get state() { return state; },
    update(more) { const family = o.family; o = { ...o, ...more }; draw(); if (o.family !== family) use(node, o.family); },
    destroy() { clearTimeout(timer); node.remove(); },
  };
}


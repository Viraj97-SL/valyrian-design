/**
 * Two options drawn on two sheets of tracing paper on a light table. Apart, each reads on its own.
 * Laid together, everything that is the same falls on itself and goes to pencil, and only the
 * differences stand out: the first option on the upper line of a cell, the second on the lower.
 * A plain table underneath says the same thing and is what screen readers read.
 *   const t = mount(el, { title, names: ['Basic','Full'], rows: [{ label, a, b }] });
 *   t.set(1); t.update({ rows }); t.destroy();
 * options: title, names, rows, labels {apart, together, slider, same, table}, stage (any CSS colour).
 * Events: tracing-compare:change { together: boolean }.
 */
import { colour, ink } from './stage-option.js';

const clamp = x => Math.min(1, Math.max(0, x));
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
/** Fine fibres, so the paper is not a flat fill. */
function fibres() {
  const c = Object.assign(document.createElement('canvas'), { width: 180, height: 180 }), g = c.getContext('2d');
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const x = r() * 180, y = r() * 180, a = r() * Math.PI, l = 1 + r() * 6;
    g.strokeStyle = r() < .5 ? `rgba(110,100,80,${.04 + r() * .06})` : `rgba(255,255,255,${.2 + r() * .4})`;
    g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return `url(${c.toDataURL()})`;
}

const CSS = `
.tc{box-sizing:border-box;font-family:tc-grotesk,system-ui,sans-serif;background:var(--stage,#23282b);color:var(--on,#eef0ea);padding:clamp(12px,3vw,36px);text-align:left}
.tc *{box-sizing:border-box}
.tc-bed{position:relative;border-radius:14px;padding:10px;background:linear-gradient(160deg,#c9ccce,#777d81 30%,#b4b8ba 62%,#5f6569);box-shadow:0 30px 60px -20px rgb(0 0 0/.6),0 0 90px -10px rgb(255 244 214/.22);max-width:1040px;margin:0 auto}
.tc-glass{position:relative;overflow:hidden;border-radius:6px;isolation:isolate;background:radial-gradient(75% 70% at 50% 46%,#fff 0%,#fffdf0 30%,#efe9d2 62%,#c6c1ac 100%);box-shadow:inset 0 0 40px rgb(70 62 40/.3),inset 0 2px 10px rgb(60 55 40/.3);touch-action:pan-y}
.tc-sheet{position:absolute;left:0;top:0;padding:18px 18px 22px;color:#17181c;background:linear-gradient(97deg,rgb(120 128 118/.1),rgb(255 255 255/0) 14%,rgb(120 128 118/.09) 31%,rgb(255 255 255/0) 47%,rgb(120 128 118/.07) 68%,rgb(255 255 255/0) 83%,rgb(120 128 118/.13)),var(--fibres),#e6e9e1;mix-blend-mode:multiply;box-shadow:0 0 0 1px rgb(80 80 65/.22),inset 0 0 22px rgb(95 105 92/.16),0 10px 20px -9px rgb(60 55 30/.5);border-radius:3px 26px 4px 34px/3px 7px 4px 10px;will-change:transform}
.tc-sheet::after{content:"";position:absolute;right:0;bottom:0;width:58px;height:58px;border-radius:inherit;background:linear-gradient(315deg,rgb(110 112 96/.3),rgb(255 255 250/.55) 26%,rgb(255 255 255/0) 55%);pointer-events:none}
.tc-sheet.tc-b{cursor:grab}
.tc-dragging .tc-sheet{cursor:grabbing;transition:none!important}
.tc-glide .tc-sheet{transition:transform .9s cubic-bezier(.3,1.25,.4,1)}
.tc-glide .tc-glass{transition:height .7s cubic-bezier(.4,0,.2,1)}
.tc-tape{position:absolute;top:-9px;left:50%;width:74px;height:20px;margin-left:-37px;background:rgb(214 196 140/.55) var(--fibres);transform:rotate(-2deg)}
.tc-cross{position:absolute;width:13px;height:13px;background:linear-gradient(#555 0 0) 50% 0/1px 100% no-repeat,linear-gradient(#555 0 0) 0 50%/100% 1px no-repeat}
.tc-row{display:grid;grid-template-columns:minmax(0,42%) minmax(0,58%);gap:0 10px;align-items:center;padding:7px 0;border-bottom:1px solid rgb(60 60 50/.2);position:relative;hyphens:auto;hyphenate-limit-chars:14 6 6;overflow-wrap:anywhere;line-height:1.25}
.tc-label{font-size:14px;font-weight:500;padding-right:2px}
.tc-val{display:grid;font-size:16px;font-weight:700;min-height:2.6em;align-content:center;text-align:center}
.tc-a-ink{color:#0b3478}.tc-b-ink{color:#94230c}
.tc-hide{visibility:hidden}
.tc-head .tc-val{font-size:21px}
.tc-head .tc-label{font-size:12px;letter-spacing:.08em;text-transform:uppercase}
.tc-row.tc-diff::before{content:"";position:absolute;left:-10px;top:22%;bottom:22%;width:3px;border-radius:2px;background:#17181c;opacity:var(--s,0)}
.tc-row.tc-same{color:color-mix(in srgb,#17181c,#63656c calc(var(--s,0)*100%))}
.tc-row.tc-same .tc-label,.tc-row.tc-same .tc-val{font-weight:400}
.tc-controls{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;justify-content:center;margin:0 auto 18px;max-width:640px}
.tc button{font:700 14px/1 tc-grotesk,system-ui,sans-serif;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer}
.tc button[aria-pressed=true]{background:var(--on,#eef0ea);color:var(--stage,#23282b);border-color:var(--on,#eef0ea)}
.tc input[type=range]{flex:1 1 180px;min-height:44px;accent-color:var(--on,#eef0ea);margin:0}
.tc button:focus-visible,.tc input:focus-visible{outline:3px solid var(--focus,#ffd66b);outline-offset:3px}
.tc table{border-collapse:collapse;margin:28px auto 0;width:100%;max-width:720px;font-size:15px;line-height:1.35;table-layout:fixed;hyphens:auto;hyphenate-limit-chars:14 6 6;overflow-wrap:anywhere}
.tc-head,.tc caption{hyphens:manual;text-align:left;padding-bottom:8px;font-weight:700}
.tc th,.tc td{text-align:left;vertical-align:top;padding:9px 8px 9px 0;border-bottom:1px solid color-mix(in srgb,currentColor 28%,transparent)}
.tc thead th{border-bottom-width:2px;border-bottom-color:currentColor}
.tc tbody th{font-weight:400}
.tc td{font-weight:700}.tc td.tc-both{font-weight:400}
.tc{container-type:inline-size}
@container (max-width:520px){.tc-controls{flex-direction:column;align-items:stretch;max-width:320px}.tc input[type=range]{flex:none;width:100%}}
.tc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.tc-glide .tc-sheet,.tc-glide .tc-glass{transition:none}}
@media (forced-colors:active){.tc-glass,.tc-sheet{forced-color-adjust:none}}
`;

let font;
const loadFont = () => font ||= new FontFace('tc-grotesk', `url(${new URL('./schibstedgrotesk.woff2', import.meta.url)})`, { weight: '400 900' }).load().then(f => document.fonts.add(f)).catch(() => {});

export function mount(element, options = {}) {
  const o = { title: 'Compare', names: ['A', 'B'], rows: [], ...options };
  const words = () => ({ apart: 'Side by side', together: 'Differences only', slider: 'Lay the sheets together', same: 'both', table: 'differences in bold', ...o.labels });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  const on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  const style = h('style', '', CSS), root = h('div', 'tc'), bed = h('div', 'tc-bed'), glass = h('div', 'tc-glass'), controls = h('div', 'tc-controls');
  const apartBtn = h('button'), togetherBtn = h('button'), range = h('input'), table = h('table'), live = h('p', 'tc-sr');
  const sheets = [h('div', 'tc-sheet tc-a'), h('div', 'tc-sheet tc-b')];
  apartBtn.type = togetherBtn.type = 'button';
  Object.assign(range, { type: 'range', min: 0, max: 100, value: 0, step: 1 });
  glass.setAttribute('aria-hidden', 'true'); live.setAttribute('role', 'status');
  glass.style.setProperty('--fibres', fibres());
  const own = colour(o.stage);
  if (own) { root.style.setProperty('--stage', o.stage); const c = ink(own); root.style.setProperty('--on', c); root.style.setProperty('--focus', c); }
  glass.append(...sheets); bed.append(glass); controls.append(apartBtn, range, togetherBtn);
  root.append(controls, bed, table, live); element.append(style, root);

  let t = 0, was = false, dead = false, narrow = false, geo = null, ro = null;

  const same = r => String(r.a) === String(r.b);
  function row(label, a, b, side, cls) {
    const eq = a === b, n = h('div', `tc-row ${eq ? 'tc-same' : 'tc-diff'} ${cls || ''}`), v = h('div', 'tc-val');
    if (eq) v.append(h('span', '', a));
    else v.append(h('span', `tc-a-ink ${side ? 'tc-hide' : ''}`, a), h('span', `tc-b-ink ${side ? '' : 'tc-hide'}`, b));
    n.append(h('div', 'tc-label', label), v);
    return n;
  }
  function build() {
    const w = words(), [na, nb] = o.names.map(String);
    sheets.forEach((s, i) => {
      const cross = [['left:4px', 'top:4px'], ['right:4px', 'bottom:4px']].map(p => { const c = h('i', 'tc-cross'); c.style.cssText = p.join(';'); return c; });
      s.replaceChildren(h('i', 'tc-tape'), ...cross, row(o.title, na, nb, i, 'tc-head'), ...o.rows.map(r => row(r.label, String(r.a), String(r.b), i)));
    });
    sheets[0].firstChild.style.marginLeft = '-90px'; sheets[1].firstChild.style.marginLeft = '16px';
    apartBtn.textContent = w.apart; togetherBtn.textContent = w.together; range.setAttribute('aria-label', w.slider);
    const head = h('tr'); head.append(h('td'), ...[na, nb].map(n => { const th = h('th', '', n); th.scope = 'col'; return th; }));
    const body = h('tbody');
    for (const r of o.rows) {
      const tr = h('tr'), th = h('th', '', r.label); th.scope = 'row'; tr.append(th);
      if (same(r)) { const td = h('td', 'tc-both', `${r.a} (${w.same})`); td.colSpan = 2; tr.append(td); } else tr.append(h('td', '', r.a), h('td', '', r.b));
      body.append(tr);
    }
    const thead = h('thead'); thead.append(head);
    table.replaceChildren(h('caption', '', `${o.title}: ${w.table}`), thead, body);
    table.querySelector('thead td').setAttribute('aria-hidden', 'true');
  }

  function layout() {
    const W = glass.clientWidth; if (!W || dead) return;
    narrow = W < 640;
    const pad = narrow ? 10 : 24, gap = narrow ? 18 : 28, sw = narrow ? W - pad * 2 : Math.min(460, (W - pad * 2 - gap) / 2);
    sheets.forEach(s => { s.style.width = `${sw}px`; s.style.height = ''; });
    const hs = Math.max(...sheets.map(s => s.offsetHeight));
    sheets.forEach(s => { s.style.height = `${hs}px`; });
    geo = { W, pad, gap, sw, hs };
    place();
  }
  function place() {
    if (!geo) return;
    const { W, pad, gap, sw, hs } = geo, mid = (W - sw) / 2, lerp = (a, b) => a + (b - a) * t, top = pad + 4;
    // on a phone the second sheet slides up over the first, and the table closes up under them
    glass.style.height = `${(narrow ? lerp(hs * 2 + gap, hs) : hs) + pad * 2 + 8}px`;
    const at = narrow ? [[pad, top], [pad, lerp(top + hs + gap, top)]]
      : [[lerp(mid - (sw + gap) / 2, mid), top], [lerp(mid + (sw + gap) / 2, mid), top]];
    const tilt = narrow ? [-.4, .5] : [-.8, 1];
    sheets.forEach((s, i) => { s.style.transform = `translate(${at[i][0]}px,${at[i][1]}px) rotate(${tilt[i] * (1 - t)}deg)`; });
    // things that are the same only turn to pencil once the sheets are nearly on top of each other
    glass.style.setProperty('--s', clamp((t - .75) / .25));
  }
  function set(value, glide = true) {
    t = clamp(+value || 0);
    root.classList.toggle('tc-glide', glide && !calm.matches);
    range.value = Math.round(t * 100);
    range.setAttribute('aria-valuetext', t >= 1 ? words().together : t <= 0 ? words().apart : `${Math.round(t * 100)}% together`);
    apartBtn.setAttribute('aria-pressed', t <= 0); togetherBtn.setAttribute('aria-pressed', t >= 1);
    place();
    if ((t >= 1) !== was) {
      was = t >= 1;
      const n = o.rows.filter(r => !same(r)).length;
      live.textContent = was ? `${words().together}: ${n} of ${o.rows.length} rows differ.` : '';
      element.dispatchEvent(new CustomEvent('tracing-compare:change', { detail: { together: was }, bubbles: true }));
    }
  }

  on(apartBtn, 'click', () => set(0));
  on(togetherBtn, 'click', () => set(1));
  on(range, 'input', () => set(range.value / 100, false));
  // drag the upper sheet; up and down on a phone only with a mouse or pen, so a finger can still scroll
  let drag = null;
  on(sheets[1], 'pointerdown', e => {
    if (e.button || (narrow && e.pointerType === 'touch') || !geo) return;
    drag = { at: narrow ? e.clientY : e.clientX, t, id: e.pointerId };
    sheets[1].setPointerCapture(e.pointerId); root.classList.add('tc-dragging');
  });
  on(sheets[1], 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    set(drag.t - ((narrow ? e.clientY : e.clientX) - drag.at) / ((geo.sw * !narrow + geo.hs * narrow + geo.gap) / 2), false);
  });
  const drop = () => { if (!drag) return; drag = null; root.classList.remove('tc-dragging'); if (t > .85) set(1); else if (t < .15) set(0); };
  on(sheets[1], 'pointerup', drop); on(sheets[1], 'pointercancel', drop);

  build(); set(0, false);
  ro = new ResizeObserver(() => { if (glass.clientWidth !== geo?.W) { root.classList.remove('tc-glide'); layout(); } });
  ro.observe(glass);
  loadFont().then(layout);
  layout();

  return {
    set, get value() { return t; },
    update(next) { Object.assign(o, next); build(); layout(); set(t, false); },
    destroy() { if (dead) return; dead = true; ac.abort(); ro.disconnect(); style.remove(); root.remove(); },
  };
}

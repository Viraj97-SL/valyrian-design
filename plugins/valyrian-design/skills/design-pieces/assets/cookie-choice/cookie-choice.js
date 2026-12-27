/**
 * A cookie question on one small slip of paper, with two buttons of exactly the same size and weight.
 * It does not block the page, take focus, or store anything: it hands the answer to your callback,
 * and your code saves it (and only then loads anything optional).
 *   const c = mount(el, { onChoose: choice => save(choice) });   // 'all' | 'necessary'
 *   c.open(); c.close(); c.destroy();
 * options: title, text, acceptLabel, rejectLabel, details [{ name, purpose, optional }], detailsLabel,
 *   necessaryNote, optionalNote, link { href, text }, doneAll, doneNecessary, busyLabel, errorLabel,
 *   fixed (sits in the bottom corner of the window), stage (any CSS colour behind it when not fixed),
 *   onChoose (may return a promise; a rejection keeps the slip and says so).
 * Events: cookie-choice:choose { choice } after your callback succeeds.
 */
import { colour } from './stage-option.js';

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function fibres() {
  const c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), g = c.getContext('2d');
  let s = 29; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2000; i++) {
    const x = r() * 160, y = r() * 160, a = r() * Math.PI, l = 1 + r() * 5;
    g.strokeStyle = r() < .5 ? `rgba(105,90,65,${.04 + r() * .09})` : `rgba(255,255,255,${.3 + r() * .5})`;
    g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return `url(${c.toDataURL()})`;
}
const CSS = `
.cc{box-sizing:border-box;font-family:cc-sans,system-ui,sans-serif;background:var(--stage,transparent);padding:20px 14px;display:flex;align-items:flex-end;justify-content:center;min-height:100%}
.cc *{box-sizing:border-box}
.cc-fixed{position:fixed;z-index:2147483000;left:0;bottom:0;min-height:0;background:none;pointer-events:none;width:min(440px,100%);padding:12px}
.cc-slip{pointer-events:auto;position:relative;width:min(416px,100%);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;padding:20px 20px 18px;border-radius:3px;color:#1d1a15;background-color:#f7f2e5;background-image:var(--fibres),linear-gradient(160deg,rgb(255 255 255/.55),rgb(255 255 255/0) 45%,rgb(90 72 40/.07));box-shadow:0 1px 2px rgb(30 25 10/.35),0 22px 36px -18px rgb(20 15 0/.55),0 0 0 1px rgb(60 50 30/.14)}
.cc-title{margin:0 0 6px;font-size:18px;line-height:1.25;font-weight:700}
.cc-text{margin:0;font-size:15px;line-height:1.5}
.cc-title,.cc-text,.cc details,.cc a{overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.cc-title{hyphens:manual}
.cc a{color:#173f9c}
.cc details{margin-top:8px;font-size:14px;line-height:1.45}
.cc summary{cursor:pointer;min-height:32px;padding:6px 0;width:fit-content;text-decoration:underline;text-underline-offset:3px}
.cc dl{margin:0;border-top:1px dashed rgb(29 26 21/.35)}
.cc dl div{padding:7px 0;border-bottom:1px dashed rgb(29 26 21/.35)}
.cc dt{font-weight:700}.cc dd{margin:0}
.cc-buttons{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));grid-auto-rows:1fr;gap:10px;margin-top:14px}
.cc button{font:700 15px/1.25 cc-sans,system-ui,sans-serif;min-height:48px;padding:8px 12px;border-radius:3px;border:1.5px solid #1d1a15;background:transparent;color:#1d1a15;cursor:pointer;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.cc button:hover{background:#1d1a15;color:#f8f4e9}
.cc button[aria-disabled=true]{opacity:.7;cursor:progress}
.cc :focus-visible{outline:3px solid #1a4fc4;outline-offset:3px}
.cc-status{margin:0;font-size:14px;line-height:1.4}.cc-status:not(:empty){margin-top:10px}
.cc-status.cc-error{color:#8c2415;font-weight:700}
.cc-done .cc-slip>:not(.cc-status){display:none}
.cc-done .cc-status{margin:0}
.cc-closed{display:none}
.cc-in .cc-slip{animation:cc-in .5s cubic-bezier(.2,.9,.3,1.15)}
@keyframes cc-in{from{opacity:0;transform:translateY(18px) rotate(1.2deg)}}
@media (prefers-reduced-motion:reduce){.cc-in .cc-slip{animation:none}}
@media (forced-colors:active){.cc-slip{border:1px solid CanvasText}}
`;
let font;
const loadFont = () => font ||= new FontFace('cc-sans', `url(${new URL('./figtree.woff2', import.meta.url)})`, { weight: '400 800' }).load().then(f => document.fonts.add(f)).catch(() => {});

export function mount(element, options = {}) {
  const o = {
    title: 'Cookies on this site', text: 'We use cookies the site needs to work. We would also like to set optional ones. They are off unless you accept them.',
    acceptLabel: 'Accept optional cookies', rejectLabel: 'Only necessary cookies', details: [], detailsLabel: 'What each one is for', necessaryNote: 'always on', optionalNote: 'optional',
    link: null, doneAll: 'You accepted optional cookies.', doneNecessary: 'You chose only necessary cookies.', busyLabel: 'One moment…', errorLabel: 'Your choice could not be saved. Please try again.', fixed: false, ...options,
  };
  if (typeof o.onChoose !== 'function') console.warn('cookie-choice: no onChoose callback, so the answer goes nowhere');
  loadFont();
  const ac = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  const style = h('style', '', CSS), root = h('div', `cc cc-in${o.fixed ? ' cc-fixed' : ''}`), slip = h('section', 'cc-slip'), title = h('h2', 'cc-title'), text = h('p', 'cc-text');
  const more = h('details'), summary = h('summary'), list = h('dl'), buttons = h('div', 'cc-buttons'), accept = h('button'), reject = h('button'), status = h('p', 'cc-status');
  accept.type = reject.type = 'button'; status.setAttribute('role', 'status'); slip.tabIndex = -1;
  root.style.setProperty('--fibres', fibres());
  if (colour(o.stage)) root.style.setProperty('--stage', o.stage);
  more.append(summary, list); buttons.append(reject, accept); slip.append(title, text, more, buttons, status); root.append(slip); element.append(style, root);
  let busy = false, dead = false, timer = 0, back = null;

  function words() {
    title.textContent = o.title; slip.setAttribute('aria-label', o.title);
    text.textContent = o.text;
    if (o.link?.href && /^(https?:|\/|\.|#)/i.test(o.link.href)) { const a = h('a', '', o.link.text || 'Cookie notice'); a.href = o.link.href; text.append(' ', a); }
    summary.textContent = o.detailsLabel; more.hidden = !o.details.length;
    list.replaceChildren(...o.details.map(d => { const row = h('div'); row.append(h('dt', '', `${d.name} (${d.optional ? o.optionalNote : o.necessaryNote})`), h('dd', '', d.purpose)); return row; }));
    accept.textContent = o.acceptLabel; reject.textContent = o.rejectLabel;
  }
  const calmDown = () => { busy = false; accept.removeAttribute('aria-disabled'); reject.removeAttribute('aria-disabled'); status.classList.remove('cc-error'); };
  function close() { clearTimeout(timer); root.classList.add('cc-closed'); }
  /** Ask again, for a "Cookie settings" link. Takes focus, and gives it back afterwards. */
  function open() {
    if (dead) return;
    back = document.activeElement; clearTimeout(timer); calmDown(); status.textContent = '';
    root.classList.remove('cc-closed', 'cc-done'); slip.focus({ preventScroll: true });
  }
  async function choose(choice) {
    if (busy) return;
    calmDown(); busy = true; accept.setAttribute('aria-disabled', 'true'); reject.setAttribute('aria-disabled', 'true'); status.textContent = o.busyLabel;
    try { await o.onChoose?.(choice); } catch (e) {
      if (dead) return;
      calmDown(); status.classList.add('cc-error'); status.textContent = o.errorLabel; console.warn('cookie-choice: onChoose failed', e); return;
    }
    if (dead) return;
    calmDown();
    const had = slip.contains(document.activeElement);
    root.classList.remove('cc-in'); root.classList.add('cc-done'); status.textContent = choice === 'all' ? o.doneAll : o.doneNecessary;
    if (had) (back?.isConnected && back !== document.body ? back : slip).focus({ preventScroll: true });
    back = null;
    element.dispatchEvent(new CustomEvent('cookie-choice:choose', { detail: { choice }, bubbles: true }));
    // the confirmation stays long enough to read, and longer while someone is on it
    const later = () => { timer = setTimeout(() => { if (slip.matches(':hover, :focus-within')) later(); else close(); }, 6000); };
    later();
  }
  on(accept, 'click', () => choose('all'));
  on(reject, 'click', () => choose('necessary'));
  words();
  return {
    open, close,
    update(next) { Object.assign(o, next); words(); },
    destroy() { if (dead) return; dead = true; clearTimeout(timer); ac.abort(); style.remove(); root.remove(); },
  };
}

/**
 * A dialog that is the top sheet of a stack of paper: it lifts off the pile, comes to the middle of
 * the screen, and goes back where it came from. Underneath it is a native <dialog> opened with
 * showModal(), so the rest of the page is inert and Escape works.
 *   const s = mount(el, { title, body, confirmLabel, onConfirm: () => save() });
 *   s.open(); s.close(); s.destroy();
 * options: trigger, note, title, body (string, array of paragraphs, or a Node), confirmLabel, cancelLabel,
 *   closeLabel, busyLabel, errorLabel, danger, dismissable, onConfirm (may return a promise; a rejection keeps the
 *   sheet open and says so), stage (any CSS colour).
 * Events: stack-sheet:open, stack-sheet:close { result: 'confirm' | 'cancel' }.
 */
import { colour, ink } from './stage-option.js';

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
/** Fine fibres, so the paper is not a flat fill. */
function fibres() {
  const c = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }), g = c.getContext('2d');
  let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const x = r() * 200, y = r() * 200, a = r() * Math.PI, l = 1 + r() * 5;
    g.strokeStyle = r() < .5 ? `rgba(105,90,65,${.04 + r() * .08})` : `rgba(255,255,255,${.3 + r() * .5})`;
    g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return `url(${c.toDataURL()})`;
}
const LIT = 'linear-gradient(158deg,rgb(255 255 255/.55),rgb(255 255 255/0) 42%,rgb(90 72 40/.07))';
const CSS = `
.ss{box-sizing:border-box;display:grid;place-items:center;min-height:100%;padding:48px 20px;font-family:ss-serif,Georgia,serif;background:var(--stage,#7d8a7c);color:var(--on,#14170f)}
.ss *,.ss-dialog *{box-sizing:border-box}
.ss-pile{position:relative;width:min(340px,100%);min-height:250px;display:grid}
.ss-leaf,.ss-top,.ss-card{color:#1d1a15;background-color:#f6f1e4;background-image:var(--fibres),${LIT};border-radius:2px}
.ss-leaf{position:absolute;inset:0;box-shadow:0 1px 1px rgb(30 25 10/.3),0 3px 6px -2px rgb(30 25 10/.3)}
.ss-leaf:nth-child(1){transform:translate(5px,13px) rotate(2.4deg);filter:brightness(.9);box-shadow:0 22px 34px -14px rgb(20 20 5/.55),0 2px 3px rgb(30 25 10/.3)}
.ss-leaf:nth-child(2){transform:translate(-4px,8px) rotate(-1.7deg);filter:brightness(.94)}
.ss-leaf:nth-child(3){transform:translate(2px,4px) rotate(.8deg);filter:brightness(.97)}
.ss-top{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:28px;padding:26px 26px 24px;box-shadow:0 1px 2px rgb(30 25 10/.35),0 4px 9px -3px rgb(30 25 10/.3)}
.ss-note{margin:0;font-size:19px;line-height:1.4;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.ss button{font:600 17px/1.2 ss-serif,Georgia,serif;min-height:46px;min-width:46px;padding:10px 20px;border-radius:3px;border:1.5px solid #1d1a15;background:transparent;color:#1d1a15;cursor:pointer;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.ss button:hover{background:rgb(29 26 21/.07)}
.ss button:focus-visible{outline:3px solid #1a4fc4;outline-offset:3px}
.ss .ss-primary{background:#1d1a15;color:#f8f4e9}.ss .ss-primary:hover{background:#38332a}
.ss .ss-danger{background:#8c2415;border-color:#8c2415;color:#fff8f0}.ss .ss-danger:hover{background:#6f1c10}
.ss button[aria-disabled=true]{opacity:.75;cursor:progress}
.ss-dialog{border:0;padding:0;background:transparent;width:min(520px,calc(100vw - 24px));max-width:none;max-height:min(86vh,720px);max-height:min(86dvh,720px);overflow:visible;color:#1d1a15}
.ss-dialog::backdrop{background:rgb(22 24 18/.55);opacity:1;transition:opacity .25s}
.ss-dialog.ss-leaving::backdrop{opacity:0}
.ss-card{display:flex;flex-direction:column;max-height:inherit;box-shadow:0 2px 3px rgb(20 15 5/.3),0 40px 70px -18px rgb(10 10 0/.6)}
.ss-head{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:22px 22px 10px 28px}
.ss-title{margin:6px 0 0;font-size:clamp(22px,5.5vw,28px);line-height:1.15;font-weight:600;overflow-wrap:anywhere;hyphens:manual;min-width:0}
.ss-title:focus{outline:none}.ss-title:focus-visible{outline:3px solid #1a4fc4;outline-offset:3px}
.ss .ss-x{border-color:transparent;padding:0;font-size:26px;font-weight:400;flex:none}
.ss-body{overflow:auto;overscroll-behavior:contain;padding:4px 28px 18px;font-size:17px;line-height:1.55;min-height:3em;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.ss-body:focus-visible{outline:3px solid #1a4fc4;outline-offset:-3px}
.ss-body p{margin:0 0 .8em}
.ss-error{margin:0;padding:0 28px;color:#8c2415;font-weight:600;line-height:1.4}.ss-error:not(:empty){padding-bottom:12px}
.ss-actions{display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-end;padding:16px 28px 24px;border-top:1px dashed rgb(29 26 21/.35)}
@media (max-width:420px){.ss-actions{padding-inline:18px;flex-direction:column}.ss-head{padding-left:18px}.ss-body,.ss-error{padding-inline:18px}}
.ss-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.ss-dialog::backdrop{transition:none}}
`;

let font, uid = 0;
const loadFont = () => font ||= new FontFace('ss-serif', `url(${new URL('./newsreader.woff2', import.meta.url)})`, { weight: '400 700' }).load().then(f => document.fonts.add(f)).catch(() => {});
// several sheets on one page share one scroll lock
let locks = 0, overflowWas = '';
const lock = () => { if (!locks++) { const s = document.documentElement.style; overflowWas = s.overflow; s.overflow = 'hidden'; } };
const unlock = () => { if (locks && !--locks) document.documentElement.style.overflow = overflowWas; };

export function mount(element, options = {}) {
  const o = { trigger: 'Read and confirm', note: '', title: 'Are you sure?', body: '', confirmLabel: 'Confirm', cancelLabel: 'Cancel', closeLabel: 'Close', busyLabel: 'Working…', errorLabel: 'That did not work. Please try again.', danger: false, dismissable: true, ...options };
  loadFont();
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  const on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  const id = `ss${++uid}-${Math.round(performance.now())}`;
  const style = h('style', '', CSS), root = h('div', 'ss'), pile = h('div', 'ss-pile'), top = h('div', 'ss-top'), note = h('p', 'ss-note'), trigger = h('button'), live = h('p', 'ss-sr');
  const dialog = h('dialog', 'ss-dialog'), card = h('div', 'ss-card'), head = h('div', 'ss-head'), title = h('h2', 'ss-title'), x = h('button', 'ss-x', '×'), body = h('div', 'ss-body'), error = h('p', 'ss-error'), actions = h('div', 'ss-actions'), cancel = h('button'), confirm = h('button');
  for (const b of [trigger, x, cancel, confirm]) b.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog'); live.setAttribute('role', 'status'); error.setAttribute('role', 'alert');
  title.id = `${id}-t`; title.tabIndex = -1; body.id = `${id}-b`;
  dialog.setAttribute('aria-labelledby', title.id); dialog.setAttribute('aria-describedby', body.id);
  root.style.setProperty('--fibres', fibres());
  const own = colour(o.stage);
  if (own) { root.style.setProperty('--stage', o.stage); root.style.setProperty('--on', ink(own)); }
  top.append(note, trigger); pile.append(h('div', 'ss-leaf'), h('div', 'ss-leaf'), h('div', 'ss-leaf'), top);
  head.append(title, x); actions.append(cancel, confirm); card.append(head, body, error, actions); dialog.append(card);
  root.append(pile, live, dialog); element.append(style, root);

  let opener = null, busy = false, locked = false, closing = false, dead = false, motion = null;

  function words() {
    trigger.textContent = o.trigger; note.textContent = o.note; note.hidden = !o.note; title.textContent = o.title;
    if (typeof Node !== 'undefined' && o.body instanceof Node) body.replaceChildren(o.body);
    else body.replaceChildren(...[].concat(o.body || []).map(t => h('p', '', t)));
    cancel.textContent = o.cancelLabel; confirm.textContent = busy ? o.busyLabel : o.confirmLabel; x.setAttribute('aria-label', o.closeLabel);
    confirm.className = o.danger ? 'ss-danger' : 'ss-primary';
  }
  /** Where the card would have to be to lie on the pile. */
  function fromPile() {
    const a = pile.getBoundingClientRect(), b = card.getBoundingClientRect();
    return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width},${a.height / b.height})`;
  }
  function open(from) {
    if (dead || (dialog.open && !closing)) return;
    motion?.cancel(); closing = false; dialog.classList.remove('ss-leaving');
    if (!dialog.open) {
      opener = from || (document.activeElement !== document.body ? document.activeElement : trigger);
      dialog.showModal(); lock(); locked = true;
    }
    error.textContent = ''; body.scrollTop = 0;
    body.tabIndex = body.scrollHeight > body.clientHeight + 1 ? 0 : -1;
    // the safe choice gets the focus when the other one destroys something; otherwise the heading, so it is read first
    (o.danger ? cancel : title).focus({ preventScroll: true });
    top.style.visibility = 'hidden';
    motion = card.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: fromPile(), offset: 0 }, { transform: 'translate(0,-14px) rotate(-1deg) scale(1.01)', offset: .72 }, { transform: 'none' }],
      { duration: calm.matches ? 120 : 460, easing: 'cubic-bezier(.3,.7,.3,1)' });
    element.dispatchEvent(new CustomEvent('stack-sheet:open', { bubbles: true }));
  }
  function finish(result) {
    const was = closing; closing = false;
    motion?.cancel(); dialog.classList.remove('ss-leaving');
    if (dialog.open) dialog.close();
    top.style.visibility = '';
    if (locked) { unlock(); locked = false; }
    if (opener?.isConnected) opener.focus({ preventScroll: true }); else trigger.focus({ preventScroll: true });
    if (was) element.dispatchEvent(new CustomEvent('stack-sheet:close', { detail: { result }, bubbles: true }));
  }
  function close(result = 'cancel') {
    if (!dialog.open || closing) return;
    closing = true; busy = false; confirm.removeAttribute('aria-disabled'); confirm.textContent = o.confirmLabel; live.textContent = '';
    dialog.classList.add('ss-leaving'); motion?.cancel();
    motion = card.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: fromPile() }],
      { duration: calm.matches ? 100 : 300, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
    motion.finished.then(() => { if (closing && !dead) finish(result); }, () => {});
  }
  async function accept() {
    if (busy || closing) return;
    busy = true; error.textContent = ''; confirm.setAttribute('aria-disabled', 'true'); confirm.textContent = o.busyLabel; live.textContent = o.busyLabel;
    const run = dialog; // the sheet may be shut while we wait
    try {
      await o.onConfirm?.();
      if (!dead && busy && run.open) close('confirm');
    } catch (e) {
      if (dead || !busy) return;
      busy = false; confirm.removeAttribute('aria-disabled'); confirm.textContent = o.confirmLabel; live.textContent = '';
      error.textContent = o.errorLabel; console.warn('stack-sheet: onConfirm failed', e);
    }
  }

  on(trigger, 'click', () => open(trigger));
  on(confirm, 'click', accept);
  // while the work runs, the sheet stays put
  const leave = () => { if (!busy) close('cancel'); };
  on(cancel, 'click', leave); on(x, 'click', leave);
  on(dialog, 'cancel', e => { e.preventDefault(); leave(); });
  // some browsers close on a second Escape whatever we say
  on(dialog, 'close', () => { if (!closing && !dialog.open && locked) { closing = true; busy = false; finish('cancel'); } });
  // Keep Tab inside the sheet instead of letting it wander off to the browser's own controls.
  on(dialog, 'keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
    if (e.key !== 'Tab') return;
    const all = [...dialog.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter(n => !n.disabled && n.offsetParent !== null);
    const first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || !all.includes(at))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  });
  // a click outside the paper, but only when the press started there too (not a text selection that drifted out)
  let pressedOut = false;
  on(dialog, 'pointerdown', e => { pressedOut = e.target === dialog; });
  on(dialog, 'click', e => { if (e.target === dialog && pressedOut && o.dismissable && !o.danger) leave(); });

  words();
  return {
    open: () => open(), close: () => close('cancel'), get isOpen() { return dialog.open; },
    update(next) { Object.assign(o, next); words(); },
    destroy() { if (dead) return; dead = true; ac.abort(); motion?.cancel(); if (dialog.open) dialog.close(); if (locked) { unlock(); locked = false; } style.remove(); root.remove(); },
  };
}

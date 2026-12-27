/**
 * Slip undo: "deleted, undo?" as a slip of paper beside a sand timer, with time enough for everyone.
 *
 *   const slip = mount(document.body, { variant: 'toast' });
 *   slip.show({ message: 'Autumn menu deleted', onUndo: () => api.restore(id), onExpire: () => api.purge(id) });
 *
 * Do the delete softly, then make it final in onExpire. The clock stops while a pointer rests on the slip,
 * while focus is inside it and while the tab is hidden, and "Give me more time" adds another full turn.
 * options: variant 'toast' (a slip at the bottom corner of the page) | 'scene' (fills the element),
 *          message, detail ({seconds} is filled in), duration ms (20000; Infinity never expires), onUndo (may return
 *          a promise; a rejection keeps the slip and offers another try), onExpire({ reason: 'time' | 'dismissed' | 'replaced' }),
 *          undoLabel, moreLabel, closeLabel, pausedLabel, undoneMessage, failedMessage, retryLabel, moreSaid,
 *          open (show at once when a message is given), stage (scene: any CSS colour for the wall), edge 'fade'
 * events:  slip-undo:show, slip-undo:undo, slip-undo:expire, slip-undo:extend, slip-undo:close
 * destroy() calls neither onUndo nor onExpire: the page decides what a torn-down slip means.
 */
import { colour, soft } from './stage-option.js';
import { countdown, fill, sand } from './undo-timer.js';

const file = name => new URL(name, import.meta.url).href;
const FILES = { big: file('./timer.webp'), small: file('./timer-small.webp'), table: file('./table.webp'), grain: file('./grain.webp'), shadow: file('./shadow.webp') };
const FONT = file('./besley.woff2'), FRAMES = 13;
const DEFAULTS = {
  variant: 'toast', message: '', detail: 'You can undo this for {seconds} seconds.', duration: 20000, open: true,
  undoLabel: 'Undo', moreLabel: 'Give me more time', closeLabel: 'Close and keep it deleted', pausedLabel: 'The clock is stopped.',
  undoneMessage: 'Put back.', failedMessage: 'That did not work. Nothing is lost yet.', retryLabel: 'Try again', moreSaid: 'More time added. {seconds} seconds left.',
};

const CSS = `
.su{font-family:su-besley,Georgia,serif;color:#181a20}
.su-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.su-box{box-sizing:border-box;margin:0;padding:0;border:0;background:none;color:inherit;overflow:visible}
.su-box[hidden]{display:none!important}
.su-toast .su-box{position:fixed;inset:auto 14px 14px auto;width:min(360px,calc(100vw - 28px));height:auto;z-index:1000;
  display:grid;grid-template-columns:48px 1fr;gap:10px;align-items:center;filter:drop-shadow(0 1px 1px rgb(20 12 4/.35)) drop-shadow(0 12px 18px rgb(20 12 4/.28));
  transform-origin:100% 100%;animation:su-in .5s linear(0,.6 18%,1.06 40%,.98 62%,1)}
.su-timer{position:relative;width:100%;aspect-ratio:3/4}
.su-glass{transition:transform .6s cubic-bezier(.5,0,.2,1.2)}
.su-timer i{position:absolute;inset:0;background-repeat:no-repeat;background-size:${FRAMES * 100}% 100%}
.su-glass.su-turn{transform:rotate(180deg)}
.su-timer b{position:absolute;left:calc(50% - .35%);width:.7%;top:50%;bottom:19%;background:repeating-linear-gradient(#f0a070 0 3px,transparent 3px 9px);background-size:100% 9px;
  animation:su-fall .28s linear infinite;opacity:.8}
.su-held .su-timer b{animation-play-state:paused}
.su-toast .su-timer{align-self:end;background:#f5efe0 var(--su-grain);background-size:200px;background-blend-mode:soft-light;border-radius:3px;margin-bottom:0}
.su-toast .su-box{gap:0}
.su-toast .su-timer{height:100%;aspect-ratio:auto;border-radius:3px 0 0 3px;display:grid;place-items:center}
.su-toast .su-timer .su-glass{position:relative;width:48px;height:64px}
.su-glass{position:relative;width:100%;height:100%}
.su-shade{position:absolute;inset:0;background:var(--su-shadow) center/100% 100% no-repeat}
.su-scene .su-shade{-webkit-mask-image:linear-gradient(90deg,#000 80%,transparent 99%);mask-image:linear-gradient(90deg,#000 80%,transparent 99%)}
.su-toast .su-shade{width:48px;height:64px;position:static;grid-area:1/1}
.su-toast .su-glass{grid-area:1/1}
.su-slip{position:relative;box-sizing:border-box;min-width:0;background:#f5efe0 var(--su-grain);background-size:300px;background-blend-mode:soft-light;
  padding:14px 14px 20px 14px;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6;
  --teeth:conic-gradient(from 135deg at top,#0000,#000 1deg 89deg,#0000 90deg) bottom/10px 51% repeat-x,linear-gradient(#000 0 0) top/100% calc(100% - 4.9px) no-repeat;
  -webkit-mask:var(--teeth);mask:var(--teeth)}
.su-toast .su-slip{border-radius:0 3px 0 0;padding-left:8px;--teeth:none}
.su-toast .su-box{grid-template-columns:64px 1fr;align-items:stretch}
.su-toast .su-timer{margin:0}
.su-title{margin:0 30px 3px 0;font-size:17px;font-weight:700;line-height:1.25}
.su-detail,.su-held-note{margin:0;font-size:14px;line-height:1.4;color:#3a3a42}
.su-held-note{font-size:12.5px;color:#4f4b45;min-height:1.4em;margin-top:2px}
.su-actions{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;margin-top:8px;padding-top:10px;border-top:1.5px dashed #8d857a}
.su button{font:inherit;cursor:pointer;touch-action:manipulation}
.su-undo{min-height:44px;min-width:92px;padding:6px 18px;border:0;border-radius:4px;background:#181a20;color:#f6f0e0;font-weight:700!important;font-size:16px!important;
  box-shadow:0 2px 0 #000,inset 0 1px 0 rgb(255 255 255/.18);transition:transform .08s,box-shadow .08s}
.su-undo:active{transform:translateY(2px);box-shadow:0 0 0 #000,inset 0 1px 0 rgb(255 255 255/.12)}
.su-undo[aria-disabled=true]{opacity:.7;cursor:progress}
.su-more{min-height:44px;padding:0 2px;border:0;background:none;color:#14285c;font-size:14.5px!important;text-decoration:underline;text-underline-offset:4px}
.su-close{position:absolute;top:4px;right:4px;width:36px;height:36px;border:0;border-radius:50%;background:none;color:#3a3a42;font-size:22px!important;line-height:1}
.su-close:hover{background:rgb(0 0 0/.07)}
.su button:focus-visible{outline:2.5px solid #14285c;outline-offset:2px}
.su [hidden]{display:none}

.su-scene{container-type:inline-size;position:relative;width:100%;min-height:100%;display:grid;align-items:center;overflow:hidden;background:var(--su-wall);isolation:isolate}
.su-scene::before{content:'';position:absolute;inset:0;background:var(--su-grain) repeat;background-size:384px;mix-blend-mode:soft-light;opacity:.5;z-index:-1}
.su-scene .su-box{--t:min(58cqw,240px);align-self:stretch;display:flex;flex-direction:column;justify-content:center;align-items:center;justify-self:stretch;width:100%;padding:24px 12px}
.su-scene .su-stand{position:relative;display:flex;flex-direction:column;align-items:center;width:100%}
.su-scene .su-timer{flex:none;width:var(--t)}
.su-scene .su-slip{width:min(100%,460px);margin-top:calc(var(--t)*-.06);z-index:1;box-shadow:0 8px 20px rgb(40 20 8/.3)}
.su-table{position:absolute;pointer-events:none;left:50%;transform:translateX(-50%);width:max(100cqw,calc(var(--t)*5));height:100vmax;top:calc(var(--t)*${(386 / 360).toFixed(4)});z-index:-1;
  background:var(--su-table) 50% 0/100% calc(var(--t)*.8333) no-repeat,#c6b198;box-shadow:0 -1px 3px rgb(60 30 10/.3)}
.su-scene .su-glass{-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent 99%);mask-image:linear-gradient(90deg,#000 88%,transparent 99%)}
@container (min-width:640px){
  .su-scene .su-box{--t:min(30cqw,340px);padding:40px 24px}
  .su-scene .su-stand{flex-direction:row;justify-content:center;align-items:flex-start}
  .su-scene .su-slip{width:min(44cqw,460px);margin:calc(var(--t)*.62) 0 0 calc(var(--t)*-.03);padding:24px 28px 30px}
  .su-scene .su-title{font-size:26px}.su-scene .su-detail{font-size:18px}
}
@keyframes su-in{from{transform:translateY(24px) rotate(1.5deg);opacity:0}}
@keyframes su-fall{to{background-position:0 9px}}
@media (prefers-reduced-motion:reduce){.su-box{animation:none!important}.su-glass{transition:none}.su-glass.su-turn{transform:none}.su-timer b{animation:none}}
@media (forced-colors:active){.su-slip,.su-undo{border:1px solid CanvasText}}
`;

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (cls, text) => Object.assign(el('button', cls, text), { type: 'button' });

export function mount(element, options = {}) {
  let o = { ...DEFAULTS, ...options };
  const scene = o.variant === 'scene', calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  if (![...document.fonts].some(f => f.family === 'su-besley')) {
    const face = new FontFace('su-besley', `url("${FONT}")`, { weight: '400 900' }); document.fonts.add(face); face.load().catch(() => {});
  }
  const style = el('style', null, CSS), root = el('div', `su ${scene ? 'su-scene' : 'su-toast'}`);
  root.style.setProperty('--su-grain', `url("${FILES.grain}")`);
  if (scene) root.style.setProperty('--su-wall', colour(o.stage) ? o.stage : '#d6a795');
  const said = el('p', 'su-said'); said.setAttribute('role', 'status');
  const box = el('div', 'su-box'); box.setAttribute('role', 'group'); box.hidden = true;
  const timer = el('div', 'su-timer'), glass = el('div', 'su-glass'), lower = el('i'), upper = el('i'), stream = el('b');
  timer.setAttribute('aria-hidden', 'true');
  for (const layer of [lower, upper]) layer.style.backgroundImage = `url("${scene ? FILES.big : FILES.small}")`;
  glass.append(lower, upper, stream); timer.append(el('div', 'su-shade'), glass);
  root.style.setProperty('--su-shadow', `url("${FILES.shadow}")`);
  const slip = el('div', 'su-slip'), title = el('p', 'su-title'), detail = el('p', 'su-detail'), note = el('p', 'su-held-note');
  const actions = el('div', 'su-actions'), undoBtn = button('su-undo'), moreBtn = button('su-more'), closeBtn = button('su-close', '×');
  actions.append(undoBtn, moreBtn); slip.append(title, detail, note, actions, closeBtn); box.append(timer, slip);
  root.append(said, box);
  // inside the box, so that the table stays under the timer however tall the scene is
  if (scene) { const table = el('div', 'su-table'); root.style.setProperty('--su-table', `url("${FILES.table}")`); const stand = el('div', 'su-stand'); stand.append(table, ...box.childNodes); box.append(stand); }
  element.append(style, root);
  const edge = soft(root, scene && o.edge === 'fade', { wide: true, x: .06, y: .08 });
  edge.picture(root);
  // the top layer keeps a toast above the page; a modal dialog still makes it inert, so mount it inside one if needed
  if (!scene && 'popover' in box) box.popover = 'manual';

  // a toast stops under the pointer anywhere; a scene only over the things themselves, not over its wall
  const hovered = scene ? [slip, timer] : [box];
  let state = 'idle', clock = null, tick = 0, soon = 0, after = 0, dead = false, away = false, comeback = null, turn = 0;
  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`slip-undo:${name}`, { bubbles: true, detail }));
  /** A live region only speaks when its words change after it is in the page. */
  const say = text => { clearTimeout(soon); said.textContent = ''; soon = setTimeout(() => { said.textContent = text; }, 60); };

  function draw() {
    const spent = clock ? clock.spent() : 0, { low, high, mix } = sand(spent, FRAMES);
    const at = n => `${(n / (FRAMES - 1)) * 100}% 0`;
    // reduced motion steps from picture to picture instead of blending
    lower.style.backgroundPosition = at(calm.matches ? Math.round(low + mix) : low);
    upper.style.backgroundPosition = at(high);
    upper.style.opacity = calm.matches ? 0 : mix.toFixed(3);
    stream.hidden = calm.matches || spent <= 0 || spent >= 1;
    const held = !!clock?.held && state === 'open';
    root.classList.toggle('su-held', held || state !== 'open');
    note.textContent = held && Number.isFinite(o.duration) ? o.pausedLabel : '';
  }
  function step() {
    clearTimeout(tick);
    if (dead || !clock || state !== 'open') return;
    draw();
    if (clock.done) { expire('time'); return; }
    if (!clock.held && Number.isFinite(o.duration)) tick = setTimeout(step, Math.min(100, clock.remaining()));
  }
  const hold = (why, on) => { if (!clock) return; if (on) clock.hold(why); else clock.release(why); step(); if (state !== 'open') draw(); };

  function paint() {
    box.setAttribute('aria-label', o.message);
    title.textContent = state === 'failed' ? o.failedMessage : state === 'done' ? o.undoneMessage : o.message;
    detail.textContent = Number.isFinite(o.duration) ? fill(o.detail, o.duration) : '';
    detail.hidden = state !== 'open' && state !== 'busy';
    note.hidden = state !== 'open';
    actions.hidden = state === 'done';
    undoBtn.textContent = state === 'failed' ? o.retryLabel : o.undoLabel;
    undoBtn.setAttribute('aria-disabled', state === 'busy');
    moreBtn.textContent = o.moreLabel;
    moreBtn.hidden = state !== 'open' || !Number.isFinite(o.duration);
    closeBtn.setAttribute('aria-label', o.closeLabel);
    closeBtn.hidden = state === 'busy';
    draw();
  }

  function close() {
    clearTimeout(tick); clearTimeout(after);
    if (state === 'idle') return;
    const inside = box.contains(document.activeElement);
    state = 'idle'; clock = null;
    try { box.hidePopover?.(); } catch { /* not open */ }
    box.hidden = true;
    // give focus back to where it came from, not to the top of the page
    if (inside && comeback?.isConnected) comeback.focus();
    comeback = null;
    emit('close');
  }
  /** Time is up, or the slip was closed: what was asked stays done. */
  function expire(reason) {
    if (state !== 'open' && state !== 'failed') { close(); return; }
    const done = o.onExpire;
    close();
    emit('expire', { reason });
    done?.({ reason });
  }
  function show(next = {}) {
    if (dead) return;
    if (state === 'open' || state === 'failed') expire('replaced');
    clearTimeout(after);
    turn++;
    o = { ...o, ...next };
    if (!o.message) return;
    state = 'open';
    clock = countdown(o.duration);
    if (document.hidden) clock.hold('hidden');
    if (away) clock.hold('away');
    glass.classList.remove('su-turn');
    box.hidden = false;
    paint();
    try { box.showPopover?.(); } catch { /* already open */ }
    if (hovered.some(n => n.matches(':hover')) && matchMedia('(hover: hover)').matches) clock.hold('pointer');
    say(`${o.message}. ${Number.isFinite(o.duration) ? fill(o.detail, o.duration) : ''}`);
    emit('show');
    step();
  }
  async function undo() {
    if (state !== 'open' && state !== 'failed') return;
    const mine = turn;
    state = 'busy'; clearTimeout(tick); clock.hold('busy'); paint();
    try { await o.onUndo?.(); } catch (error) {
      if (dead || mine !== turn) return;
      // the clock stays held: a failed undo must not turn into a delete while nobody is looking
      state = 'failed'; paint(); say(o.failedMessage); console.warn('slip-undo: the undo failed', error);
      return;
    }
    if (dead || mine !== turn) return;
    state = 'done'; paint(); say(o.undoneMessage); emit('undo');
    // the button that had focus is about to go: hand focus back first
    if (box.contains(document.activeElement) && comeback?.isConnected) comeback.focus();
    after = setTimeout(close, 2600);
  }
  function extend() {
    if (state !== 'open' || !clock.extend()) return;
    say(fill(o.moreSaid, clock.remaining()));
    emit('extend', { remaining: clock.remaining() });
    if (calm.matches) { step(); return; }
    // turn the timer over, then set it down full
    glass.classList.add('su-turn');
    setTimeout(() => {
      glass.style.transition = 'none'; glass.classList.remove('su-turn'); step();
      requestAnimationFrame(() => requestAnimationFrame(() => { glass.style.transition = ''; }));
    }, 620);
  }

  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: ac.signal });
  on(undoBtn, 'click', undo);
  on(moreBtn, 'click', extend);
  on(closeBtn, 'click', () => expire('dismissed'));
  for (const node of hovered) {
    on(node, 'pointerenter', e => { if (e.pointerType !== 'touch') hold('pointer', true); });
    on(node, 'pointerleave', () => hold('pointer', false));
  }
  on(box, 'focusin', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) comeback = e.relatedTarget; hold('focus', true); });
  on(box, 'focusout', e => { if (!box.contains(e.relatedTarget)) hold('focus', false); });
  on(document, 'visibilitychange', () => hold('hidden', document.hidden));
  // a scene scrolled out of sight waits too; a toast is always in sight
  const io = scene ? new IntersectionObserver(([e]) => { away = !e.isIntersecting; hold('away', away); }) : null;
  io?.observe(element);

  if (o.open && o.message) show();

  return {
    show, undo, extend,
    dismiss: () => expire('dismissed'),
    pause: () => hold('page', true),
    resume: () => hold('page', false),
    get state() { return state; },
    get remaining() { return clock ? clock.remaining() : 0; },
    destroy() {
      if (dead) return;
      dead = true; clearTimeout(tick); clearTimeout(after); clearTimeout(soon);
      io?.disconnect(); ac.abort(); edge.off(); root.remove(); style.remove();
    },
  };
}

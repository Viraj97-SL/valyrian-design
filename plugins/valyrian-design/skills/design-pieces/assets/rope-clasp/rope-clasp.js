// A velvet rope you unhook to ask for an invitation. Rendered frames of the fall, driven by a weighted spring.
import { control, fit, stage, still } from './player.js';

const at = (name) => new URL(name, import.meta.url).href;
const SPEC = {"frames":12,"cols":3,"border":[20,240,1190,880],"quad":[[377.1,125.0],[826.3,124.1],[825.8,228.4],[377.5,228.8]],"hit":[[78.0,242.2],[1138.6,241.1],[1133.4,705.0],[83.0,702.0]],"ground":"#a2907c","label":[460,104]};

/**
 * `stage`: the colour round the picture. `edge`: 'fade' (the default) or 'hard'. Both are read once.
 * mount(element, { label, busyLabel, doneLabel, failedLabel, action, stage, edge })
 * `action` sends the request and may return a promise. Without it the rope only unhooks and says so in an event:
 * nothing is claimed to have been sent. Events: rope-clasp:unhook, rope-clasp:hook, rope-clasp:done, rope-clasp:fail.
 */
export function mount(element, options = {}) {
  let o = { label: 'Ask for an invitation', busyLabel: 'Sending', doneLabel: 'Invitation asked for', failedLabel: 'Not sent. Try again', action: null, ...options };
  const view = stage(element, { ...SPEC, base: at('./base.webp'), atlas: at('./frames.webp'), stage: o.stage, edge: o.edge ?? 'fade' });
  const { button, text, say } = control(view, 'rc');
  Object.assign(view.words.style, { color: '#2a1803', fontFamily: 'var(--rc-font, "EB Garamond", Georgia, serif)', fontWeight: '600', textShadow: '0 1.5px 0 rgb(255 233 176 / .7), 0 -1px 0 rgb(0 0 0 / .45)' });
  const last = SPEC.frames - 1, emit = (type) => element.dispatchEvent(new CustomEvent(`rope-clasp:${type}`, { bubbles: true }));
  let open = false, state = 'rest', t = 0, v = 0, dead = false, drag = null;

  const words = () => ({ rest: o.label, busy: o.busyLabel, done: o.doneLabel, failed: o.failedLabel })[state];
  function write() {
    text.textContent = words();
    button.toggleAttribute('aria-busy', state === 'busy'); button.setAttribute('aria-pressed', String(open));
    fit(text, 46);
  }
  // a heavy rope: under-damped, so the free end swings once past where it settles
  function swing() {
    if (still()) { t = open ? 1 : 0; view.show(t * last); return; }
    view.play((dt) => {
      const goal = open ? 1 : 0;
      for (let s = 0; s < dt; s += 4) { v += ((goal - t) * 55 - v * 8.5) * .004; t += v * .004; if (t > 1.06) { t = 1.06; v *= -.4; } if (t < -.02) { t = -.02; v *= -.3; } }
      view.set(t * last);
      if (Math.abs(goal - t) < .002 && Math.abs(v) < .02) { t = goal; view.set(t * last); return false; }
    });
  }
  async function set(next) {
    if (state === 'busy' || open === next) return;
    open = next; state = 'rest'; swing(); write(); emit(open ? 'unhook' : 'hook');
    if (!open) return say('Rope hooked back');
    say('Rope unhooked');
    if (!o.action) return;
    state = 'busy'; write();
    try { await o.action(); if (dead) return; state = 'done'; emit('done'); }
    catch { if (dead) return; state = 'failed'; open = false; swing(); emit('fail'); }
    write(); say(words());
  }
  const toggle = () => { if (state !== 'done') set(!open); };
  button.addEventListener('click', toggle);
  // the rope itself: a plain tap unhooks, or drag the hook down and let go
  view.area.addEventListener('pointerdown', (e) => { if (state === 'busy' || state === 'done') return; drag = { y: e.clientY, x: e.clientX, from: t, moved: false }; view.area.setPointerCapture(e.pointerId); });
  view.area.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const d = (e.clientY - drag.y + Math.max(0, drag.x - e.clientX) * .5) / (view.root.clientHeight * .4);
    if (Math.abs(d) > .04) drag.moved = true;
    if (drag.moved) { t = Math.max(0, Math.min(1, drag.from + d)); v = 0; view.play(() => false); view.show(t * last); }
  });
  const drop = (e) => {
    if (!drag) return;
    const { moved } = drag; drag = null;
    if (e.type === 'pointercancel') return swing();
    if (!moved) return toggle();
    const next = t > .35; if (next === open) swing(); else set(next);
  };
  view.area.addEventListener('pointerup', drop); view.area.addEventListener('pointercancel', drop);
  view.onsize = () => fit(text, 46);
  write(); document.fonts?.ready.then(() => !dead && fit(text, 46));

  return {
    ready: view.ready, button, unhook: () => set(true), hook: () => set(false),
    get state() { return state; }, get open() { return open; },
    update(more) { o = { ...o, ...more }; write(); },
    reset() { state = 'rest'; open = false; t = v = 0; view.show(0); write(); },
    destroy() { dead = true; view.destroy(); },
  };
}

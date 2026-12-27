// A bakery order button: a floured boule that takes a fingerprint and slowly gives it back.
import { control, fit, stage, still } from './player.js';

const at = (name) => new URL(name, import.meta.url).href;
const SPEC = {"frames":8,"cols":3,"border":[230,140,970,640],"quad":[[280.2,702.3],[926.6,714.2],[941.2,810.0],[256.8,796.7]],"hit":[[245.7,185.8],[954.3,185.8],[1041.8,456.6],[158.2,456.6]],"ground":"#6b553f","label":[440,100]};

/**
 * `stage`: the colour round the picture. `edge`: 'fade' (the default) or 'hard'. Both are read once.
 * mount(element, { label, busyLabel, doneLabel, failedLabel, action, stage, edge })
 * `action` places the order and may return a promise. Without it a press only dents the dough and says so in an event.
 * Events: dough-button:press, dough-button:done, dough-button:fail.
 */
export function mount(element, options = {}) {
  let o = { label: 'Order Saturday’s loaf', busyLabel: 'Ordering', doneLabel: 'Order placed', failedLabel: 'Not ordered. Try again', action: null, ...options };
  const view = stage(element, { ...SPEC, base: at('./base.webp'), atlas: at('./frames.webp'), stage: o.stage, edge: o.edge ?? 'fade' });
  const { button, text, say } = control(view, 'db');
  Object.assign(view.words.style, { color: '#2a1605', fontFamily: 'var(--db-font, "Fraunces", Georgia, serif)', fontWeight: '600', mixBlendMode: 'multiply' });
  const last = SPEC.frames - 1, emit = (type) => element.dispatchEvent(new CustomEvent(`dough-button:${type}`, { bubbles: true }));
  let state = 'rest', dead = false, depth = 0, v = 0, held = false, poke = 0, back = 0;

  const words = () => ({ rest: o.label, busy: o.busyLabel, done: o.doneLabel, failed: o.failedLabel })[state];
  function write() {
    text.textContent = words();
    button.toggleAttribute('aria-busy', state === 'busy');
    fit(text, 50);
  }
  // in under a finger it gives at once; on its own it creeps back, quickly at first, with no bounce to speak of
  function run() {
    if (still()) { depth = held || poke > 0 ? 1 : 0; poke = 0; view.show(depth * last); if (depth && !held) setTimeout(() => !dead && view.show(0), 600); return; }
    view.play((dt) => {
      const down = held || poke > 0;
      poke = Math.max(0, poke - dt);
      for (let s = 0; s < dt; s += 4) {
        if (down) v += ((1 - depth) * 420 - v * 34) * .004; else v += (-depth * 9 - v * 6.5) * .004;
        depth += v * .004;
      }
      view.set(depth * last);
      if (!down && depth < .012 && Math.abs(v) < .03) { depth = v = 0; view.set(0); return false; }
    });
  }
  async function order() {
    if (state === 'busy' || state === 'done') return;
    emit('press');
    if (!o.action) return;
    clearTimeout(back); state = 'busy'; write(); say(o.busyLabel);
    try { await o.action(); if (dead) return; state = 'done'; emit('done'); }
    catch { if (dead) return; state = 'failed'; emit('fail'); back = setTimeout(() => { state = 'rest'; write(); }, 4000); }
    write(); say(words());
  }
  const press = () => { held = true; run(); }, lift = () => { if (held) { held = false; poke = 90; run(); } };
  for (const node of [button, view.area]) {
    node.addEventListener('pointerdown', press);
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(type, lift);
    node.addEventListener('click', (e) => { if (e.detail === 0) { poke = 220; run(); } order(); }); // detail 0: from a key
  }
  view.onsize = () => fit(text, 50);
  write(); document.fonts?.ready.then(() => !dead && fit(text, 50));

  return {
    ready: view.ready, button, press() { poke = 220; run(); },
    get state() { return state; }, get depth() { return depth; },
    update(more) { o = { ...o, ...more }; write(); },
    reset() { clearTimeout(back); state = 'rest'; write(); },
    destroy() { dead = true; clearTimeout(back); view.destroy(); },
  };
}

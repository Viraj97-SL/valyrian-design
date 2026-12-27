// "Add to pack": the item's loop pushes a hinged gate open, drops in, and the gate snaps shut behind it.
import { control, fit, stage, still } from './player.js';

const at = (name) => new URL(name, import.meta.url).href;
const SPEC = {"frames":12,"cols":3,"border":[40,170,800,900],"quad":[[599.2,393.7],[1037.0,391.6],[1047.3,548.2],[600.0,550.4]],"hit":[[162.0,170.4],[1075.4,199.7],[1091.9,764.1],[105.9,730.0]],"ground":"#2d464a","label":[420,156]};
// milliseconds from each rendered frame to the next: an easy arrival, then the gate shuts far faster than it opened
const BEATS = [85, 75, 65, 70, 70, 60, 65, 70, 26, 42, 55];

/**
 * `stage`: the colour round the picture. `edge`: 'fade' (the default) or 'hard'. Both are read once.
 * mount(element, { label, busyLabel, doneLabel, failedLabel, action, stage, edge })
 * `action(inPack)` saves the change and may return a promise; if it rejects, the item comes back out.
 * Events: carabiner:add, carabiner:remove, carabiner:snap, carabiner:done, carabiner:fail.
 */
export function mount(element, options = {}) {
  let o = { label: 'Add to pack', busyLabel: 'Adding', doneLabel: 'In your pack', failedLabel: 'Not added. Try again', action: null, ...options };
  const view = stage(element, { ...SPEC, base: at('./base.webp'), atlas: at('./frames.webp'), stage: o.stage, edge: o.edge ?? 'fade', blend: false });
  const { button, text, say } = control(view, 'kb');
  Object.assign(view.words.style, { color: '#10343a', fontFamily: 'var(--kb-font, "Figtree", system-ui, sans-serif)', fontWeight: '750' });
  const last = SPEC.frames - 1, emit = (type) => element.dispatchEvent(new CustomEvent(`carabiner:${type}`, { bubbles: true }));
  let inside = false, state = 'rest', dead = false, at_ = 0;

  const words = () => (state === 'busy' ? o.busyLabel : state === 'failed' ? o.failedLabel : inside ? o.doneLabel : o.label);
  function write() {
    text.textContent = words();
    button.toggleAttribute('aria-busy', state === 'busy'); button.setAttribute('aria-pressed', String(inside));
    fit(text, 58);
  }
  function move() {
    if (still()) { at_ = inside ? last : 0; view.show(at_); return; }
    view.play((dt) => {
      const way = inside ? 1 : -1, i = Math.max(0, Math.min(last - 1, way > 0 ? Math.floor(at_) : Math.ceil(at_) - 1)), was = at_;
      at_ = Math.max(0, Math.min(last, at_ + way * dt / BEATS[i]));
      if (way > 0 && was < 9 && at_ >= 9) emit('snap');
      view.set(at_);
      return at_ !== (inside ? last : 0);
    });
  }
  async function set(next) {
    if (state === 'busy' || inside === next) return;
    inside = next; state = 'rest'; move(); write(); emit(inside ? 'add' : 'remove');
    say(inside ? o.doneLabel : 'Taken out of your pack');
    if (!o.action) return;
    state = 'busy'; write();
    try { await o.action(inside); if (dead) return; state = 'rest'; emit('done'); }
    catch { if (dead) return; inside = !next; state = 'failed'; move(); emit('fail'); }
    write(); say(words());
  }
  const toggle = () => set(!inside);
  button.addEventListener('click', toggle); view.area.addEventListener('click', toggle);
  view.onsize = () => fit(text, 58);
  write(); document.fonts?.ready.then(() => !dead && fit(text, 58));

  return {
    ready: view.ready, button, add: () => set(true), remove: () => set(false),
    get state() { return state; }, get inside() { return inside; },
    update(more) { o = { ...o, ...more }; write(); },
    destroy() { dead = true; view.destroy(); },
  };
}

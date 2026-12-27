// "Add to pack": the item's loop pushes a hinged gate open, drops in, and the gate snaps shut behind it.
import { control, fit, stage, still } from './player.js';

const at = (name) => new URL(name, import.meta.url).href;
const SPEC = {"core":[110,0,1070,860],"quad":[[599.2,393.7],[1037.0,391.6],[1047.3,548.2],[600.0,550.4]],"hit":[[162.0,170.4],[1138.6,201.7],[1160.2,766.4],[105.9,730.0]],"ground":"#1f3032","label":[420,156],"hinge":[513.5,498.7],"gate":[445,262,131,289],"travel":[176,542,284,358],"seated":[173,523,292,377]};
// The key moments of the item's hang loop: where it is from its resting place (in pixels of the render), and how
// far the gate is pushed, in degrees. BEATS: milliseconds from each to the next. The shut is far the fastest.
const KEYS = [[255, 120, 0], [247, 24, 0], [220, -87, 0], [178, -178, 4], [127, -226, 19], [83, -247, 30], [45, -231, 30], [16, -167, 27], [3, -87, 8], [0, -32, 0], [0, 0, 4.5], [0, 0, 0]];
const BEATS = [90, 80, 70, 75, 75, 65, 70, 80, 34, 60, 80];
const ENDS = BEATS.reduce((a, b) => [...a, a[a.length - 1] + b], [0]), TOTAL = ENDS[ENDS.length - 1], SHUT = ENDS[9];
const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** Pose at time t: the loop follows a smooth curve through the keys, the gate goes straight between them. */
function pose(t) {
  let i = 0; while (i < BEATS.length - 1 && t > ENDS[i + 1]) i++;
  const u = Math.max(0, Math.min(1, (t - ENDS[i]) / BEATS[i])), k = (n) => KEYS[Math.max(0, Math.min(KEYS.length - 1, n))];
  // a spline while it travels; straight lines once it is home, so it cannot overshoot the bar
  const at_ = (j) => { const a = k(i - 1)[j], b = k(i)[j], c = k(i + 1)[j], d = k(i + 2)[j]; return i >= 8 ? b + (c - b) * u : .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); };
  return { x: at_(0), y: at_(1), gate: k(i)[2] + (k(i + 1)[2] - k(i)[2]) * u };
}

/**
 * mount(element, { label, busyLabel, doneLabel, failedLabel, action })
 * The picture fills the element, so give it a width and a height.
 * `action(inPack)` saves the change and may return a promise; if it rejects, the item comes back out.
 * Events: carabiner:add, carabiner:remove, carabiner:snap, carabiner:done, carabiner:fail.
 */
export function mount(element, options = {}) {
  let o = { label: 'Add to pack', busyLabel: 'Adding', doneLabel: 'In your pack', failedLabel: 'Not added. Try again', action: null, ...options };
  let time = 0;
  // the gate turns on its own rivet; the loop passes over it, and at the end settles round the bar
  function parts(g, [gate, travel, seated]) {
    const put = (img, box) => g.drawImage(img, ...box), { x, y, gate: open } = pose(time), [hx, hy] = SPEC.hinge;
    g.save(); g.translate(hx, hy); g.rotate(-open * Math.PI / 180); g.translate(-hx, -hy); put(gate, SPEC.gate); g.restore();
    if (time <= 0) return;
    const home = smooth((time - ENDS[8]) / (ENDS[10] - ENDS[8]));
    g.save(); g.globalAlpha = smooth(time / 110) * (1 - home); g.translate(x, y); put(travel, SPEC.travel); g.restore();
    g.globalAlpha = home; put(seated, SPEC.seated); g.globalAlpha = 1;
  }
  const view = stage(element, { ...SPEC, base: at('./base.webp'), wide: at('./wide.webp'), extra: [at('./gate.webp'), at('./loop.webp'), at('./loop-on.webp')], draw: parts });
  const { button, text, say } = control(view, 'kb');
  Object.assign(view.words.style, { color: '#10343a', fontFamily: 'var(--kb-font, "Figtree", system-ui, sans-serif)', fontWeight: '750' });
  const emit = (type) => element.dispatchEvent(new CustomEvent(`carabiner:${type}`, { bubbles: true }));
  let inside = false, state = 'rest', dead = false;

  const words = () => (state === 'busy' ? o.busyLabel : state === 'failed' ? o.failedLabel : inside ? o.doneLabel : o.label);
  function write() {
    text.textContent = words();
    button.toggleAttribute('aria-busy', state === 'busy'); button.setAttribute('aria-pressed', String(inside));
    fit(text, 58);
  }
  function move() {
    if (still()) { time = inside ? TOTAL : 0; view.paint(); return; }
    view.play((dt) => {
      const was = time;
      time = Math.max(0, Math.min(TOTAL, time + (inside ? dt : -dt)));
      if (inside && was < SHUT && time >= SHUT) emit('snap');
      return time !== (inside ? TOTAL : 0);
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

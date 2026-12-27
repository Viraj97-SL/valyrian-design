/**
 * The motion every marquee shares: one offset that drifts, answers the scroll gently, can be dragged and
 * thrown, and comes to rest on a readable place. One animation loop, stopped off screen and when hidden.
 * The same file in each marquee piece that uses it.
 *
 *   const d = drive(element, { speed: 34, snap: x => nearestRest(x), frame: (offset, velocity, dt, time, still) => moving });
 *   d.toggle(); d.pause(); d.play(); d.goTo(x); d.wake(); d.destroy();
 *
 * `offset` grows as things travel to the left. `frame` draws; it returns true while something of its own
 * (a swing, a breeze) still moves, so the loop only rests when everything has.
 */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function drive(root, { speed = 34, snap = x => x, frame, scroll = true, onPause = () => {}, ignore = 'button' } = {}) {
  let offset = 0, vel = 0, dir = 1, raf = 0, last = 0, time = 0, paused = false, hover = false, focus = false,
    drag = null, target = null, seen = true, dead = false, moved = 0, lastY = window.scrollY;
  const halted = () => paused || hover || focus;

  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    let travelling = true;
    if (!drag) {
      if (target != null) {                                  // a damped spring to a chosen place
        vel += ((target - offset) * 26 - vel * 10) * dt; offset += vel * dt;
        if (Math.abs(target - offset) < .4 && Math.abs(vel) < 3) { offset = target; vel = 0; target = null; }
      } else if (halted()) {
        vel *= Math.exp(-dt * 3.2); offset += vel * dt;
        if (Math.abs(vel) < 36) {                            // nearly still: settle where it reads well
          const rest = snap(offset, vel);
          if (Math.abs(rest - offset) > .4) target = rest; else { vel = 0; travelling = false; }
        }
      } else { vel += (dir * speed - vel) * (1 - Math.exp(-dt * 1.7)); offset += vel * dt; travelling = speed !== 0 || Math.abs(vel) > .5; }
    }
    if (!paused) time += dt;                                 // the pause button stops the air as well
    const own = frame(offset, vel, dt, time, paused);
    if (!dead && seen && !document.hidden && (drag || travelling || target != null || own) && !raf) raf = requestAnimationFrame(tick);
    if (!raf) last = 0;
  }
  const wake = () => { if (!raf && !dead && seen && !document.hidden) raf = requestAnimationFrame(tick); };

  const on = [];
  const listen = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); on.push(() => el.removeEventListener(type, fn, opts)); };
  listen(root, 'pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; wake(); } });
  listen(root, 'pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; wake(); } });
  listen(root, 'focusin', e => { if (!e.target.closest(ignore) && e.target.matches(':focus-visible')) { focus = true; wake(); } });
  listen(root, 'focusout', e => { if (!root.contains(e.relatedTarget)) { focus = false; target = null; wake(); } });
  listen(root, 'pointerdown', e => {
    if (e.button || e.target.closest(ignore)) return;
    drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, t: e.timeStamp, held: false }; moved = 0; target = null; vel = 0; wake();
  });
  listen(window, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    moved = Math.max(moved, Math.abs(e.clientX - drag.x0));
    if (moved > 5 && !drag.held) { drag.held = true; try { root.setPointerCapture(e.pointerId); } catch {} }
    offset -= dx; vel += (-dx / dt - vel) * .5; drag.x = e.clientX; drag.t = e.timeStamp; wake();
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.timeStamp - drag.t > 90) vel = 0;
    vel = clamp(vel, -2600, 2600); if (moved > 5 && Math.abs(vel) > 20) dir = Math.sign(vel);
    drag = null; wake();
  };
  listen(window, 'pointerup', up); listen(window, 'pointercancel', up);
  listen(root, 'click', e => { if (moved > 5 && !e.target.closest(ignore)) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true);
  listen(root, 'dragstart', e => e.preventDefault());
  listen(window, 'scroll', () => {
    const dy = window.scrollY - lastY; lastY = window.scrollY;
    if (!scroll || halted() || drag || !seen || !dy) return;
    dir = Math.sign(dy); vel = clamp(vel + dy * .5, -220, 220); wake();
  }, { passive: true });
  listen(document, 'visibilitychange', () => { last = 0; wake(); });
  const io = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; last = 0; wake(); });
  io.observe(root);

  const set = value => { if (paused === value) return; paused = value; target = null; if (!paused) { hover = false; focus = false; } onPause(paused); wake(); };
  return {
    wake,
    toggle: () => set(!paused), pause: () => set(true), play: () => set(false),
    get paused() { return paused; }, get offset() { return offset; },
    goTo(x) { target = x; wake(); },
    jump(x) { offset = x; vel = 0; target = null; wake(); },
    destroy() { dead = true; cancelAnimationFrame(raf); raf = 0; io.disconnect(); on.forEach(off => off()); },
  };
}

/** `x` brought into [from, from + span), so a row of things goes round for ever. */
export const wrap = (x, from, span) => ((x - from) % span + span) % span + from;

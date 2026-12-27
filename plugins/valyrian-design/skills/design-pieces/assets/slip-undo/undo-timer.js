/**
 * The timing of an undo, with no page in sight.
 * Time only runs while nothing holds it: a pointer resting on the slip, focus inside it, a hidden tab.
 * "More time" adds a whole turn of the sand timer, as often as asked, and turns the timer over.
 */
export function countdown(duration, now = () => performance.now()) {
  const forever = !Number.isFinite(duration);
  let total = forever ? Infinity : Math.max(1000, duration), left = total, since = now();
  const holds = new Set();
  const remaining = () => (forever ? Infinity : Math.max(0, holds.size ? left : left - (now() - since)));
  const settle = () => { left = remaining(); since = now(); };
  return {
    remaining,
    /** How much sand has run through, 0 to 1. */
    spent: () => (forever ? 0 : 1 - remaining() / total),
    get held() { return holds.size > 0; },
    holds: why => holds.has(why),
    hold(why) { settle(); holds.add(why); },
    release(why) { settle(); holds.delete(why); },
    /** Returns false when there is nothing left to add to. */
    extend(more = duration) {
      if (forever || remaining() <= 0) return false;
      settle(); left += more; total = left; return true;
    },
    get done() { return remaining() <= 0; },
  };
}
/** Whole seconds to say, never "0 seconds" while some time is left. */
export const seconds = ms => Math.ceil(ms / 1000);
export const fill = (template, ms) => template.replace('{seconds}', String(seconds(ms)));
/** Which two of `count` pictures of sand to lay over each other, and how strongly the upper one shows. */
export function sand(spent, count) {
  const at = Math.min(1, Math.max(0, spent)) * (count - 1), low = Math.min(count - 2, Math.floor(at));
  return { low, high: low + 1, mix: at - low };
}

/** Dates, ticks and where the tags go. No page, no DOM. A time is a year with a fraction: 1953.082 is 31 January 1953. */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const utc = (y, m = 0, d = 1) => { const t = new Date(Date.UTC(2000, m, d)); t.setUTCFullYear(y, m, d); return t.getTime(); };
export const toTime = ms => { const y = new Date(ms).getUTCFullYear(); return y + (ms - utc(y)) / (utc(y + 1) - utc(y)); };
export const toMs = t => { const y = Math.floor(t); return utc(y) + (t - y) * (utc(y + 1) - utc(y)); };

/** '1953', '1953-02' or '1953-02-01'. Returns null for anything else, including a day that does not exist. */
export function parseDate(s) {
  const m = /^(\d{1,4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec(String(s).trim());
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] - 1 : 0, d = m[3] ? +m[3] : 1;
  const ms = utc(y, mo, d), back = new Date(ms);
  if (back.getUTCMonth() !== mo || back.getUTCDate() !== d) return null;
  return { t: toTime(ms), precision: m[3] ? 'day' : m[2] ? 'month' : 'year', y, m: mo, d };
}
export const formatDate = p => (p.precision === 'year' ? String(p.y) : p.precision === 'month' ? `${MONTHS[p.m]} ${p.y}` : `${p.d} ${MONTHS[p.m]} ${p.y}`);

/** Events in time order, each with its parsed date. Events with a date that cannot be read are left out. */
export const sortEvents = events => events.map(e => ({ ...e, when: parseDate(e.date) })).filter(e => e.when).sort((a, b) => a.when.t - b.when.t);

const UNITS = [['y', 500], ['y', 200], ['y', 100], ['y', 50], ['y', 20], ['y', 10], ['y', 5], ['y', 2], ['y', 1], ['m', 6], ['m', 3], ['m', 1], ['d', 10], ['d', 5], ['d', 1]];
const years = ([u, n]) => (u === 'y' ? n : u === 'm' ? n / 12 : n / 365.25);

function marks([unit, n], from, to) {
  const out = [], a = new Date(toMs(from)), y0 = a.getUTCFullYear();
  if (unit === 'y') for (let y = Math.ceil(from / n) * n; y <= to; y += n) out.push({ t: y, label: String(y) });
  else if (unit === 'm') for (let i = 0, t; (t = toTime(utc(y0, i * n))) <= to; i++) {
    if (t < from) continue;
    const d = new Date(utc(y0, i * n)); out.push({ t, label: d.getUTCMonth() ? `${MONTHS[d.getUTCMonth()].slice(0, 3)}` : String(d.getUTCFullYear()) });
  } else for (let y = y0, m = a.getUTCMonth(); toTime(utc(y, m)) <= to; m === 11 ? (y++, m = 0) : m++) for (let d = 1; d <= (n === 1 ? 31 : 30 - n + 1); d += n) {
    const ms = utc(y, m, d), t = toTime(ms);
    if (new Date(ms).getUTCMonth() === m && t >= from && t <= to) out.push({ t, label: `${d} ${MONTHS[m].slice(0, 3)}` });
  }
  return out;
}

/** Labelled marks at least `room` px apart, small ones at least 7 px apart. */
export function ticks(from, to, length, room = 90) {
  const px = u => years(u) * length / (to - from);
  let i = UNITS.length - 1;
  while (i > 0 && px(UNITS[i]) < room) i--;
  const major = UNITS[i];
  let minor = major;
  for (let j = i + 1; j < UNITS.length; j++) if (px(UNITS[j]) >= 7) minor = UNITS[j];
  const big = marks(major, from, to), seen = new Set(big.map(m => m.t.toFixed(5)));
  return [...marks(minor, from, to).filter(m => !seen.has(m.t.toFixed(5))).map(m => ({ t: m.t })), ...big.map(m => ({ ...m, major: true }))];
}

/**
 * Places a tag for every event in view. Pins stay at their true dates; only tags are nudged to stay on the page.
 * `lanes` is a list of { side, level }. A tag never covers another tag or another tag's leader; when no lane will take an
 * event it is gathered into the tag before it. Returns [{ events, pos, at, lane }] with pos the pin and at the tag's start.
 */
export function place(events, { from, to, length, size, lanes, gap = 12, push = 0, pad = 0 }) {
  const groups = [], edge = -pad;
  for (const e of events) {
    if (e.when.t < from || e.when.t > to) continue;
    const pos = (e.when.t - from) / (to - from) * length;
    let done = false;
    for (let n = 0; n < lanes.length && !done; n++) {
      const k = (groups.length + n) % lanes.length, lane = lanes[k];
      let at = Math.min(Math.max(pos - size / 2, edge), length + pad - size);
      const before = groups.filter(g => g.lane === k).at(-1);
      if (before && at < before.at + size + gap) at = before.at + size + gap;
      if (at - (pos - size / 2) > push && at > Math.max(edge, pos - size / 2) + push) continue;
      if (at + size > length + pad + .5 || pos < at - push || pos > at + size + push) continue;
      const clash = groups.some(g => lanes[g.lane].side === lane.side && (
        (lanes[g.lane].level < lane.level && pos > g.at - 6 && pos < g.at + size + 6) ||
        (lanes[g.lane].level > lane.level && g.pos > at - 6 && g.pos < at + size + 6)));
      if (clash) continue;
      groups.push({ events: [e], pos, at, lane: k }); done = true;
    }
    if (!done && groups.length) groups.at(-1).events.push(e);
    else if (!done) groups.push({ events: [e], pos, at: Math.min(Math.max(pos - size / 2, edge), length + pad - size), lane: 0 });
  }
  return groups;
}

/** "4 events, 1942" or "3 events, 1918 to 1924". */
export function gathered(events) {
  const a = events[0].when.y, b = events.at(-1).when.y;
  return `${events.length} events, ${a === b ? a : `${a} to ${b}`}`;
}

/** Where to zoom in: the middle, or the nearest event when the middle would show nothing. */
export function aim(events, mid, half) {
  if (!events.length || events.some(e => Math.abs(e.when.t - mid) <= half * .8)) return mid;
  return events.reduce((best, e) => (Math.abs(e.when.t - mid) < Math.abs(best - mid) ? e.when.t : best), events[0].when.t);
}

/** The view that shows a group apart, or null when its dates are all the same and no zoom would part them. */
export function closer(events, minSpan = 10 / 365.25) {
  const a = events[0].when.t, b = events.at(-1).when.t;
  if (b - a < 1e-6) return null;
  const span = Math.max((b - a) * 1.4, minSpan), mid = (a + b) / 2;
  return { from: mid - span / 2, to: mid + span / 2 };
}

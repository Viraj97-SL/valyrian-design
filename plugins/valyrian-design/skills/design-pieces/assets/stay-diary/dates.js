// Nights, prices and rules. A date here is a calendar day written 'YYYY-MM-DD', never a moment in
// time, and sums are done in whole days, so no time zone or clock change can move a night.
// YOUR SERVER MUST CHECK THE STAY AGAIN: prices and closed days change while a page is open.

const DAY = 864e5;
/** Days since 1970, or NaN for anything that is not a real date. */
export function num(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).toISOString().slice(0, 10) === iso ? t / DAY : NaN;
}
export const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const add = (d, days) => iso(num(d) + days);
/** Today where the person is (toISOString would give London's idea of today, or tomorrow's). */
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
/** 0 is Monday. */
export const weekday = (d) => (num(d) + 3) % 7;
export const monthLength = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
export function addMonths(d, by) {
  const [y, m, day] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + by, 1));
  return iso(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(day, monthLength(t.getUTCFullYear(), t.getUTCMonth() + 1))) / DAY);
}

const within = (d, r) => (typeof r === 'string' ? d === r : d >= r.from && d <= r.to);

/**
 * rules: {
 *   today, max,                       // first and last day that can be chosen
 *   closed: ['2027-03-01', { from, to }],          // nights the house is shut, both ends included
 *   booked: [{ from, to }],           // another guest's arrival and departure: that last day is free again
 *   minNights: 2 or { default: 1, ranges: [{ from, to, nights }] }, // judged on the arrival day
 *   maxNights,
 *   price: 95 or { default, weekend, ranges: [{ from, to, price }], dates: { day: price } } // weekend: Friday and Saturday nights
 * }
 */
export function rulesFrom(o = {}) {
  const now = o.today ?? today();
  const r = { today: now, max: o.max ?? addMonths(now, 18), closed: o.closed ?? [], booked: o.booked ?? [], maxNights: o.maxNights ?? 28, price: o.price ?? null, minNights: o.minNights ?? 1 };
  r.shut = (d) => (d < r.today ? 'past' : d > r.max ? 'far' : r.closed.some((c) => within(d, c)) ? 'closed' : r.booked.some((b) => d >= b.from && d < b.to) ? 'booked' : '');
  r.priceOf = (d) => {
    const p = r.price;
    if (p == null || typeof p === 'number') return p;
    return p.dates?.[d] ?? p.ranges?.find((x) => within(d, x))?.price ?? (p.weekend != null && (weekday(d) === 4 || weekday(d) === 5) ? p.weekend : p.default);
  };
  r.minFor = (d) => (typeof r.minNights === 'number' ? r.minNights : r.minNights.ranges?.find((x) => within(d, x))?.nights ?? r.minNights.default ?? 1);
  /** Could a stay of at least the shortest length begin here? '' or why not. */
  r.arrive = (d) => {
    const why = r.shut(d);
    if (why) return why;
    for (let k = 1; k < r.minFor(d); k++) if (r.shut(add(d, k))) return 'gap';
    return '';
  };
  return r;
}

/** { ok, code, nights, total, lines, min, night }. code says why not. */
export function checkStay(from, to, r) {
  const a = num(from), b = num(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return { ok: false, code: 'date' };
  const nights = b - a;
  if (r.shut(from)) return { ok: false, code: r.shut(from), night: from, nights };
  if (nights < 1) return { ok: false, code: 'order', nights };
  if (to > r.max) return { ok: false, code: 'far', night: to, nights };
  if (nights > r.maxNights) return { ok: false, code: 'long', nights, max: r.maxNights };
  const lines = [];
  for (let n = a; n < b; n++) {
    const d = iso(n), why = r.shut(d);
    if (why) return { ok: false, code: why, night: d, nights };
    lines.push({ night: d, price: r.priceOf(d) });
  }
  const min = r.minFor(from);
  if (nights < min) return { ok: false, code: 'short', nights, min };
  return { ok: true, code: '', nights, lines, total: lines.every((l) => l.price != null) ? lines.reduce((s, l) => s + l.price, 0) : null };
}

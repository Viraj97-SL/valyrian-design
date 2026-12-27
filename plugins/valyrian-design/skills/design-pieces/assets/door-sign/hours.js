/**
 * Opening hours, worked out in the shop's own time zone. No page, no timers, no network: `status(rules, now)`.
 *
 *   rules = {
 *     timeZone: 'Europe/London',
 *     hours: { mon: [['09:00', '17:30']], fri: [['17:00', '01:00']] },   // a close at or before the open runs past midnight
 *     holidays: ['2027-12-27', { date: '2027-08-30', hours: [['10:00', '14:00']] }],   // dates are the shop's own
 *   }
 *
 * The client supplies bank holidays: nothing about any country's calendar is assumed here.
 */
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const formats = new Map();
function format(timeZone) {
  if (!formats.has(timeZone)) formats.set(timeZone, new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  return formats.get(timeZone);
}
/** The wall clock in a zone at an instant, as if it were UTC, so that two can be compared. */
export function wallTime(instant, timeZone) {
  const p = Object.fromEntries(format(timeZone).formatToParts(instant).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}
/**
 * The instant at which the zone's clocks read `wall`. When the clocks go back the time happens twice and `late`
 * picks the second; when they go forward it never happens and the moment the clocks jump past it is used.
 */
export function instant(wall, timeZone, late = false) {
  const DAY = 864e5;
  const offsets = [-DAY, DAY].map(d => wallTime(new Date(wall + d), timeZone) - (wall + d));
  const found = [...new Set(offsets)].map(o => wall - o).filter(t => wallTime(new Date(t), timeZone) === wall).sort((a, b) => a - b);
  if (found.length) return new Date(late ? found[found.length - 1] : found[0]);
  return new Date(wall - Math.min(...offsets));
}
function minutes(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text);
  const value = m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  if (!(value >= 0 && value <= 1440) || Number(m?.[2]) > 59) throw new RangeError(`opening hours: "${text}" is not a time like 09:00`);
  return value;
}
/** The spans for one of the shop's dates (given as UTC midnight). */
function spansFor(rules, day) {
  const iso = new Date(day).toISOString().slice(0, 10);
  const special = (rules.holidays || []).find(h => (typeof h === 'string' ? h : h.date) === iso);
  if (special !== undefined) return typeof special === 'string' ? [] : special.hours || [];
  return (rules.hours || {})[DAYS[new Date(day).getUTCDay()]] || [];
}
/** Where the earliest span ends once every span that touches it has been joined on. */
function reach(spans) {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  let end = sorted[0][1];
  for (const [a, b] of sorted) if (a <= end && b > end) end = b;
  return end;
}
/**
 * { open, closesAt, opensAt } with Dates or null. `closesAt` is set while open (spans that touch are joined);
 * `opensAt` is the next opening while closed, or null when there is none within a year.
 */
export function status(rules, now = new Date()) {
  const zone = rules.timeZone || 'UTC', DAY = 864e5;
  const today = Math.floor(wallTime(now, zone) / DAY) * DAY, spans = [];
  for (let i = -1; i <= 370; i++) {
    const day = today + i * DAY;
    for (const [from, to] of spansFor(rules, day)) {
      const a = minutes(from), b = minutes(to);
      const start = instant(day + a * 6e4, zone).getTime();
      const end = instant(day + (b <= a ? b + 1440 : b) * 6e4, zone, true).getTime();
      if (end > start && end > now.getTime()) spans.push([start, end]);
    }
    // Two days past the run of spans that touch, nothing later can change the answer.
    if (i > 1 && spans.length && day > reach(spans) + 2 * DAY) break;
  }
  if (!spans.length) return { open: false, closesAt: null, opensAt: null };
  const start = Math.min(...spans.map(s => s[0]));
  if (start > now.getTime()) return { open: false, closesAt: null, opensAt: new Date(start) };
  const end = reach(spans);
  // Open with no end in sight (round the clock): no closing time to print.
  return { open: true, closesAt: end - now.getTime() > 14 * DAY ? null : new Date(end), opensAt: null };
}
/** "17:30", "tomorrow 09:00", "Monday 09:00" or "Monday 4 January 09:00", in the shop's zone. */
export function when(date, now, timeZone, locale = 'en-GB', words = { tomorrow: 'tomorrow' }) {
  const DAY = 864e5, days = Math.floor(wallTime(date, timeZone) / DAY) - Math.floor(wallTime(now, timeZone) / DAY);
  const say = o => new Intl.DateTimeFormat(locale, { timeZone, ...o }).format(date);
  const clock = say({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  // Past midnight but within a few hours, the clock time alone is what people say.
  if (days === 0 || date - now < 12 * 36e5 && days === 1 && wallTime(date, timeZone) % DAY < 6 * 36e5) return clock;
  if (days === 1) return `${words.tomorrow} ${clock}`;
  return `${say(days < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' })} ${clock}`;
}

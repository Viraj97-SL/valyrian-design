/**
 * When will the site be back? No page, no timers: `back({ until, timeZone }, now)`.
 * `until` is the wall clock in `timeZone`, as '2027-01-04T15:00', or a full instant with Z or an offset.
 */
function wall(instant, timeZone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(instant).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}

export function moment(until, timeZone = 'UTC') {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?$/.exec(String(until));
  if (!m) throw new RangeError(`wet paint: "${until}" is not a time like 2027-01-04T15:00`);
  if (m[8]) return new Date(until);
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Ask the zone how far it is from UTC around then, and keep the earliest instant that reads as asked.
  const offsets = [-864e5, 864e5].map((d) => wall(new Date(want + d), timeZone) - (want + d));
  const hits = offsets.map((o) => want - o).filter((t) => wall(new Date(t), timeZone) === want).sort((a, b) => a - b);
  return new Date(hits.length ? hits[0] : want - Math.min(...offsets));
}

/** { passed, days, hours, minutes, at } */
export function back({ until, timeZone = 'UTC' }, now = new Date()) {
  const at = moment(until, timeZone);
  const left = Math.ceil((at - now) / 6e4);
  if (!(left > 0)) return { passed: true, days: 0, hours: 0, minutes: 0, at };
  return { passed: false, days: Math.floor(left / 1440), hours: Math.floor(left / 60) % 24, minutes: left % 60, at };
}

export function inWords({ days, hours, minutes }) {
  const n = (v, word) => (v ? `${v} ${word}${v === 1 ? '' : 's'}` : '');
  const parts = days ? [n(days, 'day'), n(hours, 'hour')] : [n(hours, 'hour'), n(minutes, 'minute')];
  return `in ${parts.filter(Boolean).join(' and ')}`;
}

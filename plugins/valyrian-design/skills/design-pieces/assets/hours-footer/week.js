/**
 * The pieces of a week the footer draws, on top of hours.js. No page, no timers.
 * Everything is in the shop's own dates and clock, never the visitor's.
 */
import { wallTime } from './hours.js';

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY = 864e5;
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** Spans of one date as minutes from that date's midnight. A close at or before the open runs past midnight. */
export function spansOn(rules, day) {
  const iso = new Date(day).toISOString().slice(0, 10);
  const special = (rules.holidays ?? []).find((h) => (typeof h === 'string' ? h : h.date) === iso);
  const list = special !== undefined ? (typeof special === 'string' ? [] : special.hours ?? []) : rules.hours?.[DAYS[new Date(day).getUTCDay()]] ?? [];
  return { holiday: special !== undefined, spans: list.map(([a, b]) => [mins(a), mins(b) <= mins(a) ? mins(b) + 1440 : mins(b)]).sort((x, y) => x[0] - y[0]) };
}

/**
 * Seven rows, Monday first, for the week holding the "service day", and where the thread goes.
 * After midnight, while last night's opening still runs, the service day is still yesterday.
 */
export function week(rules, now = new Date()) {
  const wall = wallTime(now, rules.timeZone ?? 'UTC');
  let day = Math.floor(wall / DAY) * DAY, minute = (wall - day) / 6e4;
  const late = spansOn(rules, day - DAY).spans.some(([a, b]) => minute + 1440 >= a && minute + 1440 < b);
  if (late) { day -= DAY; minute += 1440; }
  const monday = day - ((new Date(day).getUTCDay() + 6) % 7) * DAY;
  const rows = Array.from({ length: 7 }, (_, i) => {
    const date = monday + i * DAY;
    return { key: DAYS[new Date(date).getUTCDay()], date, today: date === day, ...spansOn(rules, date) };
  });
  const all = rows.flatMap((r) => r.spans);
  const from = all.length ? Math.floor(Math.min(...all.map((s) => s[0])) / 60 - 1) : 7;
  const to = all.length ? Math.ceil(Math.max(...all.map((s) => s[1])) / 60 + 1) : 19;
  return { rows, minute, from: Math.max(0, from) * 60, to: to * 60 };
}

export const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;

/** schema.org opening hours from the same rules, for search engines. */
export function structured({ name, address, phone, rules }) {
  const names = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  const weekly = Object.entries(names).flatMap(([key, day]) => (rules.hours?.[key] ?? []).map(([opens, closes]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: day, opens, closes })));
  const special = (rules.holidays ?? []).flatMap((h) => {
    const date = typeof h === 'string' ? h : h.date, spans = typeof h === 'string' ? [] : h.hours ?? [];
    const base = { '@type': 'OpeningHoursSpecification', validFrom: date, validThrough: date };
    // Opening and closing both at 00:00 is how a closed day is written.
    return spans.length ? spans.map(([opens, closes]) => ({ ...base, opens, closes })) : [{ ...base, opens: '00:00', closes: '00:00' }];
  });
  return { '@context': 'https://schema.org', '@type': 'LocalBusiness', name, ...(address && { address }), ...(phone && { telephone: phone }), openingHoursSpecification: weekly, ...(special.length && { specialOpeningHoursSpecification: special }) };
}

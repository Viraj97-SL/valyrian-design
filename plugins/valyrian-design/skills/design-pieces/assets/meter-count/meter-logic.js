/**
 * The rules of meter-count, with no page in sight, so they can be tested on their own.
 *   A number is only shown with a source and the date it was read.
 *   The drums roll from the last known value to the true one, never up from zero for show.
 */
export const MAX_DIGITS = 10;

/** `{ name, date: 'YYYY-MM-DD', url? }` as it is, or the reason it will not do. */
export function checkSource(source) {
  const name = String(source?.name ?? '').trim(), date = String(source?.date ?? '').trim();
  if (!name) return { ok: false, reason: 'no source. Pass source: { name, date }.' };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const real = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().slice(0, 10) === date;
  if (!real) return { ok: false, reason: 'the source has no date it was read, written as YYYY-MM-DD.' };
  const url = /^(https?:|\/|\.\/|\.\.\/|#)/.test(source.url ?? '') ? String(source.url) : '';
  return { ok: true, name, date, url };
}
/** The value as whole units of its last decimal place, or null when it is not a number a meter can show. */
export function toUnits(value, decimals = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const units = Math.round(value * 10 ** decimals);
  return units < 10 ** MAX_DIGITS ? units : null;
}
/** Where the roll starts: a value given by the page, else the one remembered, else the true one (no roll). */
export function startUnits(to, previous, remembered) {
  for (const v of [previous, remembered]) if (Number.isInteger(v) && v >= 0 && v < 10 ** MAX_DIGITS) return v;
  return to;
}
export const drumCount = (from, to, decimals = 0, least = 5) =>
  Math.min(MAX_DIGITS, Math.max(least, decimals + 1, String(from).length, String(to).length));
/**
 * The position of each drum, most significant first, 0 to 10, for a value `v` that may be part way between
 * two units. Like a real counter, a drum only turns while every drum to its right is passing from 9 to 0.
 */
export function drums(v, count) {
  return Array.from({ length: count }, (_, i) => {
    const place = 10 ** (count - 1 - i), whole = Math.floor(v / place);
    const turn = place === 1 ? v - whole : Math.max(0, (v % place) - (place - 1));
    return ((whole % 10) + turn) % 10;
  });
}
export const rollMs = (from, to) => (from === to ? 0 : Math.round(Math.min(2800, 900 + 450 * Math.log10(Math.abs(to - from)))));
export const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const between = (from, to, t) => (t >= 1 ? to : from + (to - from) * ease(t));
export const format = (units, decimals = 0, locale = 'en-GB') =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(units / 10 ** decimals);
export const formatDate = (iso, locale = 'en-GB') =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

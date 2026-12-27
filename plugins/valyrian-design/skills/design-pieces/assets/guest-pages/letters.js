/** What may be printed as a quotation. No DOM. */
const NEEDED = ['quote', 'name', 'date', 'source'];

/** Keeps the letters that have words, a name, a date and a source. The rest are reported, never filled in. */
export function check(items = []) {
  const kept = [], refused = [];
  items.forEach((item, index) => {
    const missing = NEEDED.filter((k) => !String(item?.[k] ?? '').trim());
    if (missing.length) refused.push({ index, missing }); else kept.push(item);
  });
  return { kept, refused };
}

/** '2026-05-14' becomes '14 May 2026'. Anything else is printed as written. */
export function day(text, locale = 'en-GB') {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(text).trim());
  if (!m) return String(text);
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (date.getUTCMonth() !== +m[2] - 1) return String(text);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

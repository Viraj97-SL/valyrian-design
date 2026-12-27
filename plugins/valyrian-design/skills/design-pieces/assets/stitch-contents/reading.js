/** Words, minutes and how far the reader is. No page, no DOM. */

/** Words in a text, in any script the browser can split. */
export function countWords(text, locale) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) { let n = 0; for (const s of new Intl.Segmenter(locale, { granularity: 'word' }).segment(text)) if (s.isWordLike) n++; return n; }
  return (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || []).length;
}
export const minutes = (words, wpm = 220) => (words > 0 ? Math.max(1, Math.round(words / wpm)) : 0);

/**
 * Where the reading line is, in page pixels. It sits a quarter of the way down the window, and slides to the foot
 * over the last screenful so that the end of the article can be reached.
 */
export function readingLine(scroll, view, end) {
  const left = Math.max(0, end - scroll - view);
  return scroll + view * (left >= view ? .25 : .25 + .75 * (1 - left / view));
}

/** How much of each section is behind the line, 0 to 1. `tops` are section starts in order, `end` the end of the last. */
export function fractions(tops, end, line) {
  return tops.map((top, i) => {
    const next = tops[i + 1] ?? end;
    return next > top ? Math.min(1, Math.max(0, (line - top) / (next - top))) : line >= top ? 1 : 0;
  });
}

/** The section being read: the last one that has begun. */
export const current = f => Math.max(0, f.reduce((a, v, i) => (v > 0 ? i : a), 0));

/** Heights of the rows: in proportion to their words, but never too small to read or tap. They add up to `total` when they can. */
export function rows(words, total, least = 48) {
  const small = new Set();
  for (;;) {
    const rest = words.reduce((s, w, i) => s + (small.has(i) ? 0 : w), 0), room = total - small.size * least;
    const out = words.map((w, i) => (small.has(i) ? least : rest ? w / rest * room : least));
    const more = out.findIndex((h, i) => !small.has(i) && h < least);
    if (more < 0) return out;
    small.add(more);
  }
}

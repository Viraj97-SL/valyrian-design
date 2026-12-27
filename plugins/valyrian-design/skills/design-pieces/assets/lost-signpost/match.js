/**
 * Which pages did a mistyped address mean? No page, no network: `closest(path, pages)`.
 *
 *   pages = [{ title: 'Prices', path: '/prices', words: ['cost', 'fees'] }]   // `words` are optional other names
 *
 * Returns at most `limit` pages, best first, and nothing at all when no page is close enough: a wrong
 * guess stated with confidence is worse than saying there is none.
 */
export function words(text) {
  let s = String(text ?? '');
  try { s = decodeURIComponent(s); } catch { /* a stray % stays as typed */ }
  s = s.split(/[?#]/)[0].replace(/\.(html?|php|aspx?)$/i, '');
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 12).map((w) => w.slice(0, 40));
}

/** Edit distance that counts two swapped neighbours as one slip. */
export function distance(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/** 0 to 1: how alike two single words are. A beginning of three letters or more counts for something. */
export function alike(a, b) {
  if (a === b) return 1;
  const plain = 1 - distance(a, b) / Math.max(a.length, b.length);
  const short = Math.min(a.length, b.length);
  return short >= 3 && (a.startsWith(b) || b.startsWith(a)) ? Math.max(plain, .72) : plain;
}

export function score(path, page) {
  const typed = words(path);
  if (!typed.length) return 0;
  const names = [...new Set([...words(page.path), ...words(page.title), ...(page.words ?? []).flatMap(words)])];
  if (!names.length) return 0;
  const each = typed.map((t) => Math.max(...names.map((n) => alike(t, n))));
  const joined = Math.max(alike(typed.join(''), words(page.path).join('') || names[0]), alike(typed.join(''), words(page.title).join('') || names[0]));
  // The last word of an address says most about which page was meant.
  const mean = each.reduce((s, x, i) => s + x * (i === each.length - 1 ? 2 : 1), 0) / (each.length + 1);
  return Math.max(joined, mean);
}

export function closest(path, pages, { limit = 3, floor = .55 } = {}) {
  return (pages ?? []).map((page, order) => ({ page, order, score: score(path, page) }))
    .filter((x) => x.score >= floor)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit).map((x) => x.page);
}

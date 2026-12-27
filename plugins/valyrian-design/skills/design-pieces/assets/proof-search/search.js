/** The search itself: no page, no DOM. Forgives up to two slips in a whole query, and says how each was mended. */

/** Lower case without Latin accents. Only U+0300 to U+036F is dropped, so vowel signs in Sinhala, Tamil and others stay. */
export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').normalize('NFC');

/** Words of a text with where they sit in it. */
export function words(text) {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu)].map(m => ({ raw: m[0], at: m.index, key: fold(m[0].replace(/['’]/g, '')) }));
}

/** One slip for three to five letters, two from six, none for one or two. */
export const budget = n => (n < 3 ? 0 : n < 6 ? 1 : 2);

/**
 * Damerau-Levenshtein between what was typed and a word, allowing the word to be longer when `prefix` (still typing).
 * Returns { d, len } where len is how much of the word was used, or null when more than `max` slips.
 */
export function distance(typed, word, max, prefix = false) {
  const a = [...typed], b = [...word];
  if (a.length - b.length > max || (!prefix && b.length - a.length > max)) return null;
  let two, one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, two[j - 2] + 1);
      row[j] = v; if (v < best) best = v;
    }
    if (best > max) return null;
    two = one; one = row;
  }
  let d = one[b.length], len = b.length;
  if (prefix) for (let j = Math.max(1, a.length - max); j < b.length; j++) if (one[j] < d) { d = one[j]; len = j; }
  return d <= max ? { d, len } : null;
}

/**
 * The slips between `typed` and `meant`, as proofreader's marks on the typed text. Positions count code points of `typed`.
 *   { kind: 'extra', at } · { kind: 'missing', at, ch } · { kind: 'wrong', at, ch } · { kind: 'swap', at }
 */
export function mend(typed, meant) {
  const a = [...typed], b = [...meant], n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  const swapped = (i, j) => i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2];
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (swapped(i, j)) t[i][j] = Math.min(t[i][j], t[i - 2][j - 2] + 1);
  }
  const out = [];
  for (let i = n, j = m; i || j;) {
    if (i && j && a[i - 1] === b[j - 1] && t[i][j] === t[i - 1][j - 1]) { i--; j--; }
    else if (swapped(i, j) && t[i][j] === t[i - 2][j - 2] + 1) { out.push({ kind: 'swap', at: i - 2 }); i -= 2; j -= 2; }
    // a doubled letter: strike the earlier of the two, as a proofreader would
    else if (i && t[i][j] === t[i - 1][j] + 1) { let k = i - 1; while (k > 0 && a[k - 1] === a[k]) k--; out.push({ kind: 'extra', at: k }); i--; }
    else if (j && t[i][j] === t[i][j - 1] + 1) { out.push({ kind: 'missing', at: i, ch: b[j - 1] }); j--; }
    else { out.push({ kind: 'wrong', at: i - 1, ch: b[j - 1] }); i--; j--; }
  }
  return out.reverse();
}

/** pages: [{ title, href, section, text, keywords }]. Built once; each search then looks only at the distinct words. */
export function index(pages) {
  const vocab = new Map();
  const add = (w, page, weight) => {
    let e = vocab.get(w.key); if (!e) vocab.set(w.key, e = new Map());
    if (!(e.get(page) >= weight)) e.set(page, weight);
  };
  pages.forEach((p, i) => {
    words(p.title).forEach(w => add(w, i, 3));
    words([p.keywords, p.section].flat().filter(Boolean).join(' ')).forEach(w => add(w, i, 2));
    words(p.text || '').forEach(w => add(w, i, 1));
  });
  return { pages, vocab };
}

/**
 * Returns { hits: [{ page, i, slips, score, words: Set of matched keys }], fixes: [{ at, typed, meant, marks }], meant, slips }.
 * Every word of the query must be found, with no more than two slips in all.
 */
export function search({ pages, vocab }, query, limit = 6) {
  const q = words(query), none = { hits: [], fixes: [], meant: query, slips: 0, total: 0 };
  if (!q.length) return none;
  const found = q.map((w, k) => {
    const typing = k === q.length - 1 && w.at + w.raw.length === query.length, max = budget([...w.key].length), per = new Map();
    for (const [key, where] of vocab) {
      const exact = key.startsWith(w.key);
      const r = exact ? { d: 0, len: [...w.key].length } : max ? distance(w.key, key, max, typing) : null;
      if (!r) continue;
      const whole = r.len === [...key].length;
      for (const [page, weight] of where) {
        const score = weight * 10 + (whole ? 5 : 0) - r.d * 40 - key.length / 100, old = per.get(page);
        if (!old || score > old.score) per.set(page, { score, d: r.d, key, len: r.len });
      }
    }
    return per;
  });
  const hits = [];
  for (const [i] of found[0]) {
    const each = found.map(per => per.get(i));
    if (each.some(e => !e)) continue;
    const slips = each.reduce((s, e) => s + e.d, 0);
    if (slips <= 2) hits.push({ i, page: pages[i], slips, score: each.reduce((s, e) => s + e.score, 0), each, words: new Set(each.map(e => e.key)) });
  }
  if (!hits.length) return none;
  hits.sort((a, b) => a.slips - b.slips || b.score - a.score || a.i - b.i);
  const top = hits[0];
  const fixes = [];
  let meant = query;
  for (let k = q.length - 1; k >= 0; k--) {
    const e = top.each[k], w = q[k];
    if (!e.d) continue;
    const target = [...e.key].slice(0, e.len).join('');
    // marks are placed on the raw letters; folding keeps one letter for one in all but ß, æ and apostrophes
    fixes.unshift({ at: w.at, typed: w.raw, meant: target, marks: mend([...w.raw].map(c => fold(c)[0] || c).join(''), target) });
    meant = meant.slice(0, w.at) + target + meant.slice(w.at + w.raw.length);
  }
  return { hits: hits.slice(0, limit), total: hits.length, fixes, meant, slips: top.slips };
}

/** The one sentence a screen reader hears. */
export function sentence(query, result) {
  if (!query.trim()) return '';
  if (!result.hits.length) return `Nothing close to “${query.trim()}”. Choose a section instead.`;
  const n = result.total === 1 ? '1 page' : `${result.total} pages`;
  return result.slips ? `Showing ${result.meant.trim()}, ${n}. ${result.slips === 1 ? '1 slip' : '2 slips'} mended.` : `${n} found.`;
}

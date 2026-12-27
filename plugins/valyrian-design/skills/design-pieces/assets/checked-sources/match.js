/**
 * Is the quoted passage really in the document?
 *   exact:  the same words, once spacing, quotation marks and dashes are written one way.
 *   close:  most of the words are there but some differ; `diff` shows which.
 *   absent: no passage like it.
 * A match says the words are there. It says nothing about whether they support a claim.
 */
const SINGLE = new Set('\u2018\u2019\u201a\u201b\u2032`\u00b4');
const DOUBLE = new Set('\u201c\u201d\u201e\u201f\u2033\u00ab\u00bb');
const DASH = new Set('\u2010\u2011\u2012\u2013\u2014\u2015\u2212');
const GONE = /[\u00ad\u200b-\u200d\u2060\ufeff]/;

/** Normalised text, with `at[i]` giving where character i began in the original. */
export function normalise(text) {
  let out = '';
  const at = [];
  let i = 0, space = false;
  for (const ch of String(text)) {
    if (/\s/.test(ch)) space = out.length > 0;
    else if (!GONE.test(ch)) {
      const c = SINGLE.has(ch) ? "'" : DOUBLE.has(ch) ? '"' : DASH.has(ch) ? '-' : ch.normalize('NFKC');
      if (space) { out += ' '; at.push(i - 1); space = false; }
      for (let k = 0; k < c.length; k++) at.push(i);
      out += c;
    }
    i += ch.length;
  }
  at.push(i);
  return { text: out, at };
}

const end = (original, at, last) => { const from = at[last]; return from + String.fromCodePoint(original.codePointAt(from)).length; };

/** Words with their place in the normalised text. The key ignores case and punctuation round the word. */
function words(text) {
  return [...text.matchAll(/\S+/g)].map((m) => ({ raw: m[0], key: m[0].toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '') || m[0], start: m.index, end: m.index + m[0].length }));
}

/** Best stretch of `doc` words for the `quote` words: edit distance with a free start and end in the document. */
function nearest(quote, doc) {
  const m = quote.length;
  let prev = Array.from({ length: m + 1 }, (_, i) => i), from = new Array(m + 1).fill(0);
  let best = { cost: m, start: 0, end: 0 };
  for (let j = 1; j <= doc.length; j++) {
    const cur = [0], start = [j];
    for (let i = 1; i <= m; i++) {
      const same = quote[i - 1].key === doc[j - 1].key ? 0 : 1;
      let c = prev[i - 1] + same, s = from[i - 1];
      if (prev[i] + 1 < c) { c = prev[i] + 1; s = from[i]; }
      if (cur[i - 1] + 1 < c) { c = cur[i - 1] + 1; s = start[i - 1]; }
      cur.push(c); start.push(s);
    }
    prev = cur; from = start;
    if (cur[m] < best.cost) best = { cost: cur[m], start: start[m], end: j };
  }
  return best;
}

/** Word differences between the quote and the passage: same, quoted (only in the quote), document (only in the document). */
export function diff(quote, passage) {
  const a = words(normalise(quote).text), b = words(normalise(passage).text);
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) d[i][j] = a[i].key === b[j].key ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const out = [];
  const add = (type, w) => { const last = out.at(-1); if (last?.type === type) last.text += ` ${w}`; else out.push({ type, text: w }); };
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && a[i].key === b[j].key) { add('same', b[j].raw); i++; j++; }
    else if (j >= b.length || (i < a.length && d[i + 1][j] >= d[i][j + 1])) add('quoted', a[i++].raw);
    else add('document', b[j++].raw);
  }
  return out;
}

const cache = new WeakMap();
function prepared(doc) {
  if (typeof doc !== 'object') { const n = normalise(doc); return { ...n, original: String(doc), words: null }; }
  let p = cache.get(doc);
  if (!p || p.original !== doc.text) { p = { ...normalise(doc.text), original: doc.text, words: null }; cache.set(doc, p); }
  return p;
}

/**
 * @param {string} quote the words the model says it found
 * @param {string | {text: string}} doc the whole document as plain text
 * @param {number} [hint] the character offset the model reported, if any
 * @returns {{status:'exact'|'close'|'absent', start?:number, end?:number, count?:number, moved?:boolean, similarity?:number, diff?:object[]}}
 */
export function findPassage(quote, doc, hint, { threshold = 0.7 } = {}) {
  const q = normalise(quote ?? '').text;
  const p = prepared(doc);
  if (!q) return { status: 'absent' };
  const found = [];
  for (let i = p.text.indexOf(q); i !== -1 && found.length < 200; i = p.text.indexOf(q, i + 1)) {
    // A quote must not begin or end inside a word: "lease" is not found in "release".
    const inWord = (a, b) => /[\p{L}\p{N}]/u.test(a ?? '') && /[\p{L}\p{N}]/u.test(b ?? '');
    if (inWord(p.text[i - 1], q[0]) || inWord(q.at(-1), p.text[i + q.length])) continue;
    found.push({ start: p.at[i], end: end(p.original, p.at, i + q.length - 1) });
  }
  if (found.length) {
    const near = Number.isFinite(hint) ? found.reduce((a, b) => (Math.abs(b.start - hint) < Math.abs(a.start - hint) ? b : a)) : found[0];
    return { status: 'exact', ...near, count: found.length, moved: Number.isFinite(hint) && near.start !== hint };
  }
  const quoted = words(q);
  if (quoted.length < 4) return { status: 'absent' }; // too short to call anything "close"
  p.words ??= words(p.text);
  const best = nearest(quoted.slice(0, 400), p.words);
  const similarity = 1 - best.cost / Math.max(quoted.length, best.end - best.start);
  if (similarity < threshold || best.end <= best.start) return { status: 'absent' };
  const a = p.words[best.start].start, b = p.words[best.end - 1].end;
  const start = p.at[a], stop = end(p.original, p.at, b - 1);
  return { status: 'close', start, end: stop, similarity, diff: diff(quote, p.original.slice(start, stop)) };
}

const RANK = { exact: 0, close: 1, absent: 2 };

/** Checks every claim. A claim takes the worst status of its citations, so nothing is hidden. */
export function checkClaims(claims = [], documents = []) {
  return claims.map((claim) => {
    const citations = (claim.citations ?? []).map((c) => {
      const quote = c.quote ?? c.cited_text ?? '';
      const index = typeof c.document === 'string' ? documents.findIndex((d) => d.id === c.document) : (c.document ?? c.document_index ?? 0);
      const doc = documents[index];
      const match = doc ? findPassage(quote, doc, c.start ?? c.start_char_index) : { status: 'absent' };
      return { quote, document: doc ? index : -1, ...match };
    });
    const status = citations.length ? citations.reduce((s, c) => (RANK[c.status] > RANK[s] ? c.status : s), 'exact') : 'none';
    return { status, citations };
  });
}

/** Claude's Messages API content blocks with citations, as claims. Blocks without citations become claims too. */
export function fromClaude(content = []) {
  return content.filter((b) => b.type === 'text' && b.text.trim()).map((b) => ({ text: b.text.trim(), citations: b.citations ?? [] }));
}

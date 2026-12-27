/**
 * Markdown for answers that are still arriving. Text in, plain objects out: no HTML is ever read or written here,
 * so nothing a model says can become markup.
 *
 *   const s = createStream();
 *   s.append('**half a bol');   // -> [{ type: 'p', c: [{ t: 'strong', c: [...] }] }]
 *   s.end();                    // the last parse, with nothing assumed to be unfinished
 *
 * While `live`, only the very end of the text is treated as unfinished: an open fence or formula stays open,
 * a lone table header waits for its second line, `**bold` is already bold and `[text](htt` is only its text.
 * Blocks that can no longer change keep the same object from one append to the next, so a renderer can skip them.
 */
const DEPTH = 8;
const FENCE = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})\s*(.*)$/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*))?$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])(?:( {1,4})(.*)|\s*)$/;
const QUOTE = /^ {0,3}> ?(.*)$/;
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const BARE_MARKER = /^\s*(?:[-*+]|\d{1,9}[.)]?|#{1,6}|>|`{1,2}|~{1,2})\s*$/;

export const safeHref = url => {
  const u = url.trim().replace(/^<|>$/g, '');
  return /^(https?:\/\/|mailto:)/i.test(u) && !/[\u0000-\u0020"<>\\]/.test(u) ? u : null;
};

/* ---------- inline ---------- */

const space = c => c === undefined || /\s/.test(c);
const word = c => c !== undefined && /[\p{L}\p{N}]/u.test(c);
const run = (s, i) => { let n = 1; while (s[i + n] === s[i]) n++; return n; };

/** Where the run that closes an emphasis starts, or -1. Code spans are stepped over. */
function closer(s, from, mark, n) {
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '`') { const k = run(s, i), end = s.indexOf('`'.repeat(k), i + k); i = (end < 0 ? i : end) + k - 1; continue; }
    if (s[i] !== mark) continue;
    const k = run(s, i);
    if (i > from && !space(s[i - 1]) && (k === n || (k > n && (n > 1 || k === 3))) && !(mark === '_' && word(s[i + k]))) return i + k - n;
    i += k - 1;
  }
  return -1;
}
/** The bracket that matches the one at `i`, or -1. */
function match(s, i, open, shut) {
  for (let d = 0; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === open) d++;
    else if (s[i] === shut && !--d) return i;
  }
  return -1;
}
const wrap = (mark, n, c) => (mark === '~' ? { t: 'del', c } : n === 1 ? { t: 'em', c } : n === 2 ? { t: 'strong', c } : { t: 'strong', c: [{ t: 'em', c }] });

export function inline(s, live = false, depth = 0) {
  const out = [];
  let text = '';
  const flush = () => { if (text) { out.push({ t: 'text', v: text }); text = ''; } };
  const push = node => { flush(); out.push(node); };
  for (let i = 0; i < s.length; i++) {
    const c = s[i], next = s[i + 1];
    if (c === '\\') {
      if (next === '(') {
        const end = s.indexOf('\\)', i + 2);
        if (end > 0 || live) { push({ t: 'math', tex: s.slice(i + 2, end > 0 ? end : undefined) }); i = end > 0 ? end + 1 : s.length; continue; }
      }
      if (next === '\n') { push({ t: 'br' }); i++; continue; }
      if (next && /[!-/:-@[-`{-~]/.test(next)) { text += next; i++; continue; }
      if (next === undefined && live) continue;
      text += c;
    } else if (c === '\n') {
      if (text.endsWith('  ')) { text = text.trimEnd(); push({ t: 'br' }); } else text = text.trimEnd() + ' ';
    } else if (c === '`') {
      const n = run(s, i), fence = '`'.repeat(n);
      let end = s.indexOf(fence, i + n);
      while (end > 0 && s[end + n] === '`') end = s.indexOf(fence, end + run(s, end));
      if (end > 0) { push({ t: 'code', v: s.slice(i + n, end).replace(/\n/g, ' ').replace(/^ (.*) $/, '$1') }); i = end + n - 1; }
      else if (live) { if (i + n < s.length) push({ t: 'code', v: s.slice(i + n) }); break; }
      else { text += fence; i += n - 1; }
    } else if (c === '$') {
      // "$5 and $10" is money: a formula starts and ends against a character, and no digit follows it
      const n = next === '$' ? 2 : 1;
      let end = -1;
      if (n === 2) end = s.indexOf('$$', i + 2);
      else if (!space(next)) for (let j = i + 1; (j = s.indexOf('$', j)) > 0; j++) {
        if (s[j - 1] === '\\') continue;
        if (!space(s[j - 1]) && !/\d/.test(s[j + 1] ?? '')) end = j;
        break;
      }
      if (end > 0) { push({ t: 'math', tex: s.slice(i + n, end) }); i = end + n - 1; }
      else if (live && (n === 2 || next === '\\')) { push({ t: 'math', tex: s.slice(i + n) }); break; }
      else { text += '$'.repeat(n); i += n - 1; }
    } else if (c === '[' || (c === '!' && next === '[')) {
      const image = c === '!', open = i + (image ? 1 : 0), shut = match(s, open, '[', ']');
      if (shut < 0) {
        if (live && depth < DEPTH) { flush(); out.push(...inline(s.slice(open + 1), live, depth + 1)); break; }
        text += c; continue;
      }
      const label = s.slice(open + 1, shut);
      if (s[shut + 1] === '(') {
        const end = match(s, shut + 1, '(', ')');
        if (end > 0) {
          const href = safeHref(s.slice(shut + 2, end).split(/\s+["']/)[0]);
          // pictures are never fetched: an address in a model's answer could carry the conversation away
          const c2 = depth < DEPTH ? inline(label || (image ? 'picture' : href ?? ''), false, depth + 1) : [{ t: 'text', v: label }];
          if (href) push({ t: 'link', href, c: c2 }); else { flush(); out.push(...c2); }
          i = end; continue;
        }
        if (live && depth < DEPTH) { flush(); out.push(...inline(label, false, depth + 1)); break; }
      } else if (live && shut === s.length - 1) { flush(); out.push({ t: 'text', v: `[${label}]` }); break; }
      text += c;
    } else if (c === '<') {
      const end = s.indexOf('>', i), href = end > 0 ? safeHref(s.slice(i + 1, end)) : null;
      if (href) { push({ t: 'link', href, c: [{ t: 'text', v: href.replace(/^mailto:/i, '') }] }); i = end; }
      else text += c;
    } else if (c === '*' || c === '_' || c === '~') {
      const n = run(s, i), prev = s[i - 1], after = s[i + n];
      const can = n <= 3 && (c !== '~' || n === 2) && !space(after) && !(c === '_' && word(prev)) && depth < DEPTH;
      const end = can ? closer(s, i + n, c, n) : -1;
      if (end > 0) { push(wrap(c, n, inline(s.slice(i + n, end), false, depth + 1))); i = end + n - 1; }
      else if (live && i + n === s.length && (space(prev) || c !== '_')) break;
      else if (live && can && !(word(prev) && word(after))) { push(wrap(c, n, inline(s.slice(i + n), true, depth + 1))); break; }
      else { text += c.repeat(n); i += n - 1; }
    } else text += c;
  }
  flush();
  return out;
}

/* ---------- blocks ---------- */

export function cells(line) {
  const out = [''];
  let code = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\\' && line[i + 1] === '|') { out[out.length - 1] += '|'; i++; }
    else if (c === '|' && !code) out.push('');
    else { if (c === '`') code = !code; out[out.length - 1] += c; }
  }
  if (line.trimStart().startsWith('|')) out.shift();
  if (out.length > 1 && !out.at(-1).trim()) out.pop();
  return out.map(c => c.trim());
}
const piped = line => line.trimStart().startsWith('|');
const starts = (line, next) => FENCE.test(line) || HEADING.test(line) || QUOTE.test(line) || RULE.test(line) || piped(line)
  || /^ {0,3}(\$\$|\\\[)/.test(line) || /^ {0,3}(?:[-*+]|1[.)]) +\S/.test(line) || (next !== undefined && line.includes('|') && DIVIDER.test(next) && next.includes('-'));

/** Parses whole lines into blocks. Each block has `at`, the line it starts on. */
export function blocks(lines, live = false, depth = 0) {
  const out = [], n = lines.length;
  const last = i => live && i === n - 1;
  for (let i = 0; i < n;) {
    const line = lines[i], at = i;
    let m;
    if (!line.trim() || (last(i) && BARE_MARKER.test(line))) { i++; continue; }
    if ((m = FENCE.exec(line))) {
      const shut = new RegExp(`^ {0,3}${m[1][0]}{${m[1].length},}\\s*$`), body = [];
      let open = true;
      for (i++; i < n; i++) {
        if (shut.test(lines[i])) { open = false; i++; break; }
        if (last(i) && new RegExp(`^ {0,3}\\${m[1][0]}+$`).test(lines[i])) continue;
        body.push(lines[i]);
      }
      if (open && !live) while (body.length && !body.at(-1)) body.pop();
      out.push({ at, type: 'code', lang: m[2].trim().split(/\s+/)[0] ?? '', text: body.join('\n'), open });
    } else if ((m = /^ {0,3}(\$\$|\\\[)(.*)$/.exec(line))) {
      const shut = m[1] === '$$' ? '$$' : '\\]', body = [];
      let rest = m[2], open = true;
      for (;;) {
        const end = rest.indexOf(shut);
        if (end >= 0) { body.push(rest.slice(0, end)); open = false; i++; break; }
        body.push(rest);
        if (++i >= n) break;
        rest = lines[i];
      }
      let tex = body.join('\n').trim();
      if (open) tex = tex.replace(/(\$|\\)$/, '');
      out.push({ at, type: 'math', tex, open });
    } else if ((m = HEADING.exec(line))) {
      const c = inline((m[2] ?? '').replace(/\s+#+\s*$/, ''), last(i));
      if (c.length) out.push({ at, type: 'h', level: m[1].length, c });
      i++;
    } else if (RULE.test(line)) { out.push({ at, type: 'hr' }); i++; }
    else if ((m = QUOTE.exec(line)) && depth < DEPTH) {
      const body = [];
      while (i < n && (m = QUOTE.exec(lines[i]))) { body.push(m[1]); i++; }
      out.push({ at, type: 'quote', c: blocks(body, live && i === n, depth + 1) });
    } else if (line.includes('|') && ((i + 1 < n && DIVIDER.test(lines[i + 1]) && lines[i + 1].includes('-') && (lines[i + 1].includes('|') || piped(line)))
      || (live && piped(line) && (i === n - 1 || (i === n - 2 && /^[\s|:-]*$/.test(lines[i + 1])))))) {
      // a header with no second line yet is held back, so raw pipes are never shown and then swapped for a table
      if (i === n - 1 || (live && i === n - 2 && cells(lines[i + 1]).length < cells(line).length)) break;
      const head = cells(line), align = cells(lines[i + 1]).map(c => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : ''));
      const rows = [], bare = !piped(line);
      for (i += 2; i < n && lines[i].trim() && (bare ? lines[i].includes('|') : piped(lines[i])); i++) {
        const row = cells(lines[i]);
        rows.push(head.map((_, k) => inline(row[k] ?? '', last(i) && k === row.length - 1)));
      }
      out.push({ at, type: 'table', align: head.map((_, k) => align[k] ?? ''), head: head.map(c => inline(c)), rows });
    } else if ((m = ITEM.exec(line)) && depth < DEPTH) {
      const ordered = /\d/.test(m[2]), kind = m[2].at(-1), items = [];
      const list = { at, type: ordered ? 'ol' : 'ul', start: ordered ? parseInt(m[2], 10) : 1, items };
      while (i < n && (m = ITEM.exec(lines[i])) && !RULE.test(lines[i]) && (ordered ? /\d/.test(m[2]) && m[2].at(-1) === kind : m[2] === kind)) {
        const indent = m[1].length + m[2].length + (m[3]?.length ?? 1), body = [m[4] ?? ''];
        for (i++; i < n; i++) {
          const l = lines[i], lead = l.length - l.trimStart().length;
          if (!l.trim()) body.push('');
          else if (lead >= Math.min(indent, m[1].length + 2)) body.push(l.slice(Math.min(lead, indent)));
          else if (body.at(-1) && !starts(l, lines[i + 1]) && !ITEM.test(l)) body.push(l);
          else break;
        }
        while (body.length > 1 && !body.at(-1)) body.pop();
        const task = /^\[([ xX])\]\s+/.exec(body[0]);
        if (task) body[0] = body[0].slice(task[0].length);
        items.push({ task: task ? task[1] !== ' ' : null, c: blocks(body, live && i === n, depth + 1) });
      }
      out.push(list);
    } else {
      const body = [line.trimStart()];
      for (i++; i < n && lines[i].trim() && !starts(lines[i], lines[i + 1]) && !(last(i) && BARE_MARKER.test(lines[i])); i++) body.push(lines[i].trimStart());
      const held = i === n - 1 && live && BARE_MARKER.test(lines[i]);
      const c = inline(body.join('\n'), live && (i === n || held));
      if (c.length) out.push({ at, type: 'p', c });
    }
  }
  return out;
}

export const parse = (text, live = false) => blocks(String(text).replace(/\r/g, '').split('\n'), live);

/** Parses a growing text, reading again only from the last two blocks. */
export function createStream() {
  let text = '', from = 0, done = [], tail = [];
  const read = live => {
    const lines = text.slice(from).split('\n');
    tail = blocks(lines, live);
    if (live && tail.length > 2) {
      const keep = tail.length - 2, cut = tail[keep].at;
      done = done.concat(tail.slice(0, keep));
      from += lines.slice(0, cut).reduce((sum, l) => sum + l.length + 1, 0);
      tail = tail.slice(keep).map(b => ({ ...b, at: b.at - cut }));
    }
    return done.concat(tail);
  };
  return {
    get text() { return text; },
    append(chunk) { text += String(chunk).replace(/\r/g, ''); return read(true); },
    end: () => read(false),
    reset() { text = ''; from = 0; done = []; tail = []; },
  };
}

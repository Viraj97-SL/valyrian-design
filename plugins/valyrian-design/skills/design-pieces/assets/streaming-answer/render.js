/**
 * Blocks from md.js to the page. Everything is built with createElement and text nodes; no string is ever
 * read as markup. `update` changes only what changed, so selections, scrolled code and buttons stay put.
 */
import { tex } from './tex.js';
import { highlight } from './hl.js';

const h = (tag, a = {}, c = []) => ({ tag, a, c });
const MATH_NS = 'http://www.w3.org/1998/Math/MathML';

const spans = list => list.map(n => {
  if (n.t === 'text') return n.v;
  if (n.t === 'br') return h('br');
  if (n.t === 'code') return h('code', {}, [n.v]);
  if (n.t === 'math') return tex(n.tex);
  if (n.t === 'link') return h('a', { href: n.href, target: '_blank', rel: 'noopener noreferrer nofollow' }, spans(n.c));
  return h(n.t, {}, spans(n.c));
});
const textOf = list => list.map(n => n.v ?? n.tex ?? (n.c ? textOf(n.c) : '')).join('');

export function view(block) {
  switch (block.type) {
    case 'p': return h('p', {}, spans(block.c));
    case 'h': return h(`h${Math.min(6, block.level + 2)}`, { class: `md-h${block.level}` }, spans(block.c));
    case 'hr': return h('hr');
    case 'quote': return h('blockquote', {}, block.c.map(view));
    case 'ul': case 'ol': return h(block.type, block.type === 'ol' && block.start !== 1 ? { start: String(block.start) } : {}, block.items.map(item => {
      const inner = item.c.length && item.c[0].type === 'p' ? [...spans(item.c[0].c), ...item.c.slice(1).map(view)] : item.c.map(view);
      return h('li', item.task === null ? {} : { class: 'md-task' }, item.task === null ? inner : [h('span', { role: 'img', 'aria-label': item.task ? 'done' : 'not done' }, [item.task ? '☑ ' : '☐ ']), ...inner]);
    }));
    case 'code': return h('figure', { class: 'md-code' }, [
      h('figcaption', {}, [h('span', {}, [block.lang || 'code']), h('button', { type: 'button', 'data-copy': 'code' }, ['Copy'])]),
      h('pre', { tabindex: '0' }, [h('code', {}, highlight(block.text, block.lang).map(([k, v]) => (k ? h('span', { class: `md-${k}` }, [v]) : v)))])]);
    case 'math': return h('div', { class: 'md-math' }, [tex(block.tex, true)]);
    case 'table': {
      // widths are fixed from the headings, which arrive first, so the columns never move as rows fill in
      // the first column usually holds the names, so it gets more
      const weight = block.head.map((c, k) => Math.min(28, Math.max(k ? 7 : 15, textOf(c).length)));
      const sum = weight.reduce((a, b) => a + b, 0);
      const cell = (tag, c, k) => h(tag, block.align[k] ? { style: `text-align:${block.align[k]}` } : {}, spans(c));
      return h('div', { class: 'md-table', tabindex: '0', role: 'region', 'aria-label': 'Table' }, [h('table', { style: `min-width:${block.head.length * 5.5 + 3}em` }, [
        h('colgroup', {}, weight.map(w => h('col', { style: `width:${(w / sum * 100).toFixed(1)}%` }))),
        h('thead', {}, [h('tr', {}, block.head.map((c, k) => cell('th', c, k)))]),
        h('tbody', {}, block.rows.map(r => h('tr', {}, r.map((c, k) => cell('td', c, k)))))])]);
    }
    default: return h('p');
  }
}

/** The same node with a writing caret after its last words. Only the path to the caret is copied. */
export function withCaret(node) {
  const caret = h('span', { class: 'md-caret', 'aria-hidden': 'true' });
  const into = n => {
    if (n.tag === 'figure') return { ...n, c: [n.c[0], into(n.c[1])] };
    if (n.math || n.tag === 'hr' || n.tag === 'br' || n.a.class === 'md-math') return null;
    const last = n.c.at(-1);
    if (last && typeof last !== 'string' && !['code', 'span', 'a', 'br'].includes(last.tag)) {
      const inner = into(last);
      if (inner) return { ...n, c: [...n.c.slice(0, -1), inner] };
    }
    if (['ul', 'ol', 'table', 'thead', 'tbody', 'tr', 'colgroup'].includes(n.tag)) return null;
    return { ...n, c: [...n.c, caret] };
  };
  return into(node) ?? node;
}

export function create(node, doc) {
  if (typeof node === 'string') return doc.createTextNode(node);
  const el = node.math ? doc.createElementNS(MATH_NS, node.tag) : doc.createElement(node.tag);
  for (const k in node.a) el.setAttribute(k, node.a[k]);
  for (const c of node.c) el.appendChild(create(c, doc));
  return el;
}

export function patch(el, old, next, doc) {
  if (old === next) return el;
  if (typeof old === 'string' && typeof next === 'string') { if (old !== next) el.nodeValue = next; return el; }
  if (typeof old === 'string' || typeof next === 'string' || old.tag !== next.tag || !old.math !== !next.math) {
    const fresh = create(next, doc);
    el.parentNode.replaceChild(fresh, el);
    return fresh;
  }
  for (const k in old.a) if (!(k in next.a)) el.removeAttribute(k);
  for (const k in next.a) if (old.a[k] !== next.a[k]) el.setAttribute(k, next.a[k]);
  children(el, old.c, next.c, doc);
  return el;
}
function children(el, old, next, doc) {
  for (let i = 0; i < next.length; i++) {
    if (i < old.length) patch(el.childNodes[i], old[i], next[i], doc);
    else el.appendChild(create(next[i], doc));
  }
  for (let i = old.length - 1; i >= next.length; i--) el.removeChild(el.childNodes[i]);
}

/** Keeps `host` showing a list of blocks. Blocks that are the same object as last time are not looked at. */
export function renderer(host, doc = host.ownerDocument) {
  const seen = new WeakMap();
  let shown = [];
  const of = b => { let v = seen.get(b); if (!v) seen.set(b, v = view(b)); return v; };
  return {
    update(blocks, writing = false) {
      const next = blocks.map(of);
      if (writing) next.length ? next.push(withCaret(next.pop())) : next.push(h('p', {}, [h('span', { class: 'md-caret', 'aria-hidden': 'true' })]));
      children(host, shown, next, doc);
      shown = next;
    },
    clear() { children(host, shown, [], doc); shown = []; },
  };
}

export const MD_CSS = `
.md{overflow-wrap:anywhere;min-width:0}
.md>*{margin:0 0 .85em}.md>:last-child{margin-bottom:0}
.md p,.md ul,.md ol,.md blockquote,.md hr{margin-block:0 .85em}
.md h3,.md h4,.md h5,.md h6{margin:1.35em 0 .55em;line-height:1.3;font-size:1em;font-weight:750}
.md .md-h1{font-size:1.36em}.md .md-h2{font-size:1.22em}.md .md-h3{font-size:1.08em}
.md ul,.md ol{padding-left:1.4em}.md li{margin:.25em 0}.md li>ul,.md li>ol{margin:.25em 0}.md li.md-task{list-style:none;margin-left:-1.4em}
.md blockquote{padding-left:.9em;border-left:3px solid #c9c5ba;color:#3f434a}
.md hr{border:0;border-top:1px solid #d9d6cd}
.md a{color:#1b3f8b;text-underline-offset:3px}
.md :not(pre)>code{font:.87em/1.4 var(--md-mono);background:#eeebe3;border-radius:4px;padding:.08em .3em;font-variant-ligatures:none}
.md-code{margin-inline:0;border:1px solid #d8d5cc;border-radius:8px;background:#f4f2ec;overflow:hidden}
.md-code figcaption{display:flex;justify-content:space-between;align-items:center;padding:2px 4px 2px 12px;border-bottom:1px solid #d8d5cc;font:600 12px var(--md-mono);color:#46494f}
.md-code button{font:500 13px var(--md-font);min-height:32px;padding:0 10px;border:1px solid #c9c6bd;border-radius:6px;background:#fdfcf9;color:#1b1d21;cursor:pointer}
.md-code pre{margin:0;padding:10px 12px;overflow-x:auto;font:13.5px/1.65 var(--md-mono);tab-size:4;overflow-wrap:normal;font-variant-ligatures:none}
.md-code pre code{font:inherit;white-space:pre}
.md-k{color:#86380f;font-weight:700}.md-s{color:#215536}.md-n{color:#1d3f86}.md-c{color:#5a5e65}
.md-table{overflow-x:auto;overflow-wrap:break-word}
.md-table table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:.92em;line-height:1.4;font-variant-numeric:tabular-nums}
.md-table th{text-align:left;border-bottom:1.5px solid #1d2026;padding:5px 10px 5px 0;vertical-align:bottom}
.md-table td{border-bottom:1px solid #dedbd2;padding:6px 10px 6px 0;vertical-align:top;height:2.3em}
.md-math{overflow-x:auto;overflow-y:hidden;padding:.2em 0;min-height:2.6em;text-align:center}
.md math{font-size:1.08em}
.md-caret{display:inline-block;width:.45em;height:1.05em;margin-left:1px;background:currentColor;vertical-align:-.17em}
.md a:focus-visible,.md pre:focus-visible,.md-table:focus-visible,.md button:focus-visible{outline:2.5px solid #1b3f8b;outline-offset:2px}
`;

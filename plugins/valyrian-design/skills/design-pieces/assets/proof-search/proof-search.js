/**
 * Proof search: a command search on a card. It forgives typing slips and marks them the way a proofreader would.
 *
 *   const s = mount(element, { pages: [{ title: 'Opening hours', href: '/hours', section: 'Visit', text: 'Both buildings' }] });
 *   s.query = 'opnening hors'; s.destroy();
 *   element.addEventListener('proof-search:choose', e => e.detail);   // { title, href }, cancel it to use your own router
 *
 * How it works:
 *  1. search.js looks at each distinct word once, so a thousand pages answer within a frame.
 *  2. The marks are drawn on a copy of the typed line that sits exactly over the input, hidden from screen readers.
 *     They stay above and below the line, clear of the caret. A screen reader hears one sentence and no more.
 *  3. Three slips or more and it says so, and offers the sections.
 */
import { index, search, sentence, words } from './search.js';

export { index, search, sentence };
const url = f => new URL(f, import.meta.url).href;

const CSS = `
@font-face{font-family:"Proof Serif";src:url("${url('literata.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
@font-face{font-family:"Proof Mono";src:url("${url('jetbrainsmono.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.ps{position:relative;overflow:clip;container-type:inline-size;font:15px/1.45 "Proof Serif",Georgia,serif;color:#22211e;min-height:100%;display:flex;justify-content:center;align-items:flex-start;padding:clamp(12px,6vmin,72px) 12px 90px}
.ps *{box-sizing:border-box}
.ps-wrap{position:relative;width:min(100%,660px)}
.ps-card{position:relative;background:url("${url('paper.webp')}"),#f4f1e9;border-radius:9px;padding:clamp(18px,5cqi,40px);box-shadow:0 1px 1px #fff inset,0 2px 0 #e0dacb,0 3px 0 #cfc8b8,0 6px 0 -1px #e6e0d2,0 7px 1px -1px #bdb6a6,0 22px 30px -8px #26344a55;min-height:450px}
.ps-pencil{position:absolute;right:-118px;top:14%;width:84px;height:auto;transform:rotate(14deg);pointer-events:none}
@container (max-width:920px){.ps-pencil{right:auto;left:calc(50% - 24px);top:auto;bottom:-214px;transform:rotate(-89deg);width:48px}.ps-card{min-height:440px!important}}
.ps label{display:block;font:600 13px/1.4 "Proof Mono",monospace;color:#514c41}
.ps-field{position:relative;margin-top:26px;border-bottom:2px solid #22211e}
.ps input,.ps-marks{font:400 clamp(21px,6.4cqi,38px)/1.35 "Proof Mono",ui-monospace,monospace;letter-spacing:0;padding:0 2px 16px;margin:0;border:0;width:100%;white-space:pre;font-variant-ligatures:none}
.ps input{display:block;background:none;color:inherit;border-radius:0;outline:0}
.ps-field:focus-within{box-shadow:0 3px 0 #22211e}
.ps-marks{position:absolute;inset:0;top:-24px;padding-top:24px!important;overflow:hidden;pointer-events:none;color:transparent}
.ps-marks span{position:relative;display:inline-block}
.ps-extra:after{content:"";position:absolute;left:2%;right:2%;top:50%;border-top:3px solid #a8261a;transform:rotate(-62deg)}
.ps-wrong:after{content:"";position:absolute;left:0;right:0;top:56%;border-top:2px solid #a8261a}
.ps-marks b{position:absolute;left:0;right:0;text-align:center;top:-.72em;font:italic 700 .58em/1 "Proof Serif",serif;color:#a8261a}
.ps-gap{width:0}
.ps-gap b{left:-.6em;right:-.6em}
.ps-gap:after{content:"‸";position:absolute;left:-.3em;top:.66em;color:#a8261a;font:700 .8em/1 "Proof Serif",serif}
.ps-swap:after{content:"";position:absolute;left:0;right:0;top:-.3em;height:.3em;border:2px solid #a8261a;border-bottom:0;border-radius:50% 50% 0 0}
.ps-say{margin:18px 0 0;min-height:2.9em}
.ps-say em{font-style:normal;color:#8f1f14}
.ps ul,.ps ol{list-style:none;margin:10px -12px 0;padding:0}
.ps [role=option]{padding:11px 12px;border-radius:8px;cursor:pointer;border-top:1px solid #0000001c}
.ps [role=option]:first-child,.ps [role=option][aria-selected=true]+[role=option]{border-top-color:transparent}
.ps [role=option] strong{display:block;font-weight:500;font-size:clamp(18px,4cqi,21px);line-height:1.3;overflow-wrap:anywhere}
.ps [role=option] small{display:block;font-size:13.5px;color:#4a463d;overflow-wrap:anywhere}
.ps mark{color:inherit;background:linear-gradient(transparent 60%,#f2cf5b 60%);font-weight:700}
.ps [role=option][aria-selected=true]{background:#22211e;color:#f7f3e9;border-top-color:transparent}
.ps [aria-selected=true] small{color:#d9d4c7}
.ps [aria-selected=true] mark{background:none;text-decoration:underline #f2cf5b 3px;text-underline-offset:4px}
.ps-sections{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ps button{font:inherit;min-height:44px;padding:0 16px;border-radius:8px;border:1.5px solid #22211e;background:none;color:inherit;cursor:pointer}
.ps button:hover{background:#22211e14}
.ps :is(button,a):focus-visible{outline:3px solid #1b2a44;outline-offset:2px}
.ps-foot{display:flex;flex-wrap:wrap;gap:6px 18px;margin:18px 0 0;font-size:13px;color:#4a463d}
.ps kbd{font:500 12px "Proof Mono",monospace;border:1px solid currentColor;border-radius:4px;padding:1px 6px}
.ps-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
};

/** The title with the matched words marked. */
function marked(title, keys) {
  const out = []; let from = 0;
  for (const w of words(title)) if (keys.has(w.key)) { out.push(title.slice(from, w.at), el('mark', {}, w.raw)); from = w.at + w.raw.length; }
  out.push(title.slice(from));
  return out;
}

/** The typed line again, with a span wherever a mark belongs. */
function drawMarks(value, fixes) {
  const chars = [...value], marks = new Map(), gaps = new Map();
  for (const f of fixes) {
    const start = [...value.slice(0, f.at)].length;
    for (const m of f.marks) (m.kind === 'missing' ? gaps : marks).set(start + m.at, m);
  }
  const out = [];
  for (let i = 0; i <= chars.length; i++) {
    const gap = gaps.get(i), m = marks.get(i);
    if (gap) out.push(el('span', { class: 'ps-gap' }, el('b', {}, gap.ch), '\u200b'));
    if (i === chars.length) break;
    if (m?.kind === 'swap') { out.push(el('span', { class: 'ps-swap' }, chars[i] + chars[i + 1])); i++; }
    else if (m) out.push(el('span', { class: `ps-${m.kind}` }, chars[i], m.kind === 'wrong' ? el('b', {}, m.ch) : null));
    else out.push(chars[i]);
  }
  return out;
}

/**
 * options: { pages, label='Search', placeholder='', sections=[...] (else taken from the pages), query='', limit=5,
 *            pencil=true, note='' }
 */
export function mount(element, options = {}) {
  const { pages = [], label = `Search ${pages.length} pages`, placeholder = 'Type a few letters', query = '', limit = 5, pencil = true, note = '' } = options;
  const sections = options.sections ?? [...new Set(pages.map(p => p.section).filter(Boolean))];
  if (!document.getElementById('proof-search-css')) document.head.append(el('style', { id: 'proof-search-css' }, CSS));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ac = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  const uid = `ps${Math.random().toString(36).slice(2, 7)}`;
  const data = index(pages);

  const input = el('input', { id: `${uid}-in`, type: 'text', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': `${uid}-list`, 'aria-autocomplete': 'list', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder });
  const marks = el('div', { class: 'ps-marks', 'aria-hidden': 'true' });
  const say = el('p', { class: 'ps-say', 'aria-hidden': 'true' }), live = el('p', { class: 'ps-sr', role: 'status' });
  const list = el('ul', { id: `${uid}-list`, role: 'listbox', 'aria-label': 'Pages' });
  const offer = el('div', { class: 'ps-sections' });
  const key = (what, ...keys) => el('span', {}, ...keys.flatMap(k => [el('kbd', {}, k), ' ']), what);
  const foot = el('p', { class: 'ps-foot' }, key('move', '↑', '↓'), key('open', 'Enter'), key('clear', 'Esc'), note ? el('span', {}, note) : null);
  const card = el('div', { class: 'ps-card' }, el('label', { for: `${uid}-in` }, label), el('div', { class: 'ps-field' }, input, marks), say, list, offer, live, foot);
  const root = el('div', { class: 'ps', role: 'search' }, el('div', { class: 'ps-wrap' }, card, pencil ? el('img', { class: 'ps-pencil', src: url('pencil.webp'), alt: '', width: 84, height: 600 }) : null));
  element.append(root);

  let hits = [], at = 0, speak = 0;
  const send = (type, detail) => element.dispatchEvent(new CustomEvent(`proof-search:${type}`, { bubbles: true, cancelable: true, detail }));

  function select(k) {
    at = hits.length ? (k + hits.length) % hits.length : 0;
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === at)));
    if (hits.length) input.setAttribute('aria-activedescendant', `${uid}-o${at}`); else input.removeAttribute('aria-activedescendant');
    list.children[at]?.scrollIntoView({ block: 'nearest' });
  }
  function choose(k) {
    const p = hits[k]?.page; if (!p) return;
    if (send('choose', { title: p.title, href: p.href }) && p.href) location.assign(p.href);
  }
  function run() {
    const v = input.value, r = search(data, v, limit), typed = words(v).length > 0;
    hits = r.hits;
    marks.replaceChildren(...drawMarks(v, r.fixes));
    marks.scrollLeft = input.scrollLeft;
    say.replaceChildren(...(!typed ? ['Spelling need not be perfect.']
      : !hits.length ? ['Nothing close to ', el('strong', {}, v.trim()), '. Try a section:']
        : r.slips ? ['Showing ', el('strong', {}, r.meant.trim()), '. ', el('em', {}, describe(r.fixes))]
          : [r.total === 1 ? '1 page.' : `${r.total} pages${r.total > hits.length ? `, best ${hits.length} shown` : ''}.`]));
    list.replaceChildren(...hits.map((h, i) => el('li', { id: `${uid}-o${i}`, role: 'option', 'data-i': i },
      el('strong', {}, ...marked(h.page.title, h.words)), el('small', {}, [h.page.section, h.page.text].filter(Boolean).join(' / ')))));
    input.setAttribute('aria-expanded', String(hits.length > 0));
    offer.replaceChildren(...(typed && !hits.length ? sections : []).map(s => el('button', { type: 'button' }, s)));
    select(0);
    clearTimeout(speak);
    speak = setTimeout(() => { live.textContent = sentence(v, r); }, 500);
  }
  function describe(fixes) {
    const t = fixes.flatMap(f => f.marks.map(m => (m.kind === 'extra' ? `an extra “${[...f.typed][m.at]}”` : m.kind === 'missing' ? `a missing “${m.ch}”` : m.kind === 'wrong' ? `“${[...f.typed][m.at]}” for “${m.ch}”` : 'two letters swapped')));
    return `${t.length === 1 ? '1 slip' : `${t.length} slips`} mended: ${t.join(', ')}.`;
  }

  on(input, 'input', run);
  on(input, 'scroll', () => { marks.scrollLeft = input.scrollLeft; });
  on(input, 'keyup', () => { marks.scrollLeft = input.scrollLeft; });
  on(input, 'keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(at + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(at); }
    else if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; run(); }
  });
  on(list, 'pointermove', e => { const li = e.target.closest('[role=option]'); if (li && +li.dataset.i !== at) select(+li.dataset.i); });
  on(list, 'click', e => { const li = e.target.closest('[role=option]'); if (li) choose(+li.dataset.i); });
  on(offer, 'click', e => {
    const b = e.target.closest('button'); if (!b) return;
    input.value = b.textContent; input.focus(); run();
    if (!calm.matches) list.animate?.([{ opacity: 0 }, { opacity: 1 }], 160);
  });

  input.value = query;
  run();
  return {
    element: root, input,
    get query() { return input.value; },
    set query(v) { input.value = v; run(); },
    focus: () => input.focus(),
    destroy() { ac.abort(); clearTimeout(speak); root.remove(); },
  };
}

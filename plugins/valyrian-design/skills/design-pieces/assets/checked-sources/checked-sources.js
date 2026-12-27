/**
 * Sources you can check: an answer whose claims are pinned to passages.
 * The passage is looked up in the document you pass in (see match.js), not taken on trust.
 * A red thread runs from the chosen claim to the words; when they scroll out of view it lets go and says which way they are.
 */
import { h, font, setup, reducedMotion } from './ai-kit.js';
import { checkClaims } from './match.js';
export { findPassage, checkClaims, fromClaude, normalise, diff } from './match.js';

const url = (f) => new URL(f, import.meta.url).href;
const WORDS = {
  exact: 'Quoted passage found', close: 'Quote differs from the document', absent: 'Quoted passage is not in the document', none: 'Not found in the sources',
  exactNote: '', closeNote: 'Do not rely on it', absentNote: 'Do not rely on it', noneNote: 'No passage was given',
  judge: 'A match shows the words are there. Whether they support the claim is yours to judge.',
};
const ICON = { exact: 'M2 7.5 5.5 11 12 3.5', close: 'M7 2v6M7 10.5v1.5', absent: 'M3 3l8 8M11 3l-8 8', none: 'M3 3l8 8M11 3l-8 8' };
const icon = (status) => h('svg:svg', { viewBox: '0 0 14 14', 'aria-hidden': 'true' }, h('svg:path', { d: ICON[status] }));
const nf = (n) => n.toLocaleString('en-GB');

const CSS = `
:host{--ui:'AK Instrument',system-ui,sans-serif;--serif:'AK Source Serif',Georgia,serif;--ink:#221e17;--soft:#625949;--stage:#cfc7b6;--paper:#fbf8f1;--mark:#f6dc7a;--ok:#2f6b3f;--warn:#84470a;--no:#9b2c1f}
.wrap{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(24px,7cqi,96px);align-items:start;max-width:1240px;margin:0 auto}
.answer{padding:24px 28px 18px;background:#f3eee3}
.q{font-weight:600;font-size:15px;padding-bottom:12px;border-bottom:1px solid #d8d0bf;overflow-wrap:anywhere}
ol{list-style:none;margin-top:8px}
li{margin:0 -10px}
.claim{display:grid;grid-template-columns:30px minmax(0,1fr);gap:12px;padding:12px 10px;width:100%;border-radius:6px}
.claim.on{background:#fffdf7;box-shadow:0 0 0 1.5px var(--ink),0 4px 12px -6px rgba(50,38,20,.4)}
.words{font:400 18px/1.45 var(--serif);display:block;overflow-wrap:anywhere}
.n{width:30px;height:30px;border-radius:50%;border:1.5px solid var(--ink);display:grid;place-items:center;font-weight:700;font-size:13px}
.claim.on .n{background:var(--ink);color:#fbf7ee}
li[data-status=close] .claim:not(.on) .n{border-color:var(--warn);color:var(--warn)}
li[data-status=absent] .claim:not(.on) .n,li[data-status=none] .claim:not(.on) .n{border-style:dashed;border-color:var(--no);color:var(--no)}
.state{display:flex;flex-wrap:wrap;gap:2px 7px;align-items:center;margin-top:7px;font-size:12.5px;font-weight:600}
.state svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;flex:none}
.state i{font-style:normal;font-weight:400;color:var(--soft);min-width:0;overflow-wrap:anywhere}
[data-status=exact] .state{color:var(--ok)}[data-status=close] .state{color:var(--warn)}[data-status=absent] .state,[data-status=none] .state{color:var(--no)}
.cites{display:flex;gap:6px;padding:0 10px 10px 52px;flex-wrap:wrap}
.cites button{min-height:28px;font-size:12px;padding:0 10px}
.cites button[aria-pressed=true]{background:var(--ink);color:#fbf7ee}
.tally{display:flex;justify-content:space-between;gap:12px;margin-top:10px;padding-top:12px;border-top:1px solid #d8d0bf;font-size:12.5px;color:var(--soft);flex-wrap:wrap}
.tally b{color:var(--ink)}
.source{min-width:0}
.tabs{display:flex;gap:2px;padding:0 20px;overflow-x:auto;align-items:flex-end}
.tabs button{padding:8px 14px 7px;border-radius:7px 7px 0 0;background:#e2dacb;font-size:12.5px;color:#4d4536;white-space:nowrap;flex:none;max-width:16em;overflow:hidden;text-overflow:ellipsis}
.tabs button[aria-selected=true]{background:var(--paper);color:var(--ink);font-weight:700}
.meta{font-size:12px;color:var(--soft);display:flex;justify-content:space-between;gap:12px;padding:14px clamp(18px,4cqi,52px) 0;overflow-wrap:anywhere}
.pane{position:relative;max-height:var(--pane,500px);overflow:auto;padding:14px clamp(18px,4cqi,52px) 24px;font-family:var(--serif);overscroll-behavior:contain;outline-offset:-3px}
.pane p,.pane h3{content-visibility:auto;contain-intrinsic-size:auto 3em;white-space:pre-line;overflow-wrap:anywhere}
.pane p{font-size:16px;line-height:1.62;max-width:64ch;margin-bottom:.8em}
.pane h3{font-size:17px;margin:1em 0 .4em}
mark{background:linear-gradient(transparent 8%,var(--mark) 8%,var(--mark) 92%,transparent 92%);color:inherit;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.close mark{background:linear-gradient(transparent 8%,#f7cf9a 8%,#f7cf9a 92%,transparent 92%)}
.proof{font-size:12.5px;line-height:1.5;color:var(--soft);border-top:1px solid #e3dccd;padding:12px clamp(18px,4cqi,52px) 16px;overflow-wrap:anywhere}
.proof b{color:var(--ink)}
.proof p+p{margin-top:6px}
.diff{font:400 15px/1.6 var(--serif);color:var(--ink);margin-top:6px}
.diff del{color:var(--no);text-decoration-thickness:1.5px}
.diff ins{text-decoration:none;background:#f7cf9a;padding:0 2px}
.holder{position:relative}
.away{position:absolute;left:50%;transform:translateX(-50%);z-index:2;min-height:30px;border-radius:99px;box-shadow:0 4px 12px -4px rgba(40,25,10,.5)}
.away.up{top:6px}.away.down{bottom:6px}
.thread{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:3}
.thread path{fill:none;stroke-linecap:round}
.pin{position:absolute;width:30px;height:30px;z-index:4;pointer-events:none}
.empty{padding:40px 24px;text-align:center;color:var(--soft)}
@container (max-width:760px){
  .wrap{grid-template-columns:minmax(0,1fr)}
  .answer{padding:16px 14px 12px}
  .words{font-size:16.5px}
  .source.inline{margin:4px 8px 12px 32px}
  .source.inline .pane{--pane:320px}
  .tally span+span{display:none}
}
`;

export function mount(element, options = {}) {
  font('AK Instrument', url('./instrumentsans.woff2'), '400 700');
  font('AK Source Serif', url('./sourceserif4.woff2'), '200 900');
  const T = { ...WORDS, ...options.labels };
  const ui = setup(element, 'checked-sources', CSS, options);
  let data = { claims: [], documents: [] }, results = [], chosen = 0, cite = 0, tab = 0, narrow = false, marks = [], frame = 0;

  const list = h('ol', { 'aria-label': 'Claims' });
  const q = h('p', { class: 'q' });
  const tally = h('div', { class: 'tally' });
  const answer = h('section', { class: 'answer paper', 'aria-label': 'Answer' }, q, list, tally);
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Documents' });
  const meta = h('div', { class: 'meta' });
  const pane = h('div', { class: 'pane', tabindex: 0, role: 'tabpanel', onscroll: () => draw() });
  const away = h('button', { class: 'btn away', hidden: true, onclick: () => show() });
  const proof = h('div', { class: 'proof' });
  const source = h('section', { class: 'source', 'aria-label': 'Source document' }, tabs, h('div', { class: 'paper' }, meta, h('div', { class: 'holder' }, pane, away), proof));
  const thread = h('svg:svg', { class: 'thread', 'aria-hidden': 'true' });
  const pins = [0, 1].map(() => h('img', { class: 'pin', src: url('./pin.webp'), alt: '', hidden: true }));
  const empty = h('p', { class: 'empty paper' }, 'No answer to check yet.');
  const wrap = h('div', { class: 'wrap' }, answer, source);
  ui.stage.append(wrap, empty, thread, ...pins);
  pane.addEventListener('keydown', (e) => { if (e.key === 'Escape') list.querySelector('.claim.on')?.focus(); });

  const current = () => results[chosen]?.citations[cite];

  function renderDoc() {
    const c = current(), doc = data.documents[tab];
    const here = c && c.document === tab && c.status !== 'absent' ? c : null;
    marks = [];
    pane.classList.toggle('close', here?.status === 'close');
    tabs.replaceChildren(...data.documents.map((d, i) => h('button', { role: 'tab', 'aria-selected': String(i === tab), tabindex: i === tab ? 0 : -1, onclick: () => { tab = i; renderDoc(); tabs.children[i].focus(); },
      onkeydown: (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { tab = (tab + step + data.documents.length) % data.documents.length; renderDoc(); tabs.children[tab].focus(); } } }, d.title ?? `Document ${i + 1}`)));
    meta.replaceChildren(h('span', null, doc?.name ?? doc?.title ?? ''), h('span', null, doc?.page ?? ''));
    pane.setAttribute('aria-label', doc?.title ?? 'Document');
    const blocks = [];
    // Paragraphs are separated by blank lines. Each keeps its offset in the original text.
    for (const m of (doc?.text ?? '').matchAll(/[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g)) {
      let text = m[0], at = m.index;
      const hash = /^#{1,3}\s+/.exec(text);
      if (hash) { text = text.slice(hash[0].length); at += hash[0].length; }
      const el = h(hash || /^\d+(\.\d+)*\.?\s+[^\n.!?]{1,70}$/.test(text) ? 'h3' : 'p');
      const a = here ? Math.max(0, here.start - at) : 0, b = here ? Math.min(text.length, here.end - at) : 0;
      if (b > a) { const mark = h('mark', null, text.slice(a, b)); marks.push(mark); el.append(text.slice(0, a), mark, text.slice(b)); } else el.textContent = text;
      blocks.push(el);
    }
    pane.replaceChildren(...blocks);
    renderProof(c);
    draw();
  }

  function renderProof(c) {
    const r = results[chosen];
    if (!r) return proof.replaceChildren();
    if (!c) return proof.replaceChildren(h('p', null, h('b', null, T.none), ' · The answer gave no passage for this claim, so there is nothing to check it against.'));
    const title = data.documents[c.document]?.title ?? 'the documents';
    if (c.status === 'exact') {
      proof.replaceChildren(h('p', null, h('b', null, 'Exact match'), ` · ${title}, characters ${nf(c.start)} to ${nf(c.end)}`, c.count > 1 ? ` · these words appear ${c.count} times` : '', c.moved ? ' · not where the answer said' : ''), h('p', null, T.judge));
    } else if (c.status === 'close') {
      proof.replaceChildren(h('p', null, h('b', null, 'Not the same words'), ` · ${title}. Struck out: only in the quote. Marked: only in the document.`),
        h('p', { class: 'diff' }, c.diff.flatMap((d) => [d.type === 'same' ? d.text : h(d.type === 'quoted' ? 'del' : 'ins', null, d.text), ' '])));
    } else {
      proof.replaceChildren(h('p', null, h('b', null, T.absent), ` · searched ${title}. The answer quoted:`), h('p', { class: 'diff' }, `“${c.quote}”`));
    }
  }

  function renderClaims(focus) {
    list.replaceChildren(...results.map((r, i) => {
      const claim = data.claims[i], on = i === chosen;
      const cited = r.citations[on ? cite : 0];
      const where = claim.citations?.[on ? cite : 0]?.label ?? data.documents[cited?.document]?.title;
      const note = r.status === 'exact' ? where : T[`${r.status}Note`];
      const button = h('button', { class: `claim${on ? ' on' : ''}`, tabindex: on ? 0 : -1, 'aria-current': on ? 'true' : null, onclick: () => select(i, true), onkeydown: keys },
        h('span', { class: 'n' }, String(i + 1)),
        h('span', null, h('span', { class: 'words' }, claim.text), h('span', { class: 'state' }, icon(r.status), T[r.status], note ? h('i', null, note) : '')));
      const switcher = on && r.citations.length > 1 ? h('div', { class: 'cites', role: 'group', 'aria-label': 'Passages for this claim' }, r.citations.map((c, k) =>
        h('button', { class: 'btn', 'aria-pressed': String(k === cite), onclick: () => { cite = k; if (c.document >= 0) tab = c.document; renderClaims(); renderDoc(); show(); } }, `Passage ${k + 1}: ${c.status}`))) : null;
      return h('li', { 'data-status': r.status }, button, switcher);
    }));
    if (focus) list.querySelector('.claim.on')?.focus({ preventScroll: true });
    const found = results.filter((r) => r.status === 'exact').length;
    tally.replaceChildren(h('span', null, h('b', null, `${found} of ${results.length}`), ` ${results.length === 1 ? 'claim has' : 'claims have'} a passage you can read`), h('span', { class: 'keys' }, h('kbd', null, '↑'), ' ', h('kbd', null, '↓'), ' move between claims'));
    place();
  }

  function keys(e) {
    const to = { ArrowDown: chosen + 1, ArrowUp: chosen - 1, Home: 0, End: results.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); select(Math.max(0, Math.min(results.length - 1, to)), true); }
    else if (e.key === 'Enter') { e.preventDefault(); pane.focus(); show(); }
  }

  /** On a narrow box the document sits under the chosen claim; on a wide one beside the answer. */
  function place() {
    const li = list.children[chosen];
    source.classList.toggle('inline', narrow);
    if (narrow && li) li.append(source); else if (source.parentNode !== wrap) wrap.append(source);
  }

  /** Scrolls the pane (never the page) so that the passage is a third of the way down. */
  function show() {
    const c = current();
    if (c && c.document >= 0 && tab !== c.document) { tab = c.document; renderDoc(); }
    const mark = marks[0];
    if (mark) pane.scrollTo({ top: pane.scrollTop + mark.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight / 3, behavior: reducedMotion() ? 'auto' : 'smooth' });
    draw();
  }

  function draw() { if (!frame) frame = requestAnimationFrame(paint); }

  function paint() {
    frame = 0;
    thread.replaceChildren();
    pins.forEach((p) => { p.hidden = true; });
    away.hidden = true;
    const c = current();
    if (!c || c.status === 'absent') return;
    const box = pane.getBoundingClientRect();
    const say = (dir, text) => { away.hidden = false; away.className = `btn away ${dir}`; away.textContent = text; };
    if (c.document !== tab) return say('up', `Passage is in ${data.documents[c.document]?.title ?? 'another document'} · show`);
    const rects = marks.flatMap((m) => [...m.getClientRects()]);
    if (!rects.length) return;
    const visible = rects.find((r) => r.bottom > box.top + 6 && r.top < box.bottom - 6);
    if (!visible) return rects[0].top < box.top ? say('up', '↑ Passage is above · show') : say('down', '↓ Passage is below · show');
    const claim = list.querySelector('.claim.on');
    if (!claim) return;
    const o = ui.stage.getBoundingClientRect(), n = claim.querySelector('.n').getBoundingClientRect(), r = claim.getBoundingClientRect();
    const sheet = source.querySelector('.paper').getBoundingClientRect();
    const y = Math.max(box.top + 8, Math.min(box.bottom - 8, visible.top + visible.height / 2)) - o.top;
    const a = narrow ? { x: n.left + n.width / 2 - o.left, y: n.bottom + 10 - o.top } : { x: r.right + 2 - o.left, y: n.top + n.height / 2 - o.top };
    const b = { x: sheet.left + (narrow ? 0 : 18) - o.left, y };
    const d = narrow ? `M${a.x} ${a.y}C${a.x - 4} ${a.y + 60} ${b.x - 24} ${b.y - 20} ${b.x} ${b.y}` : `M${a.x} ${a.y}C${a.x + 50} ${a.y + 26} ${b.x - 70} ${b.y + 22} ${b.x} ${b.y}`;
    const colour = c.status === 'close' ? ['#9a5a12', '#e6b36a'] : ['#8f2a20', '#d98a7c'];
    thread.append(h('svg:path', { d, stroke: 'rgba(50,30,15,.18)', 'stroke-width': 4, transform: 'translate(4,9)' }), h('svg:path', { d, stroke: colour[0], 'stroke-width': 2.2 }),
      h('svg:path', { d, stroke: colour[1], 'stroke-width': .8, 'stroke-dasharray': '2 2.6' }));
    [a, b].forEach((p, i) => { pins[i].hidden = false; pins[i].style.left = `${p.x - 15}px`; pins[i].style.top = `${p.y - 15}px`; });
  }

  function select(i, focus = false) {
    if (!results[i]) return;
    chosen = i; cite = 0;
    const c = current();
    if (c && c.document >= 0) tab = c.document;
    renderClaims(focus); renderDoc(); show();
    const status = results[i].status;
    ui.say(`Claim ${i + 1} of ${results.length}. ${T[status]}.`);
    ui.emit('select', { index: i, status, claim: data.claims[i], citations: results[i].citations });
  }

  function update(next = {}) {
    data = { question: next.question ?? '', claims: next.claims ?? [], documents: next.documents ?? [] };
    results = checkClaims(data.claims, data.documents);
    q.textContent = data.question; q.hidden = !data.question;
    wrap.hidden = !data.claims.length; empty.hidden = !!data.claims.length;
    chosen = Math.max(0, results.findIndex((r) => r.status === 'exact'));
    if (next.selected >= 0 && results[next.selected]) chosen = next.selected;
    cite = 0; tab = Math.max(0, current()?.document ?? 0);
    renderClaims(); renderDoc(); show();
    ui.emit('checked', { results });
  }

  const watch = new ResizeObserver(() => {
    const now = ui.stage.clientWidth <= 760;
    if (now !== narrow) { narrow = now; place(); renderDoc(); show(); } else draw();
  });
  watch.observe(ui.stage); watch.observe(answer);
  narrow = ui.stage.clientWidth <= 760;
  update(options);
  document.fonts?.ready.then(() => { show(); draw(); });
  addEventListener('resize', draw);

  return {
    update, select,
    results: () => results,
    destroy() { watch.disconnect(); removeEventListener('resize', draw); cancelAnimationFrame(frame); ui.remove(); },
  };
}

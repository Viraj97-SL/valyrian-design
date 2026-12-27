/**
 * Judge two answers, blind. Sides are shuffled for every item and the names are not in the page until the
 * verdict is saved; then the tape peels, the tally moves, and the verdicts can be taken away as JSONL.
 *
 *   const judge = mount(element, {
 *     items: [{ id: 'q1', prompt: 'I was charged twice.', answers: [{ model: 'v1', text: '…' }, { model: 'v2', text: '…' }] }],
 *     storageKey: 'billing-eval', onVerdict: record => api.save(record),
 *   });
 *
 * Keys, with focus inside: 1 A is better, 2 about the same, 3 both are poor, 4 B is better, Enter saves or goes on, U undoes.
 * options: items, reasons [words], rater, storageKey (keeps verdicts in this browser), random, onVerdict(record),
 *          stage (any CSS colour)
 * api:     records, exportJSONL(), undo(), next(), destroy
 * events:  judge-two:verdict, undo, complete
 * The record shape is in piece.json under "data".
 */
import { parse } from './md.js';
import { renderer, MD_CSS } from './render.js';
import { session, tally, toJSONL, FLOOR } from './verdicts.js';
import { colour, ink } from './stage-option.js';

const file = name => new URL(name, import.meta.url).href;
const DEFAULTS = { items: [], reasons: ['Correct', 'Says what to do next', 'Specific', 'Tone', 'Too long', 'Made something up'], rater: '', storageKey: '' };
const VERDICTS = [['a', 'A is better', '1'], ['same', 'About the same', '2'], ['poor', 'Both are poor', '3'], ['b', 'B is better', '4']];

const CSS = `
@font-face{font-family:vd-figtree;src:url(${file('./figtree.woff2')}) format('woff2');font-weight:300 900;font-display:swap}
@font-face{font-family:vd-mono;src:url(${file('./jetbrainsmono.woff2')}) format('woff2');font-weight:100 800;font-display:swap}
.jt{--md-font:vd-figtree,system-ui,sans-serif;--md-mono:vd-mono,ui-monospace,monospace;container-type:inline-size;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:center;min-height:100%;padding:20px 24px;background:var(--jt-desk,#c9c2b2);color:#1b1d21;font:16px/1.55 var(--md-font);text-align:left}
.jt *{box-sizing:border-box}
.jt::before{content:'';position:absolute;inset:0;z-index:-1;background:url(${file('./grain.webp')}) 0 0/384px;mix-blend-mode:soft-light;opacity:.55}
.jt [hidden]{display:none!important}
.jt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.jt-col{width:min(1180px,100%);margin:0 auto;display:flex;flex-direction:column;gap:14px;min-width:0}
.jt-head{color:var(--jt-ink,#1b1d21)}
.jt-head h2{margin:0;font-size:19px;line-height:1.35;max-width:40em;white-space:pre-wrap;overflow-wrap:anywhere}
.jt-head h2:focus{outline:none}
.jt-head h2:focus-visible{outline:2.5px solid #1b3f8b;outline-offset:3px}
.jt-head p{margin:3px 0 0;font-size:13.5px}
.jt-tabs{display:none;grid-template-columns:1fr 1fr;gap:6px}
.jt-pair{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:stretch}
.jt-sheet{background:#fdfcf9;border-radius:6px;box-shadow:0 1px 1px rgb(30 25 18/.18),0 3px 8px rgb(30 25 18/.08),0 22px 44px -18px rgb(30 25 18/.35)}
.jt-answer{display:flex;flex-direction:column;padding:12px 22px 20px;min-width:0}
.jt-answer.jt-on{outline:3px solid #1d2026;outline-offset:2px}
.jt-top{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:64px;border-bottom:1px solid #e3e0d8;margin-bottom:12px;padding-bottom:8px}
.jt-top h3{margin:0;font-size:18px;line-height:1.3}.jt-top small{display:block;font-size:12.5px;color:#565a62}
.jt-slot{position:relative;width:190px;height:50px;flex:none;display:grid;place-items:center;text-align:center;font-weight:700;font-size:14px;line-height:1.2;overflow-wrap:anywhere}
.jt-tape{position:absolute;inset:0;display:grid;place-items:center;background:url(${file('./tape.webp')}) center/100% 100%;color:#160f06;font-size:13px;rotate:-1.6deg;transform-origin:0 50%}
.jt-answer+.jt-answer .jt-tape{rotate:1.2deg}
.jt-slot>span:first-child{visibility:hidden}.jt-shown .jt-slot>span:first-child{visibility:visible;animation:jt-name .2s .5s both}
@keyframes jt-name{from{opacity:0}}
.jt-shown .jt-tape{animation:jt-peel .7s cubic-bezier(.5,0,.6,1) forwards}
@keyframes jt-peel{35%{transform:perspective(500px) rotateY(-38deg) translateY(-3px);opacity:1}75%{opacity:1}100%{transform:perspective(500px) rotateY(-96deg) translate(-10px,-18px);opacity:0;visibility:hidden}}
.jt button{font:600 14.5px var(--md-font);color:#1b1d21;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:4px 13px;border:1.5px solid #9c988e;border-radius:7px;background:#fdfcf9}
.jt button:hover{border-color:#1d2026}
.jt button:focus-visible,.jt input:focus-visible{outline:2.5px solid #1b3f8b;outline-offset:3px}
.jt button[aria-pressed=true],.jt button.jt-main{background:#1d2026;border-color:#1d2026;color:#fbfaf6}
.jt button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #fdfcf9,0 0 0 1.5px #1d2026;font-weight:800}
.jt button[aria-pressed=true]::before{content:'✓';font-weight:800}
.jt button[aria-disabled=true]{background:#5d6067;border-color:#5d6067;cursor:not-allowed}
.jt kbd{font:600 11px/1 var(--md-mono);padding:3px 5px;border:1px solid #8a8e96;border-radius:4px}
.jt-panel{padding:14px 16px;display:grid;gap:11px}
.jt-pick{display:grid;grid-template-columns:1.5fr 1fr 1fr 1.5fr;gap:8px}
.jt .jt-pick button{min-height:48px}
.jt-why{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.jt-why>span{font-weight:700;margin-right:6px}
.jt .jt-why button{border-radius:20px;min-height:34px;font-size:14px}
.jt-save{display:flex;gap:8px;flex-wrap:wrap}
.jt-save input{flex:1;min-width:12em;font:15px var(--md-font);padding:8px 11px;border:1px solid #9c988e;border-radius:7px;background:#fff;color:inherit;min-height:40px}
.jt-result h3{margin:0;font-size:17px}.jt-result p{margin:4px 0 0;font-variant-numeric:tabular-nums}
.jt-bar{position:relative;height:12px;margin:9px 0 2px;border-radius:6px;background:#e4e1d8;max-width:520px}
.jt-bar i{position:absolute;top:0;bottom:0;background:#8d93a0;border-radius:6px}.jt-bar b{position:absolute;top:-4px;bottom:-4px;width:3px;margin-left:-1.5px;background:#1d2026}
.jt-bar span{position:absolute;left:50%;top:-6px;bottom:-6px;border-left:2px dashed #1d2026}
.jt-scale{display:flex;justify-content:space-between;max-width:520px;font:500 11.5px var(--md-mono);color:#46494f}
.jt-actions{display:flex;flex-wrap:wrap;gap:8px}
.jt-answer .md{font-size:15.5px}
@container (max-width:700px){
  .jt-tabs{display:grid}.jt-pair{grid-template-columns:1fr}.jt-answer:not(.jt-on){display:none}.jt-answer.jt-on{outline:0}
  .jt-answer{padding:10px 14px 16px}.jt-slot{width:148px;height:44px}.jt-head h2{font-size:16.5px}
  .jt-pick{grid-template-columns:1fr 1fr}.jt-pick button:nth-child(4){order:-1}.jt-pick button:first-child{order:-2}
  .jt-save input{min-width:100%}.jt-save button{width:100%;min-height:46px}.jt-panel{padding:10px}
}
@media (max-width:700px){.jt{justify-content:flex-start;padding:10px}}
@media (pointer:coarse){.jt kbd{display:none}.jt button,.jt .jt-why button{min-height:44px}}
@media (prefers-reduced-motion:reduce){.jt-shown .jt-tape{animation:none;display:none}.jt-shown .jt-slot>span:first-child{animation:none}}
${MD_CSS}`;

const el = (tag, cls, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  node.append(...kids);
  return node;
};
const button = (cls, ...kids) => el('button', cls, { type: 'button' }, ...kids);
const percent = v => `${Math.round(v * 100)}%`;
let ids = 0;

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (!document.getElementById('vd-jt-css')) document.head.append(el('style', '', { id: 'vd-jt-css' }, CSS));
  const uid = `jt-${++ids}`;
  let stored = [];
  if (o.storageKey) {
    try { stored = JSON.parse(localStorage.getItem(`judge-two:${o.storageKey}`)) ?? []; } catch { /* storage is off or damaged: start clean */ }
  }
  const work = session({ items: o.items, records: Array.isArray(stored) ? stored : [], rater: o.rater, random: o.random });
  let choice = '', shown = false, side = 'a', stored_ok = true;
  const reasons = new Set();

  const title = el('h2', '', { tabindex: '-1' });
  const meta = el('p');
  const tabs = ['a', 'b'].map(s => button('', `Answer ${s.toUpperCase()}`));
  const answers = ['a', 'b'].map(s => {
    const body = el('div', 'md');
    const words = el('small'), name = el('span'), tape = el('span', 'jt-tape', {}, 'name covered');
    const node = el('article', 'jt-sheet jt-answer', { id: `${uid}-${s}`, 'aria-label': `Answer ${s.toUpperCase()}` },
      el('div', 'jt-top', {}, el('div', '', {}, el('h3', '', {}, `Answer ${s.toUpperCase()}`), words), el('div', 'jt-slot', {}, name, tape)), body);
    return { node, body, words, name, tape, view: renderer(body) };
  });
  const picks = VERDICTS.map(([value, label, key]) => {
    const b = button('', `${label} `, el('kbd', '', { 'aria-hidden': 'true' }, key));
    b.addEventListener('click', () => choose(value));
    return b;
  });
  const chips = o.reasons.map(text => {
    const b = button('', text);
    b.addEventListener('click', () => { reasons.has(text) ? reasons.delete(text) : reasons.add(text); b.setAttribute('aria-pressed', String(reasons.has(text))); });
    return b;
  });
  const note = el('input', '', { type: 'text', placeholder: 'Why, in your own words (optional)', 'aria-label': 'Why, in your own words' });
  const save = button('jt-main', 'Save and peel the names ', el('kbd', '', { 'aria-hidden': 'true' }, 'Enter'));
  const ask = el('div', 'jt-sheet jt-panel', {}, el('div', 'jt-pick', { role: 'group', 'aria-label': 'Your verdict' }, ...picks),
    el('div', 'jt-why', { role: 'group', 'aria-label': 'Reasons' }, el('span', '', { 'aria-hidden': 'true' }, 'Why'), ...chips), el('div', 'jt-save', {}, note, save));
  const report = el('div', 'jt-result');
  const onward = button('jt-main', 'Next item');
  const undoButton = button('', 'Undo verdict ', el('kbd', '', { 'aria-hidden': 'true' }, 'U'));
  const download = button('', 'Download JSONL');
  const copy = button('', 'Copy JSONL');
  const after = el('div', 'jt-sheet jt-panel', {}, report, el('div', 'jt-actions', {}, onward, undoButton, download, copy));
  const said = el('div', 'jt-sr', { role: 'status' });
  const pair = el('div', 'jt-pair', {}, ...answers.map(a => a.node));
  const tabRow = el('div', 'jt-tabs', { role: 'group', 'aria-label': 'Which answer to read' }, ...tabs);
  const root = el('div', 'jt', {}, el('div', 'jt-col', {}, el('div', 'jt-head', {}, title, meta), tabRow, pair, ask, after), said);
  if (colour(o.stage)) { root.style.setProperty('--jt-desk', o.stage); root.style.setProperty('--jt-ink', ink(colour(o.stage))); }
  element.append(root);

  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`judge-two:${name}`, { detail, bubbles: true }));
  function keep() {
    if (!o.storageKey) return;
    try { localStorage.setItem(`judge-two:${o.storageKey}`, JSON.stringify(work.records)); stored_ok = true; }
    catch { stored_ok = false; }
  }
  function look(which) {
    side = which;
    answers.forEach((a, i) => a.node.classList.toggle('jt-on', 'ab'[i] === which));
    tabs.forEach((t, i) => t.setAttribute('aria-pressed', String('ab'[i] === which)));
  }
  function choose(value) {
    if (shown || !work.current) return;
    choice = value;
    picks.forEach((b, i) => b.setAttribute('aria-pressed', String(VERDICTS[i][0] === value)));
    save.setAttribute('aria-disabled', 'false');
    if (value === 'a' || value === 'b') look(value);
  }

  function line(t) {
    const out = el('div');
    const head = el('h3', '', {}, `${t.x} ${t.xWins} · ${t.y} ${t.yWins} · same ${t.same} · both poor ${t.poor}`);
    out.append(head);
    if (!t.decided) { out.append(el('p', '', {}, 'No decided verdicts between these two yet.')); return out; }
    const [low, high] = t.interval;
    const words = t.enough
      ? `Enough to say ${t.leader} is preferred on these items. Looking after every verdict makes a false lead more likely, so fix the number of items before you start.`
      : t.share === 0.5 ? 'Level. No difference to report.'
      : t.needed === FLOOR ? `Too few to tell them apart: no lead is called before ${FLOOR} decided verdicts.`
      : `Not enough to tell them apart yet. At this share it takes about ${t.needed?.toLocaleString('en-GB') ?? 'many thousands of'} decided verdicts.`;
    out.append(el('p', '', {}, `${t.leader} preferred in ${Math.max(t.xWins, t.yWins)} of ${t.decided} decided: ${percent(t.share)}, 95% interval ${percent(low)} to ${percent(high)}.`));
    const range = el('i'); range.style.left = percent(low); range.style.right = percent(1 - high);
    const point = el('b'); point.style.left = percent(t.share);
    out.append(el('div', 'jt-bar', { 'aria-hidden': 'true' }, range, el('span'), point), el('div', 'jt-scale', { 'aria-hidden': 'true' }, el('span', '', {}, '0%'), el('span', '', {}, 'half'), el('span', '', {}, '100%')), el('p', '', {}, words));
    if (t.afterReveal) out.append(el('p', '', {}, `${t.afterReveal} given after the names were seen: exported, but not counted here.`));
    return out;
  }

  function results(record) {
    const lines = tally(work.records).map(line);
    const intro = record ? el('p', '', {}, `Saved. Answer A was ${record.a}. Answer B was ${record.b}.`)
      : el('p', '', {}, work.total ? `All ${work.total} items are judged.` : 'There is nothing to judge: each item needs an id and two answers with a model and text.');
    report.replaceChildren(intro, ...lines, ...(stored_ok ? [] : [el('p', '', {}, 'This browser would not keep the verdicts. Download them before you leave.')]));
  }

  function load() {
    const item = work.current;
    shown = false; choice = ''; reasons.clear(); note.value = '';
    root.querySelectorAll('[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    chips.forEach(b => b.setAttribute('aria-pressed', 'false'));
    save.setAttribute('aria-disabled', 'true');
    pair.hidden = ask.hidden = !item; after.hidden = !!item;
    pair.classList.remove('jt-shown'); tabRow.hidden = !item;
    if (!item) {
      title.textContent = 'Comparison'; meta.textContent = '';
      onward.hidden = true; undoButton.hidden = download.hidden = copy.hidden = !work.judged;
      results(null);
      return;
    }
    title.textContent = item.prompt ?? '';
    meta.textContent = `Item ${work.judged + 1} of ${work.total} · sides are shuffled for every item · ${item.afterReveal ? 'you have seen these names, so this verdict is marked' : 'names stay covered until your choice is saved'}`;
    answers.forEach((a, i) => {
      const answer = item['ab'[i]];
      a.view.clear(); a.view.update(parse(answer.text));
      a.words.textContent = `${(answer.text.match(/\S+/g) ?? []).length} words`;
      a.name.textContent = '';
    });
    look('a');
  }

  function commit() {
    if (shown || !choice) { if (!shown && work.current) said.textContent = 'Choose a verdict first.'; return; }
    const item = work.current;
    const record = work.save(choice, [...reasons], note.value);
    if (!record) return;
    shown = true;
    keep();
    answers.forEach((a, i) => { a.name.textContent = item['ab'[i]].model; });
    pair.classList.add('jt-shown');
    ask.hidden = true; after.hidden = false;
    const more = work.judged < work.total;
    onward.hidden = !more; undoButton.hidden = download.hidden = copy.hidden = false;
    results(record);
    said.textContent = report.textContent;
    (more ? onward : download).focus({ preventScroll: true });
    o.onVerdict?.(record);
    emit('verdict', record);
    if (!more) emit('complete', { records: work.records });
  }
  function next() {
    if (!shown) return;
    work.next(); load();
    title.focus({ preventScroll: true });
    said.textContent = work.current ? `Item ${work.judged + 1} of ${work.total}.` : 'All items are judged.';
  }
  function undo() {
    const record = work.undo();
    if (!record) return;
    keep(); load();
    title.focus({ preventScroll: true });
    said.textContent = 'Last verdict taken back.';
    emit('undo', record);
  }
  const exportJSONL = () => toJSONL(work.records);

  save.addEventListener('click', commit);
  onward.addEventListener('click', next);
  undoButton.addEventListener('click', undo);
  tabs.forEach((t, i) => t.addEventListener('click', () => look('ab'[i])));
  download.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([exportJSONL()], { type: 'application/x-ndjson' }));
    const a = el('a', '', { href: url, download: `${o.storageKey || 'verdicts'}.jsonl` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(exportJSONL()); said.textContent = 'Copied.'; copy.textContent = 'Copied'; }
    catch { said.textContent = 'Could not copy. Use Download.'; copy.textContent = 'Could not copy'; }
    setTimeout(() => { copy.textContent = 'Copy JSONL'; }, 1600);
  });
  pair.addEventListener('click', async e => {
    const b = e.target.closest?.('button[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.closest('figure').querySelector('pre').textContent); b.textContent = 'Copied'; }
    catch { b.textContent = 'Could not copy'; }
  });
  root.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const typing = e.target === note;
    if (e.key === 'Enter') {
      if (typing) { e.preventDefault(); commit(); }
      else if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); shown ? next() : commit(); }
      return;
    }
    if (typing) return;
    const verdict = VERDICTS.find(v => v[2] === e.key);
    if (verdict && !shown) { e.preventDefault(); choose(verdict[0]); }
    else if (e.key.toLowerCase() === 'u' && shown) { e.preventDefault(); undo(); }
  });
  load();

  return {
    get records() { return work.records; },
    exportJSONL, undo, next,
    destroy() { root.remove(); },
  };
}

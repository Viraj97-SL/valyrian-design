/**
 * Message box: write, attach, see what it will cost and whether it fits, then send. A steel rule shows the model's
 * context window to scale, so a heavy file looks heavy before anything is sent.
 *
 *   const box = mount(element, {
 *     models: [{ id: 'large', name: 'Large', contextWindow: 64000, inputPerMillion: 3, outputPerMillion: 15 }],  // your prices
 *     history: [{ label: 'the first question', tokens: 900 }],                                                    // oldest first
 *     onSend: message => api.send(message),   // { text, files, model, tokens, editOf }; a rejection gives the draft back
 *     onStop: () => controller.abort(),
 *   });
 *   box.setBusy(true); box.setHistory([...]); box.edit({ id: 7, text: 'the old words' });
 *
 * Token counts are estimates and are labelled "about". Pass countTokens(text) or countFile(file) for better ones.
 * options: models, currency ('USD'), reserve (tokens kept for the answer), history, maxFileBytes, imageTokens,
 *          lastMessage { id, text }, showLast, compact (rule folded to one line), placeholder, note, stage (any CSS colour), onSend, onStop, value
 * api:     value, setValue, setBusy, setHistory, edit, cancelEdit, addFiles, focus, destroy
 * events:  message-box:send, stop, edit, reject
 */
import { cost, estimateTokens, fileKind, fileSize, money, plan, rough } from './budget.js';
import { colour, ink } from './stage-option.js';

const file = name => new URL(name, import.meta.url).href;
const DEFAULTS = {
  models: [], currency: 'USD', reserve: 4000, history: [], maxFileBytes: 10 * 1048576, imageTokens: 1600,
  lastMessage: null, showLast: true, compact: false, placeholder: 'Write a message', note: '', value: '',
};

const CSS = `
@font-face{font-family:vd-figtree;src:url(${file('./figtree.woff2')}) format('woff2');font-weight:300 900;font-display:swap}
@font-face{font-family:vd-mono;src:url(${file('./jetbrainsmono.woff2')}) format('woff2');font-weight:100 800;font-display:swap}
.mb{container-type:inline-size;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:center;min-height:100%;padding:24px;background:var(--mb-desk,#c6ced1);color:#1b1d21;font:15px/1.5 vd-figtree,system-ui,sans-serif;text-align:left}
.mb *{box-sizing:border-box}
.mb::before{content:'';position:absolute;inset:0;z-index:-1;background:url(${file('./grain.webp')}) 0 0/384px;mix-blend-mode:soft-light;opacity:.55}
.mb-col{width:min(880px,100%);margin:0 auto;display:flex;flex-direction:column;gap:14px;min-width:0}
.mb [hidden]{display:none!important}
.mb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mb button{font:600 14px vd-figtree,system-ui,sans-serif;color:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:4px 13px;border:1px solid #9c988e;border-radius:7px;background:#fdfcf9;white-space:nowrap}
.mb button:hover{border-color:#1d2026}
.mb button:focus-visible,.mb select:focus-visible{outline:2.5px solid #1b3f8b;outline-offset:2px}
.mb button.mb-main{background:#1d2026;border-color:#1d2026;color:#fbfaf6;box-shadow:0 2px 0 #000}
.mb button.mb-main[aria-disabled=true]{background:#5d6067;border-color:#5d6067;box-shadow:none;cursor:not-allowed}
.mb button.mb-quiet{border-color:transparent;background:transparent;color:var(--mb-ink,#1b1d21)}
.mb button.mb-quiet:hover{border-color:currentColor}
.mb kbd{font:600 11px/1 vd-mono,monospace;padding:3px 5px;border:1px solid #8a8e96;border-radius:4px}
.mb-last{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.mb-last p{margin:0;max-width:min(36em,100%);background:#eceeee;border-radius:12px 12px 3px 12px;padding:9px 14px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:7.5em;overflow:auto;box-shadow:0 1px 1px rgb(30 25 18/.15)}
.mb-last div{display:flex;gap:4px}
.mb-ghead{display:flex;justify-content:space-between;align-items:baseline;gap:4px 14px;flex-wrap:wrap;margin-bottom:7px;font-size:14px;color:var(--mb-ink,#1b1d21)}
.mb-rule{position:relative;height:56px;background:url(${file('./rule.webp')}) center/100% 100%}
.mb-track{position:absolute;inset:8px 10px}
.mb-ticks{position:absolute;inset:auto 0 0;height:13px;background:repeating-linear-gradient(90deg,#26282c 0 1px,rgb(255 255 255/.75) 1px 2px,transparent 2px calc(100%/8)),repeating-linear-gradient(90deg,#3a3d42 0 1px,transparent 1px calc(100%/64)) bottom/100% 7px no-repeat}
.mb-seg{position:absolute;top:0;height:22px;border-radius:2px;background:var(--c);box-shadow:inset 0 1px 0 rgb(255 255 255/.35),0 1px 2px rgb(0 0 0/.45);transition:left .25s,width .25s}
.mb-keep{background:repeating-linear-gradient(135deg,#f7f5ee 0 4px,#6d727a 4px 6px)}
.mb-nums{display:flex;justify-content:space-between;padding:2px 6px 0;font:500 11.5px vd-mono,monospace;color:var(--mb-ink,#2c2f35)}
.mb-legend{display:flex;flex-wrap:wrap;gap:3px 18px;margin:6px 0 0;padding:0;list-style:none;font-size:13px;color:var(--mb-ink,#1b1d21);font-variant-numeric:tabular-nums}
.mb-legend i.mb-keep{background:repeating-linear-gradient(135deg,#fff 0 2px,#5d626a 2px 4px)}
.mb-legend li{display:flex;align-items:center;gap:6px}.mb-legend i{width:11px;height:11px;border-radius:2px;background:var(--c)}
.mb .mb-fold{width:100%;justify-content:space-between;flex-wrap:wrap;white-space:normal;text-align:left;position:relative;overflow:hidden;padding-bottom:9px}
.mb-fold span.mb-thin{position:absolute;left:0;bottom:0;height:5px;background:#4d6272}
.mb-warn{margin:0;padding:9px 13px;border-radius:7px;border:1px solid #8a5a12;background:#fdf3dc;font-size:14px}
.mb-warn[data-level=stop]{border-color:#a8432f;background:#fbefeb}
.mb-box{background:#fdfcf9;border-radius:8px;padding:12px 14px;box-shadow:0 1px 1px rgb(30 25 18/.18),0 3px 8px rgb(30 25 18/.08),0 22px 44px -18px rgb(30 25 18/.35);min-width:0}
.mb-box.mb-over{outline:3px dashed #1b3f8b;outline-offset:3px}
.mb-edit{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 8px;font-size:13.5px;font-weight:650}
.mb-files{display:flex;gap:8px;overflow-x:auto;margin:0 0 10px;padding:3px;list-style:none;scrollbar-width:thin}
.mb-file{flex:none;display:flex;align-items:center;gap:8px;border:1px solid #d0cdc4;border-radius:8px;padding:4px 4px 4px 11px;background:#f6f4ee;font-size:13.5px;line-height:1.3;max-width:min(20em,82cqw)}
.mb-file div{min-width:0}.mb-file b{display:block;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mb-file span{display:block;color:#50545c;font-size:12px}
.mb .mb-file button{min-height:32px;min-width:32px;padding:0;border:0;background:none;font-size:18px}
.mb-file.mb-bad{border-color:#a8432f;background:#fbefeb}.mb-file.mb-bad span{color:#862a19}
.mb-box textarea{display:block;width:100%;border:0;background:transparent;resize:none;font:17px/1.55 vd-figtree,system-ui,sans-serif;color:inherit;padding:4px 2px;min-height:34px;max-height:40vh;overflow-y:auto}
.mb-box textarea:focus{outline:none}
.mb-box:focus-within{box-shadow:0 0 0 2px #1d2026,0 22px 44px -18px rgb(30 25 18/.35)}
.mb-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;margin-top:8px;padding-top:10px;border-top:1px solid #e3e0d8}
.mb-tools select{font:600 14px vd-figtree,system-ui,sans-serif;min-height:40px;padding:0 6px;border:1px solid #9c988e;border-radius:7px;background:#fdfcf9;color:inherit;max-width:44cqw}
.mb-cost{margin-left:auto;text-align:right;font-size:13.5px;line-height:1.3;font-variant-numeric:tabular-nums}
.mb-cost b{display:block}.mb-cost span{color:#50545c}
.mb-hints{display:flex;flex-wrap:wrap;justify-content:center;gap:5px 16px;margin:0;font-size:12.5px;color:var(--mb-ink,#2c2f35)}
@container (max-width:600px){
  .mb-hints,.mb-wide,.mb-ghead{display:none!important}.mb-cost{order:3;width:100%;margin:0;text-align:left}.mb-send{margin-left:auto}.mb-tools{gap:8px}.mb-tools select{flex:1;min-width:0;max-width:none}.mb-tools kbd{display:none}.mb-box textarea{font-size:16px}
}
@media (pointer:coarse){.mb kbd,.mb-hints{display:none}.mb button,.mb-tools select{min-height:44px}.mb .mb-file button{min-height:44px;min-width:44px}}
@media (max-width:600px){.mb{padding:12px}}
@media (prefers-reduced-motion:reduce){.mb-seg{transition:none}}
`;

const el = (tag, cls, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  node.append(...kids);
  return node;
};
const button = (cls, text, ...rest) => el('button', cls, { type: 'button' }, text, ...rest);
const kbd = text => el('kbd', '', { 'aria-hidden': 'true' }, text);
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const short = text => (text.length > 40 ? `${text.slice(0, 38)}…` : text);
let ids = 0;

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (!document.getElementById('vd-mb-css')) document.head.append(el('style', '', { id: 'vd-mb-css' }, CSS));
  const coarse = matchMedia('(pointer:coarse)');
  const id = `mb-${++ids}`;

  const lastText = el('p');
  const lastEdit = button('mb-quiet', 'Edit and send again ', kbd('↑'));
  const lastBlock = el('div', 'mb-last', {}, lastText, el('div', '', {}, lastEdit));

  const total = el('span');
  const track = el('div', 'mb-track', {}, el('div', 'mb-ticks'));
  const segments = [['Earlier messages', '#4d6272'], ['Files', '#a35f24'], ['Your words', '#1d2026'], ['Kept for the answer', '']].map(([name, c]) => {
    const bar = el('div', c ? 'mb-seg' : 'mb-seg mb-keep'); if (c) bar.style.setProperty('--c', c);
    const swatch = el('i', c ? '' : 'mb-keep'); if (c) swatch.style.setProperty('--c', c);
    const words = el('span'), item = el('li', '', {}, swatch, words);
    track.append(bar);
    return { name, bar, item, words };
  });
  const nums = el('div', 'mb-nums', { 'aria-hidden': 'true' });
  const full = el('div', '', { id: `${id}-gauge` }, el('div', 'mb-ghead', {}, el('b', '', {}, 'Room in this conversation'), total),
    el('div', 'mb-rule', { 'aria-hidden': 'true' }, track), nums, el('ul', 'mb-legend', {}, ...segments.map(s => s.item)));
  const foldText = el('span'), foldMore = el('span'), thin = el('span', 'mb-thin', { 'aria-hidden': 'true' });
  const fold = button('mb-fold', foldText, foldMore, thin);
  const gauge = el('section', '', { 'aria-label': 'Room in this conversation' }, fold, full);
  const warn = el('p', 'mb-warn', { role: 'status' });

  const editName = el('span', '', {}, 'Editing an earlier message. Sending replaces it.');
  const cancel = button('', 'Cancel');
  const editRow = el('div', 'mb-edit', {}, editName, cancel);
  const list = el('ul', 'mb-files', { 'aria-label': 'Attached files' });
  const area = el('textarea', '', { rows: '1', placeholder: o.placeholder, 'aria-label': 'Message' });
  const picker = el('input', '', { type: 'file', multiple: '', hidden: '' });
  const attach = button('', el('span', '', {}, 'Attach', el('span', 'mb-wide', {}, ' files')), kbd('Ctrl U'));
  const model = el('select', '', { 'aria-label': 'Model' }, ...o.models.map(m => el('option', '', { value: m.id }, m.name)));
  const editLast = button('', el('span', '', {}, 'Edit', el('span', 'mb-wide', {}, ' last')));
  const tokens = el('b'), price = el('span');
  const send = button('mb-main mb-send', 'Send ', kbd('Enter'));
  const stopButton = button('mb-main mb-send', 'Stop ', kbd('Esc'));
  const box = el('div', 'mb-box', {}, editRow, list, area, picker,
    el('div', 'mb-tools', {}, attach, model, editLast, el('div', 'mb-cost', {}, tokens, price), send, stopButton));
  const hints = el('p', 'mb-hints', {}, ...[['Enter', 'send'], ['Shift Enter', 'new line'], ['Esc', 'stop the answer'], ['↑', 'in an empty box, edit your last message']]
    .map(([k, t]) => el('span', '', {}, el('kbd', '', {}, k), ` ${t}`)), o.note ? el('span', '', {}, o.note) : '');
  const said = el('div', 'mb-sr', { role: 'status' });
  const root = el('div', 'mb', {}, el('div', 'mb-col', {}, lastBlock, gauge, warn, box, hints), said);
  if (colour(o.stage)) { root.style.setProperty('--mb-desk', o.stage); root.style.setProperty('--mb-ink', ink(colour(o.stage))); }
  if (!o.models.length) model.hidden = true;
  element.append(root);

  let files = [], history = o.history, last = o.lastMessage, editing = null, busy = false, expanded = false, narrow = false, draftBeforeEdit = '', dead = false, fileId = 0;
  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`message-box:${name}`, { detail, bubbles: true }));
  const count = o.countTokens ?? estimateTokens;
  const chosen = () => o.models.find(m => m.id === model.value) ?? o.models[0];
  const good = () => files.filter(f => !f.problem);

  function grow() {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight}px`;
  }

  function sums() {
    const m = chosen() ?? {};
    const words = area.value ? count(area.value) : 0;
    const attached = good().reduce((sum, f) => sum + (f.tokens ?? 0), 0);
    const p = plan({ window: m.contextWindow, history, files: attached, words, reserve: o.reserve });
    return { m, words, attached, p, input: p.past + attached + words };
  }

  function update() {
    const { m, words, attached, p, input } = sums();
    const uncounted = good().some(f => f.tokens === null);
    set(tokens, `about ${rough(input)} tokens in${uncounted ? ', plus files not counted' : ''}`);
    const c = cost(input, o.reserve, m);
    set(price, c ? `about ${money(c.input, o.currency)}, up to about ${money(c.most, o.currency)} with the answer` : '');

    const window = m.contextWindow;
    gauge.hidden = !window;
    if (window) {
      const parts = [p.past, attached, words, o.reserve];
      let at = 0;
      segments.forEach((s, i) => {
        const share = Math.min(parts[i] / window, 1 - at);
        s.bar.hidden = !parts[i];
        s.bar.style.left = `calc(${at * 100}% + ${i ? 1 : 0}px)`;
        s.bar.style.width = `max(${share * 100}% - 2px, 3px)`;
        at += share;
        set(s.words, `${s.name} ${i === 3 ? parts[i].toLocaleString('en-GB') : rough(parts[i])}`);
      });
      set(total, `about ${rough(p.total)} of ${window.toLocaleString('en-GB')} tokens used or kept`);
      nums.replaceChildren(...[0, 1, 2, 3, 4].map(i => el('span', '', {}, i ? `${+(window * i / 4000).toFixed(1)}k` : '0')));
      // on a phone the rule is one line until it is asked for, or the window is mostly full
      const folds = (narrow || o.compact) && p.used <= 0.7;
      const open = !folds || expanded;
      fold.hidden = !folds;
      full.hidden = !open;
      fold.setAttribute('aria-expanded', String(open));
      fold.setAttribute('aria-controls', `${id}-gauge`);
      set(foldText, `Room: about ${rough(p.total)} of ${rough(window)} tokens`);
      set(foldMore, open ? 'Fold' : 'Show');
      thin.style.width = `${Math.min(100, p.used * 100)}%`;
    }

    let note = '', level = '';
    if (!p.fits) { level = 'stop'; note = `Too long to send: about ${rough(attached + words + o.reserve - window)} tokens over, even with every earlier message gone. Remove a file or shorten the message.`; }
    else if (p.drop.length) {
      const names = p.drop.slice(0, 2).map(d => `“${short(d.label ?? 'a message')}”`).join(', ');
      note = `Over the limit by about ${rough(p.over)} tokens. Sending would drop the oldest ${p.drop.length === 1 ? 'message' : `${p.drop.length} messages`}: ${names}${p.drop.length > 2 ? ` and ${p.drop.length - 2} more` : ''}.`;
    } else if (window && p.used > 0.85) note = `Nearly full: about ${rough(window - p.total)} tokens left. The oldest messages will be dropped after that.`;
    warn.hidden = !note;
    warn.setAttribute('data-level', level);
    set(warn, note);

    const can = (area.value.trim() || good().length) && p.fits && !files.some(f => f.reading);
    send.setAttribute('aria-disabled', String(!can));
    send.hidden = busy; stopButton.hidden = !busy;
    editRow.hidden = !editing;
    lastBlock.hidden = !o.showLast || !last || !!editing;
    editLast.hidden = o.showLast || !last || !!editing;
    if (last) set(lastText, last.text);
    hints.hidden = o.compact;
  }

  function drawFiles() {
    // trouble goes first, where it cannot scroll out of sight
    files.sort((a, b) => !!b.problem - !!a.problem || a.id - b.id);
    list.hidden = !files.length;
    list.replaceChildren(...files.map(f => {
      const remove = button('', '×');
      remove.setAttribute('aria-label', `Remove ${f.name}`);
      remove.addEventListener('click', () => {
        const i = files.indexOf(f);
        files.splice(i, 1); drawFiles(); update();
        (list.querySelectorAll('button')[Math.min(i, files.length - 1)] ?? area).focus();
        set(said, `${f.name} removed.`);
      });
      const detail = f.problem ?? `${fileSize(f.size)} · ${f.reading ? 'counting' : f.tokens === null ? 'tokens not counted' : `about ${rough(f.tokens)} tokens`}`;
      return el('li', f.problem ? 'mb-file mb-bad' : 'mb-file', {}, el('div', '', {}, el('b', '', { title: f.name }, f.name), el('span', '', {}, detail)), remove);
    }));
  }

  async function addFiles(incoming) {
    const added = [...incoming].map(raw => {
      const kind = fileKind(raw);
      const problem = raw.size > o.maxFileBytes ? `Over ${fileSize(o.maxFileBytes)}. It will not be sent.`
        : kind === 'other' && !o.countFile ? 'This kind of file cannot be read. It will not be sent.'
        : raw.size === 0 ? 'The file is empty. It will not be sent.' : null;
      return { id: ++fileId, raw, kind, name: raw.name || 'pasted image', size: raw.size, problem, tokens: null, reading: !problem };
    });
    if (!added.length) return;
    files.push(...added);
    drawFiles(); update();
    const bad = added.filter(f => f.problem);
    set(said, `${added.length - bad.length} attached. ${bad.map(f => `${f.name}: ${f.problem}`).join(' ')}`);
    for (const f of bad) emit('reject', { name: f.name, reason: f.problem });
    await Promise.all(added.filter(f => f.reading).map(async f => {
      try {
        f.tokens = o.countFile ? await o.countFile(f.raw) : f.kind === 'text' ? count(await f.raw.text()) : f.kind === 'image' ? o.imageTokens : null;
      } catch { f.problem = 'It could not be read. It will not be sent.'; }
      f.reading = false;
    }));
    if (!dead) { drawFiles(); update(); }
  }

  function edit(message = last) {
    if (!message) return;
    if (!editing) draftBeforeEdit = area.value;
    editing = message;
    area.value = message.text;
    grow(); update(); area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
    emit('edit', { id: message.id });
  }
  function cancelEdit() {
    if (!editing) return;
    editing = null; area.value = draftBeforeEdit; grow(); update(); area.focus();
  }

  async function submit() {
    const s = sums();
    if (busy || send.getAttribute('aria-disabled') === 'true') {
      if (!busy && !s.p.fits) set(said, warn.textContent);
      return;
    }
    const sentFiles = files, sentEdit = editing, previous = last;
    const message = { text: area.value.trim(), files: good().map(f => f.raw), model: chosen()?.id, tokens: s.input, dropped: s.p.drop.map(d => d.id ?? d.label), editOf: editing?.id ?? null };
    last = { id: message.editOf ?? Date.now(), text: message.text };
    area.value = ''; files = []; editing = null;
    drawFiles(); grow(); update();
    emit('send', message);
    try { await o.onSend?.(message); }
    catch (error) {
      if (dead) return;
      console.error(error);
      last = previous;
      if (!area.value && !files.length) { area.value = message.text; files = sentFiles; editing = sentEdit; drawFiles(); grow(); }
      update();
      set(said, 'Not sent. Your message is back in the box.');
      warn.hidden = false; warn.setAttribute('data-level', 'stop');
      set(warn, 'Not sent. Your message and files are still here: try again.');
    }
  }
  function stop() { if (!busy) return; o.onStop?.(); emit('stop', {}); }

  send.addEventListener('click', submit);
  stopButton.addEventListener('click', stop);
  attach.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => { addFiles(picker.files); picker.value = ''; });
  lastEdit.addEventListener('click', () => edit());
  editLast.addEventListener('click', () => edit());
  cancel.addEventListener('click', cancelEdit);
  model.addEventListener('change', update);
  fold.addEventListener('click', () => { expanded = !expanded; update(); });
  area.addEventListener('input', () => { grow(); update(); });
  area.addEventListener('keydown', e => {
    // Enter while an input method is composing picks a word; it must not send
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey && (e.ctrlKey || e.metaKey || !coarse.matches)) { e.preventDefault(); submit(); }
    else if (e.key === 'ArrowUp' && !area.value && !editing && last) { e.preventDefault(); edit(); }
    else if (e.key.toLowerCase() === 'u' && e.ctrlKey && !e.shiftKey) { e.preventDefault(); picker.click(); }
  });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (busy) { e.preventDefault(); stop(); } else if (editing) { e.preventDefault(); cancelEdit(); }
  });
  area.addEventListener('paste', e => {
    const pasted = [...(e.clipboardData?.files ?? [])];
    if (pasted.length) { e.preventDefault(); addFiles(pasted); }
  });
  let depth = 0;
  const hasFiles = e => [...(e.dataTransfer?.types ?? [])].includes('Files');
  root.addEventListener('dragenter', e => { if (hasFiles(e)) { e.preventDefault(); depth++; box.classList.add('mb-over'); } });
  root.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  root.addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) box.classList.remove('mb-over'); });
  root.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; box.classList.remove('mb-over');
    addFiles(e.dataTransfer.files);
  });
  const watch = new ResizeObserver(([entry]) => {
    const next = entry.contentRect.width <= 600;
    if (next !== narrow) { narrow = next; update(); }
    grow();
  });
  watch.observe(root);

  area.value = o.value;
  drawFiles(); grow(); update();

  return {
    get value() { return area.value; },
    setValue(text) { area.value = text; grow(); update(); },
    setBusy(on) { const held = document.activeElement; busy = !!on; update(); if (held === send || held === stopButton) area.focus({ preventScroll: true }); },
    setHistory(next) { history = next; update(); },
    edit, cancelEdit, addFiles,
    focus: () => area.focus(),
    destroy() { dead = true; watch.disconnect(); root.remove(); },
  };
}

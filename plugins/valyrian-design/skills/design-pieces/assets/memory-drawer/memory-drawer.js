/**
 * What it remembers: a drawer a person can read, correct and empty. Each note has the words it came from
 * clipped to it, and the head of the drawer says what goes with every message.
 */
import { h, font, setup } from './ai-kit.js';
import { search, sent, correct, clash, groups } from './memory.js';
export * from './memory.js';

const url = (f) => new URL(f, import.meta.url).href;
const FORGETTING = 'Forgetting removes this note from what is sent from now on. It does not delete the conversation it came from, or change replies already written. Whether copies are kept elsewhere is decided by this service.';

const CSS = `
:host{--ui:'AK Figtree',system-ui,sans-serif;--serif:'AK Newsreader',Georgia,serif;--ink:#1f2421;--soft:#505952;--stage:#e3ddcd;--paper:#fcfaf4;--bad:#96281b}
:host([hidden]){display:none}
.stage{padding:0;display:flex}
.drawer{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;gap:12px;padding:24px clamp(14px,4cqi,34px) 18px clamp(14px,6cqi,52px);outline-offset:-4px}
.handle{position:absolute;left:8px;top:calc(50% - 130px);width:26px;height:260px;pointer-events:none}
.handle i{position:absolute;left:-117px;top:117px;width:260px;height:26px;transform:rotate(90deg);background:url(BAR) center/108% 100%}
.handle img{position:absolute;left:-7px;width:40px}
.handle img:first-of-type{top:-14px}.handle img:last-of-type{bottom:-14px}
header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
h2{font:500 clamp(25px,5cqi,30px)/1.1 var(--serif);letter-spacing:-.01em}
.sum{color:var(--soft);font-size:13.5px;margin-top:5px}
.search{display:flex;align-items:center;gap:8px;background:#f9f6ed;border-radius:7px;padding:0 12px;box-shadow:inset 0 1px 3px rgba(60,55,35,.3)}
.search:focus-within{outline:2px solid #1a5fb4;outline-offset:1px}
.search input{flex:1;min-width:0;border:0;background:none;outline:0;min-height:38px;font-size:14px}
.search input::placeholder{color:var(--soft);opacity:1}
h3{font-size:13px;color:#454e48;margin:6px 0 10px}
ul{list-style:none;display:flex;flex-direction:column;gap:12px}
.slip{padding:13px 18px 0;content-visibility:auto;contain-intrinsic-size:auto 100px}
.slip:hover,.slip:focus-within{content-visibility:visible}
.row{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;flex-wrap:wrap}
.row>div:first-child{flex:1;min-width:200px}
.text{font:400 18px/1.4 var(--serif);overflow-wrap:anywhere}
.do{display:flex;gap:6px;flex-wrap:wrap}
.do .btn{min-height:30px;padding:0 9px;font-size:12.5px;background:none;box-shadow:none;border-color:#cfc8b4}
.do .btn.solid{background:var(--ink);border-color:var(--ink);color:#fbf7ee}
.from{position:relative;margin:9px -18px 0;padding:8px 18px 9px;background:#f0ebdd;border-top:1px dashed #cfc7ae;border-radius:0 0 4px 4px;font-size:12.5px;color:var(--soft);overflow-wrap:anywhere}
.from q{color:var(--ink);font:italic 400 14px var(--serif)}
.from img{position:absolute;left:-5px;top:-14px;width:15px;height:45px;transform:rotate(-4deg);pointer-events:none}
.nofrom{height:12px}
.was{font-size:12.5px;color:var(--soft);margin-top:4px;overflow-wrap:anywhere}
del{color:var(--soft);text-decoration-color:var(--bad);text-decoration-thickness:1.5px}
.edit textarea{display:block;width:100%;font:400 18px/1.4 var(--serif);border:0;border-bottom:2px solid var(--ink);background:#eef3fb;padding:5px 6px;margin:4px 0 10px;resize:none;min-height:40px;field-sizing:content}
.clash{box-shadow:0 0 0 1.5px #a5620c,0 12px 24px -16px rgba(60,45,25,.6)}
.warn{font-size:12.5px;font-weight:700;color:#7d4a08;margin-top:6px;overflow-wrap:anywhere}
.off{background:#efebdf;box-shadow:0 0 0 1px rgba(60,45,25,.14)}.off .text{color:var(--soft)}
.badge{font:700 11.5px var(--ui);border:1px solid currentColor;border-radius:99px;padding:0 8px;margin-left:8px;white-space:nowrap}
.more{align-self:flex-start}
.blank{padding:28px 20px;border:1.5px dashed #a9a18a;border-radius:6px;color:var(--soft);text-align:center;overflow-wrap:anywhere}
.blank b{display:block;font:500 20px var(--serif);color:var(--ink);margin-bottom:6px}
.bottom{margin:auto -6px -6px;padding:8px 6px 6px;display:flex;flex-direction:column;gap:10px;position:sticky;bottom:0;background:var(--stage);z-index:3}
.tray{background:#d3ccb8;border-radius:8px;box-shadow:inset 0 2px 6px rgba(60,50,25,.35);padding:10px 14px;display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:13px;flex-wrap:wrap}
.tray>div{flex:1;min-width:180px;overflow-wrap:anywhere}
.tray s{color:#3f3c30}
.tray small{display:block;font-size:12px;color:#3f3c30;margin-top:4px}
.tray.error{background:#f4d9d3}
footer{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
.confirm{background:#fbf7ee;border:1px solid #c9a39b;border-radius:8px;padding:14px 16px;font-size:13px}
.confirm h3{margin:0 0 6px;color:var(--ink);font-size:15px}
.confirm .do{margin-top:10px}
.danger{color:var(--bad)}
.btn.solid.danger{background:var(--bad);border-color:var(--bad);color:#fff}
@container (max-width:640px){.drawer{padding:20px 12px 16px}.handle{display:none}.row{flex-direction:column;gap:8px}.row>div:first-child{min-width:0}}
`;

export function mount(element, options = {}) {
  font('AK Figtree', url('./figtree.woff2'), '300 900');
  font('AK Newsreader', url('./newsreader.woff2'), '200 800');
  const ui = setup(element, 'memory-drawer', CSS.replace('url(BAR)', `url("${url('./bar.webp')}")`), options);
  const page = options.pageSize ?? 40, undoFor = options.undoSeconds ?? 10;
  let notes = [], query = '', editing = null, draft = '', limit = page, gone = null, error = '', confirming = false, timer = 0;

  const sum = h('p', { class: 'sum' });
  const close = h('button', { class: 'btn', onclick: () => shut() }, 'Close', h('kbd', null, 'Esc'));
  const input = h('input', { type: 'search', 'aria-label': 'Search what it remembers', placeholder: 'Search what it remembers', oninput: () => { query = input.value; limit = page; render(); ui.say(`${search(notes, query).length} notes match.`); } });
  const box = h('div', { class: 'search' }, input, h('kbd', null, '/'));
  const list = h('div'), bottom = h('div', { class: 'bottom' });
  const handle = h('div', { class: 'handle', 'aria-hidden': 'true' }, h('i'), h('img', { src: url('./pin.webp'), alt: '' }), h('img', { src: url('./pin.webp'), alt: '' }));
  const drawer = h('section', { class: 'drawer', tabindex: -1, role: 'dialog', 'aria-labelledby': 'title', onkeydown: keys }, handle,
    h('header', null, h('div', null, h('h2', { id: 'title' }, options.title ?? 'What it remembers'), sum), close), box, list, bottom);
  ui.stage.append(drawer);

  const short = (s) => (s.length > 90 ? `${s.slice(0, 88).trimEnd()}…` : s);
  const find = (id) => notes.find((n) => n.id === id);

  /** Applies a change at once, and puts it back if the client's own call fails. */
  async function commit(next, call, name, detail) {
    const before = notes;
    notes = next; error = '';
    render();
    ui.emit(name, detail);
    ui.emit('change', { notes });
    try { await call?.(); return true; } catch (e) {
      notes = before; gone = null;
      error = `That was not saved, so nothing has changed. ${e?.message ?? ''}`.trim();
      render(); ui.say(error);
      return false;
    }
  }

  function note(n) {
    const other = clash(notes, n);
    const act = (label, fn, name, cls = '') => h('button', { class: `btn ${cls}`, 'data-act': name, 'aria-label': `${label}: ${short(n.text)}`, onclick: fn }, label);
    const source = n.source?.quote ? h('div', { class: 'from' }, h('img', { src: url('./clip.webp'), alt: '' }), n.source.kind === 'inferred' ? 'It worked this out from ' : 'You said ', h('q', null, n.source.quote), n.source.date ? ` · ${n.source.date}` : '') : h('div', { class: 'nofrom' });
    let inside;
    if (editing === n.id) {
      const area = h('textarea', { 'aria-label': 'Correct this note', rows: 1, maxlength: 2000, oninput: () => { draft = area.value; }, onkeydown: (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(n.id); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(n.id); }
      } });
      area.value = draft;
      inside = [h('p', { class: 'text' }, h('del', null, n.text)), area, h('div', { class: 'do' }, h('button', { class: 'btn solid', onclick: () => save(n.id) }, 'Save correction'), h('button', { class: 'btn', onclick: () => stop(n.id) }, 'Cancel'))];
    } else {
      inside = h('div', { class: 'row' },
        h('div', null, h('p', { class: 'text' }, n.text, n.paused ? h('span', { class: 'badge' }, 'Paused, not sent') : null),
          n.correctedFrom ? h('p', { class: 'was' }, 'You corrected this. It said: ', h('del', null, n.correctedFrom)) : null,
          other ? h('p', { class: 'warn' }, `Disagrees with “${short(other.text)}”${other.source?.date ? `, ${other.source.date}` : ''}`) : null),
        h('div', { class: 'do' }, other ? [act('Keep this', () => forget(other.id), 'keep'), act('Keep the other', () => forget(n.id), 'other')] : null,
          act('Correct', () => edit(n.id), 'correct'), other ? null : [act(n.paused ? 'Use again' : 'Pause', () => pause(n.id), 'pause'), act('Forget', () => forget(n.id), 'forget')]));
    }
    return h('li', { class: `slip paper${editing === n.id ? ' edit' : ''}${other ? ' clash' : ''}${n.paused ? ' off' : ''}`, 'data-id': n.id }, inside, source);
  }

  function render() {
    const s = sent(notes);
    sum.textContent = [`${notes.length.toLocaleString('en-GB')} ${notes.length === 1 ? 'note' : 'notes'}`, notes.length ? `${s.count.toLocaleString('en-GB')} sent with each message, ${s.estimated ? 'about ' : ''}${s.tokens.toLocaleString('en-GB')} tokens` : '', options.label ?? ''].filter(Boolean).join(' · ');
    box.hidden = !notes.length;
    const found = search(notes, query);
    let room = limit;
    const sections = groups(found).map(([name, items]) => {
      const shown = items.slice(0, Math.max(0, room));
      room -= shown.length;
      return shown.length ? [h('h3', null, name), h('ul', null, shown.map(note))] : null;
    });
    const more = found.length - limit;
    list.replaceChildren(...[
      !notes.length ? h('div', { class: 'blank' }, h('b', null, 'Nothing is remembered'), 'When something about you is saved, it appears here with the words it came from. Nothing extra is sent with your messages.') : null,
      notes.length && !found.length ? h('div', { class: 'blank' }, h('b', null, `Nothing matches “${short(query)}”`), h('button', { class: 'btn', onclick: () => { query = input.value = ''; render(); input.focus(); } }, 'Clear the search')) : null,
      ...sections.flat(),
      more > 0 ? h('button', { class: 'btn quiet more', onclick: () => { limit += page; render(); } }, `Show ${Math.min(page, more)} more ${more === 1 ? 'note' : 'notes'}`) : null,
    ].filter(Boolean));

    const parts = [];
    if (error) parts.push(h('div', { class: 'tray error', role: 'alert' }, h('div', null, error), h('button', { class: 'btn', onclick: () => { error = ''; render(); } }, 'Dismiss')));
    if (gone) {
      const canUndo = options.restore || !options.forget;
      parts.push(h('div', { class: 'tray' }, h('div', null, 'Forgotten: ', h('s', null, short(gone.note.text)), h('small', null, options.forgetting ?? FORGETTING)),
        canUndo ? h('button', { class: 'btn', 'data-act': 'undo', onclick: undo }, 'Undo') : h('button', { class: 'btn', onclick: () => { gone = null; render(); } }, 'Dismiss')));
    }
    if (confirming) {
      parts.push(h('div', { class: 'confirm', role: 'alertdialog', 'aria-labelledby': 'empty-title' }, h('h3', { id: 'empty-title' }, `Forget all ${notes.length.toLocaleString('en-GB')} notes?`),
        h('p', null, `There is no undo. ${options.forgetting ?? FORGETTING.replace('this note', 'every note')}`),
        h('div', { class: 'do' }, h('button', { class: 'btn', 'data-act': 'keep-all', onclick: () => { confirming = false; render(); focusOn('[data-act=empty]'); } }, 'Keep them'), h('button', { class: 'btn solid danger', onclick: empty }, 'Forget everything'))));
    } else if (notes.length) {
      parts.push(h('footer', null, h('button', { class: 'btn quiet', onclick: download }, 'Download as a file'), h('button', { class: 'btn quiet danger', 'data-act': 'empty', onclick: () => { confirming = true; render(); focusOn('[data-act=keep-all]'); } }, 'Empty the drawer…')));
    }
    bottom.replaceChildren(...parts);
  }

  const focusOn = (selector) => (drawer.querySelector(selector) ?? drawer).focus();
  const onNote = (id, act) => focusOn(`[data-id="${window.CSS.escape(String(id))}"] [data-act=${act}]`);

  function edit(id) { editing = id; draft = find(id).text; render(); const area = drawer.querySelector('textarea'); area.focus(); area.setSelectionRange(area.value.length, area.value.length); }
  function stop(id) { editing = null; render(); onNote(id, 'correct'); }
  function save(id) {
    const text = draft.trim();
    if (!text) return;
    editing = null;
    if (text === find(id)?.text) return stop(id);
    commit(correct(notes, id, text), options.save && (() => options.save(id, text)), 'correct', { id, text });
    onNote(id, 'correct'); ui.say('Correction saved.');
  }
  function pause(id) {
    const paused = !find(id).paused;
    commit(notes.map((n) => (n.id === id ? { ...n, paused } : n)), options.pause && (() => options.pause(id, paused)), 'pause', { id, paused });
    onNote(id, 'pause'); ui.say(paused ? 'Paused. It is not sent.' : 'It is sent again.');
  }
  function forget(id) {
    const index = notes.findIndex((n) => n.id === id);
    if (index < 0) return;
    clearTimeout(timer);
    gone = { note: notes[index], index };
    timer = setTimeout(() => { gone = null; render(); }, undoFor * 1000);
    commit(notes.filter((n) => n.id !== id), options.forget && (() => options.forget(id)), 'forget', { id });
    focusOn('[data-act=undo]'); ui.say('Forgotten.');
  }
  function undo() {
    if (!gone) return;
    const { note: n, index } = gone;
    clearTimeout(timer); gone = null;
    const next = [...notes]; next.splice(index, 0, n);
    commit(next, options.restore && (() => options.restore(n)), 'restore', { note: n });
    onNote(n.id, 'forget'); ui.say('Put back.');
  }
  function empty() {
    confirming = false; gone = null; clearTimeout(timer);
    commit([], options.empty && (() => options.empty()), 'empty', {});
    drawer.focus(); ui.say('Everything was forgotten.');
  }
  function download() {
    const link = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' })), download: 'memory.json' });
    ui.emit('download', { count: notes.length });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function keys(e) {
    const typing = e.composedPath()[0].matches?.('input,textarea');
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !box.hidden) { e.preventDefault(); input.focus(); }
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (confirming) { confirming = false; render(); focusOn('[data-act=empty]'); }
      else if (query) { query = input.value = ''; render(); }
      else shut();
    }
  }

  function shut() { ui.host.hidden = true; ui.emit('close', {}); }
  function open() { ui.host.hidden = false; drawer.focus(); }
  function update(next = {}) {
    if (next.notes) notes = next.notes;
    if (editing !== null && !find(editing)) editing = null;
    render();
  }

  update(options);
  if (options.closable === false) close.hidden = true;

  return {
    update, open, close: shut,
    notes: () => notes,
    destroy() { clearTimeout(timer); ui.remove(); },
  };
}

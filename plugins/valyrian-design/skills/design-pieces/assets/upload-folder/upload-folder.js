// File upload in a kraft folder. The file input is real: without JavaScript it posts with the form
// (give the form enctype="multipart/form-data"), and with it the input still carries the files,
// unless you pass upload(), in which case the form carries whatever upload() returned for each file.
import { esc, attrs, css, voice, problems } from './form.js';
import { createQueue, bytes } from './queue.js';
export { createQueue, refuse, bytes } from './queue.js';

const rules = (o) => ({ name: o.name ?? 'files', id: o.id ?? o.name ?? 'files', accept: o.accept ?? '.pdf,.png,.jpg,.jpeg', maxBytes: o.maxBytes ?? 10e6, maxFiles: o.maxFiles ?? 6 });

export function html(o = {}) {
  const r = rules(o), id = esc(r.id);
  const help = o.help ?? `${r.accept.split(',').map((s) => s.replace(/^\./, '').toUpperCase()).filter((s) => s !== 'JPEG').join(', ')}. Up to ${bytes(r.maxBytes).replace('.0 ', ' ')} each, ${r.maxFiles} files.`;
  return `<div class="uf" data-accept="${esc(r.accept)}" data-max-bytes="${r.maxBytes}" data-max-files="${r.maxFiles}">`
    + `<div class="uf-drop"><label class="vf-label" for="${id}">${esc(o.label ?? 'Add your files')}</label><p class="vf-help" id="${id}-help">${esc(help)}</p>`
    + (o.readonly ? `<p class="vf-help">Read only: ${esc((o.existing ?? []).join(', ') || 'no files')}</p>` : '')
    + `<input class="uf-input"${attrs({ type: 'file', id: r.id, name: r.name, accept: r.accept, multiple: r.maxFiles > 1, required: o.required, disabled: o.disabled || o.readonly, 'aria-describedby': `${r.id}-help`, 'data-err': `${r.id}-err`, 'data-required': 'Add at least one file.' })}>`
    + `<p class="uf-hint" hidden>Drop files here, or paste them.</p><p class="vf-err" id="${id}-err" hidden></p></div>`
    + `<ul class="uf-list" aria-label="Files added"></ul><p class="uf-count"></p>`
    + (o.readonly ? (o.existing ?? []).map((f) => `<input type="hidden" name="${esc(r.name)}-kept" value="${esc(f)}">`).join('') : '')
    + `</div>`;
}

const button = (words, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls ?? 'uf-btn'; b.textContent = words; if (label) b.setAttribute('aria-label', label); return b; };

export function mount(element, options = {}) {
  if (!element.querySelector('.uf')) element.insertAdjacentHTML('beforeend', html(options));
  const root = element.querySelector('.uf'), input = root.querySelector('.uf-input'), drop = root.querySelector('.uf-drop');
  const list = root.querySelector('.uf-list'), count = root.querySelector('.uf-count');
  const off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./upload-folder.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  const upload = options.upload, rows = new Map();
  const name = input.name;
  // with your own upload() the bytes are already sent: the form takes the answers, not the files
  if (upload) { input.removeAttribute('name'); }
  const choose = button('Choose files', '', 'uf-choose');
  choose.disabled = input.disabled;
  input.after(choose); input.tabIndex = -1; input.classList.add('uf-hidden');
  choose.id = `${input.id}-choose`;
  root.querySelector('.uf-hint').hidden = input.disabled;
  choose.setAttribute('aria-describedby', `${input.id}-help`);
  choose.addEventListener('click', () => input.click(), on);
  input.addEventListener('focus', () => choose.focus(), on);
  const emit = () => element.dispatchEvent(new CustomEvent('upload-folder:change', { bubbles: true, detail: { files: queue.items.map((i) => ({ name: i.file.name, size: i.file.size, state: i.state, value: i.value })) } }));

  function make(item) {
    const li = document.createElement('li'); li.className = 'uf-item';
    li.innerHTML = `<p class="uf-name"></p><p class="uf-status"></p><progress class="uf-bar" max="100" value="0"></progress><div class="uf-acts"></div>`;
    const n = item.file.name, q = (s) => li.querySelector(s);
    q('.uf-name').textContent = n; q('.uf-bar').setAttribute('aria-label', `Sending ${n}`);
    const up = button('↑', `Move ${n} up`, 'uf-btn uf-move'), down = button('↓', `Move ${n} down`, 'uf-btn uf-move');
    const retry = button('Try again', `Try again: ${n}`, 'uf-btn uf-retry'), drop = button('Remove', `Remove ${n}`, 'uf-btn uf-remove');
    q('.uf-acts').append(retry, drop, up, down);
    up.addEventListener('click', () => move(item, -1, up)); down.addEventListener('click', () => move(item, 1, down));
    retry.addEventListener('click', () => { queue.retry(item.id); drop.focus(); });
    drop.addEventListener('click', () => {
      const at = queue.items.indexOf(item);
      queue.remove(item.id); speak.say(`${n} removed`);
      (rows.get(queue.items[Math.min(at, queue.items.length - 1)]?.id)?.querySelector('.uf-remove') ?? choose).focus();
    });
    rows.set(item.id, li);
    return li;
  }
  function move(item, by, pressed) {
    if (!queue.move(item.id, by)) return speak.say(`${item.file.name} is already ${by < 0 ? 'first' : 'last'}`);
    pressed.focus(); speak.say(`${item.file.name} is now number ${queue.items.indexOf(item) + 1} of ${queue.items.length}`);
  }
  function paint(item) {
    const li = rows.get(item.id), pct = item.file.size ? Math.round((item.sent / item.file.size) * 100) : 0;
    li.dataset.state = item.state;
    li.querySelector('.uf-status').textContent = { ready: `Ready to send, ${bytes(item.file.size)}`, waiting: `Waiting its turn, ${bytes(item.file.size)}`, sending: `Sending, ${pct}% of ${bytes(item.file.size)}`, done: `Uploaded, ${bytes(item.file.size)}`, failed: `Not sent. ${item.error} The file is still here.` }[item.state];
    li.querySelector('.uf-bar').hidden = item.state !== 'sending'; li.querySelector('.uf-bar').value = pct;
    li.querySelector('.uf-retry').hidden = item.state !== 'failed';
    li.querySelector('.uf-remove').textContent = item.state === 'sending' || item.state === 'waiting' ? 'Cancel' : 'Remove';
    li.querySelector('.uf-remove').setAttribute('aria-label', `${item.state === 'sending' || item.state === 'waiting' ? 'Cancel' : 'Remove'} ${item.file.name}`);
  }
  /** Keeps the form's own value in step with the list and its order. */
  function sync() {
    if (upload) {
      root.querySelectorAll('.uf-value').forEach((n) => n.remove());
      for (const i of queue.items) if (i.state === 'done' && i.value != null) { const h = document.createElement('input'); h.type = 'hidden'; h.className = 'uf-value'; h.name = name; h.value = i.value; root.append(h); }
    } else {
      const all = new DataTransfer();
      for (const i of queue.items) all.items.add(i.file);
      input.files = all.files;
    }
    const unfinished = upload && queue.items.some((i) => i.state !== 'done');
    input.setCustomValidity(unfinished ? 'Wait for the uploads to finish, or remove the files that failed.' : '');
    // the answers are in hidden fields, so an empty file box is not a missing file
    if (upload && options.required) input.required = !queue.items.length;
    const failed = queue.items.filter((i) => i.state === 'failed').length;
    count.textContent = queue.items.length ? `${queue.items.length} of ${queue.maxFiles} files.${failed ? ` ${failed} ${failed === 1 ? 'needs' : 'need'} you.` : ''}` : '';
    choose.disabled = input.matches(':disabled') || queue.items.length >= queue.maxFiles;
  }
  const queue = createQueue({
    upload, accept: root.dataset.accept, maxBytes: +root.dataset.maxBytes, maxFiles: +root.dataset.maxFiles, parallel: options.parallel,
    onChange(item, what) {
      if (what === 'added') list.append(make(item));
      if (what === 'removed') { rows.get(item.id)?.remove(); rows.delete(item.id); }
      if (what === 'cleared') { rows.clear(); list.replaceChildren(); }
      if (what === 'moved') for (const i of queue.items) list.append(rows.get(i.id));
      if (item && rows.has(item.id)) paint(item);
      if (what === 'progress') return;
      sync(); emit();
      // each result is said once, never every per cent
      if (what === 'done') speak.say(`${item.file.name} uploaded`);
      if (what === 'failed') speak.say(`${item.file.name} was not sent. ${item.error}`);
    },
  });
  queue.maxFiles = +root.dataset.maxFiles;

  function add(files) {
    if (input.matches(':disabled') || !files.length) return;
    const before = queue.items.length, refused = queue.add(files), added = queue.items.length - before;
    const box = root.querySelector(`[id="${input.dataset.err}"]`);
    box.textContent = refused.join(' '); box.hidden = !refused.length;
    errs.clear('none');
    sync();
    if (refused.length || added) speak.say(`${added ? `${added} ${added === 1 ? 'file' : 'files'} added. ` : ''}${refused.join(' ')}`);
  }
  input.addEventListener('change', (e) => { if (!e.isTrusted && !input.files.length) return; const files = [...input.files]; if (!upload) sync(); else input.value = ''; add(files.filter((f) => !queue.items.some((i) => i.file === f))); }, on);
  let depth = 0;
  root.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); depth++; root.classList.add('over'); } }, on);
  root.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }, on);
  root.addEventListener('dragleave', () => { if (depth && !--depth) root.classList.remove('over'); }, on);
  root.addEventListener('drop', (e) => { e.preventDefault(); depth = 0; root.classList.remove('over'); add([...(e.dataTransfer?.files ?? [])]); }, on);
  // paste works while focus is in the folder, or nowhere in particular
  root.ownerDocument.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files ?? [])], at = root.getRootNode().activeElement;
    if (files.length && (root.contains(at) || at === root.ownerDocument.body)) { e.preventDefault(); add(files); }
  }, on);
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(() => queue.clear()), on);
  root.classList.add('is-on');
  return {
    add, queue,
    // prefers-reduced-motion is respected by the stylesheet, which holds the only movement
    destroy() { off.abort(); queue.clear(); errs.destroy(); speak.destroy(); root.remove(); },
  };
}

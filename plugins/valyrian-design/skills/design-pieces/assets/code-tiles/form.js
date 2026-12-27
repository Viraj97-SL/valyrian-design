// What every input piece needs: safe markup, one stylesheet, a polite voice, and errors in words
// beside the field and in a summary. Native validation stays in charge. The same file is in each piece.
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const attrs = (o) => Object.entries(o).map(([k, v]) => (v === false || v == null || v === '' ? '' : v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');

export function css(node, url) {
  const root = node.getRootNode(), home = root === document ? document.head : root;
  if ([...home.querySelectorAll('link[rel=stylesheet]')].some((l) => l.href === url.href)) return;
  home.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url.href }));
}

export function voice(host) {
  const node = document.createElement('p');
  node.className = 'vf-sr'; node.setAttribute('role', 'status'); host.append(node);
  let timer = 0;
  return { node, say(text) { clearTimeout(timer); node.textContent = ''; timer = setTimeout(() => { node.textContent = text; }, 60); }, destroy() { clearTimeout(timer); node.remove(); } };
}

/**
 * Takes over only the look of native validation inside `root`. A control names its message box with
 * data-err, and may carry data-required and data-format with words for those two failures.
 */
export function problems(root, title = 'Please check this') {
  const box = document.createElement('div');
  box.className = 'vf-sum'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'alert'); root.prepend(box);
  const bad = new Map();   // error box id → { control, words }
  let queued = false;
  const words = (c) => (c.validity.customError ? c.validationMessage : (c.validity.valueMissing && c.dataset.required) || ((c.validity.patternMismatch || c.validity.typeMismatch) && c.dataset.format) || c.validationMessage);
  const describe = (c, id, on) => {
    const list = new Set((c.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean));
    list[on ? 'add' : 'delete'](id);
    if (list.size) c.setAttribute('aria-describedby', [...list].join(' ')); else c.removeAttribute('aria-describedby');
  };
  function draw() {
    box.hidden = !bad.size;
    if (!bad.size) return box.replaceChildren();
    const head = document.createElement('p'), list = document.createElement('ul');
    head.textContent = title;
    for (const { control, text } of bad.values()) {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = `#${control.id}`; a.textContent = text;
      a.addEventListener('click', (e) => { e.preventDefault(); control.focus(); });
      li.append(a); list.append(li);
    }
    box.replaceChildren(head, list);
  }
  function show(c) {
    const id = c.dataset.err, p = id && root.querySelector(`[id="${id}"]`);
    if (!p) return;
    const text = words(c);
    p.textContent = text; p.hidden = false; c.setAttribute('aria-invalid', 'true'); describe(c, id, true);
    if (!bad.has(id)) bad.set(id, { control: c, text }); else bad.get(id).text = text;
  }
  function clear(id) {
    const p = root.querySelector(`[id="${id}"]`);
    if (p) { p.hidden = true; p.textContent = ''; }
    for (const c of root.querySelectorAll(`[data-err="${id}"]`)) { c.removeAttribute('aria-invalid'); describe(c, id, false); }
    bad.delete(id); draw();
  }
  const invalid = (e) => {
    if (!e.target.dataset?.err) return;
    e.preventDefault();                    // our words instead of the browser's bubble
    if (!queued) { queued = true; bad.clear(); queueMicrotask(() => { queued = false; draw(); box.focus(); }); }
    if (!bad.has(e.target.dataset.err)) show(e.target);
  };
  const changed = (e) => {
    const id = e.target.dataset?.err;
    if (!id || !bad.has(id)) return;
    const still = [...root.querySelectorAll(`[data-err="${id}"]`)].find((c) => c.willValidate && !c.validity.valid);
    if (still) { show(still); draw(); } else clear(id);
  };
  const reset = () => queueMicrotask(() => [...bad.keys()].forEach(clear));
  root.addEventListener('invalid', invalid, true); root.addEventListener('input', changed); root.addEventListener('change', changed);
  const form = root.closest('form'); form?.addEventListener('reset', reset);
  return {
    box, show(c) { show(c); draw(); }, clear,
    destroy() { root.removeEventListener('invalid', invalid, true); root.removeEventListener('input', changed); root.removeEventListener('change', changed); form?.removeEventListener('reset', reset); box.remove(); },
  };
}

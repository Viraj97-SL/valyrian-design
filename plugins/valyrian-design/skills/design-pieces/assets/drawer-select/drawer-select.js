// A select and a multiple select shaped as a seed drawer. The <select> is real and holds the value:
// alone without JavaScript, the phone's own picker on touch screens, and under an ARIA combobox
// (select-only, or one you can type into) for a mouse and keyboard.
import { esc, attrs, css, voice, problems } from './form.js';
import { matches, typeahead } from './find.js';
export { fold, matches, typeahead } from './find.js';

const item = (x) => (typeof x === 'object' ? x : { value: x, label: x });
const picked = (o) => new Set([o.value].flat().filter((v) => v != null).map(String));

export function html(o = {}) {
  const id = o.id ?? o.name ?? 'pick', name = o.name ?? id, chosen = picked(o);
  const described = [o.help && `${id}-help`, o.readonly && `${id}-ro`].filter(Boolean).join(' ');
  return `<div class="ds"${attrs({ 'data-filter': o.filter, 'data-max': o.max, 'data-readonly': o.readonly, 'data-native': o.native })}>`
    + `<label class="vf-label" for="${esc(id)}">${esc(o.label ?? 'Choose')}</label>`
    + (o.help ? `<p class="vf-help" id="${esc(id)}-help">${esc(o.help)}</p>` : '')
    + (o.readonly ? `<p class="vf-help" id="${esc(id)}-ro">Read only. It is still sent with the form.</p>` : '')
    + `<div class="ds-drawer"><select class="ds-select"${attrs({ id, name, multiple: o.multiple, required: o.required && !o.readonly, disabled: o.disabled || o.readonly, size: o.multiple ? 6 : false, 'aria-describedby': described, 'data-err': `${id}-err`, 'data-required': o.requiredWords ?? `Choose ${o.multiple ? 'at least one' : 'one'}.` })}>`
    + (o.multiple ? '' : `<option value="">${esc(o.placeholder ?? 'Choose one')}</option>`)
    + (o.options ?? []).map(item).map((x) => `<option${attrs({ selected: chosen.has(String(x.value)), disabled: x.disabled })} value="${esc(x.value)}">${esc(x.label)}</option>`).join('')
    + `</select></div>`
    + (o.readonly ? [...chosen].map((v) => `<input type="hidden" name="${esc(name)}" value="${esc(v)}">`).join('') : '')
    + `<p class="vf-err" id="${esc(id)}-err"${o.error ? '' : ' hidden'}>${esc(o.error)}</p></div>`;
}

export function mount(element, options = {}) {
  element.insertAdjacentHTML('beforeend', element.querySelector(':scope > .ds') ? '' : html(options));
  const root = element.querySelector(':scope > .ds'), select = root.querySelector('select'), drawer = root.querySelector('.ds-drawer');
  const off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./drawer-select.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  const id = select.id, multi = select.multiple, readonly = root.dataset.readonly != null, filter = root.dataset.filter != null, max = +root.dataset.max || Infinity;
  const native = root.dataset.native != null || options.native || matchMedia('(pointer: coarse)').matches;
  const real = () => [...select.options].filter((o) => o.value !== '');
  const chosen = () => real().filter((o) => o.selected);
  const values = () => chosen().map((o) => o.value);
  select.removeAttribute('size');
  root.classList.add('is-on', native ? 'is-native' : 'is-custom');

  const tags = document.createElement('ul');
  tags.className = 'ds-tags'; tags.setAttribute('aria-label', 'Chosen'); if (multi) drawer.after(tags);
  const pull = document.createElement('span'); pull.className = 'ds-pull'; pull.setAttribute('aria-hidden', 'true');

  let box = null, pop = null, list = null, rows = [], active = -1, open = false, typed = '', timer = 0;
  const summary = () => { const c = chosen(); return !c.length ? (select.options[0]?.value === '' ? select.options[0].text : 'Choose') : c.length === 1 ? c[0].text : `${c.length} chosen`; };
  const emit = () => element.dispatchEvent(new CustomEvent('drawer-select:change', { bubbles: true, detail: { name: select.name, values: values() } }));

  function paint() {
    if (box) { if (filter) { if (!open) box.value = multi ? '' : chosen()[0]?.text ?? ''; if (multi) box.placeholder = summary(); } else box.firstElementChild.textContent = summary(); }
    for (const row of rows) { const on_ = row.option.selected; row.li.setAttribute('aria-selected', String(on_)); }
    if (!multi) return;
    tags.replaceChildren(...chosen().map((o) => {
      const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span');
      li.className = 'ds-tag'; s.textContent = o.text; b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', `Remove ${o.text}`);
      b.disabled = select.matches(':disabled');
      b.addEventListener('click', () => { choose(o, false); (tags.querySelector('button') ?? box ?? select).focus(); speak.say(`${o.text} removed`); });
      li.append(s, b); return li;
    }));
  }
  function choose(option, to) {
    if (readonly || select.matches(':disabled') || option.disabled) return;
    if (multi) {
      const next = to ?? !option.selected;
      if (next && !option.selected && chosen().length >= max) return speak.say(`Choose up to ${max}. Take one away first.`);
      option.selected = next;
    } else option.selected = true;
    select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  select.addEventListener('change', () => {
    if (multi && chosen().length > max) { for (const o of chosen().slice(max)) o.selected = false; speak.say(`Choose up to ${max}.`); }
    paint(); emit();
  }, on);
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(paint), on);

  if (!native) {
    select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    box = document.createElement(filter ? 'input' : 'button');
    box.className = 'ds-box'; box.id = `${id}-box`; box.disabled = select.disabled && !readonly;
    if (filter) { box.type = 'text'; box.placeholder = 'Type to find'; box.autocomplete = 'off'; box.spellcheck = false; box.setAttribute('aria-autocomplete', 'list'); box.readOnly = readonly; }
    else { box.type = 'button'; box.append(document.createElement('span')); }
    box.setAttribute('role', 'combobox'); box.setAttribute('aria-expanded', 'false'); box.setAttribute('aria-controls', `${id}-list`); box.setAttribute('aria-haspopup', 'listbox');
    const label = root.querySelector('.vf-label'); label.id = `${id}-label`; label.htmlFor = box.id;
    // a button would otherwise be named by its value alone
    box.setAttribute('aria-labelledby', filter ? `${id}-label` : `${id}-label ${id}-box`);
    if (select.hasAttribute('aria-describedby')) box.setAttribute('aria-describedby', select.getAttribute('aria-describedby'));
    if (readonly) box.setAttribute('aria-readonly', 'true');
    if (select.required) box.setAttribute('aria-required', 'true');
    pop = document.createElement('div'); pop.className = 'ds-pop'; pop.hidden = true;
    list = document.createElement('ul'); list.className = 'ds-list'; list.id = `${id}-list`; list.setAttribute('role', 'listbox'); list.setAttribute('aria-labelledby', `${id}-label`);
    if (multi) list.setAttribute('aria-multiselectable', 'true');
    const none = document.createElement('p'); none.className = 'ds-none'; none.hidden = true; none.textContent = 'Nothing matches.';
    pop.append(list, none); drawer.append(box, pull, pop);
    select.addEventListener('focus', () => box.focus(), on);
    // errors found on the hidden select are told to the box the person is on
    new MutationObserver(() => {
      for (const a of ['aria-invalid', 'aria-describedby']) if (select.hasAttribute(a)) box.setAttribute(a, select.getAttribute(a)); else box.removeAttribute(a);
    }).observe(select, { attributeFilter: ['aria-invalid', 'aria-describedby'] });

    const build = () => {
      if (rows.length) return;
      const all = document.createDocumentFragment();
      rows = real().map((option, i) => {
        const li = document.createElement('li');
        li.id = `${id}-o${i}`; li.setAttribute('role', 'option'); li.textContent = option.text; li.dataset.i = i;
        if (option.disabled) li.setAttribute('aria-disabled', 'true');
        all.append(li); return { li, option };
      });
      list.replaceChildren(all);
    };
    const visible = () => rows.map((r, i) => i).filter((i) => !rows[i].li.hidden);
    function point(i, scroll = true) {
      rows[active]?.li.classList.remove('at');
      active = i;
      const row = rows[i];
      if (!row) return box.removeAttribute('aria-activedescendant');
      row.li.classList.add('at'); box.setAttribute('aria-activedescendant', row.li.id);
      if (scroll) row.li.scrollIntoView({ block: 'nearest' });
    }
    function narrow() {
      const q = filter && open ? box.value : '';
      let any = false;
      for (const r of rows) { r.li.hidden = !!q && !matches(r.option.text, q); any ||= !r.li.hidden; }
      none.hidden = any;
      return visible();
    }
    function place() {
      const r = drawer.getBoundingClientRect(), below = innerHeight - r.bottom - 16, above = r.top - 16;
      const up = below < 260 && above > below;
      pop.classList.toggle('up', up);
      list.style.maxHeight = `${Math.max(132, Math.min(330, up ? above : below) - 20)}px`;
    }
    function show(start) {
      if (open || box.disabled) return;
      build(); open = true; pop.hidden = false; root.classList.add('open'); box.setAttribute('aria-expanded', 'true');
      for (const r of rows) r.li.hidden = false;
      none.hidden = rows.length > 0;
      place(); paint();
      const first = rows.findIndex((r) => r.option.selected);
      point(start ?? (first >= 0 ? first : 0));
    }
    function hide() {
      if (!open) return;
      open = false; pop.hidden = true; root.classList.remove('open'); box.setAttribute('aria-expanded', 'false'); point(-1); paint();
    }
    const pickActive = () => {
      const r = rows[active];
      if (!r || r.li.hidden) return;
      choose(r.option);
      if (multi) speak.say(`${r.option.text} ${r.option.selected ? 'chosen' : 'removed'}. ${chosen().length} in all.`); else hide();
    };
    const step = (by) => {
      const v = visible();
      if (v.length) point(v[Math.max(0, Math.min(v.length - 1, v.indexOf(active) + by))]);
    };
    box.addEventListener('keydown', (e) => {
      const k = e.key, mod = e.ctrlKey || e.metaKey;
      if (mod) return;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (!open) return show();
        if (e.altKey && k === 'ArrowUp') { if (!multi) pickActive(); return hide(); }
        return step(k === 'ArrowDown' ? 1 : -1);
      }
      if (!filter && (k === 'Home' || k === 'End')) { e.preventDefault(); show(); const v = visible(); return point(v[k === 'Home' ? 0 : v.length - 1]); }
      if (open && (k === 'PageDown' || k === 'PageUp')) { e.preventDefault(); return step(k === 'PageDown' ? 10 : -10); }
      if (k === 'Enter') { if (open) { e.preventDefault(); pickActive(); } else if (!filter) { e.preventDefault(); show(); } return; }
      if (k === 'Escape') { if (open) { e.preventDefault(); hide(); } else if (filter && box.value) { box.value = ''; e.preventDefault(); } return; }
      if (k === 'Tab') { if (open && !multi && !filter) pickActive(); return hide(); }
      if (filter) return;
      if (k === ' ' && !typed) { e.preventDefault(); return open ? pickActive() : show(); }
      if (k.length === 1 && !e.altKey) {
        e.preventDefault(); typed += k; clearTimeout(timer); timer = setTimeout(() => { typed = ''; }, 600);
        show();
        const found = typeahead(rows.map((r) => r.option.text), typed, active, (i) => rows[i].option.disabled);
        if (found >= 0) point(found);
      }
    }, on);
    if (filter) box.addEventListener('input', (e) => {
      e.stopPropagation();   // typing is not yet a change of value
      if (!open) { const q = box.value; show(); box.value = q; }
      const v = narrow();
      point(v[0] ?? -1);
      speak.say(v.length === 1 ? '1 match' : `${v.length} matches`);
    }, on);
    box.addEventListener('click', () => (open && !filter ? hide() : show()), on);
    list.addEventListener('pointerdown', (e) => e.preventDefault(), on);   // focus stays on the box
    list.addEventListener('click', (e) => { const li = e.target.closest('[role=option]'); if (!li) return; point(+li.dataset.i, false); pickActive(); }, on);
    drawer.addEventListener('focusout', (e) => { if (!drawer.contains(e.relatedTarget)) hide(); }, on);
    root.ownerDocument.addEventListener('pointerdown', (e) => { if (!e.composedPath().includes(drawer)) hide(); }, on);
    paint();
    return api(show, hide);
  }
  drawer.append(pull); paint();
  return api(() => select.showPicker?.(), () => {});

  function api(show, hide) {
    return {
      select, values, open: show, close: hide,
      /** Call after changing the options of the select yourself. */
      refresh() { rows = []; list?.replaceChildren(); hide(); paint(); },
      // prefers-reduced-motion: the drawer's slide is in the stylesheet and is left out there
      destroy() { off.abort(); clearTimeout(timer); errs.destroy(); speak.destroy(); root.remove(); },
    };
  }
}

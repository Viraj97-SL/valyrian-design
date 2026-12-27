// Checkbox and radio sets in the fifteen materials of button-set. The inputs are native and do all
// the work; the material is a second element that follows them. Without JavaScript the plain inputs show.
import { use, families } from '../button-set/core.js';
import { esc, attrs, css, voice, problems } from './form.js';

export const materials = {
  glaze: 'Glazed ceramic', anod: 'Anodised metal', paper: 'Paper', leather: 'Stitched leather', enamel: 'Enamel',
  rubber: 'Rubber', felt: 'Felt', wood: 'Wood', frost: 'Frosted glass', tin: 'Stamped tin', news: 'Newsprint',
  resin: 'Resin', matt: 'Matt soft touch', ground: 'Ground glass', plain: 'Plain',
};

const chip = (family, type) => `<span class="cs-chip vb" data-family="${esc(family)}" data-kind="primary" data-size="md" aria-hidden="true">${type === 'radio' ? '<i class="cs-dot"></i>' : '<i class="cs-tick"></i><i class="cs-dash"></i>'}</span>`;

/** The plain form, as a string: safe on a server and complete without JavaScript. */
export function html(o) {
  const family = o.family ?? 'leather', base = o.id ?? 'cs';
  return `<div class="cs">${(o.groups ?? []).map((g) => {
    const id = `${base}-${g.name}`, type = g.type === 'radio' ? 'radio' : 'checkbox', locked = !!(g.disabled || g.readonly);
    const described = [g.help && `${id}-help`, g.readonly && `${id}-ro`].filter(Boolean).join(' ');
    return `<fieldset class="vf-set"${attrs({ id, disabled: g.disabled, 'data-readonly': g.readonly, 'data-min': g.min, 'data-min-words': g.minWords, 'aria-describedby': described })}>`
      + `<legend>${esc(g.legend)}</legend>`
      + (g.help ? `<p class="vf-help" id="${esc(id)}-help">${esc(g.help)}</p>` : '')
      + (g.readonly ? `<p class="vf-help" id="${esc(id)}-ro">Read only. It is still sent with the form.</p>` : '')
      + (g.all ? `<label class="cs-row cs-all" hidden><input type="checkbox" data-all${attrs({ disabled: locked })}>${chip(family, 'checkbox')}<span>${esc(g.all)}</span></label>` : '')
      + g.options.map((x, i) => `<label class="cs-row"><input${attrs({ type, id: `${id}-${i}`, name: g.name, value: x.value, checked: x.checked, disabled: locked || x.disabled, required: g.required && !locked, 'data-err': `${id}-err`, 'data-required': g.requiredWords })}>${chip(family, type)}<span>${esc(x.label)}</span>${x.note ? `<b>${esc(x.note)}</b>` : ''}</label>`
        // a disabled box sends nothing, so read-only sets carry their values here
        + (g.readonly && x.checked ? `<input type="hidden" name="${esc(g.name)}" value="${esc(x.value)}">` : '')).join('')
      + `<p class="vf-err" id="${esc(id)}-err"${g.error ? '' : ' hidden'}>${esc(g.error)}</p></fieldset>`;
  }).join('')}</div>`;
}

export function mount(element, options = {}) {
  if (!element.querySelector('.cs')) element.insertAdjacentHTML('beforeend', html(options));
  const root = element.querySelector('.cs'), off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./choice-sets.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  let family = options.family ?? root.querySelector('.cs-chip')?.dataset.family ?? 'leather', alive = true;
  const chips = () => root.querySelectorAll('.cs-chip');
  async function paint(next) {
    if (!families.includes(next)) return;
    family = next;
    for (const c of chips()) c.dataset.family = next;
    await use(root, next);
    if (alive) root.classList.add('is-on');
  }
  // prefers-reduced-motion: the only movement is in choice-sets.css, which stills it
  const sets = [...root.querySelectorAll('.vf-set')];
  const boxes = (set) => [...set.querySelectorAll('input[name]:not([type=hidden])')];
  const values = () => Object.fromEntries(sets.map((set) => [boxes(set)[0]?.name, boxes(set).filter((b) => b.checked).map((b) => b.value)]));
  function sync(set) {
    const list = boxes(set), min = +set.dataset.min || 0, chosen = list.filter((b) => b.checked).length;
    // "at least two" has no native attribute, so the first box carries the message
    if (min && list[0]) list[0].setCustomValidity(chosen >= min || set.disabled || set.dataset.readonly != null ? '' : set.dataset.minWords || `Choose at least ${min}.`);
    const all = set.querySelector('[data-all]');
    if (all) { const free = list.filter((b) => !b.disabled); all.checked = free.length > 0 && free.every((b) => b.checked); all.indeterminate = !all.checked && free.some((b) => b.checked); }
  }
  for (const set of sets) {
    const all = set.querySelector('[data-all]');
    if (all) all.closest('label').hidden = false;
    set.addEventListener('change', (e) => {
      if (e.target === all) for (const b of boxes(set)) if (!b.disabled) b.checked = all.checked;
      sync(set);
      if (e.target === all) { boxes(set)[0]?.dispatchEvent(new Event('input', { bubbles: true })); speak.say(all.checked ? 'All chosen' : 'None chosen'); }
      element.dispatchEvent(new CustomEvent('choice-sets:change', { bubbles: true, detail: { values: values() } }));
    }, on);
    sync(set);
  }
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(() => sets.forEach(sync)), on);
  const ready = paint(family);
  return {
    ready, values,
    setFamily: paint,
    destroy() { alive = false; off.abort(); errs.destroy(); speak.destroy(); root.remove(); },
  };
}

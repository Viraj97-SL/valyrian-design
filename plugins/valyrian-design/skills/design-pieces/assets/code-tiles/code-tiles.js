// A code from an email or a text message: one real input, with tiles drawn under it. Because it is one
// input, paste, autofill from messages, password managers and screen readers work as they always do.
import { esc, attrs, css, voice, problems } from './form.js';

const size = (n) => Math.min(8, Math.max(4, Math.round(+n) || 6));

/**
 * The code inside whatever was pasted or filled in: "481 902", "481-902" or "Your code is 481902."
 * With letters allowed, only spaces and dashes are dropped.
 */
export function cleanCode(raw, length = 6, letters = false) {
  const n = size(length), text = String(raw ?? '').normalize('NFKC');
  if (letters) return text.replace(/[^0-9a-z]/gi, '').toUpperCase().slice(0, n);
  // a run of exactly n digits, spaces or dashes allowed inside, wins over other numbers in the text
  const run = (text.match(/\d(?:[ \u00a0-]?\d)*/g) ?? []).map((r) => r.replace(/\D/g, '')).find((r) => r.length === n);
  return (run ?? text.replace(/\D/g, '')).slice(0, n);
}

export function html(o = {}) {
  const n = size(o.length), id = o.id ?? 'code', name = o.name ?? 'code', kind = o.letters ? 'letters or digits' : 'digits';
  const described = [`${id}-help`, o.readonly && `${id}-ro`].filter(Boolean).join(' ');
  return `<div class="ct" style="--n:${n}">`
    + `<label class="vf-label" for="${esc(id)}">${esc(o.label ?? 'Code')}</label>`
    + `<p class="vf-help" id="${esc(id)}-help">${esc(o.help ?? `${n} ${kind} from the message we sent you. You can paste it.`)}</p>`
    + (o.readonly ? `<p class="vf-help" id="${esc(id)}-ro">Read only.</p>` : '')
    + `<div class="ct-rail"><div class="ct-slots"><input class="ct-input"${attrs({
      id, name, type: 'text', inputmode: o.letters ? 'text' : 'numeric', autocomplete: 'one-time-code', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false',
      pattern: `${o.letters ? '[0-9A-Za-z]' : '[0-9]'}{${n}}`, required: true, disabled: o.disabled, readonly: o.readonly, value: o.value,
      'aria-describedby': described, 'data-err': `${id}-err`, 'data-required': `Type the ${n} ${kind} from the message.`, 'data-format': `The code has ${n} ${kind}.`,
    })}><div class="ct-tiles" aria-hidden="true">${'<span class="ct-slot"><b></b></span>'.repeat(n)}</div></div></div>`
    + `<p class="vf-err" id="${esc(id)}-err"${o.error ? '' : ' hidden'}>${esc(o.error)}</p></div>`;
}

/**
 * options.verify(code) may return a promise: reject with words to say why the code was refused.
 * options.onComplete(code) is called each time the last character arrives.
 */
export function mount(element, options = {}) {
  if (!element.querySelector('.ct')) element.insertAdjacentHTML('beforeend', html(options));
  const root = element.querySelector('.ct'), input = root.querySelector('.ct-input'), slots = [...root.querySelectorAll('.ct-slot')];
  const n = slots.length, letters = input.getAttribute('inputmode') === 'text', off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./code-tiles.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  let done = '', checking = false, alive = true;
  const emit = (type, detail) => element.dispatchEvent(new CustomEvent(`code-tiles:${type}`, { bubbles: true, detail }));

  function draw() {
    const v = input.value, focused = input.getRootNode().activeElement === input;
    const at = Math.min(input.selectionStart ?? v.length, n - 1), end = input.selectionEnd ?? at;
    slots.forEach((slot, i) => {
      slot.firstChild.textContent = v[i] ?? '';
      slot.classList.toggle('full', i < v.length);
      slot.classList.toggle('at', focused && !input.readOnly && (end > at ? i >= input.selectionStart && i < end : i === at));
    });
  }
  async function complete() {
    const code = input.value;
    if (code.length !== n || code === done || checking) return;
    done = code;
    options.onComplete?.(code); emit('complete', { length: n });   // the code itself stays out of the event
    if (!options.verify) return;
    checking = true; input.readOnly = true; root.classList.add('busy'); speak.say('Checking the code');
    try {
      await options.verify(code);
      if (!alive) return;
      root.classList.add('ok'); speak.say('Code accepted'); emit('accepted', {});
    } catch (error) {
      if (!alive) return;
      input.readOnly = !!options.readonly;
      refuse(error?.message || 'That code is not right. Check the message and type it again.');
    } finally { checking = false; if (alive) { root.classList.remove('busy'); if (!root.classList.contains('ok')) input.readOnly = !!options.readonly; } }
  }
  /** Says why, shakes once, and selects the code so that typing replaces it. */
  function refuse(words) {
    input.setCustomValidity(words); errs.show(input);
    root.classList.remove('no'); void root.offsetWidth; root.classList.add('no');
    input.focus(); input.select(); done = ''; draw(); emit('refused', {});
  }
  function read() {
    const before = input.value, caret = input.selectionStart ?? before.length;
    const clean = cleanCode(before, n, letters);
    if (clean !== before) {
      input.value = clean;
      const keep = Math.min(clean.length, cleanCode(before.slice(0, caret), n, letters).length);
      input.setSelectionRange(keep, keep);
    }
    input.setCustomValidity(''); root.classList.remove('no', 'ok');
    if (input.value !== done) done = '';
    draw(); complete();
  }
  input.addEventListener('input', read, on);
  // a paste is cleaned before the pattern can see its spaces
  input.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text');
    if (text == null || input.readOnly) return;
    e.preventDefault();
    const code = cleanCode(text, n, letters);
    if (!code) return speak.say('Nothing like a code in what you pasted');
    input.value = code; input.setSelectionRange(code.length, code.length);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, on);
  for (const type of ['focus', 'blur', 'keyup', 'pointerup', 'select']) input.addEventListener(type, draw, on);
  root.ownerDocument.addEventListener('selectionchange', () => { if (input.getRootNode().activeElement === input) draw(); }, on);
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(() => { done = ''; root.classList.remove('no', 'ok'); input.setCustomValidity(''); draw(); }), on);
  root.classList.add('is-on');
  if (input.value) input.value = cleanCode(input.value, n, letters);
  draw();
  return {
    input, refuse,
    clear() { input.value = ''; done = ''; input.readOnly = !!options.readonly; input.setCustomValidity(''); root.classList.remove('no', 'ok'); errs.clear(input.dataset.err); draw(); },
    // prefers-reduced-motion: the one shake lives in code-tiles.css, which leaves it out
    destroy() { alive = false; off.abort(); errs.destroy(); speak.destroy(); root.remove(); },
  };
}

// A drawing of a payment card that follows a payment field's events, plus demo fields.
//
// A REAL SITE MUST NOT COLLECT CARD NUMBERS ITSELF. Use your payment provider's hosted fields and
// mount this with { fields: 'none' }, then pass each change event on:
//
//   const card = mount(element, { fields: 'none' });
//   providerCardField.on('change', (event) => card.handle(event));   // { empty, complete, brand, error }
//
// The drawing never needs the number. The demo fields accept published test numbers only, have no
// `name` (so a form never carries them) and are emptied when the page is left.
import { esc, attrs, css, voice, problems } from './form.js';

/** Sandbox numbers from the Braintree Node SDK's test values (braintree 3.41.1). None is a real card. */
export const TEST_NUMBERS = ['4111111111111111', '4012888888881881', '371260714673002'];
const BRANDS = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', diners: 'Diners Club', jcb: 'JCB', unionpay: 'UnionPay', unknown: '' };
export const REFUSED = 'This demo takes published test numbers only, such as 4111 1111 1111 1111. Never type a real card here.';

export const digits = (raw) => String(raw ?? '').normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 19);
export const brandOf = (n) => (/^4/.test(n) ? 'visa' : /^3[47]/.test(n) ? 'amex' : /^(5[1-5]|2[2-7])/.test(n) ? 'mastercard' : 'unknown');
export const group = (n) => (brandOf(n) === 'amex' ? [n.slice(0, 4), n.slice(4, 10), n.slice(10)] : (n.match(/.{1,4}/g) ?? [])).filter(Boolean).join(' ');
export const isTestNumber = (n) => TEST_NUMBERS.includes(n);
export const couldBeTest = (n) => TEST_NUMBERS.some((t) => t.startsWith(n));

/** "9/29", "0929", "09 / 2029" → { month: 9, year: 2029 }, or null. */
export function parseExpiry(raw) {
  const m = /^\s*(?:(\d{1,2})\s*[/.-]\s*(\d{2}|\d{4})|(\d{2})(\d{2}))\s*$/.exec(String(raw ?? ''));
  if (!m) return null;
  const month = +(m[1] ?? m[3]), y = m[2] ?? m[4];
  return month >= 1 && month <= 12 ? { month, year: y.length === 4 ? +y : 2000 + +y } : null;
}
/** A card is good to the end of its month, by the person's own calendar. */
export const expired = ({ month, year }, now = new Date()) => year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1;

const field = (id, label, help, a) => `<div class="cc-field"><label class="vf-label" for="${id}">${label}</label>${help ? `<p class="vf-help" id="${id}-help">${help}</p>` : ''}<input${attrs({ id, type: 'text', 'aria-describedby': help && `${id}-help`, 'data-err': `${id}-err`, ...a })}><p class="vf-err" id="${id}-err" hidden></p></div>`;

export function html(o = {}) {
  const id = esc(o.id ?? 'cc'), lock = { disabled: o.disabled, readonly: o.readonly, required: true };
  return `<div class="cc">`
    + `<div class="cc-card" aria-hidden="true" data-state="empty"><b class="cc-kind">${esc(o.cardLabel ?? 'Sample card')}</b><b class="cc-brand"></b>`
    + `<span class="cc-number">•••• •••• •••• ••••</span><span class="cc-name"><small>Name on card</small><b>YOUR NAME</b></span><span class="cc-exp"><small>Expires</small><b>MM/YY</b></span></div>`
    + `<p class="cc-state" id="${id}-state"></p>`
    + (o.fields === 'none' ? '' : `<fieldset class="cc-fields"${attrs({ disabled: o.disabled })}><legend>${esc(o.legend ?? 'Test card details')}</legend>`
      + `<p class="cc-warn" id="${id}-warn"><strong>Demo only. Do not type a real card.</strong> These boxes take published test numbers, keep nothing and send nothing. A real site uses its payment provider’s own card fields.</p>`
      + field(`${id}-number`, 'Test card number', 'Try 4111 1111 1111 1111.', { ...lock, class: 'cc-mono', inputmode: 'numeric', autocomplete: 'cc-number', pattern: '4111 ?1111 ?1111 ?1111|4012 ?8888 ?8888 ?1881|3712 ?607146 ?73002', 'data-required': 'Type a test card number.', 'data-format': REFUSED })
      + `<div class="cc-pair">${field(`${id}-exp`, 'Expires (MM/YY)', '', { ...lock, class: 'cc-mono', inputmode: 'numeric', autocomplete: 'cc-exp', pattern: '(0[1-9]|1[0-2]) ?/ ?[0-9]{2}', 'data-required': 'Type the expiry date.', 'data-format': 'Write the date as month and year, like 09/29.' })}`
      + `${field(`${id}-csc`, 'Security code', '', { ...lock, class: 'cc-mono', inputmode: 'numeric', autocomplete: 'cc-csc', pattern: '[0-9]{3,4}', 'data-required': 'Type any three digits.', 'data-format': 'The security code is three or four digits.' })}</div>`
      + field(`${id}-name`, 'Name on card', '', { ...lock, autocomplete: 'cc-name', 'data-required': 'Type a name, any name will do.' })
      + `</fieldset>`)
    + `</div>`;
}

export function mount(element, options = {}) {
  if (!element.querySelector('.cc')) element.insertAdjacentHTML('beforeend', html(options));
  const root = element.querySelector('.cc'), off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./card-counter.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  const card = root.querySelector('.cc-card'), state = root.querySelector('.cc-state');
  const part = (s) => card.querySelector(s);
  const blank = { number: part('.cc-number').textContent, name: part('.cc-name b').textContent, exp: part('.cc-exp b').textContent };
  let last = 'empty';

  /** The whole contract with a payment provider's field: { empty, complete, brand, error: { message } }. */
  function handle(event = {}) {
    const next = event.error ? 'error' : event.empty ? 'empty' : event.complete ? 'complete' : 'typing';
    card.dataset.state = next;
    part('.cc-brand').textContent = BRANDS[event.brand] ?? '';
    state.textContent = { empty: '', typing: 'Card number: not finished.', complete: 'Card number: complete.', error: event.error?.message ?? '' }[next];
    if (next !== last && (next === 'complete' || next === 'error')) speak.say(state.textContent);
    last = next;
    element.dispatchEvent(new CustomEvent('card-counter:state', { bubbles: true, detail: { state: next, brand: event.brand ?? 'unknown' } }));
  }

  const q = (s) => root.querySelector(`[autocomplete=${s}]`);
  const number = q('cc-number'), exp = q('cc-exp'), csc = q('cc-csc'), name = q('cc-name');
  if (number) {
    // formats as you type, keeping the caret after the same digit
    const format = (input, clean, shape) => {
      const before = input.value, caret = input.selectionStart ?? before.length, count = clean(before.slice(0, caret)).length;
      const next = shape(clean(before));
      if (next === before) return;
      input.value = next;
      let at = 0;
      for (let seen = 0; at < next.length && seen < count; at++) if (/\d/.test(next[at])) seen++;
      if (input.getRootNode().activeElement === input) input.setSelectionRange(at, at);
    };
    const readNumber = () => {
      format(number, digits, group);
      const n = digits(number.value), refused = !!n && !couldBeTest(n);
      number.setCustomValidity(refused ? REFUSED : '');
      if (refused) errs.show(number); else errs.clear(number.dataset.err);
      // only a test number, or the start of one, is ever drawn
      part('.cc-number').textContent = n && !refused ? group(n) + blank.number.slice(group(n).length) : blank.number;
      handle({ empty: !n, complete: isTestNumber(n), brand: brandOf(n), error: refused ? { message: 'Not a test number.' } : undefined });
    };
    const readExp = () => {
      // a slash typed by hand is kept; four bare digits get one
      if (!/[/]/.test(exp.value)) format(exp, (s) => digits(s).slice(0, 4), (d) => (d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d));
      const when = parseExpiry(exp.value), past = !!when && expired(when);
      exp.setCustomValidity(past ? 'That date has passed.' : '');
      if (past) errs.show(exp); else if (when) errs.clear(exp.dataset.err);
      part('.cc-exp b').textContent = exp.value || blank.exp;
    };
    number.addEventListener('input', readNumber, on);
    // a real number is not left sitting in the box
    number.addEventListener('blur', () => { const n = digits(number.value); if (n && !couldBeTest(n)) { number.value = ''; number.setCustomValidity(REFUSED); errs.show(number); } }, on);
    exp.addEventListener('input', readExp, on);
    // autofill may give the full year
    exp.addEventListener('change', () => { const w = parseExpiry(exp.value); if (w) { exp.value = `${String(w.month).padStart(2, '0')}/${String(w.year % 100).padStart(2, '0')}`; readExp(); } }, on);
    csc.addEventListener('input', () => { csc.value = digits(csc.value).slice(0, 4); }, on);
    name.addEventListener('input', () => { part('.cc-name b').textContent = name.value.toUpperCase() || blank.name; }, on);
  }
  function clear() {
    for (const i of [number, exp, csc, name]) if (i) { i.value = ''; i.setCustomValidity(''); errs.clear(i.dataset.err); }
    part('.cc-number').textContent = blank.number; part('.cc-name b').textContent = blank.name; part('.cc-exp b').textContent = blank.exp;
    handle({ empty: true });
  }
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(clear), on);
  addEventListener('pagehide', clear, on);
  // prefers-reduced-motion: nothing here moves by itself; the stylesheet's one fade is left out
  return { handle, clear, destroy() { off.abort(); errs.destroy(); speak.destroy(); root.remove(); } };
}

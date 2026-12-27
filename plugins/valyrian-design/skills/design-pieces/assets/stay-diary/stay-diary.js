// A date range as a bound diary. Two native date inputs hold the stay and take typed and autofilled
// dates; the diary is a second way in, built as the ARIA date picker grid. Without JavaScript the
// inputs post on their own and the closed days are listed in words.
import { esc, attrs, css, voice, problems } from './form.js';
import { add, addMonths, checkStay, iso, monthLength, num, rulesFrom, weekday } from './dates.js';
export * from './dates.js';

const formats = (locale) => ({
  full: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  day: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  short: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }),
  long: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }),
});
const date = (d) => new Date(num(d) * 864e5);
const money = (locale, currency) => { const whole = new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 0 }); return (v) => (v == null ? '' : whole.format(v)); };
const plural = (n) => `${n} ${n === 1 ? 'night' : 'nights'}`;

/** Why a stay is refused, in words. */
export function words(result, locale = 'en-GB') {
  const f = formats(locale), at = result.night ? f.day.format(date(result.night)) : '';
  return {
    '': '', date: 'Choose a day to arrive and a day to leave.', order: 'The day you leave must be after the day you arrive.',
    past: `${at} has passed.`, far: `${at} is further ahead than we take bookings.`, closed: `The house is closed on the night of ${at}.`,
    booked: `The night of ${at} is already booked.`, gap: 'The free nights from this day are too few.', long: `The longest stay is ${plural(result.max)}.`,
    short: `${plural(result.nights)} is too short. The shortest stay from that day is ${plural(result.min)}.`,
  }[result.code];
}

export function html(o = {}) {
  const id = o.id ?? 'stay', name = o.name ?? 'stay', rules = rulesFrom(o), f = formats(o.locale ?? 'en-GB');
  const span = (c) => (typeof c === 'string' ? f.day.format(date(c)) : `${f.day.format(date(c.from))} to ${f.day.format(date(c.to))}`);
  const input = (end, label, value, a) => `<div class="sd-field"><label class="vf-label" for="${esc(id)}-${end}">${label}</label><input${attrs({ type: 'date', id: `${id}-${end}`, name: `${name}-${end}`, value, required: true, readonly: o.readonly, 'data-err': `${id}-${end}-err`, ...a })}><p class="vf-err" id="${esc(id)}-${end}-err" hidden></p></div>`;
  return `<fieldset class="sd"${attrs({ disabled: o.disabled, 'data-readonly': o.readonly, 'aria-describedby': `${id}-help` })}><legend>${esc(o.label ?? 'Dates of your stay')}</legend>`
    + `<div class="sd-book"><div class="sd-months"></div></div><div class="sd-slip">`
    + `<p class="sd-head" aria-hidden="true"></p>`
    + `<p class="vf-help" id="${esc(id)}-help">${esc(o.help ?? 'Type the dates, or choose them in the diary.')}</p>`
    + `<div class="sd-fields">${input('from', 'Arrive', o.from, { min: rules.today, max: rules.max, 'data-required': 'Say which day you arrive.' })}${input('to', 'Leave', o.to, { min: add(rules.today, 1), max: rules.max, 'data-required': 'Say which day you leave.' })}</div>`
    + (rules.closed.length ? `<p class="sd-closed">Closed: ${rules.closed.map((c) => esc(span(c))).join('; ')}.</p>` : '')
    + `<dl class="sd-sum"></dl></div></fieldset>`;
}

export function mount(element, options = {}) {
  if (!element.querySelector('.sd')) element.insertAdjacentHTML('beforeend', html(options));
  const root = element.querySelector('.sd'), off = new AbortController(), on = { signal: off.signal };
  css(root, new URL('./stay-diary.css', import.meta.url));
  const speak = voice(root), errs = problems(root);
  // the problem list belongs after the legend
  root.querySelector('legend').after(errs.box);
  const [from, to] = root.querySelectorAll('input[type=date]');
  const locale = options.locale ?? 'en-GB', f = formats(locale), cash = money(locale, options.currency ?? 'GBP');
  const readonly = root.dataset.readonly != null, weekStart = options.weekStart ?? 1;
  let rules = rulesFrom(options), months = 1, focusDay, view, alive = true;
  const clamp = (d) => (d < rules.today ? rules.today : d > rules.max ? rules.max : d);
  focusDay = clamp(from.value && !Number.isNaN(num(from.value)) ? from.value : rules.today);
  view = `${focusDay.slice(0, 7)}-01`;
  const holder = root.querySelector('.sd-months'), head = root.querySelector('.sd-head'), sum = root.querySelector('.sd-sum');

  function cell(d) {
    const a = from.value, b = to.value, shut = rules.shut(d), price = rules.priceOf(d);
    const choosingEnd = a && !b && !rules.arrive(a) && d > a;
    const usable = choosingEnd ? checkStay(a, d, rules).ok : !rules.arrive(d);
    const inRange = a && b && d > a && d < b, isFrom = d === a, isTo = d === b;
    // a departure day need not have a free night of its own
    const gone = shut === 'past' || shut === 'far', mark = gone ? '' : shut === 'closed' ? 'closed' : shut === 'booked' ? 'taken' : price != null ? cash(price) : '';
    const label = [f.full.format(date(d)), gone ? 'not available' : shut === 'closed' ? 'closed' : shut === 'booked' ? 'booked' : price != null ? `${cash(price)} a night` : '', isFrom ? 'you arrive' : isTo ? 'you leave' : inRange ? 'in your stay' : !usable && !gone ? (choosingEnd ? 'you cannot leave this day' : 'you cannot arrive this day') : usable && choosingEnd ? 'you can leave this day' : ''].filter(Boolean).join(', ');
    const cls = ['sd-day', gone && 'gone', shut === 'closed' && 'shut', shut === 'booked' && 'booked', inRange && 'in', isFrom && 'from', isTo && 'to', isFrom && b && 'open-r', isTo && a && 'open-l', !usable && 'no'].filter(Boolean).join(' ');
    return `<td role="gridcell" class="${cls}" data-day="${d}" tabindex="${d === focusDay ? 0 : -1}" aria-selected="${isFrom || isTo || !!inRange}"${usable || isFrom || isTo ? '' : ' aria-disabled="true"'}><span aria-hidden="true"><i>${+d.slice(8)}</i><s>${esc(mark)}</s></span><span class="vf-sr">${esc(label)}</span></td>`;
  }
  function month(first, k) {
    const [y, m] = first.split('-').map(Number), len = monthLength(y, m), lead = (weekday(first) - (weekStart - 1) + 7) % 7, id = `${from.id}-m${k}`;
    // 5 January 1970 was a Monday
    const names = Array.from({ length: 7 }, (_, i) => new Date((4 + i + weekStart - 1) * 864e5));
    const cells = [...Array(lead).fill('<td class="sd-pad"></td>'), ...Array.from({ length: len }, (_, i) => cell(add(first, i)))];
    while (cells.length % 7) cells.push('<td class="sd-pad"></td>');
    let rows = '';
    for (let i = 0; i < cells.length; i += 7) rows += `<tr>${cells.slice(i, i + 7).join('')}</tr>`;
    return `<div class="sd-month"><h3 id="${esc(id)}">${esc(f.month.format(date(first)))}</h3><table role="grid" aria-labelledby="${esc(id)}"><thead><tr>${names.map((n) => `<th scope="col" abbr="${esc(f.long.format(n))}">${esc(f.short.format(n))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  const nav = document.createElement('div');
  nav.className = 'sd-nav';
  nav.innerHTML = '<button type="button" aria-label="Month before">‹</button><button type="button" aria-label="Month after">›</button>';
  const [back, next] = nav.children;
  holder.before(nav);
  back.addEventListener('click', () => turn(-1), on); next.addEventListener('click', () => turn(1), on);
  function turn(by) {
    view = addMonths(view, by);
    focusDay = clamp(addMonths(focusDay, by));
    draw(); speak.say(f.month.format(date(view)));
  }
  function draw() {
    const hadFocus = holder.contains(root.getRootNode().activeElement);
    holder.innerHTML = Array.from({ length: months }, (_, k) => month(addMonths(view, k), k)).join('');
    back.disabled = view <= `${rules.today.slice(0, 7)}-01`;
    next.disabled = addMonths(view, months) > rules.max;
    if (hadFocus) holder.querySelector(`[data-day="${focusDay}"]`)?.focus();
  }
  function totals() {
    const r = from.value && to.value ? checkStay(from.value, to.value, rules) : null;
    head.textContent = r?.ok ? `${plural(r.nights)}${r.total != null ? `, ${cash(r.total)}` : ''}` : from.value ? 'Now choose the day you leave' : 'When would you like to come?';
    sum.replaceChildren();
    if (!r?.ok || r.total == null) return r;
    // nights at the same price are added up on one line
    const groups = new Map();
    for (const l of r.lines) groups.set(l.price, [...(groups.get(l.price) ?? []), l.night]);
    for (const [price, list] of groups) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = `${plural(list.length)} at ${cash(price)}`; dd.textContent = cash(price * list.length);
      sum.append(dt, dd);
    }
    return r;
  }
  /** Puts the rules into the inputs' own validity, so a plain submit is stopped with our words. */
  function judge(show) {
    const a = from.value, b = to.value;
    const why = a && rules.arrive(a);
    from.setCustomValidity(why ? words({ code: why, night: a }, locale) : '');
    const r = a && b && !why ? checkStay(a, b, rules) : null;
    to.setCustomValidity(r && !r.ok ? words(r, locale) : '');
    to.min = add(a && !Number.isNaN(num(a)) ? a : rules.today, 1);
    for (const input of [from, to]) {
      if (!input.value) continue;
      if (!input.validity.valid && show) errs.show(input); else if (input.validity.valid) errs.clear(input.dataset.err);
    }
  }
  function changed(show = true) {
    judge(show);
    const r = totals();
    if (from.value && !Number.isNaN(num(from.value))) {
      focusDay = clamp(to.value && root.getRootNode().activeElement === to ? to.value : from.value);
      const last = addMonths(view, months);
      if (focusDay < view || focusDay >= last) view = `${focusDay.slice(0, 7)}-01`;
    }
    draw();
    element.dispatchEvent(new CustomEvent('stay-diary:change', { bubbles: true, detail: { from: from.value, to: to.value, ok: !!r?.ok, nights: r?.nights ?? 0, total: r?.ok ? r.total : null } }));
  }
  function set(input, value) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); }
  function choose(d) {
    if (readonly || root.matches(':disabled')) return speak.say(readonly ? 'These dates cannot be changed.' : '');
    const a = from.value, b = to.value;
    if (a && !b && d > a && !rules.arrive(a)) {
      const r = checkStay(a, d, rules);
      if (r.ok) { set(to, d); changed(); return speak.say(`Leaving ${f.day.format(date(d))}. ${plural(r.nights)}${r.total != null ? `, ${cash(r.total)}` : ''}.`); }
      // the arrival stays, and the reason is said beside the leaving box
      to.setCustomValidity(words(r, locale)); errs.show(to); return speak.say(words(r, locale));
    }
    const why = rules.arrive(d);
    if (why) return speak.say(words({ code: why, night: d }, locale));
    set(to, ''); errs.clear(to.dataset.err); set(from, d); changed();
    speak.say(`Arriving ${f.day.format(date(d))}. Now choose the day you leave, at least ${plural(rules.minFor(d))} later.`);
  }
  function move(d) {
    focusDay = clamp(d);
    if (focusDay < view) view = `${focusDay.slice(0, 7)}-01`;
    else if (focusDay >= addMonths(view, months)) view = addMonths(`${focusDay.slice(0, 7)}-01`, 1 - months);
    draw(); holder.querySelector(`[data-day="${focusDay}"]`)?.focus();
  }
  holder.addEventListener('keydown', (e) => {
    const day = e.target.closest('[data-day]')?.dataset.day;
    if (!day || e.ctrlKey || e.metaKey || e.altKey) return;
    const inWeek = (weekday(day) - (weekStart - 1) + 7) % 7;
    const to_ = { ArrowLeft: () => add(day, -1), ArrowRight: () => add(day, 1), ArrowUp: () => add(day, -7), ArrowDown: () => add(day, 7), Home: () => add(day, -inWeek), End: () => add(day, 6 - inWeek), PageUp: () => addMonths(day, e.shiftKey ? -12 : -1), PageDown: () => addMonths(day, e.shiftKey ? 12 : 1) }[e.key];
    if (to_) { e.preventDefault(); move(to_()); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusDay = day; choose(day); }
  }, on);
  holder.addEventListener('click', (e) => { const td = e.target.closest('[data-day]'); if (td) { focusDay = td.dataset.day; choose(focusDay); holder.querySelector(`[data-day="${focusDay}"]`)?.focus(); } }, on);
  // a date typed by hand arrives a part at a time: judge it, but hold the words until the person leaves
  for (const input of [from, to]) {
    input.addEventListener('input', () => { judge(false); totals(); }, on);
    input.addEventListener('change', () => changed(), on);
    input.addEventListener('blur', () => changed(), on);
  }
  root.closest('form')?.addEventListener('reset', () => queueMicrotask(() => changed(false)), on);
  const sizer = new ResizeObserver(([entry]) => { const next_ = entry.contentRect.width >= 620 ? 2 : 1; if (alive && next_ !== months) { months = next_; draw(); } });
  root.classList.add('is-on');
  sizer.observe(root.querySelector('.sd-book'));
  changed(false);
  return {
    get value() { return { from: from.value, to: to.value }; },
    /** New prices, closed days or bookings from the server. */
    update(more) { Object.assign(options, more); rules = rulesFrom(options); changed(!!from.value); },
    // prefers-reduced-motion: the page turn's fade is in the stylesheet and is left out there
    destroy() { alive = false; off.abort(); sizer.disconnect(); errs.destroy(); speak.destroy(); root.remove(); },
  };
}

/**
 * Door sign: the last section of a shop's page. A sign on a brass chain turns by the real opening hours, the lamp
 * inside goes out at closing time, and the action changes with it: ring while open, leave a note while shut.
 *
 *   const s = mount(element, { timeZone: 'Europe/London', hours: { mon: [['09:00', '17:30']] }, phone: '01632 960214',
 *     onNote: async ({ note, contact }) => { await send(note, contact); } });
 *   element.addEventListener('door-sign:change', e => e.detail);        // { open, closesAt, opensAt }
 *   s.refresh(); s.open; s.state; s.destroy();
 *
 * How it works, the parts that matter:
 *  1. hours.js answers in the shop's time zone; a timer waits for the next change, and looks again when the tab returns.
 *  2. The door, the lamp and the sign are path-traced pictures. The words on the sign are live HTML.
 *  3. The sign is a weight on a chain: a damped pendulum, and a slower turn that shows the other face half way round.
 */
import { asset, calm, dress, el, fitWords, loop, machine, settings } from './cta-kit.js';
import { status as openStatus, wallTime, when } from './hours.js';

const url = f => asset(f, import.meta.url);
const DEFAULTS = {
  headline: 'Come in, or ring first',
  reason: 'Bring the broken thing with you. We look at it at the counter and tell you what it would cost.',
  doubt: 'Looking is free and there is nothing to book.',
  timeZone: 'Europe/London', hours: {}, holidays: [], locale: 'en-GB', phone: '', now: undefined, onNote: undefined, closed: '',
  labels: {
    open: 'Open', shut: 'Closed', until: 'until {time}', back: 'back {time}', allDay: 'all day', tomorrow: 'tomorrow',
    openLine: 'Open now, {until}.', shutLine: 'Closed now. We open {time}.', neverLine: 'Closed until further notice.', yours: '{time} where you are.',
    call: 'Call {phone}', write: 'Leave a note', note: 'Your note', contact: 'Email or phone number', send: 'Send the note',
    busy: 'Sending your note.', done: 'Your note is with us.', error: 'The note did not go. Your words are still here: try again.',
    missing: 'Write a note and say how to reach you.', unconnected: 'This form is not connected yet, so nothing was sent.', another: 'Write another',
  },
};

const CSS = `
.ds{color:#24303a;background-color:#d9d0bf;--focus:#1b4f8a}
.ds-in{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;max-width:1240px;margin:0 auto;padding:48px 20px 56px;justify-items:center}
.ds-copy{width:100%;max-width:520px}
.ds h2{font:600 clamp(36px,7.4cqw,66px)/1.04 'DS Fraunces',Georgia,serif;letter-spacing:-.015em;text-wrap:balance;margin-bottom:18px}
.ds p+p{margin-top:12px}
.ds-line{font-weight:600}
.ds-act{margin:24px 0 16px;display:grid;gap:14px;justify-items:start}
.ds .cta-enamel{color:#f8f2e2;border-image:url('${url('button.webp')}') 30 40 fill/18px 26px stretch;border-width:18px 26px}
.ds form{display:grid;gap:12px;width:100%}
.ds label{display:grid;gap:4px;font-size:15px;font-weight:600}
.ds input,.ds textarea{width:100%;min-height:48px;padding:10px 12px;border:1px solid #6f6a5f;border-radius:6px;background:#fbf8f0;font-size:17px;font-weight:400;color:#1f252b}
.ds textarea{min-height:96px;resize:vertical}
.ds .cta-status{font-weight:600}
.ds .ds-quiet{background:none;border:0;padding:6px 0;text-decoration:underline;min-height:44px}
.ds-door{position:relative;width:100%;max-width:520px;aspect-ratio:700/960;container-type:inline-size}
.ds-door>img{position:absolute;inset:0;width:100%;height:100%;transition:opacity .7s}
.ds-door>img.lit{opacity:0}
.ds[data-open='true'] .ds-door>img.lit{opacity:1}
.ds-hang{position:absolute;left:44.29%;top:19.58%;width:46%;margin:-2.2% 0 0 -23%;aspect-ratio:380/300;transform-origin:50% 6%;container-type:inline-size;touch-action:manipulation}
.ds-turn{position:absolute;inset:0;transform-origin:50% 6%}
.ds-turn img{width:100%;height:100%}
.ds-face{position:absolute;left:9%;right:9%;top:42%;bottom:8%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.1;color:#2c2118}
.ds .ds-face b{font:700 19cqw/1 'DS Fraunces',Georgia,serif;letter-spacing:.04em;text-transform:uppercase;color:#9d2318;white-space:nowrap}
.ds-face span{font-weight:600;font-size:max(14px,5.6cqw);max-width:100%}
.ds[data-open='false'] .ds-face b{color:#24303a}
@container (min-width:860px){
  .ds-in{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:6cqw;padding:72px 5cqw 80px}
  .ds-door{grid-column:1;grid-row:1;justify-self:end}
  .ds-copy{grid-column:2;grid-row:1}
}`;

export function mount(element, options = {}) {
  let o = settings(DEFAULTS, options);
  dress('door-sign', CSS, [['DS Fraunces', url('fraunces.woff2')], ['DM Sans', url('dmsans.woff2')]]);
  const now = () => (o.now ? o.now() : new Date());
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

  const word = el('b'), small = el('span');
  const turn = el('div', { class: 'ds-turn' }, el('img', { src: url('sign.webp'), alt: '' }), el('div', { class: 'ds-face' }, word, small));
  const hang = el('div', { class: 'ds-hang', 'aria-hidden': 'true' }, turn);
  const door = el('div', { class: 'ds-door' },
    el('img', { src: url('door-closed.webp'), alt: '' }), el('img', { class: 'lit', src: url('door-open.webp'), alt: '' }), hang);
  const line = el('p', { class: 'ds-line' });
  const call = el('a', { class: 'cta-enamel' });
  const say = el('p');
  const note = el('textarea', { name: 'note', required: true, rows: 3, maxlength: 2000 });
  const contact = el('input', { name: 'contact', required: true, autocomplete: 'email', maxlength: 200 });
  const send = el('button', { class: 'cta-enamel', type: 'submit' });
  const form = el('form', { novalidate: true }, el('label', {}, o.labels.note, note), el('label', {}, o.labels.contact, contact), el('div', {}, send));
  const again = el('button', { class: 'ds-quiet', type: 'button', hidden: true }, o.labels.another);
  const section = el('section', { class: 'cta ds' });
  section.style.backgroundImage = `url('${url('wall.webp')}')`;
  section.append(el('div', { class: 'ds-in' },
    el('div', { class: 'ds-copy' }, el('h2', {}, o.headline), el('p', {}, o.reason),
      el('div', { class: 'ds-act' }, line, call, form, say, again), el('p', { class: 'cta-small' }, o.doubt)),
    door));
  element.append(section);
  const unfit = fitWords(section.querySelector('h2'));

  const act = machine('door-sign', section, say);
  let current = null, timer = 0, face = null;
  /* the sign: `a` swings (radians), `t` is how far it has turned (0..1) */
  const sign = { a: 0, va: 0, t: 1, vt: 0 };
  const draw = () => {
    const c = Math.cos((1 - sign.t) * Math.PI);                      // -1 as the turn begins, 1 when it ends
    turn.style.transform = `scaleX(${Math.max(.03, Math.abs(c)).toFixed(4)})`;
    turn.style.filter = `brightness(${(.62 + .38 * Math.abs(c)).toFixed(3)})`;
    paint(c >= 0 ? current : face);
    hang.style.transform = `rotate(${sign.a.toFixed(4)}rad)`;
  };
  const motion = loop(section, dt => {
    sign.va += (-38 * sign.a - 1.5 * sign.va) * dt; sign.a += sign.va * dt;
    sign.vt += (70 * (1 - sign.t) - 11 * sign.vt) * dt; sign.t = Math.min(1.04, sign.t + sign.vt * dt);
    draw();
    if (Math.abs(sign.a) > .0006 || Math.abs(sign.va) > .004 || Math.abs(1 - sign.t) > .001 || Math.abs(sign.vt) > .004) return true;
    sign.a = 0; sign.t = 1; face = current; draw();
    return false;
  });
  const push = v => { if (!calm()) { sign.va += v; motion.wake(); } };
  hang.addEventListener('pointerenter', e => push(e.movementX < 0 ? -.5 : .5));
  hang.addEventListener('pointerdown', e => push(e.offsetX < hang.clientWidth / 2 ? 1.1 : -1.1));

  let painted = '';
  function paint(s) {
    if (!s) return;
    const key = s.word + '|' + s.small;
    if (key !== painted) { painted = key; word.textContent = s.word; small.textContent = s.small; fit(); }
  }
  /* A long word (German "Geschlossen") is set smaller until it fits the board. */
  function fit() {
    word.style.fontSize = '';
    const room = word.parentElement.clientWidth;
    if (room && word.scrollWidth > room) word.style.fontSize = `${parseFloat(getComputedStyle(word).fontSize) * room / word.scrollWidth}px`;
  }
  const sized = new ResizeObserver(() => { fit(); });
  sized.observe(hang);

  function refresh(first = false) {
    const at = now(), L = o.labels;
    const s = openStatus(o, at);
    const next = s.open ? s.closesAt : s.opensAt;
    const time = next ? when(next, at, o.timeZone, o.locale, { tomorrow: L.tomorrow }) : '';
    const view = { open: s.open, word: s.open ? L.open : L.shut, small: s.open ? (time ? fill(L.until, { time }) : L.allDay) : time && fill(L.back, { time }) };
    const changed = current && current.open !== view.open;
    face = current || view;
    current = view;
    section.dataset.open = String(s.open);
    let text = s.open ? fill(L.openLine, { until: view.small }) : time ? fill(L.shutLine, { time }) : L.neverLine;
    // A visitor on another clock is told the time on their own as well.
    const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (next && wallTime(next, mine) !== wallTime(next, o.timeZone)) text += ' ' + fill(L.yours, { time: when(next, at, mine, o.locale, { tomorrow: L.tomorrow }) });
    if (line.textContent !== text) line.textContent = text;
    layout();
    if (changed && !calm()) { sign.t = 0; sign.vt = 0; sign.va += .9; motion.wake(); }
    draw();
    if (first || changed) act.emit('change', s);
    clearTimeout(timer);
    // Never wait more than a minute: a laptop that slept, or a clock that jumped, is put right by itself.
    timer = setTimeout(refresh, Math.min(60000, next ? Math.max(250, next - at + 50) : 60000));
  }
  /* which action is on show. A note half written stays on screen if the shop opens meanwhile. */
  function layout() {
    const L = o.labels, open = current.open;
    const writing = act.state !== 'idle' || note.value.trim() !== '' || form.contains(document.activeElement);
    const shut = !!o.closed;
    call.hidden = !open || !o.phone;
    call.textContent = fill(L.call, { phone: o.phone });
    call.href = `tel:${String(o.phone).replace(/[^+\d]/g, '')}`;
    form.hidden = shut || act.state === 'done' || (open && !writing && !!o.phone);
    again.hidden = act.state !== 'done' || shut;
    send.textContent = act.state === 'busy' ? L.busy : L.send;
    send.setAttribute('aria-disabled', String(act.state === 'busy'));
    note.readOnly = contact.readOnly = act.state === 'busy';
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!note.value.trim() || !contact.value.trim()) { act.set('error', o.labels.missing); layout(); (note.value.trim() ? contact : note).focus(); return; }
    const running = act.run(o.onNote, { note: note.value.trim(), contact: contact.value.trim() }, o.labels);
    layout();
    const result = await running;
    if (result.ok) { note.value = ''; contact.value = ''; act.set('done', o.labels.done); layout(); again.focus(); } else layout();
  });
  again.addEventListener('click', () => { act.set('idle'); layout(); form.hidden = false; note.focus(); });

  refresh(true);
  if (o.closed) { act.set('closed', o.closed); layout(); }
  const woke = () => { if (!document.hidden) refresh(); };
  document.addEventListener('visibilitychange', woke);
  if (!calm()) push(.45);                                             // it is still settling when you arrive
  document.fonts?.ready.then(fit);

  return {
    refresh: () => refresh(),
    get open() { return current.open; },
    get state() { return act.state; },
    destroy() { clearTimeout(timer); motion.stop(); unfit(); sized.disconnect(); document.removeEventListener('visibilitychange', woke); section.remove(); },
  };
}

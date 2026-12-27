/**
 * Hours footer: opening hours as brass bars set into a walnut wall, with a red thread at the time it is
 * now in the shop. Where the thread crosses brass, the door is open. The same data is written out as text
 * and as schema.org structured data.
 *
 *   const f = mount(element, { name: 'Nettle & Rye', timeZone: 'Europe/London',
 *     hours: { tue: [['08:00', '12:00'], ['13:00', '17:00']], fri: [['17:00', '01:00']] },
 *     holidays: ['2027-01-01', { date: '2027-01-02', hours: [['10:00', '13:00']] }] });
 *   element.addEventListener('hours-footer:change', (e) => e.detail);   // { open, closesAt, opensAt }
 *   f.open; f.refresh(); f.destroy();
 *
 * hours.js (shared with the door sign) does the time zones, the clock changes and the nights past midnight.
 */
import { asset, dress, el, fill, settings } from './nd.js';
import { status, when } from './hours.js';
import { clock, structured, week } from './week.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  name: 'Nettle & Rye bakery', address: '', phone: '', email: '', links: [], timeZone: 'Europe/London', hours: {}, holidays: [],
  locale: 'en-GB', now: undefined, structuredData: true,
  labels: {
    open: 'Open now, until {time}', always: 'Open now', shut: 'Closed now. Opens {time}', never: 'Closed until further notice',
    line: '{day}, {time} at the shop. The red thread is the time.', closed: 'closed', holiday: 'holiday', tomorrow: 'tomorrow', to: 'to',
    week: 'Opening hours this week', links: 'Footer',
  },
};
const CSS = `
.hf{display:grid;align-content:center;background-color:#7a5033;color:#fff8ea;font:400 16px/1.5 'HF DM',system-ui,sans-serif;--focus:#ffe27a;text-shadow:0 1px 2px #1a0d04cc}
.hf-shade{background:linear-gradient(#1a0d0438,#1a0d0438)}
.hf-in{display:grid;grid-template-columns:minmax(0,1fr);gap:30px;max-width:1240px;margin:0 auto;padding:40px 16px 32px}
.hf h2{font:600 clamp(34px,8cqw,62px)/1.06 'HF Fraunces',Georgia,serif;margin:8px 0 14px}
.hf-week{--label:4.2em;position:relative;min-width:0}
.hf-scale{position:relative;height:30px;margin-left:var(--label);font-size:14px;font-variant-numeric:lining-nums}
.hf-scale span{position:absolute;top:0;transform:translateX(-50%)}
.hf-rows{position:relative}
.hf-row{display:grid;grid-template-columns:var(--label) minmax(0,1fr);align-items:start;padding-bottom:4px}
.hf-row b{font-weight:400;line-height:20px}
.hf-row[aria-current] b{font-weight:700;text-decoration:underline;text-underline-offset:.25em}
.hf-track{position:relative;height:20px;border-radius:3px;background:#1b0f08d9;box-shadow:inset 0 2px 3px #000a,0 1px 0 #fff3}
.hf-bar{position:absolute;top:0;bottom:0;border-style:solid;border-width:0 10px;border-image:url('${url('bar.webp')}') 0 56 fill stretch;min-width:22px}
.hf-times{position:relative;z-index:1;justify-self:start;grid-column:2;font-size:14px;line-height:1.35;padding-top:2px;font-variant-numeric:lining-nums}
.hf-scale{z-index:1}
.hf-lines{position:absolute;left:var(--label);right:0;top:30px;bottom:0;pointer-events:none}
.hf-thread{position:absolute;top:-4px;bottom:4px;width:3px;margin-left:-1.5px;background:#e8402f;box-shadow:5px 3px 3px #0008}
.hf-thread::before,.hf-thread::after{content:'';position:absolute;left:50%;width:24px;height:24px;transform:translate(-45%,-45%);background:url('${url('pin.webp')}') 0 0/contain no-repeat}
.hf-thread::before{top:0}.hf-thread::after{top:100%}
.hf address{font-style:normal}
.hf ul{margin-top:6px}
@container (min-width:900px){
  .hf-in{grid-template-columns:minmax(0,5fr) minmax(0,7fr);grid-template-rows:auto 1fr;column-gap:56px;padding:72px 48px 48px}
  .hf-week{--label:7.6em;grid-column:2;grid-row:1/3;align-self:center}
  .hf-foot{align-self:end}
  .hf-track{height:24px}.hf-row{padding-bottom:12px}.hf-row b{line-height:24px}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('hours-footer', CSS, [['HF Fraunces', 'fraunces.woff2'], ['HF DM', 'dmsans.woff2']], import.meta.url);
  const rules = { timeZone: o.timeZone, hours: o.hours, holidays: o.holidays };
  const now = () => (o.now ? o.now() : new Date());
  const date = (d, f) => new Intl.DateTimeFormat(o.locale, { timeZone: 'UTC', ...f }).format(d);

  const head = el('h2'), line = el('p');
  const scale = el('div', { class: 'hf-scale', 'aria-hidden': 'true' }), rows = el('ul', { class: 'hf-rows', 'aria-label': o.labels.week });
  const thread = el('span', { class: 'hf-thread' });
  const links = [o.phone && { title: o.phone, path: `tel:${o.phone.replace(/\s/g, '')}` }, o.email && { title: o.email, path: `mailto:${o.email}` }, ...o.links].filter(Boolean);
  const section = el('footer', { class: 'nd hf' }, el('div', { class: 'hf-shade' }, el('div', { class: 'hf-in' },
    el('div', {}, el('p', {}, o.name), head, line),
    el('div', { class: 'hf-week' }, scale, rows, el('div', { class: 'hf-lines', 'aria-hidden': 'true' }, thread)),
    el('div', { class: 'hf-foot' }, o.address && el('address', {}, o.address),
      el('nav', { 'aria-label': o.labels.links }, el('ul', { class: 'nd-links' }, links.map((l) => el('li', {}, el('a', { href: l.path }, l.title)))))))));
  section.style.backgroundImage = `url('${url('walnut.webp')}')`;
  if (o.structuredData) section.append(el('script', { type: 'application/ld+json' }, JSON.stringify(structured({ name: o.name, address: o.address, phone: o.phone, rules })).replace(/</g, '\\u003c')));
  element.append(section);

  let timer = 0, current = null, drawn = '';
  function refresh() {
    clearTimeout(timer);
    const time = now();
    current = status(rules, time);
    const say = (d) => when(d, time, o.timeZone, o.locale, { tomorrow: o.labels.tomorrow });
    const text = current.open ? (current.closesAt ? fill(o.labels.open, { time: say(current.closesAt) }) : o.labels.always)
      : current.opensAt ? fill(o.labels.shut, { time: say(current.opensAt) }) : o.labels.never;
    if (head.textContent !== text) head.textContent = text;
    const w = week(rules, time);
    const pct = (m) => `${(100 * (m - w.from) / (w.to - w.from)).toFixed(3)}%`;
    const real = w.minute % 1440;
    line.textContent = fill(o.labels.line, { day: date(w.rows.find((r) => r.today).date + (w.minute >= 1440 ? 864e5 : 0), { weekday: 'long' }), time: clock(real) });
    const key = JSON.stringify(w.rows);
    if (key !== drawn) {
      drawn = key;
      const step = (w.to - w.from) / 60 > 14 ? 4 : 3;
      scale.replaceChildren();
      for (let h = Math.ceil(w.from / 60 / step) * step; h * 60 <= w.to; h += step) scale.append(el('span', { style: `left:${pct(h * 60)}` }, clock(h * 60).slice(0, 2)));
      rows.replaceChildren(...w.rows.map((r) => {
        const times = r.spans.length ? r.spans.map(([a, b]) => `${clock(a)} ${o.labels.to} ${clock(b)}`).join(', ') : o.labels.closed;
        return el('li', { class: 'hf-row', 'aria-current': r.today ? 'date' : undefined },
          el('b', {}, el('span', { 'aria-hidden': 'true', class: 'hf-short' }, date(r.date, { weekday: 'short' })), el('span', { class: 'nd-sr' }, date(r.date, { weekday: 'long' }))),
          el('span', { class: 'hf-track', 'aria-hidden': 'true' }, r.spans.map(([a, b]) => el('span', { class: 'hf-bar', style: `left:${pct(a)};width:${(100 * (b - a) / (w.to - w.from)).toFixed(3)}%` }))),
          el('span', { class: 'hf-times' }, r.holiday ? `${times} (${o.labels.holiday})` : times));
      }));
    }
    thread.hidden = w.minute < w.from || w.minute > w.to;
    thread.style.left = pct(w.minute);
    element.dispatchEvent(new CustomEvent('hours-footer:change', { bubbles: true, detail: current }));
    timer = setTimeout(refresh, 60000 - (time.getTime() % 60000) + 50);
  }
  const wake = () => { if (!document.hidden) refresh(); };
  document.addEventListener('visibilitychange', wake);
  refresh();
  return {
    get open() { return current.open; }, refresh,
    destroy() { clearTimeout(timer); document.removeEventListener('visibilitychange', wake); section.remove(); },
  };
}

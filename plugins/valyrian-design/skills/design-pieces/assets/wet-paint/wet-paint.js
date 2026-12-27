/**
 * Wet paint: a maintenance page that says when you will be back and what still works.
 *
 * The page is real HTML first (see index.html): it reads fully with JavaScript switched off. Serve it with
 * status 503 and a Retry-After header holding the same moment, so that search engines come back later
 * instead of dropping your pages:  `503 Service Unavailable` and `Retry-After: Mon, 04 Jan 2027 15:00:00 GMT`.
 *
 *   mount(element, { until: '2027-01-04T15:00', timeZone: 'Europe/London' });   // adds the countdown
 *
 * When the time has passed it says so plainly. It never reloads the page by itself.
 */
import { asset, dress, el, settings } from './nd.js';
import { back, inWords, moment } from './countdown.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  until: '2027-01-04T15:00', timeZone: 'Europe/London', now: undefined, locale: 'en-GB', phone: '01632 960771', email: 'help@example.org',
  labels: {
    title: 'Wet paint', back: 'Back at {time}', reason: 'We are updating the site. Orders already placed are safe.',
    still: 'Still working:', phone: 'phone', email: 'email', late: 'This is taking a little longer than planned.', zone: '{zone} time',
  },
};

/** The same markup index.html carries, for a page that starts empty (a React app, say). */
function build(o) {
  const at = moment(o.until, o.timeZone);
  const zone = o.labels.zone.replace('{zone}', o.timeZone.split('/').pop().replace(/_/g, ' '));
  const say = new Intl.DateTimeFormat(o.locale, { timeZone: o.timeZone, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
  return el('section', { class: 'wp' }, el('div', { class: 'wp-in' },
    el('div', { class: 'wp-card' },
      el('h1', {}, o.labels.title),
      el('p', { class: 'wp-when' }, el('time', { datetime: at.toISOString() }, o.labels.back.replace('{time}', `${say} (${zone})`))),
      el('p', { class: 'wp-left', role: 'status' }),
      el('p', {}, o.labels.reason),
      el('p', { class: 'wp-still' }, el('b', {}, o.labels.still), ` ${o.labels.phone} `, el('a', { href: `tel:${o.phone.replace(/\s/g, '')}` }, o.phone), `, ${o.labels.email} `, el('a', { href: `mailto:${o.email}` }, o.email))),
    el('img', { class: 'wp-tin', src: url('tin.webp'), alt: '', width: 760, height: 700 })));
}

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  if (![...document.styleSheets].some((s) => s.href?.endsWith('wet-paint.css')) && !document.getElementById('wet-paint-css')) {
    document.head.append(el('link', { id: 'wet-paint-css', rel: 'stylesheet', href: url('wet-paint.css') }));
  }
  dress('wet-paint', '@media (prefers-reduced-motion:reduce){.wp *{transition:none!important}}', [], import.meta.url);
  const own = !element.querySelector('.wp');
  const section = own ? element.appendChild(build(o)) : element.querySelector('.wp');
  const left = section.querySelector('.wp-left');
  let timer = 0, state = null;
  const tick = () => {
    clearTimeout(timer);
    const now = o.now ? o.now() : new Date();
    state = back(o, now);
    const text = state.passed ? o.labels.late : `That is ${inWords(state)}.`;
    if (left.textContent !== text) left.textContent = text;
    if (!state.passed) timer = setTimeout(tick, 60000 - (now.getTime() % 60000) + 50);
  };
  const seen = () => { if (!document.hidden) tick(); };
  document.addEventListener('visibilitychange', seen);
  tick();
  return {
    get passed() { return state.passed; },
    refresh: tick,
    destroy() { clearTimeout(timer); document.removeEventListener('visibilitychange', seen); if (own) section.remove(); else left.textContent = ''; },
  };
}

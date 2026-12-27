/**
 * Tide footer: a harbour wall with a tide staff. The water stands at the height it has now, worked out
 * between the highs and lows you give it (see tide.js), and the same figures are in a plain table.
 *
 *   const t = mount(element, { timeZone: 'Europe/London', turns: [{ at: '2027-01-04T15:40Z', height: 1.1 }, ...],
 *     links: [{ title: 'Water safety', path: '/safety' }] });
 *   element.addEventListener('tide-footer:change', (e) => e.detail);   // { height, rising } or null
 *   t.refresh(); t.height; t.destroy();
 *
 * Take the turns from a tide table you are allowed to publish. Nothing is fetched and nothing is invented.
 */
import { asset, calm, dress, el, fill, settings } from './nd.js';
import { estimate } from './tide.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  name: 'Salt Steps swim club', turns: [], timeZone: 'Europe/London', locale: 'en-GB', now: undefined, links: [],
  note: 'Sample figures, not a tide prediction. Do not plan a swim by them.',
  labels: {
    rising: '{height} m and rising', falling: '{height} m and falling', none: 'No tide figures for now',
    at: 'Estimated for {time}.', table: 'Highs and lows', day: 'Day', turn: 'Tide', time: 'Time', height: 'Height', high: 'High', low: 'Low',
    how: 'How this is worked out',
    method: 'Between one turn and the next the water is taken to follow half a smooth wave: slow near high and low, fastest in between. Wind and air pressure can make the real height different.',
    staff: 'Tide staff', links: 'Footer',
  },
};
const CSS = `
.tf{background-color:#8b877d;color:#14262f;font:400 16px/1.5 'TF Familjen',system-ui,sans-serif;--focus:#0b4a8f;--unit:58px;--base:104px}
.tf-in{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) 62px;gap:8px;width:100%;max-width:1180px;margin:0 auto;padding:32px 10px 0 12px;min-height:calc(var(--base) + var(--top) * var(--unit) + 24px);align-content:start}
.tf-board{align-self:start;min-width:0;max-width:720px;border-style:solid;border-width:26px 20px;border-image:url('${url('board.webp')}') 76 fill/26px 24px stretch;padding:2px 2px 4px;filter:drop-shadow(0 12px 10px #0006);margin-bottom:calc(var(--water) + 28px)}
.tf h2{font-size:clamp(28px,6.4cqw,48px);line-height:1.08;font-weight:700;margin:6px 0 2px;font-variant-numeric:lining-nums}
.tf table{width:100%;border-collapse:collapse;margin:16px 0 12px;font-variant-numeric:lining-nums tabular-nums}
.tf caption{text-align:left;font-weight:700;padding-bottom:2px}
.tf th,.tf td{text-align:left;padding:5px 6px 5px 0;border-bottom:1px solid #14262f30;overflow-wrap:normal}
.tf th:last-child,.tf td:last-child{text-align:right;padding-right:0}
.tf summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;text-decoration:underline;text-underline-offset:.2em}
.tf details svg{display:block;width:100%;height:auto;margin-top:8px}
.tf-staff{position:absolute;right:max(10px,calc((100% - 1180px) / 2 + 10px));bottom:0;width:62px;height:calc(var(--base) + var(--top) * var(--unit));background:url('${url('staff.webp')}') 0 0/100% 100%;filter:drop-shadow(0 8px 6px #0006)}
.tf-mark{position:absolute;left:9px;right:6px;bottom:calc(var(--base) + var(--m) * var(--unit) - 2px);height:4px;background:#14181b}
.tf-mark b{position:absolute;right:8%;bottom:6px;font-size:15px;line-height:1;white-space:nowrap}
.tf-half{position:absolute;left:9px;width:16px;bottom:calc(var(--base) + var(--m) * var(--unit));height:calc(var(--unit) / 5);background:#14181b}
.tf-water{position:absolute;z-index:3;left:0;right:0;bottom:0;height:calc(var(--base) + var(--level) * var(--unit));background:#1f4248 var(--img) 50% 0/max(100%,900px) 100% no-repeat;transition:height 2.6s cubic-bezier(.3,.1,.2,1);pointer-events:none}
.tf-water::before{content:'';position:absolute;left:0;right:0;top:0;height:3px;background:#dbe8e8aa}
.tf-links{position:absolute;z-index:4;left:0;right:70px;bottom:14px;max-width:1180px;margin:0 auto;padding:0 14px;color:#fff;text-shadow:0 1px 3px #000a;--focus:#ffe27a}
.tf-links ul{gap:0 14px}
.tf{display:flex;flex-direction:column}.tf-in{flex:1 0 auto}
@container (min-width:860px){.tf{--unit:80px;--base:110px}.tf table{margin-top:20px}.tf-in{padding:48px 40px 0;grid-template-columns:minmax(0,1fr) 150px;font-size:18px}.tf-board{border-width:34px 32px;border-image-width:34px}.tf-staff{width:104px;right:max(48px,calc((100% - 1180px) / 2 + 48px))}.tf-links{padding:0 40px}}
`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('tide-footer', CSS, [['TF Familjen', 'familjengrotesk.woff2']], import.meta.url);
  const now = () => (o.now ? o.now() : new Date());
  const say = (d, f) => new Intl.DateTimeFormat(o.locale, { timeZone: o.timeZone, ...f }).format(d);
  const clock = (d) => say(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const turns = [...o.turns].sort((a, b) => new Date(a.at) - new Date(b.at));
  const top = Math.max(3, Math.ceil(Math.max(0, ...turns.map((t) => Number(t.height) || 0)))) + .6;
  const isHigh = (i) => Number(turns[i].height) > Number((turns[i - 1] ?? turns[i + 1])?.height ?? 0);

  const head = el('h2'), at = el('p');
  const body = el('tbody', {}, turns.map((t, i) => el('tr', {},
    el('td', {}, say(new Date(t.at), { weekday: 'short' })), el('td', {}, isHigh(i) ? o.labels.high : o.labels.low),
    el('td', {}, clock(new Date(t.at))), el('td', {}, `${Number(t.height).toFixed(1)} m`))));
  const curve = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  curve.setAttribute('viewBox', '0 0 400 110'); curve.setAttribute('aria-hidden', 'true');
  const board = el('div', { class: 'tf-board' },
    el('p', {}, o.name), head, at,
    el('table', {}, el('caption', {}, o.labels.table),
      el('thead', {}, el('tr', {}, [o.labels.day, o.labels.turn, o.labels.time, o.labels.height].map((h) => el('th', { scope: 'col' }, h)))), body),
    el('p', {}, o.note),
    el('details', {}, el('summary', {}, o.labels.how), el('p', {}, o.labels.method), curve));
  const staff = el('div', { class: 'tf-staff', role: 'img' });
  for (let m = 0; m <= Math.floor(top); m++) {
    if (m > 0) staff.append(el('span', { class: 'tf-mark', style: `--m:${m}` }, el('b', {}, `${m} m`)));
    for (const half of [.2, .6]) if (m + half + .2 < top) staff.append(el('span', { class: 'tf-half', style: `--m:${m + half}` }));
  }
  const water = el('div', { class: 'tf-water', 'aria-hidden': 'true' });
  water.style.setProperty('--img', `url('${url('water.webp')}')`);
  const section = el('footer', { class: 'nd tf' }, el('div', { class: 'tf-in' }, board), staff, water,
    el('nav', { class: 'tf-links', 'aria-label': o.labels.links }, el('ul', { class: 'nd-links' }, o.links.map((l) => el('li', {}, el('a', { href: l.path }, l.title))))));
  section.style.backgroundImage = `url('${url('wall.webp')}')`;
  section.style.setProperty('--top', top);
  section.style.setProperty('--level', 0);
  section.style.setProperty('--water', '150px');
  element.append(section);

  let timer = 0, current = null, seen = false;
  function graph(e) {
    if (!e) { curve.replaceChildren(); return; }
    const y = (h) => 92 - (h / top) * 80;
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const p = i / 40, h = e.from.height + (e.to.height - e.from.height) * (1 - Math.cos(Math.PI * p)) / 2;
      d += `${i ? 'L' : 'M'}${(20 + 360 * p).toFixed(1)} ${y(h).toFixed(1)}`;
    }
    const x = 20 + 360 * (now() - e.from.at) / (e.to.at - e.from.at);
    curve.innerHTML = `<path d="${d}" fill="none" stroke="#14262f" stroke-width="2.5"/><circle cx="${x.toFixed(1)}" cy="${y(e.height).toFixed(1)}" r="6" fill="#b3261e"/><g font-size="14" fill="#14262f"><text x="4" y="108"></text><text x="396" y="108" text-anchor="end"></text></g>`;
    const [first, last] = curve.querySelectorAll('text');
    first.textContent = `${clock(e.from.at)}, ${e.from.height.toFixed(1)} m`;
    last.textContent = `${clock(e.to.at)}, ${e.to.height.toFixed(1)} m`;
  }
  const level = () => {
    const shown = seen || calm() ? current?.height ?? 0 : 0;
    section.style.setProperty('--level', shown.toFixed(3));
  };
  function refresh() {
    clearTimeout(timer);
    const time = now();
    current = estimate(turns, time);
    const height = current?.height.toFixed(1);
    const text = current ? fill(current.rising ? o.labels.rising : o.labels.falling, { height }) : o.labels.none;
    if (head.textContent !== text) head.textContent = text;
    at.textContent = current ? fill(o.labels.at, { time: clock(time) }) : '';
    staff.setAttribute('aria-label', `${o.labels.staff}: ${text}`);
    // The board keeps clear of the water at its height now.
    section.style.setProperty('--water', `calc(var(--base) + ${(current?.height ?? 0).toFixed(3)} * var(--unit) - 8px)`);
    level(); graph(current);
    element.dispatchEvent(new CustomEvent('tide-footer:change', { bubbles: true, detail: current && { height: current.height, rising: current.rising } }));
    timer = setTimeout(refresh, 60000 - (time.getTime() % 60000) + 50);
  }
  const look = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { seen = true; level(); look.disconnect(); } }, { threshold: .2 }) : null;
  if (look) look.observe(section); else seen = true;
  const wake = () => { if (!document.hidden) refresh(); };
  document.addEventListener('visibilitychange', wake);
  refresh();
  return {
    get height() { return current?.height ?? null; }, refresh,
    destroy() { clearTimeout(timer); look?.disconnect(); document.removeEventListener('visibilitychange', wake); section.remove(); },
  };
}

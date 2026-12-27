/**
 * Returned letter: a 404 as post that came back. The typed address is on the envelope, long ones wrap,
 * and a label says where to send it instead.
 *
 *   mount(element, { host: 'example.org', pages: [{ title: 'Autumn menu', path: '/menus/autumn' }], search: '/search' });
 *   element.addEventListener('returned-letter:ready', (e) => e.detail.found);
 *
 * Serve the page with status 404. The typed address is only ever added as text.
 */
import { asset, dress, el, settings } from './nd.js';
import { closest, words } from './match.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  path: undefined, host: undefined, pages: [], search: '/search', minHeight: '100svh',
  labels: {
    headline: 'That page has moved, or never was.', to: 'To the page at', stamp: 'Not known at this address',
    send: 'Send it here instead', also: 'Also close:', none: 'We cannot tell where this was meant to go.',
    noneHelp: 'Try the search below, or start again from the home page.', search: 'Search the site', go: 'Search', home: 'Home',
  },
};
const CSS = `
.rl{background-color:#587286;color:#fff;font:400 17px/1.55 'RL Figtree',system-ui,sans-serif;--focus:#ffe27a;display:grid;align-content:center}
.rl-in{width:100%;max-width:1060px;margin:0 auto;padding:36px 14px 32px;display:grid;grid-template-columns:minmax(0,1fr);justify-items:start}
.rl h1{font-size:clamp(26px,5cqw,40px);line-height:1.15;font-weight:700;margin:0 6px 22px}
.rl-env{position:relative;width:100%;max-width:760px;border-style:solid;border-width:26px;border-image:url('${url('envelope.webp')}') 62 fill/26px round;color:#2a2520;min-height:300px;padding:8px 8px 10px;filter:drop-shadow(0 14px 14px #0005)}
.rl-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.rl-mark{margin:30px 0 0 16px;padding:5px 10px;border:3px solid #7f1d11;color:#7f1d11;font:800 clamp(16px,4.4cqw,30px)/1.05 'RL Shoulders',Impact,sans-serif;letter-spacing:.07em;text-transform:uppercase;transform:rotate(-6deg);max-width:13em;text-align:center}
.rl-stamp{position:relative;flex:none;width:clamp(58px,13cqw,104px)}
.rl-stamp span{position:absolute;left:0;right:0;bottom:12%;text-align:center;color:#fff;font:800 clamp(14px,3cqw,24px)/1 'RL Shoulders',Impact,sans-serif}
.rl-addr{margin:clamp(20px,6cqw,56px) 0 8px clamp(0px,8cqw,110px);font-family:'RL Fragment',ui-monospace,monospace}
.rl-addr p:first-child{font-size:14px}
.rl-addr p+p{font-size:clamp(19px,4.6cqw,36px);line-height:1.35;overflow-wrap:anywhere;hyphens:none;margin-top:6px}
.rl-label{justify-self:end;position:relative;width:fit-content;max-width:min(100%,460px);min-width:min(300px,100%);margin:-12px 0 0;border-style:solid;border-width:16px 22px 22px;border-image:url('${url('label.webp')}') 40 90 90 40 fill/16px 30px 30px 16px stretch;color:#241f14;padding:0 4px;transform:rotate(-1.6deg);filter:drop-shadow(0 10px 10px #0004);--focus:#14324a}
.rl-label .rl-best{font-size:clamp(24px,5cqw,34px);font-weight:700;line-height:1.2;display:inline-block;padding:4px 0}
.rl-label .nd-links{gap:0 14px;align-items:center}
.rl form{margin-top:30px;width:100%;max-width:480px;display:flex;flex-wrap:wrap;gap:8px}
.rl input{flex:1 1 180px;min-width:0;min-height:48px;padding:8px 12px;border:1px solid #fff;border-radius:6px;background:#fff;color:#1d252c}
.rl button{min-height:48px;padding:8px 20px;border:0;border-radius:6px;background:#f4d55a;color:#1f1a08;font-weight:700}
@container (min-width:860px){.rl-in{padding:56px 40px}.rl-env{border-width:38px;border-image-width:38px;padding:12px 16px}.rl-label{margin:-96px 0 0}.rl-addr{max-width:56%}}
`;

/** Lets a long address break before a slash or after a hyphen first, and anywhere only if it still must. */
const breakable = (text) => text.split(/(?=\/)|(?<=[-_.?&=])/).flatMap((part, i) => (i ? [el('wbr'), part] : [part]));

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('returned-letter', CSS, [['RL Figtree', 'figtree.woff2'], ['RL Fragment', 'fragmentmono.woff2'], ['RL Shoulders', 'bigshoulders.woff2']], import.meta.url);
  const path = String(o.path ?? location.pathname);
  const found = closest(path, o.pages);
  let typed = path;
  try { typed = decodeURIComponent(path); } catch { /* shown as sent */ }
  const address = `${o.host ?? location.host}${typed}`;
  const shown = address.length > 220 ? `${address.slice(0, 219)}…` : address;

  const label = found.length
    ? el('div', { class: 'rl-label' },
      el('p', {}, o.labels.send),
      el('p', {}, el('a', { class: 'rl-best', href: found[0].path }, found[0].title)),
      found.length > 1 && el('p', { class: 'nd-links' }, el('span', {}, o.labels.also), found.slice(1).map((p) => el('a', { href: p.path }, p.title))))
    : el('div', { class: 'rl-label' }, el('p', {}, el('b', {}, o.labels.none)), el('p', {}, o.labels.noneHelp));
  const section = el('section', { class: 'nd rl' },
    el('div', { class: 'rl-in' },
      el('h1', {}, o.labels.headline),
      el('div', { class: 'rl-env' },
        el('div', { class: 'rl-top' },
          el('p', { class: 'rl-mark' }, o.labels.stamp),
          el('div', { class: 'rl-stamp', 'aria-hidden': 'true' }, el('img', { src: url('stamp.webp'), alt: '', width: 195, height: 240 }), el('span', {}, '404'))),
        el('div', { class: 'rl-addr' }, el('p', {}, o.labels.to), el('p', {}, breakable(shown)))),
      label,
      el('form', { action: o.search, method: 'get', role: 'search' },
        el('input', { name: 'q', type: 'search', 'aria-label': o.labels.search, value: words(path).join(' ').slice(0, 80) }),
        el('button', { type: 'submit' }, o.labels.go)),
      el('p', { class: 'nd-links' }, el('a', { href: '/' }, o.labels.home))));
  section.style.backgroundImage = `url('${url('table.webp')}')`;
  section.style.minHeight = o.minHeight;
  element.append(section);
  element.dispatchEvent(new CustomEvent('returned-letter:ready', { bubbles: true, detail: { path, found: found.map((p) => p.path) } }));
  return { get found() { return found; }, destroy() { section.remove(); } };
}

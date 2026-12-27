/**
 * Lost signpost: a 404 that points to the pages the address probably meant.
 *
 *   const s = mount(element, { pages: [{ title: 'Prices', path: '/prices' }], main: [{ title: 'Home', path: '/' }],
 *     search: '/search' });          // the typed address defaults to location.pathname
 *   element.addEventListener('lost-signpost:ready', (e) => e.detail.found);   // log what people could not find
 *   s.found; s.destroy();
 *
 * Serve the page with status 404. The typed address is only ever added as text.
 */
import { asset, dress, el, fill, settings } from './nd.js';
import { closest, words } from './match.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  path: undefined, pages: [], main: [{ title: 'Home', path: '/' }], search: '/search', minHeight: '100svh',
  labels: {
    notFound: 'Page not found:', headline: 'This path goes nowhere.', nothing: 'Nothing here looks like that.',
    found: 'The signpost points to the pages closest to the address you typed.',
    empty: 'No page is close to that address, so here are the main ways in.',
    pages: 'Closest pages', main: 'Main pages', search: 'Search the whole site', go: 'Search', back: 'Back to the last page', home: 'Home',
  },
};
const CSS = `
.ls{background-color:#bfcacb;background-position:50% 100%;color:#17211f;font:400 17px/1.55 'LS Bricolage',system-ui,sans-serif;--focus:#0b4a8f;display:grid;align-content:center}
.ls-in{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;width:100%;max-width:1240px;margin:0 auto;padding:40px 20px 32px}
.ls h1{font-size:clamp(36px,9cqw,70px);line-height:1.02;font-weight:700;margin:10px 0 16px}
.ls-path{font-size:15px}
.ls-path code{font:inherit;font-weight:700;overflow-wrap:anywhere}
.ls-post{position:relative;align-self:center;width:100%;max-width:520px;margin:0 auto;padding:34px 0 96px}
.ls-post::before{content:'';position:absolute;left:50%;top:0;bottom:0;width:56px;transform:translateX(-50%);background:url('${url('post.webp')}') 50% 0/100% auto no-repeat}
.ls-post ol{position:relative;display:grid;gap:14px}
.ls-post li{display:flex;justify-content:flex-start;padding-left:max(0px,calc(50% - 92px))}
.ls-post li:nth-child(even){justify-content:flex-end;padding:0 max(0px,calc(50% - 92px)) 0 0}
.ls-post a{position:relative;isolation:isolate;display:grid;align-content:center;justify-items:center;text-align:center;min-width:min(270px,100%);max-width:100%;min-height:78px;padding:8px 56px 8px 42px;text-decoration:none;color:#241d12;text-shadow:0 1px 0 #fffdf4;transition:transform .2s}
.ls-post a::before{content:'';position:absolute;inset:-4px;z-index:-1;border-style:solid;border-width:0 56px 0 30px;border-image:url('${url('arm.webp')}') 0 150 0 70 fill stretch;filter:drop-shadow(0 6px 6px #0004)}
.ls-post li:nth-child(even) a{padding:8px 42px 8px 56px}
.ls-post li:nth-child(even) a::before{transform:scaleX(-1)}
.ls-post a b{font-size:clamp(20px,5cqw,27px);line-height:1.15;font-weight:700}
.ls-post a span{font-size:14px;line-height:1.3}
.ls-post a:hover{transform:translateX(6px)}
.ls-post li:nth-child(even) a:hover{transform:translateX(-6px)}
.ls-post a:hover b{text-decoration:underline}
.ls-foot{align-self:end;max-width:460px;padding:16px 18px;border-radius:10px;background:#f4f1e8;box-shadow:0 8px 24px #0003}
.ls-foot label{display:block;font-weight:600;margin-bottom:6px}
.ls-foot form>div{display:flex;flex-wrap:wrap;gap:8px}
.ls input{flex:1 1 160px;min-width:0;min-height:48px;padding:8px 12px;border:1px solid #66706d;border-radius:6px;background:#fff}
.ls button{min-height:48px;padding:8px 20px;border:0;border-radius:6px;background:#27383a;color:#fff;font-weight:600}
@container (min-width:860px){
  .ls-in{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);grid-template-rows:auto 1fr;column-gap:5cqw;padding:72px 5cqw 40px;min-height:640px}
  .ls-post{grid-column:2;grid-row:1/3;max-width:640px;padding:40px 0 130px}
  .ls-post::before{width:74px}
  .ls-post ol{gap:20px}
  .ls-post a{min-width:min(360px,100%);min-height:106px}
  .ls-post li{padding-left:calc(50% - 120px)}
  .ls-post li:nth-child(even){padding:0 calc(50% - 120px) 0 0}
  .ls-post a b{font-size:34px}
  .ls-post::after{content:'';position:absolute;left:50%;bottom:-8px;width:200px;height:26px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,#1a1c0c99,#1a1c0c00)}
  .ls-foot{grid-column:1;grid-row:2}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('lost-signpost', CSS, [['LS Bricolage', 'bricolagegrotesque.woff2']], import.meta.url);
  const path = String(o.path ?? location.pathname);
  const found = closest(path, o.pages);
  const boards = found.length ? found : o.main.slice(0, 3);
  const shown = path.length > 120 ? `${path.slice(0, 119)}…` : path;

  const form = el('form', { action: o.search, method: 'get', role: 'search' },
    el('label', { for: 'ls-q' }, o.labels.search),
    el('div', {}, el('input', { id: 'ls-q', name: 'q', type: 'search', value: words(path).join(' ').slice(0, 80) }), el('button', { type: 'submit' }, o.labels.go)));
  const back = el('a', { href: o.main[0]?.path ?? '/', onclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, o.labels.back);
  const section = el('section', { class: 'nd ls' },
    el('div', { class: 'ls-in' },
      el('div', {},
        el('p', { class: 'ls-path' }, `${o.labels.notFound} `, el('code', {}, shown)),
        el('h1', {}, found.length ? o.labels.headline : o.labels.nothing),
        el('p', {}, found.length ? o.labels.found : o.labels.empty)),
      el('nav', { class: 'ls-post', 'aria-label': found.length ? o.labels.pages : o.labels.main },
        el('ol', {}, boards.map((p) => el('li', {}, el('a', { href: p.path }, el('b', {}, p.title), el('span', {}, p.path)))))),
      el('div', { class: 'ls-foot' }, form, el('p', { class: 'nd-links' }, back, el('a', { href: '/' }, o.labels.home)))));
  section.style.backgroundImage = `url('${url('heath.webp')}')`;
  section.style.minHeight = o.minHeight;
  element.append(section);
  element.dispatchEvent(new CustomEvent('lost-signpost:ready', { bubbles: true, detail: { path, found: found.map((p) => p.path) } }));
  return { get found() { return found; }, destroy() { section.remove(); } };
}

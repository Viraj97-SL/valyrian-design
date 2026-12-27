/**
 * Visitors' book: the last section of a page with a newsletter or a list. The visitor signs their email on the
 * next ruled line of an open book under a reading lamp, in ink that dries once your server has taken it.
 *
 *   const b = mount(element, { onSign: async ({ email }) => { await subscribe(email); } });
 *   element.addEventListener('visitors-book:signed', e => e.detail.email);
 *   b.sign('you@example.org'); b.reset(); b.state; b.destroy();
 *
 * How it works, the parts that matter:
 *  1. The table, both pages with their curve into the gutter, the satin ribbon and the pen are path-traced.
 *  2. Each page is a nine-slice, so the book grows with your words. On a phone it is one page.
 *  3. The line you write on is a real email field. It is not added to the book until your callback resolves.
 * No one is listed as a guest unless you pass `guests`: an empty book says so and offers its first line.
 */
import { asset, calm, dress, el, fitWords, machine, settings } from './cta-kit.js';

const url = f => asset(f, import.meta.url);
const DEFAULTS = {
  headline: 'Sign the visitors’ book', reason: 'One letter on the first Sunday of each month, with what is new.',
  doubt: 'It is free, you can leave from any letter, and your address is never passed on.',
  guests: [], onSign: undefined, closed: '',
  labels: {
    heading: 'Our guests', first: 'The first line is yours.', more: 'and {count} before them', email: 'Your email', send: 'Sign the book',
    busy: 'Signing the book.', done: 'Signed. Thank you.', error: 'The book did not take it. Your words are still on the line: try again.',
    missing: 'Write an email address on the line.', unconnected: 'This book is not connected yet, so nothing was sent.',
  },
};
const SHOWN = 6;

const CSS = `
.vb{color:#241a10;background-color:#3a2416;--focus:#1d3fa8}
.vb-in{max-width:1240px;margin:0 auto;padding:32px 8px 44px}
.vb-book{position:relative;max-width:600px;margin:0 auto;border-style:solid;border-width:22px 24px 26px;border-image:url('${url('page-r.webp')}') 60 70 70 190 fill/22px 24px 26px 56px stretch}
.vb-page{min-width:0;padding:22px 8px 22px 22px}
.vb h2{font:500 clamp(36px,6.4cqw,62px)/1.06 'VB Garamond',Georgia,serif;margin-bottom:20px;text-wrap:balance}
.vb-reason{font:400 clamp(19px,2.2cqw,24px)/1.45 'VB Garamond',Georgia,serif}
.vb-doubt{margin-top:22px!important;padding-top:14px;border-top:1px solid #75603f}
.vb .vb-head{font:400 22px/1.3 'VB Garamond',Georgia,serif;font-style:italic;text-align:center;color:#3d2d1c;padding-bottom:8px;border-bottom:2px solid #a8584c}
.vb ul{list-style:none}
.vb li,.vb-line{min-height:52px;border-bottom:1px solid #6d7f9c;display:flex;align-items:flex-end;padding:0 6px 3px;font:400 29px/1.15 'VB Caveat',cursive;color:#1d2a52;min-width:0}
.vb li.note{font:italic 400 20px/1.4 'VB Garamond',Georgia,serif;color:#3d2d1c}
.vb li.wet{color:#0d2bb4;text-shadow:0 0 1px #2b4bd0,0 1px 0 rgb(255 255 255/.85);animation:vb-dry 2.8s .2s forwards}
@keyframes vb-dry{to{color:#1d2a52;text-shadow:0 0 0 transparent,0 1px 0 transparent}}
.vb-line{margin-top:0;padding:0}
.vb-line input{width:100%;min-width:0;min-height:52px;border:0;border-radius:0;background:transparent;padding:4px 6px 0;font:400 29px 'VB Caveat',cursive;color:#1d2a52;caret-color:#1d2a52}
.vb-line input::placeholder{color:#57607a;opacity:1}
.vb-line input:focus-visible{outline-offset:0}
.vb .vb-stamp{margin-top:20px;min-height:60px;max-width:100%;padding:8px clamp(8px,4cqw,26px);background:none;border:3px solid #1d2a52;border-radius:6px;color:#1d2a52;font:700 21px/1.2 'VB Garamond',Georgia,serif;letter-spacing:.09em;text-transform:uppercase;box-shadow:inset 0 0 0 2px #cfc3ab,inset 0 0 0 3px #1d2a52;rotate:-1.2deg}
.vb .vb-stamp:hover{background:rgb(29 42 82/.08)}
.vb .vb-stamp:active{scale:.97}
.vb .vb-stamp[aria-disabled=true]{opacity:.8}
.vb .cta-status{margin-top:14px;font-weight:700}
.vb-ribbon,.vb-pen{position:absolute;pointer-events:none}
.vb-ribbon{display:none!important;left:50%;top:-6px;width:54px;margin-left:-27px;height:calc(100% + 52px);object-fit:fill}
.vb-pen{right:-6px;bottom:-34px;width:clamp(56px,8cqw,96px)}
@container (min-width:860px){
  .vb-in{padding:56px 4cqw 76px}
  .vb-book{max-width:none;display:grid;grid-template-columns:1fr 1fr;border:0;border-image:none}
  .vb-page{border-style:solid;min-height:600px;display:flex;flex-direction:column;justify-content:center}
  .vb-page.left{border-width:28px 0 34px 30px;border-image:url('${url('page-l.webp')}') 60 190 70 70 fill/28px 90px 34px 30px stretch;padding:30px 7cqw 30px 4cqw}
  .vb-page.right{border-width:28px 30px 34px 0;border-image:url('${url('page-r.webp')}') 60 70 70 190 fill/28px 30px 34px 90px stretch;padding:30px 4cqw 30px 6cqw}
  .vb-ribbon{display:block!important}
  .vb-page{position:relative}
  .vb-page::after{content:'';position:absolute;top:-18px;bottom:-20px;width:96px;pointer-events:none}
  .vb-page.left::after{right:0;background:linear-gradient(90deg,transparent,rgb(60 36 12/.06) 40%,rgb(60 36 12/.2) 78%,rgb(40 22 8/.46))}
  .vb-page.right::after{left:0;background:linear-gradient(270deg,transparent,rgb(60 36 12/.05) 30%,rgb(255 248 230/.22) 58%,rgb(60 36 12/.16) 78%,rgb(40 22 8/.42))}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options), L = o.labels;
  dress('visitors-book', CSS, [['VB Garamond', url('ebgaramond.woff2'), '400 800'], ['VB Caveat', url('caveat.woff2')], ['DM Sans', url('dmsans.woff2')]]);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

  const line = g => el('li', {}, [g.name ?? g, g.from].filter(Boolean).join(', '));
  const guests = o.guests.slice(-SHOWN);
  const list = el('ul', {}, o.guests.length > SHOWN && el('li', { class: 'note' }, fill(L.more, { count: o.guests.length - SHOWN })),
    guests.length ? guests.map(line) : el('li', { class: 'note' }, L.first));
  const input = el('input', { type: 'email', name: 'email', autocomplete: 'email', maxlength: 200, placeholder: L.email, 'aria-label': L.email });
  const row = el('div', { class: 'vb-line' }, input);
  const button = el('button', { class: 'vb-stamp', type: 'submit' }, L.send);
  const status = el('p');
  const form = el('form', { novalidate: true }, row, button);
  const blank = () => el('li', { 'aria-hidden': 'true' });
  const spare = el('ul', {}, Array.from({ length: Math.max(0, 3 - guests.length) }, blank));
  const section = el('section', { class: 'cta vb' });
  section.style.backgroundImage = `url('${url('table.webp')}')`;
  section.append(el('div', { class: 'vb-in' }, el('div', { class: 'vb-book' },
    el('div', { class: 'vb-page left' }, el('h2', {}, o.headline), el('p', { class: 'vb-reason' }, o.reason), el('p', { class: 'cta-small vb-doubt' }, o.doubt)),
    el('div', { class: 'vb-page right' }, el('p', { class: 'vb-head' }, L.heading), list, form, spare, status),
    el('img', { class: 'vb-ribbon', src: url('ribbon.webp'), alt: '' }), el('img', { class: 'vb-pen', src: url('pen.webp'), alt: '' }))));
  element.append(section);
  const unfit = fitWords(section.querySelector('h2'), button);

  let signed = null;
  const act = machine('visitors-book', section, status, () => {
    button.textContent = act.state === 'busy' ? L.busy : L.send;
    button.setAttribute('aria-disabled', String(act.state === 'busy'));
    input.readOnly = act.state === 'busy';
    form.hidden = act.state === 'done' || act.state === 'closed';
  });

  async function sign(value) {
    if (act.state === 'busy' || act.state === 'done' || act.state === 'closed') return;
    if (typeof value === 'string') input.value = value;
    const email = input.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { act.set('error', L.missing); input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    input.removeAttribute('aria-invalid');
    const running = act.run(o.onSign, { email }, L);
    const result = await running;
    if (!result.ok) return;
    signed = el('li', { class: calm() ? '' : 'wet' }, email);
    list.querySelector('.note:only-child')?.remove();
    list.append(signed);
    act.set('done', L.done);
    status.tabIndex = -1; status.focus({ preventScroll: true });
    act.emit('signed', { email });
  }
  form.addEventListener('submit', e => { e.preventDefault(); sign(); });
  if (o.closed) act.set('closed', o.closed);

  return {
    sign,
    reset() {
      if (act.state === 'busy' || act.state === 'closed') return;
      signed?.remove(); signed = null; input.value = '';
      if (!list.children.length) list.append(el('li', { class: 'note' }, L.first));
      act.set('idle');
    },
    get state() { return act.state; },
    destroy() { unfit(); section.remove(); },
  };
}

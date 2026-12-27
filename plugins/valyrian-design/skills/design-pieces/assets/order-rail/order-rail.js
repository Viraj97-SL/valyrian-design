/**
 * Order rail: the empty state of an orders screen. The rail is clear; one press sends a test order, which
 * prints down in steps, so a new user sees what an order looks like before a real one arrives.
 *
 *   const r = mount(element, { items: [{ qty: 1, name: 'Leek tart', price: 7.5 }], currency: 'GBP',
 *     onTest: async () => api.sendTestOrder(), connect: '/settings/till' });
 *   element.addEventListener('order-rail:print', (e) => e.detail.total);
 *   r.print(); r.clear(); r.state; r.destroy();
 *
 * Without `onTest` the ticket is only a picture of an order, and it is marked as a test either way.
 */
import { asset, calm, dress, el, fill, settings } from './nd.js';
import { total } from './total.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  items: [], currency: 'GBP', locale: 'en-GB', connect: '', onTest: undefined, minHeight: '100svh', table: 'Table 4, 12:30',
  labels: {
    section: 'Orders', headline: 'The rail is clear.', body: 'New orders hang here. Send a test one to see how it arrives, prints and clears.',
    test: 'Send a test order', clear: 'Clear the ticket', connect: 'Connect your till', title: 'Test order (not real)', total: 'Total',
    busy: 'Sending the test order.', done: 'Test order on the rail, total {total}.', cleared: 'Ticket cleared. The rail is clear.',
    error: 'The test order did not go. Try again.',
  },
};
const CSS = `
.or{background-color:#bb8448;color:#22140a;font:400 17px/1.55 'OR Archivo',system-ui,sans-serif;--focus:#0b2f55;display:grid;grid-template-rows:1fr auto}
.or-in{display:grid;grid-template-columns:minmax(0,1fr);align-content:center;gap:22px;width:100%;max-width:1240px;margin:0 auto;padding:36px 16px 24px}
.or h2{font-size:clamp(34px,8.6cqw,64px);line-height:1.04;font-weight:750;font-stretch:112%;margin:6px 0 14px}
.or-act{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;margin-top:22px}
.or button{min-height:52px;padding:10px 24px;border:0;border-radius:8px;background:#22140a;color:#fff;font-weight:600}
.or button[aria-disabled='true']{cursor:progress;opacity:.8}
.or-act a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
.or-status{font-weight:600;margin-top:10px;min-height:1.6em}
.or-rail{position:relative;width:100%;max-width:640px;margin:0 auto;min-height:420px}
.or-rail>img{position:relative;z-index:2;width:100%;height:auto;filter:drop-shadow(0 10px 8px #0004)}
.or-slot{position:relative;margin-top:max(-40px,-5cqw);display:flex;justify-content:center;overflow:hidden;padding:0 10px 30px}
.or-ticket{width:min(100%,340px);border-style:solid;border-width:30px 18px 26px;border-image:url('${url('ticket.webp')}') 34 24 34 24 fill/30px 18px 26px stretch;padding:8px 4px 26px;font:400 15px/1.5 'OR Mono',ui-monospace,monospace;color:#1c1712;filter:drop-shadow(0 14px 10px #0005)}
.or-ticket[data-printing]{animation:or-print 1.3s steps(9,end) both}
.or-ticket li{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px dashed #0005}
.or-ticket li span:last-child{white-space:nowrap}
.or-ticket ul{margin:14px 0 8px}
@keyframes or-print{from{transform:translateY(-100%)}to{transform:translateY(0)}}
.or-shelf{position:relative;height:92px}
.or-shelf .or-plates{position:absolute;right:max(4px,6cqw);bottom:8px;width:min(46cqw,300px);height:auto}
.or-shelf .or-board{position:absolute;left:0;right:0;bottom:0;width:100%;height:30px;object-fit:cover}
@container (min-width:860px){
  .or-in{grid-template-columns:minmax(0,5fr) minmax(0,6fr);column-gap:56px;align-items:center;padding:56px 48px 16px}
  .or-rail{min-height:560px}
  .or-ticket{width:min(100%,420px);font-size:18px}
  .or-shelf{height:120px}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('order-rail', CSS, [['OR Archivo', 'archivo.woff2'], ['OR Mono', 'geistmono.woff2']], import.meta.url);
  const money = new Intl.NumberFormat(o.locale, { style: 'currency', currency: o.currency });
  const sum = total(o.items);

  const test = el('button', { type: 'button' }, o.labels.test);
  const status = el('p', { class: 'or-status', role: 'status' });
  const ticket = el('div', { class: 'or-ticket', hidden: true },
    el('p', {}, el('b', {}, o.labels.title)), el('p', {}, o.table),
    el('ul', {}, o.items.map((i) => el('li', {}, el('span', {}, `${i.qty} x ${i.name}`), el('span', {}, money.format(i.qty * i.price))))),
    el('p', {}, el('b', {}, `${o.labels.total} ${money.format(sum)}`)));
  const section = el('section', { class: 'nd or' },
    el('div', { class: 'or-in' },
      el('div', {}, el('p', {}, o.labels.section), el('h2', {}, o.labels.headline), el('p', {}, o.labels.body),
        el('div', { class: 'or-act' }, test, o.connect && el('a', { href: o.connect }, o.labels.connect)), status),
      el('div', { class: 'or-rail' }, el('img', { src: url('rail.webp'), alt: '', width: 1400, height: 190 }), el('div', { class: 'or-slot' }, ticket))),
    el('div', { class: 'or-shelf', 'aria-hidden': 'true' },
      el('img', { class: 'or-plates', src: url('plates.webp'), alt: '', width: 760, height: 420 }),
      el('img', { class: 'or-board', src: url('shelf.webp'), alt: '' })));
  section.style.backgroundImage = `url('${url('plaster.webp')}')`;
  section.style.minHeight = o.minHeight;
  element.append(section);

  let state = 'idle', alive = true;
  const show = () => {
    ticket.hidden = false;
    if (!calm()) ticket.setAttribute('data-printing', '');
    state = 'printed';
    test.textContent = o.labels.clear;
    status.textContent = fill(o.labels.done, { total: money.format(sum) });
    element.dispatchEvent(new CustomEvent('order-rail:print', { bubbles: true, detail: { total: sum } }));
  };
  const clear = () => {
    ticket.hidden = true; ticket.removeAttribute('data-printing');
    state = 'idle'; test.textContent = o.labels.test; status.textContent = o.labels.cleared;
  };
  const print = async () => {
    if (state !== 'idle' && state !== 'error') return;
    if (o.onTest) {
      state = 'busy'; test.setAttribute('aria-disabled', 'true'); status.textContent = o.labels.busy;
      try { await o.onTest(); } catch {
        if (alive) { state = 'error'; test.removeAttribute('aria-disabled'); status.textContent = o.labels.error; }
        return;
      }
      if (!alive) return;
      test.removeAttribute('aria-disabled');
    }
    show();
  };
  test.addEventListener('click', () => (state === 'printed' ? clear() : print()));
  return { get state() { return state; }, print, clear, destroy() { alive = false; section.remove(); } };
}

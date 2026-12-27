/**
 * Key cabinet: the last section of a page that lets rooms, studios or tables. One hook for each, a brass key on
 * every free one. Take a key and it travels down to the button; booking runs your callback.
 *
 *   const k = mount(element, { rooms: [{ number: '1', name: 'Garden room', price: '£95 a night', free: true }],
 *     onBook: async room => { await book(room.number); } });
 *   element.addEventListener('key-cabinet:take', e => e.detail.room);
 *   k.take('1'); k.book(); k.update({ rooms }); k.taken; k.state; k.destroy();
 *
 * How it works, the parts that matter:
 *  1. The frame, door leaves, hooks and keys are path-traced under one hard window from the left. The frame is a
 *     nine-slice, so one hook or twenty-four fit the same joinery.
 *  2. Every hook is a real radio button: arrows move between free rooms, the label says which and what it costs.
 *  3. A taken key is animated from its hook to its new place beside the button, so it is plainly the same key.
 */
import { asset, calm, dress, el, fitWords, machine, settings } from './cta-kit.js';

const url = f => asset(f, import.meta.url);
const DEFAULTS = {
  headline: '{count} rooms left', headlineOne: 'One room left', headlineNone: 'No rooms left',
  reason: 'Every key on its hook is a free room. Take one down to see what it is and what it costs.',
  full: 'Every room is taken. Write to us and we will say when one comes free.',
  doubt: 'Booking takes no card, and you can cancel free of charge.',
  rooms: [], onBook: undefined, closed: '',
  labels: {
    group: 'Rooms', room: 'Room {number}', gone: 'taken', pick: 'Take a key to choose a room.', book: 'Book room {number}', first: 'Take a key',
    busy: 'Booking room {number}.', done: 'Room {number} is yours.', error: 'That did not go through. The key is still here: try again.',
    unconnected: 'Booking is not connected yet, so nothing was booked.',
  },
};

const CSS = `
.kc{color:#2a1f14;background-color:#cbbca4;--focus:#14532d}
.kc-in{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;max-width:1280px;margin:0 auto;padding:48px 16px 64px;justify-items:center}
.kc-copy{width:100%;max-width:500px}
.kc h2{font:400 clamp(36px,6.6cqw,60px)/1.08 'KC Young',Georgia,serif;margin-bottom:18px;text-wrap:balance}
.kc-pick{display:flex;gap:16px;align-items:center;min-height:128px;margin:22px 0 10px}
.kc-tray{flex:0 0 66px;height:119px;position:relative}
.kc-tray:empty{display:none}
.kc-tray img{width:100%;height:100%}
.kc-tray b,.kc-fob{position:absolute;left:66.7%;top:63%;translate:-50% -50%;font:400 var(--fob,20px)/1 'KC Young',Georgia,serif;color:#24170a;white-space:nowrap}
.kc-about b{display:block;font-weight:700}
.kc .cta-plate{color:#201305;border-image:url('${url('button.webp')}') 30 42 fill/18px 26px stretch;border-width:18px 26px;text-shadow:0 1px 0 #f7e2ad;filter:brightness(1.22)}
.kc .cta-plate:hover{filter:brightness(1.3)}
.kc .cta-plate[aria-disabled=true]{filter:brightness(1.18) saturate(.8)}
.kc .cta-status{font-weight:700;margin:10px 0 0}
.kc-copy .cta-small{margin-top:14px}
.kc-case{display:flex;align-items:stretch;justify-content:center;width:100%;min-width:0;max-width:720px}
.kc-leaf{flex:0 0 clamp(36px,6cqw,64px);min-height:300px;max-height:560px;align-self:center;height:92%;object-fit:fill;display:none!important}
.kc-leaf+.kc-box~.kc-leaf{transform:scaleX(-1)}
.kc-box{flex:1 1 auto;min-width:0;max-width:calc(var(--cols) * 138px + 72px);border-style:solid;border-width:36px 30px 34px;border-image:url('${url('frame.webp')}') 76 70 72 70/36px 30px 34px stretch;background:url('${url('felt.webp')}') 0 0/240px;background-clip:padding-box;box-shadow:inset 0 0 0 0 transparent;filter:drop-shadow(10px 14px 14px rgb(40 24 8/.35))}
.kc .kc-hooks{box-shadow:inset 12px 8px 16px -6px rgb(0 0 0/.55);display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:10px 4px;margin:0;padding:12px 6px 16px;border:0;min-width:0}
.kc-hook{position:relative;aspect-ratio:150/292;container-type:inline-size;min-width:0}
.kc-hook input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer;z-index:2}
.kc-hook input:disabled{cursor:default}
.kc-hook>img.nail{position:absolute;left:32%;top:6%;width:32%;translate:-50% -29%}
.kc-key{position:absolute;left:0;top:0;width:100%;transform-origin:32% 6%;transition:transform .25s}
.kc-key img{width:100%;aspect-ratio:150/270}
.kc-key .kc-fob{--fob:clamp(14px,17cqw,24px)}
.kc-hook:hover input:enabled~.kc-key{transform:rotate(-3deg)}
.kc-hook input:focus-visible{opacity:1;appearance:none;outline:3px solid #ffd873;outline-offset:-2px;border-radius:8px;background:none}
.kc-hook[data-out] .kc-key{visibility:hidden}
.kc-hook .kc-gone{position:absolute;left:0;right:0;bottom:14%;text-align:center;font-size:14px;color:#e8e2d4;overflow-wrap:anywhere}
.kc-fly{position:fixed!important;z-index:99999;pointer-events:none;transform-origin:0 0}
@container (min-width:640px){.kc-leaf{display:block!important}}
@container (min-width:960px){
  .kc-in{grid-template-columns:minmax(0,5fr) minmax(0,7fr);grid-template-areas:'head case' 'act case';grid-template-rows:1fr 1fr;column-gap:4cqw;row-gap:0;padding:80px 4cqw 90px}
  .kc-copy.head{grid-area:head;align-self:end}
  .kc-copy.act{grid-area:act;align-self:start}
  .kc-case{grid-area:case;align-self:center}
}`;

export function mount(element, options = {}) {
  let o = settings(DEFAULTS, options);
  dress('key-cabinet', CSS, [['KC Young', url('youngserif.woff2'), '400'], ['DM Sans', url('dmsans.woff2')]]);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
  const name = `kc-${Math.random().toString(36).slice(2, 8)}`;

  const title = el('h2'), reason = el('p'), tray = el('div', { class: 'kc-tray', 'aria-hidden': 'true' }), about = el('p', { class: 'kc-about', 'aria-live': 'polite' });
  const button = el('button', { class: 'cta-plate', type: 'button' }), status = el('p');
  const hooks = el('fieldset', { class: 'kc-hooks' });
  const box = el('div', { class: 'kc-box' }, hooks);
  const leaf = () => el('img', { class: 'kc-leaf', src: url('leaf.webp'), alt: '' });
  const section = el('section', { class: 'cta kc' });
  section.style.backgroundImage = `url('${url('wall.webp')}')`;
  section.append(el('div', { class: 'kc-in' },
    el('div', { class: 'kc-copy head' }, title, reason),
    el('div', { class: 'kc-case' }, leaf(), box, leaf()),
    el('div', { class: 'kc-copy act' }, el('div', { class: 'kc-pick' }, tray, about), button, status, el('p', { class: 'cta-small' }, o.doubt))));
  element.append(section);
  const unfit = fitWords(title);

  const act = machine('key-cabinet', section, status, () => paint());
  let chosen = null, rooms = [], cells = new Map(), flights = [];
  const booked = new Set();
  const free = () => rooms.filter(r => r.free !== false && !booked.has(String(r.number)));
  const kind = i => (i * 3 + 1) % 4;
  const keyPicture = (i, number) => [el('img', { src: url(`key-${kind(i)}.webp`), alt: '' }), el('b', { class: 'kc-fob' }, number)];

  function columns() {
    const n = rooms.length || 1, width = section.clientWidth || 1000;
    const most = width < 420 ? 3 : width < 960 ? (n > 12 ? 5 : 4) : n > 12 ? 6 : 4;
    const cols = Math.min(n, most);
    box.style.setProperty('--cols', Math.max(cols, 2));
  }
  function build() {
    cells = new Map();
    hooks.replaceChildren(el('legend', { class: 'cta-sr' }, o.labels.group), ...rooms.map((room, i) => {
      const number = String(room.number), isFree = free().includes(room);
      const words = [fill(o.labels.room, { number }), room.name, isFree ? room.price : o.labels.gone].filter(Boolean).join(', ');
      const input = el('input', { type: 'radio', name, value: number, 'aria-label': words, disabled: !isFree || !!o.closed, onchange: () => take(number) });
      const cell = el('div', { class: 'kc-hook' }, input, el('img', { class: 'nail', src: url('hook.webp'), alt: '' }),
        isFree ? el('div', { class: 'kc-key', 'aria-hidden': 'true' }, keyPicture(i, number)) : el('span', { class: 'kc-gone', 'aria-hidden': 'true' }, o.labels.gone));
      cells.set(number, { cell, input, room, i });
      return cell;
    }));
    columns();
  }
  function paint() {
    const n = free().length, L = o.labels;
    title.textContent = n === 0 ? o.headlineNone : n === 1 ? o.headlineOne : fill(o.headline, { count: n });
    unfit.all();
    reason.textContent = n === 0 ? o.full : o.reason;
    const room = chosen !== null ? cells.get(chosen)?.room : null;
    about.replaceChildren(...(room ? [el('b', {}, [fill(L.room, { number: chosen }), room.name].filter(Boolean).join(', ')), [room.detail, room.price].filter(Boolean).join(' ')] : [n && !o.closed ? L.pick : '']));
    button.hidden = !!o.closed || (n === 0 && act.state !== 'done') || act.state === 'done';
    tray.parentElement.hidden = n === 0 && chosen === null;
    button.textContent = act.state === 'busy' ? fill(L.busy, { number: chosen }) : chosen === null ? L.first : fill(L.book, { number: chosen });
    button.setAttribute('aria-disabled', String(chosen === null || act.state === 'busy'));
    for (const [number, c] of cells) {
      c.cell.toggleAttribute('data-out', number === chosen);
      c.input.checked = number === chosen;
    }
  }
  function settle() { for (const f of flights) f.cancel(); flights = []; section.querySelectorAll('.kc-fly').forEach(n => n.remove()); }
  /* one key moving from `from` to `to` (two rectangles), over everything */
  function fly(i, number, from, to, done) {
    if (calm() || !from.width || !to.width) return done();
    const ghost = el('div', { class: 'kc-key kc-fly', 'aria-hidden': 'true' }, keyPicture(i, number));
    Object.assign(ghost.style, { left: '0px', top: '0px', width: `${from.width}px`, transition: 'none' });
    ghost.querySelector('.kc-fob').style.fontSize = `${from.width * .17}px`;
    section.append(ghost);
    const s = to.width / from.width, mid = { x: (from.left + to.left) / 2, y: Math.min(from.top, to.top) - 60 };
    const a = ghost.animate([
      { transform: `translate(${from.left}px,${from.top}px) rotate(0deg) scale(1)` },
      { transform: `translate(${mid.x}px,${mid.y}px) rotate(-14deg) scale(${(1 + s) / 2 * 1.15})`, offset: .45 },
      { transform: `translate(${to.left}px,${to.top}px) rotate(0deg) scale(${s})` },
    ], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    flights.push(a);
    a.onfinish = () => { ghost.remove(); done(); };
  }
  function take(number) {
    number = String(number);
    const c = cells.get(number);
    if (!c || c.input.disabled || act.state === 'busy' || act.state === 'done' || act.state === 'closed' || number === chosen) { paint(); return; }
    settle();
    const from = c.cell.getBoundingClientRect();
    chosen = number;
    act.set('idle');
    tray.replaceChildren(el('img', { src: url(`key-${kind(c.i)}.webp`), alt: '', style: 'visibility:hidden' }));
    const land = () => tray.replaceChildren(el('img', { src: url(`key-${kind(c.i)}.webp`), alt: '' }), el('b', {}, number));
    fly(c.i, number, from, tray.getBoundingClientRect(), land);
    act.emit('take', { room: c.room });
  }
  async function book() {
    if (chosen === null || act.state === 'busy' || act.state === 'done') return;
    const number = chosen, room = cells.get(number).room;
    const running = act.run(o.onBook, room, { ...o.labels, busy: fill(o.labels.busy, { number }) });
    paint();
    const result = await running;
    if (!result.ok) return paint();
    booked.add(number);
    build();
    act.set('done', fill(o.labels.done, { number }));
    status.tabIndex = -1; status.focus();
  }
  button.addEventListener('click', book);

  function load() {
    rooms = o.rooms || [];
    if (chosen !== null && !free().some(r => String(r.number) === chosen)) { chosen = null; tray.replaceChildren(); }
    build(); paint();
  }
  load();
  if (o.closed) act.set('closed', o.closed);
  const sized = new ResizeObserver(columns);
  sized.observe(section);

  return {
    take, book,
    update(next) { o = settings(o, next); settle(); load(); },
    get taken() { return chosen; },
    get state() { return act.state; },
    destroy() { settle(); unfit(); sized.disconnect(); section.remove(); },
  };
}

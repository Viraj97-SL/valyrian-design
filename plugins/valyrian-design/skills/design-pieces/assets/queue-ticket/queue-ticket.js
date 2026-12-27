/**
 * Queue ticket: the last section of a page with a waiting list. Pull, the paper feeds out of an enamel dispenser,
 * and the number printed on it is the one your server returned. Then it tears off and is yours to keep.
 *
 *   const q = mount(element, { onTake: async () => ({ number: await joinList(), note: 'Three ahead of you' }) });
 *   element.addEventListener('queue-ticket:taken', e => e.detail.number);
 *   q.take(); q.tear(); q.reset(); q.number; q.state; q.destroy();
 *
 * How it works, the parts that matter:
 *  1. The tiles, the dispenser, the notice and the button are path-traced; every word and number is live HTML.
 *  2. While your callback runs, blank paper creeps out. The number is printed only when it resolves: there is no
 *     number anywhere in this file.
 *  3. The tear is a ragged line made once per ticket, shared by both halves, with loose fibres along it.
 */
import { asset, calm, dress, el, fitWords, loop, machine, settings } from './cta-kit.js';

const url = f => asset(f, import.meta.url);
const DEFAULTS = {
  headline: 'Take a number', reason: 'When a place comes free we write to the lowest number first.',
  doubt: 'Joining the list costs nothing, and you can give up your number at any time.',
  onTake: undefined, closed: '',
  labels: {
    pull: 'Pull a ticket', tear: 'Tear it off', busy: 'Fetching your number.', done: 'You are number {number}. It is on your ticket.',
    error: 'No number came back, so you are not on the list yet. Try again.', unconnected: 'The list is not connected yet, so no number was taken.',
    yours: 'your number', keep: 'keep this', face: 'take one', shut: 'closed',
  },
};

const CSS = `
.qt{color:#201c17;background-color:#d9d5ca;--focus:#1d4ed8;background-position:right top}
.qt-in{display:grid;grid-template-columns:minmax(0,1fr);gap:32px;max-width:1240px;margin:0 auto;padding:40px 12px 56px;justify-items:center}
.qt-board{width:100%;max-width:580px;border-style:solid;border-width:30px;border-image:url('${url('board.webp')}') 70 fill/44px/14px stretch;padding:8px 2px}
.qt-board h2{font:700 clamp(40px,8cqw,72px)/1.04 'QT Antonio',Impact,sans-serif;text-transform:uppercase;margin-bottom:18px;text-wrap:balance}
.qt-act{margin:24px 0 14px;display:grid;gap:12px;justify-items:start}
.qt .cta-enamel{color:#fff;border-image:url('${url('button.webp')}') 40 44 fill/28px 30px stretch;border-width:22px 30px;min-height:68px;padding:0 8px}
.qt .cta-status{font-weight:700}
.qt-machine{position:relative;width:min(100%,430px);aspect-ratio:520/930;container-type:inline-size}
.qt-machine>img{position:absolute;left:0;top:0;width:100%}
.qt-face{position:absolute;left:28%;width:44%;top:36.8cqw;height:38cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.1}
.qt-face b{font:700 17cqw/1.1 'QT Antonio',Impact,sans-serif;max-width:100%;overflow:hidden}
.qt-face span{font-weight:600;font-size:max(14px,3.8cqw);text-transform:uppercase;letter-spacing:.08em;color:#4a4136}
.qt-mouth{position:absolute;left:24%;width:52%;top:55.4%;bottom:-2%;overflow:hidden;padding:0 0 30px}
.qt-ticket{position:absolute;left:21.3%;width:57.4%;top:0;height:70cqw;background:url('${url('paper.webp')}') 0 0/100% 100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:1cqw;padding:0 4px 8cqw;text-align:center;color:#2a1a0c;transform:translateY(-101%);transform-origin:20% 0;filter:drop-shadow(5px 6px 5px rgb(40 24 8/.3));touch-action:none}
.qt-ticket b{font:700 17cqw/1.05 'QT Antonio',Impact,sans-serif;max-width:100%;overflow-wrap:anywhere}
.qt-ticket span{font-weight:700;font-size:max(14px,3.4cqw);line-height:1.25;max-width:100%;overflow-wrap:anywhere;hyphens:auto}
.qt-ticket.torn{cursor:default}
.qt-ticket.ready{cursor:grab}
.qt-fibres{position:absolute;left:21.3%;width:57.4%;top:0;height:10px;overflow:visible;pointer-events:none;opacity:0}
@container (min-width:880px){
  .qt-in{grid-template-columns:minmax(0,1fr) minmax(0,430px);align-items:center;gap:5cqw;padding:40px 6cqw}
  .qt-machine{margin-bottom:-24px}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('queue-ticket', CSS, [['QT Antonio', url('antonio.woff2')], ['DM Sans', url('dmsans.woff2')]]);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

  const faceWord = el('span'), faceNumber = el('b');
  const number = el('b'), over = el('span'), under = el('span');
  const ticket = el('div', { class: 'qt-ticket', 'aria-hidden': 'true' }, over, number, under);
  const fibres = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fibres.setAttribute('class', 'qt-fibres'); fibres.setAttribute('viewBox', '0 0 100 6'); fibres.setAttribute('preserveAspectRatio', 'none'); fibres.setAttribute('aria-hidden', 'true');
  const pull = el('button', { class: 'cta-enamel', type: 'button' }), status = el('p');
  const section = el('section', { class: 'cta qt' });
  section.style.backgroundImage = `url('${url('tiles.webp')}')`;
  section.append(el('div', { class: 'qt-in' },
    el('div', { class: 'qt-board' }, el('h2', {}, o.headline), el('p', {}, o.reason), el('div', { class: 'qt-act' }, pull, status), el('p', { class: 'cta-small' }, o.doubt)),
    el('div', { class: 'qt-machine' }, el('img', { src: url('dispenser.webp'), alt: '' }),
      el('div', { class: 'qt-face', 'aria-hidden': 'true' }, faceWord, faceNumber), el('div', { class: 'qt-mouth' }, ticket, fibres))));
  element.append(section);
  const unfit = fitWords(section.querySelector('h2'));

  const act = machine('queue-ticket', section, status, () => paint());
  let got = null, torn = false, fed = 0, goal = 0, speed = 0, fallen = 0, drag = null;

  function paint() {
    const L = o.labels;
    pull.hidden = act.state === 'closed' || torn;
    pull.textContent = got !== null ? L.tear : act.state === 'busy' ? L.busy : L.pull;
    pull.setAttribute('aria-disabled', String(act.state === 'busy'));
    faceWord.textContent = act.state === 'closed' ? L.shut : got !== null ? L.yours : L.face;
    faceNumber.textContent = got !== null ? got : '';
    ticket.classList.toggle('ready', got !== null && !torn);
  }
  /* paper: `fed` is how much is out (0..1). A stepper motor, so it judders a little as it goes. */
  const draw = () => {
    const step = fed < goal - .002 ? Math.sin(fed * 180) * .004 : 0;
    ticket.style.transform = torn
      ? `translateY(${(fallen * 10).toFixed(2)}%) rotate(${(fallen * -5).toFixed(2)}deg)`
      : `translateY(${(-101 + (fed + step) * 101 + (drag ? drag.pull : 0)).toFixed(2)}%)`;
  };
  const motion = loop(section, dt => {
    if (fed !== goal) fed = goal > fed ? Math.min(goal, fed + speed * dt) : Math.max(goal, fed - speed * dt);
    if (torn && fallen < 1) fallen = Math.min(1, fallen + dt * (2.2 + fallen * 3));
    draw();
    return fed !== goal || (torn && fallen < 1);
  });
  function feed(to, rate) {
    goal = to; speed = rate;
    if (calm()) { fed = to; draw(); } else motion.wake();
  }

  /* one ragged edge, and the fibres left standing along it */
  function ragged() {
    const points = Array.from({ length: 27 }, (_, i) => [i / 26 * 100, 2 + Math.random() * 5]);
    ticket.style.clipPath = `polygon(${points.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}px`).join(',')},100% 100%,0 100%)`;
    let d = '';
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 100, y = Math.random() * 3;
      d += `M${x.toFixed(2)} 0l${((Math.random() - .5) * 1.4).toFixed(2)} ${(y + 1).toFixed(2)}`;
    }
    const stub = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    stub.setAttribute('d', `M0 0H100L${[...points].reverse().map(([x, y]) => `${x} ${(y * .6).toFixed(2)}`).join('L')}Z`);
    stub.setAttribute('fill', '#e9cf9f');
    const hairs = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    hairs.setAttribute('d', d); hairs.setAttribute('stroke', '#f6e6c4'); hairs.setAttribute('stroke-width', '1'); hairs.setAttribute('vector-effect', 'non-scaling-stroke'); hairs.setAttribute('fill', 'none');
    fibres.replaceChildren(stub, hairs);
  }
  function tear() {
    if (got === null || torn) return;
    torn = true; drag = null; fallen = calm() ? 1 : 0;
    ragged(); fibres.style.opacity = '1'; ticket.classList.add('torn');
    paint(); draw(); motion.wake();
    status.tabIndex = -1; status.focus({ preventScroll: true });
    act.emit('torn', { number: got });
  }
  async function take() {
    if (act.state === 'busy' || act.state === 'closed' || got !== null) return;
    const running = act.run(o.onTake, undefined, o.labels);
    if (act.state === 'busy') { number.textContent = ''; over.textContent = ''; under.textContent = ''; feed(.32, .22); }
    const result = await running;
    if (!result.ok) { if (!result.skipped) feed(0, 1.6); return; }
    const reply = result.value;
    const n = reply && typeof reply === 'object' ? reply.number : reply;
    if (!(typeof n === 'number' && Number.isFinite(n)) && !(typeof n === 'string' && n.trim())) { feed(0, 1.6); act.set('error', o.labels.error); return; }
    got = String(n);
    over.textContent = o.labels.yours;
    number.textContent = got;
    number.style.fontSize = got.length > 4 ? `${Math.max(5, 68 / got.length)}cqw` : '';
    faceNumber.style.fontSize = number.style.fontSize;
    under.textContent = reply.note || o.labels.keep;
    feed(1, .75);
    act.set('done', fill(o.labels.done, { number: got }));
    act.emit('taken', { number: got });
  }
  pull.addEventListener('click', () => (got === null ? take() : tear()));
  ticket.addEventListener('pointerdown', e => {
    if (got === null || torn) return;
    drag = { y: e.clientY, pull: 0 };
    ticket.setPointerCapture(e.pointerId);
  });
  ticket.addEventListener('pointermove', e => {
    if (!drag) return;
    const far = e.clientY - drag.y;
    drag.pull = Math.max(0, Math.min(5, far / 14));                    // the paper holds, then gives
    if (far > 64) tear(); else draw();
  });
  const release = () => { drag = null; draw(); };
  ticket.addEventListener('pointerup', release);
  ticket.addEventListener('pointercancel', release);

  paint();
  if (o.closed) act.set('closed', o.closed);

  return {
    take, tear,
    reset() {
      if (act.state === 'busy') return;
      got = null; torn = false; fed = goal = fallen = 0; ticket.classList.remove('torn'); ticket.style.clipPath = ''; fibres.style.opacity = '0'; number.textContent = over.textContent = under.textContent = '';
      act.set(o.closed ? 'closed' : 'idle', o.closed); draw();
    },
    get number() { return got; },
    get state() { return act.state; },
    destroy() { motion.stop(); unfit(); section.remove(); },
  };
}

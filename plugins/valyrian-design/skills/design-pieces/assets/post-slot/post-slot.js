/**
 * Post slot: the last section of a page that takes quote requests. Fill in the reply card and post it through a
 * brass letter plate. The flap lifts and the card goes in; if the send fails it comes back with every word kept.
 *
 *   const p = mount(element, { choices: ['Sash windows', 'Doors'], onSend: async card => { await send(card); } });
 *   element.addEventListener('post-slot:posted', e => e.detail);       // { jobs, place, email }
 *   p.post(); p.reset(); p.state; p.destroy();
 *
 * How it works, the parts that matter:
 *  1. The door, the panel, the plate and the flap are path-traced under a low evening sun.
 *  2. The card is an ordinary form (checkboxes, two fields, a submit button) on a photographed paper stock.
 *  3. The card slides up behind a clipping edge at the mouth of the slot, so it goes in rather than fading out.
 *     It only stays in if your callback resolves.
 */
import { asset, calm, dress, el, fitWords, machine, settings } from './cta-kit.js';

const url = f => asset(f, import.meta.url);
const DEFAULTS = {
  headline: 'Post us the job', reason: 'Tick what you need and tell us where you are. A written quote comes back by email.',
  doubt: 'Quotes are free and saying no costs nothing.',
  choices: ['Repairs', 'Something new'], onSend: undefined, closed: '',
  labels: {
    card: 'Reply card', jobs: 'What do you need?', place: 'Town or postcode', email: 'Email', send: 'Post the card', busy: 'Posting your card.',
    done: 'Posted. Your card is with us.', error: 'The card did not get through. It is back, with your words kept: try again.',
    missing: 'Tick a job, and fill in where you are and an email address.', unconnected: 'This card is not connected yet, so nothing was sent.', another: 'Fill in another card',
  },
};

const CSS = `
.ps{color:#fff4e2;background-color:#8e3a20;--focus:#ffd873}
.ps-in{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;max-width:1240px;margin:0 auto;padding:36px 12px 56px;justify-items:center}
.ps-panel{width:100%;max-width:520px;border-style:solid;border-width:30px;border-image:url('${url('panel.webp')}') 70 fill/34px/4px stretch;padding:18px 14px;text-shadow:0 1px 2px rgb(60 16 4/.55)}
.ps-panel h2{font:600 clamp(36px,7.4cqw,62px)/1.06 'PS Besley',Georgia,serif;margin-bottom:18px;text-wrap:balance}
.ps-panel .cta-small{margin-top:24px}
.ps-post{width:min(100%,520px);position:relative;container-type:inline-size;color:#231a12}
.ps-slot{position:relative;aspect-ratio:620/220;z-index:2;pointer-events:none;perspective:600px}
.ps-slot>img{position:absolute;left:0;top:0;width:100%}
.ps-slot>img.flap{left:11.3%;width:77.4%;top:28%;transform-origin:50% 8%;transition:transform .35s cubic-bezier(.3,1.6,.5,1);filter:drop-shadow(0 3px 3px rgb(20 6 0/.45))}
.ps[data-flap='open'] .flap{transform:rotateX(108deg)}
.ps-mouth{margin:-18.5cqw 0 0;padding:4cqw 0 24px;overflow:hidden}
.ps-mouth.in{clip-path:inset(4cqw -20px -40px -20px)}
.ps-card{width:76%;margin:0 auto;padding:15cqw 6cqw 7cqw;background:#e9e2d2 url('${url('card.webp')}') 0 0/100% 100%;box-shadow:6px 10px 18px rgb(40 8 0/.4);display:grid;gap:14px;transition:transform .7s cubic-bezier(.5,0,.3,1),visibility 0s}
.ps-card h3{margin:0;font:600 clamp(22px,6cqw,30px)/1.2 'PS Besley',Georgia,serif;border-bottom:2px solid #231a12;padding-bottom:8px}
.ps-card fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:2px}
.ps-card legend{font-size:15px;font-weight:600;padding:0 0 4px}
.ps .ps-card label.tick{display:flex;gap:12px;align-items:center;min-height:36px;cursor:pointer;font-size:17px}
.ps-card input[type=checkbox]{appearance:none;flex:0 0 24px;width:24px;height:24px;margin:0;border:2px solid #231a12;border-radius:2px;background:#fffaf0;display:grid;place-content:center;cursor:pointer}
.ps-card input[type=checkbox]:checked::after{content:'';width:8px;height:17px;border:solid #1d2a52;border-width:0 3px 3px 0;rotate:42deg;translate:2px -3px}
.ps-card .field{display:grid;font-size:15px;font-weight:600}
.ps-card input.line{width:100%;min-width:0;min-height:44px;border:0;border-bottom:1.5px solid #5b4c3a;border-radius:0;background:transparent;padding:4px 0 0;font:400 25px 'PS Caveat',cursive;color:#1d2a52}
.ps .ps-stamp{margin-top:6px;min-height:58px;padding:8px 14px;background:none;border:3px solid #7e1f12;border-radius:5px;color:#7e1f12;font:700 19px/1.2 'PS Besley',Georgia,serif;letter-spacing:.06em;text-transform:uppercase;box-shadow:inset 0 0 0 2px #e9e2d2,inset 0 0 0 3px #7e1f12;rotate:-1deg}
.ps .ps-stamp:hover{background:rgb(126 31 18/.09)}
.ps .ps-stamp:active{scale:.97}
.ps-post .cta-status,.ps-again{position:relative;z-index:3;width:76%;margin:0 auto 12px;padding:12px 16px;background:#f6efdd;border-radius:4px;font-weight:700;box-shadow:0 4px 12px rgb(40 8 0/.35)}
.ps .ps-again{display:block;border:0;text-decoration:underline;font-weight:600;min-height:48px}
.ps[data-state='done'] .ps-mouth,.ps[data-state='closed'] .ps-mouth{display:none}
.ps[data-state='done'] .cta-status,.ps[data-state='closed'] .cta-status{margin-top:-4cqw}
@container (min-width:880px){
  .ps-in{grid-template-columns:minmax(0,1fr) minmax(0,520px);align-items:start;gap:5cqw;padding:64px 5cqw 70px}
  .ps-panel{align-self:center;padding:40px 24px}
}`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options), L = o.labels;
  dress('post-slot', CSS, [['PS Besley', url('besley.woff2')], ['PS Caveat', url('caveat.woff2')], ['DM Sans', url('dmsans.woff2')]]);

  const boxes = o.choices.map(choice => el('input', { type: 'checkbox', name: 'jobs', value: choice }));
  const place = el('input', { class: 'line', name: 'place', autocomplete: 'postal-code', maxlength: 120 });
  const email = el('input', { class: 'line', name: 'email', type: 'email', autocomplete: 'email', maxlength: 200 });
  const send = el('button', { class: 'ps-stamp', type: 'submit' }, L.send);
  const status = el('p'), again = el('button', { class: 'ps-again', type: 'button', hidden: true }, L.another);
  const form = el('form', { class: 'ps-card', novalidate: true, 'aria-label': L.card }, el('h3', {}, L.card),
    el('fieldset', {}, el('legend', {}, L.jobs), o.choices.map((choice, i) => el('label', { class: 'tick' }, boxes[i], el('span', {}, choice)))),
    el('label', { class: 'field' }, L.place, place), el('label', { class: 'field' }, L.email, email), send);
  const mouth = el('div', { class: 'ps-mouth' }, form);
  const section = el('section', { class: 'cta ps' });
  section.style.backgroundImage = `url('${url('door.webp')}')`;
  section.append(el('div', { class: 'ps-in' },
    el('div', { class: 'ps-panel' }, el('h2', {}, o.headline), el('p', {}, o.reason), el('p', { class: 'cta-small' }, o.doubt)),
    el('div', { class: 'ps-post' },
      el('div', { class: 'ps-slot', 'aria-hidden': 'true' }, el('img', { src: url('plate.webp'), alt: '' }), el('img', { class: 'flap', src: url('flap.webp'), alt: '' })),
      mouth, status, again)));
  element.append(section);
  const unfit = fitWords(section.querySelector('h2'), send);

  const act = machine('post-slot', section, status, () => {
    send.textContent = act.state === 'busy' ? L.busy : L.send;
    send.setAttribute('aria-disabled', String(act.state === 'busy'));
    again.hidden = act.state !== 'done';
  });
  let timers = [], dead = false;
  const wait = ms => new Promise(done => timers.push(setTimeout(done, calm() ? 0 : ms)));
  const flap = open => { section.dataset.flap = open ? 'open' : 'shut'; };
  const slide = inside => {
    if (inside) mouth.classList.add('in');
    form.style.transform = inside ? 'translateY(-104%)' : '';
  };

  async function post() {
    if (act.state === 'busy' || act.state === 'done' || act.state === 'closed') return;
    const card = { jobs: boxes.filter(b => b.checked).map(b => b.value), place: place.value.trim(), email: email.value.trim() };
    if ((boxes.length && !card.jobs.length) || !card.place || !/^\S+@\S+\.\S+$/.test(card.email)) {
      act.set('error', L.missing);
      (boxes.length && !card.jobs.length ? boxes[0] : !card.place ? place : email).focus();
      return;
    }
    if (typeof o.onSend !== 'function') { act.set('error', L.unconnected); return; }
    const running = act.run(o.onSend, card, L);
    form.inert = true;
    flap(true);
    await wait(220);
    slide(true);
    const [result] = await Promise.all([running, wait(900)]);
    if (dead) return;
    if (result.ok) {
      flap(false);
      act.set('done', L.done);
      again.focus();
      act.emit('posted', card);
    } else {
      const message = status.textContent;
      slide(false);
      await wait(750);
      if (dead) return;
      mouth.classList.remove('in'); form.inert = false; flap(false);
      status.textContent = message;
      send.focus();
    }
  }
  function reset() {
    if (act.state === 'busy' || act.state === 'closed') return;
    form.reset(); form.inert = false; slide(false); mouth.classList.remove('in'); act.set('idle');
  }
  form.addEventListener('submit', e => { e.preventDefault(); post(); });
  again.addEventListener('click', () => { reset(); (boxes[0] || place).focus(); });
  if (o.closed) act.set('closed', o.closed);

  return {
    post, reset,
    get state() { return act.state; },
    destroy() { dead = true; timers.forEach(clearTimeout); unfit(); section.remove(); },
  };
}

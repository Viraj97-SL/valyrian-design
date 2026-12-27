/**
 * Card index: questions as cards in a wooden box. Pick one and it rises; the cards in front tip forward.
 *
 * Progressive: write plain <details> and they work with no JavaScript. mount() turns them into the box.
 *
 *   <div id="faq">
 *     <details id="returns" data-tab="Orders"><summary>Can I return it?</summary><p>Yes…</p></details>
 *   </div>
 *   mount(document.querySelector('#faq'));
 *   // or: mount(element, { items: [{ id, question, answer, tab }] })
 *
 * api: { open(id), close(), search(text), current, destroy() }. Events: card-index:open { id }.
 * Deep links: page.html#returns opens that card.
 */
import { matches, slug } from './search.js';

const file = (f) => new URL(f, import.meta.url).href;
/* The box photograph: positions as fractions of the picture. Written by the bake script. */
const GEO = {"ratio":1.6,"left":0.11623,"right":0.88377,"frontTop":0.56133,"backTop":0.13656,"label":[0.31808,0.65486,0.67868,0.74748]};

const DEFAULTS = { items: null, label: 'Questions', searchLabel: 'Search the questions', open: null, hash: true };
const WORDS = {
  count: '{n} of {total} cards', none: 'No card matches that. Try another word.', pick: 'Pick a card from the box.',
  back: 'Put it back',
};

const NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .12 0 0 0 .16 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E\")";

const CSS = `
@font-face{font-family:'ci-slab';src:url("${file('besley.woff2')}") format('woff2');font-weight:400 900;font-display:swap}
@font-face{font-family:'ci-serif';src:url("${file('ebgaramond.woff2')}") format('woff2');font-weight:400 800;font-display:swap}
.cindex{overflow:clip;isolation:isolate;background:linear-gradient(#af775d 0 55%,#c3b6a4 55%);color:#201a14;font-family:'ci-serif',Georgia,serif;text-align:left}
.cindex *{box-sizing:border-box}
.cindex-col{max-width:46rem;margin:0 auto;padding-top:1rem}
.cindex-find{display:flex;flex-wrap:wrap;gap:.3rem .8rem;align-items:center;justify-content:center;padding:0 1rem 1rem}
.cindex-find label{font:700 .95rem 'ci-slab',serif;color:#1c1008}
.cindex-find input{font:1.05rem 'ci-serif',serif;color:#201a14;background:#f6efdf;border:1px solid #6b5138;border-radius:.3rem;padding:.55rem .7rem;width:min(20rem,100%);min-height:2.75rem}
.cindex-find output{flex-basis:100%;text-align:center;font-size:1.05rem;font-weight:600;color:#1c1008;min-height:1.3em}
.cindex-stage{position:relative;padding:0 .75rem}
.cindex-up{min-height:13rem;transition:height .35s cubic-bezier(.3,.7,.3,1);display:flex;align-items:flex-end;justify-content:center}
.cindex-up p{margin:0 0 2rem;font-style:italic;font-size:1.15rem;text-align:center}
.cindex-box{display:grid;container-type:inline-size}
.cindex-box>*{grid-area:1/1}
.cindex-box img{display:block;width:100%;height:auto;align-self:end;user-select:none;pointer-events:none}
.cindex-front{position:relative;z-index:2}
/* the table and wall: the same camera as the box, more than twice as wide */
.cindex-table{position:relative;align-self:end;width:100%;pointer-events:none}
.cindex-table::before{content:'';position:absolute;z-index:-1;left:-100vw;right:-100vw;top:-100vh;bottom:0;background:linear-gradient(#af775d 0 calc(100% - 9rem),#c3b6a4 calc(100% - 9rem))}
.cindex-box .cindex-table img{position:absolute;bottom:0;left:-62.5%;width:225%;max-width:none;height:175%;-webkit-mask-image:linear-gradient(90deg,#0000,#000 5% 95%,#0000),linear-gradient(#0000,#000 6% 96%,#0000);mask-image:linear-gradient(90deg,#0000,#000 5% 95%,#0000),linear-gradient(#0000,#000 6% 96%,#0000);-webkit-mask-composite:source-in;mask-composite:intersect}
.cindex-well{align-self:start;justify-self:start;display:flex;flex-direction:column;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;overscroll-behavior:contain;z-index:1}
.cindex-well::before{content:'';margin-top:auto}
.cindex-well details{margin:0;flex:none}
.cindex summary{list-style:none;cursor:pointer;hyphens:manual}
.cindex summary::-webkit-details-marker{display:none}
.cindex-paper{background-color:#f4ecd9;background-image:${NOISE}}
.cindex-well details:not([open]){transform-origin:50% 100%;margin-top:-2px;rotate:var(--lean,0deg)}
.cindex-well details:not([open])>summary{position:relative;display:flex;align-items:center;min-height:2.6rem;padding:.35rem .8rem .55rem;font:600 .95rem/1.25 'ci-slab',serif;border-radius:.3rem .3rem 0 0;background-image:linear-gradient(104deg,rgb(255 248 225/.55) 0 30%,rgb(255 248 225/0) 46%,rgb(110 62 22/.13) 72%,rgb(110 62 22/.04)),${NOISE},${NOISE};background-size:100% 100%,120px,47px;border-top:1px solid #fffdf4;border-right:2px solid #b7a27c;border-left:1px solid #fbf3df;box-shadow:0 -1px 0 #cdbb95,0 -.45rem .7rem -.1rem rgb(52 22 0/.34),0 -.1rem .15rem rgb(52 22 0/.28),0 1.7rem 0 #e4d6b5;overflow-wrap:anywhere}
.cindex-well details:not([open]):nth-of-type(even)>summary{background-color:#efe4ca}
.cindex-well details[data-first]:not([open]){margin-top:1.45rem}
.cindex-well details[data-first]:not([open])>summary::before{content:attr(data-tab);position:absolute;bottom:100%;left:var(--tab);max-width:11rem;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:.2rem .9rem 0;font-size:.85rem;background:linear-gradient(105deg,rgb(255 245 205/.5),rgb(120 70 10/.16)),${NOISE},${NOISE} #d9bb80;background-size:100% 100%,120px,53px,auto;border-top:1px solid #f6e3b4;border-right:2px solid #a8894f;border-radius:.45rem .45rem 0 0;box-shadow:0 -.25rem .45rem -.1rem rgb(52 22 0/.35)}
.cindex-well details:not([open])>summary:hover{translate:0 -.3rem;background-color:#fbf5e6}
.cindex details[open]{position:absolute;z-index:4;left:0;right:0;top:0;margin:0 auto;width:min(36rem,calc(100% - 1.5rem));border-radius:.35rem;filter:drop-shadow(0 .1rem .15rem rgb(50 18 0/.3));rotate:-.5deg;transform-origin:50% 100%}
/* the foot of the chosen card curls a little: its corners lift off their shadow */
.cindex details[open]::before,.cindex details[open]::after{content:'';position:absolute;z-index:-1;bottom:.55rem;width:45%;height:1.6rem;box-shadow:0 .8rem .7rem rgb(50 18 0/.45)}
.cindex details[open]::before{left:.5rem;rotate:-3.2deg}.cindex details[open]::after{right:.5rem;rotate:3.2deg}
.cindex details[open]>summary{border-radius:.35rem .35rem 0 0;border-top:1px solid #fffdf4;background-image:linear-gradient(104deg,rgb(255 248 225/.55) 0 30%,rgb(255 248 225/0) 46%,rgb(110 62 22/.13) 72%,rgb(110 62 22/.04)),${NOISE};padding:1rem 3.4rem .55rem 1.2rem;font:700 1.25rem/1.3 'ci-slab',serif;border-bottom:2px solid #a23a2c;overflow-wrap:anywhere;cursor:default;min-height:3.4rem}
.cindex details[open]>summary::before{content:attr(data-tab);display:block;font:400 .9rem 'ci-serif',serif;font-style:italic;color:#5c4a38}
.cindex-answer{hyphens:auto;hyphenate-limit-chars:14 6 6;padding:0 1.2rem 1.1rem;font-size:1.18rem;line-height:1.7rem;background-image:repeating-linear-gradient(transparent 0 calc(1.7rem - 1px),rgb(70 105 150/.3) 0 1.7rem);border-radius:0 0 50% 50%/0 0 .7rem .7rem;box-shadow:inset 0 -.9rem .8rem -.7rem rgb(255 253 240/.95),inset 0 -1.7rem 1rem -1rem rgb(130 85 30/.22);border-bottom:2px solid #c3ae85;overflow-wrap:anywhere}
.cindex-answer>*{margin:0 0 1.7rem}.cindex-answer>:last-child{margin-bottom:0}
.cindex-answer a{color:#1d2c6b}
.cindex-back{position:absolute;right:.4rem;top:.4rem;width:2.75rem;height:2.75rem;border:0;background:none;color:#3c2a1a;font:1.6rem/1 'ci-serif',serif;cursor:pointer;border-radius:50%}
.cindex-label{position:relative;z-index:3;align-self:start;justify-self:start;display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;font:700 clamp(.7rem,3.6cqw,1.6rem) 'ci-slab',serif;letter-spacing:.14em;text-transform:uppercase;color:#2b1d14;pointer-events:none}
.cindex summary:focus-visible,.cindex-back:focus-visible,.cindex-find input:focus-visible,.cindex-answer a:focus-visible{outline:3px solid #14264f;outline-offset:-3px}
.cindex [hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){.cindex *{transition:none!important}}
@media (forced-colors:active){.cindex summary,.cindex details[open]{border:1px solid CanvasText}}
`;

const el = (tag, cls, props) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);
const pc = (v) => `${(v * 100).toFixed(3)}cqw`;

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options }, t = { ...WORDS, ...options.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  const on = (target, n, f, x) => target.addEventListener(n, f, { signal: ac.signal, ...x });
  if (!document.getElementById('cindex-css')) document.head.append(el('style', '', { id: 'cindex-css', textContent: CSS }));

  const original = [...element.childNodes], taken = new Set();
  const cards = o.items ? o.items.map((it) => {
    const d = el('details', '', { id: it.id ? slug(it.id, taken) : slug(it.question, taken) });
    if (it.tab) d.dataset.tab = it.tab;
    d.append(el('summary', '', { textContent: it.question }), ...String(it.answer).split(/\n{2,}/).map((p) => el('p', '', { textContent: p })));
    return d;
  }) : original.filter((n) => n.nodeName === 'DETAILS');

  const root = el('div', 'cindex'), col = el('div', 'cindex-col'), find = el('div', 'cindex-find'), uid = `cindex-${Math.random().toString(36).slice(2, 8)}`;
  const input = el('input', '', { id: uid, type: 'search', autocomplete: 'off' }), count = el('output', '', { htmlFor: uid });
  find.append(el('label', '', { htmlFor: uid, textContent: o.searchLabel }), input, count);
  const stage = el('div', 'cindex-stage'), up = el('div', 'cindex-up'), hint = el('p'), box = el('div', 'cindex-box'), well = el('div', 'cindex-well');
  well.setAttribute('role', 'group'); well.setAttribute('aria-label', o.label);
  up.append(hint);
  const label = el('div', 'cindex-label');
  label.append(el('span', '', { textContent: o.label }));
  label.setAttribute('aria-hidden', 'true');
  const [x0, y0, x1, y1] = GEO.label, H = 1 / GEO.ratio;
  Object.assign(label.style, { marginLeft: pc(x0), width: pc(x1 - x0), height: pc((y1 - y0) * H), marginTop: pc(y0 * H) });
  Object.assign(well.style, { marginLeft: pc(GEO.left), width: pc(GEO.right - GEO.left), });
  const table = el('div', 'cindex-table');
  table.style.aspectRatio = GEO.ratio;
  table.append(el('img', '', { src: file('scene.webp'), alt: '' }));
  box.append(table, well,
    el('img', 'cindex-front', { src: file('front.webp'), alt: '', width: 1200, height: Math.round(1200 * H) }), label);
  stage.append(up, box); col.append(find, stage);
  root.append(col);

  // remember what we add, so destroy() can hand the client's markup back
  const added = [];
  const entries = cards.map((d, i) => {
    const summary = d.querySelector(':scope > summary'), had = { id: d.id, open: d.open, cls: summary.className };
    if (!d.id) d.id = slug(summary.textContent, taken); else taken.add(d.id);
    const answer = el('div', 'cindex-answer cindex-paper');
    answer.append(...[...d.childNodes].filter((n) => n !== summary));
    const back = el('button', 'cindex-back', { type: 'button', textContent: '×' });
    back.setAttribute('aria-label', t.back);
    d.append(answer, back);
    summary.classList.add('cindex-paper');
    const tab = d.dataset.tab || '';
    summary.dataset.tab = tab;
    d.open = false;
    added.push(() => { d.append(...answer.childNodes); answer.remove(); back.remove(); summary.className = had.cls; if (!had.cls) summary.removeAttribute('class'); summary.removeAttribute('aria-current'); summary.removeAttribute('style'); delete summary.dataset.tab; d.open = had.open; d.hidden = false; delete d.dataset.first; d.removeAttribute('style'); if (!had.id) d.removeAttribute('id'); });
    return { d, summary, back, tab, i, text: `${tab} ${summary.textContent} ${answer.textContent}` };
  });
  well.append(...entries.map((e) => e.d));
  element.replaceChildren(root);

  let current = null, dead = false;

  /* a tab stands on the first card of each run of the same subject */
  function tabs() {
    let last = null, n = 0;
    for (const e of entries) {
      if (e.d.hidden || e === current) continue;
      const first = !!e.tab && e.tab !== last;
      e.d.toggleAttribute('data-first', first);
      if (first) e.summary.style.setProperty('--tab', ['4%', '34%', '62%'][n++ % 3]);
      last = e.tab;
    }
  }
  /* the cards may stand proud of the box, as far as they need and no further than 14rem */
  function room() {
    const front = GEO.frontTop * H * box.clientWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // end the stack on a whole card, and set the cards further back a little narrower, as the box is seen
    let need = 0, whole = 0;
    [...well.children].filter((d) => !d.hidden && !d.open).reverse().forEach((d, k) => {
      d.style.marginInline = `${Math.min(k, 8) * .45}%`;
      d.style.setProperty('--lean', `${[.22, -.3, .12, -.14, .34, -.2][k % 6]}deg`);
      need += d.offsetHeight + (d.hasAttribute('data-first') ? 1.45 * rem : -2);
      if (need <= front + 9.5 * rem) whole = need;
    });
    const rise = Math.ceil(Math.max(0, whole - front));
    box.style.paddingTop = `${rise}px`;
    Object.assign(well.style, { marginTop: `${-rise}px`, height: `${front + rise}px` });
    well.scrollTop = well.scrollHeight;
  }
  /* a long word on the box is set smaller until it fits its holder */
  function fit() {
    label.style.fontSize = '';
    const text = label.firstElementChild, room_ = label.clientWidth * .92;
    if (text.offsetWidth > room_) label.style.fontSize = `${parseFloat(getComputedStyle(label).fontSize) * room_ / text.offsetWidth}px`;
  }
  const height = () => { up.style.height = current ? `${current.d.offsetHeight + 24}px` : ''; hint.hidden = !!current; hint.textContent = t.pick; };

  function select(entry, { focus = false, quiet = false, link = true } = {}) {
    if (dead || entry === current) { if (focus) entry?.summary.focus({ preventScroll: true }); return; }
    const move = !quiet && !calm.matches, from = entry?.d.getBoundingClientRect(), old = current;
    if (old) { old.d.open = false; old.summary.removeAttribute('aria-current'); }
    current = entry;
    if (entry) { entry.d.open = true; entry.d.hidden = false; entry.d.style.marginInline = ''; entry.d.removeAttribute('data-first'); entry.summary.setAttribute('aria-current', 'true'); }
    tabs(); height(); room();
    if (move && entry) {
      const to = entry.d.getBoundingClientRect();
      entry.d.animate([
        { transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top - to.bottom + from.height}px) scale(${from.width / to.width}, ${Math.min(1, from.height / to.height)})` },
        { transform: 'translate(0, -14px) rotate(-.6deg)', offset: .72 },
        { transform: 'none' },
      ], { duration: 620, easing: 'cubic-bezier(.3,.6,.25,1)' });
      // the cards in front are pushed forward and fall back under their own weight
      entries.filter((e) => e.i > entry.i && !e.d.hidden).slice(0, 8).forEach((e, k) => e.d.animate([
        { transform: 'perspective(900px) rotateX(0deg)' }, { transform: `perspective(900px) rotateX(${-48 + k * 4}deg)`, offset: .34 }, { transform: 'perspective(900px) rotateX(7deg)', offset: .72 }, { transform: 'perspective(900px) rotateX(0deg)' },
      ], { duration: 640, delay: k * 34, easing: 'ease-in-out' }));
    }
    if (focus && entry) entry.summary.focus({ preventScroll: true });
    if (link && o.hash) history.replaceState(history.state, '', entry ? `#${entry.d.id}` : location.pathname + location.search);
    if (entry) element.dispatchEvent(new CustomEvent('card-index:open', { detail: { id: entry.d.id }, bubbles: true }));
  }

  function search(query) {
    if (input.value !== query) input.value = query;
    let n = 0;
    for (const e of entries) { const hit = matches(e.text, query); e.d.hidden = !hit; n += hit; }
    if (current?.d.hidden) select(null, { quiet: true, link: false });
    count.textContent = !query.trim() ? '' : n ? t.count.replace('{n}', n).replace('{total}', entries.length) : t.none;
    tabs(); height(); room();
    return n;
  }

  const of = (node) => entries.find((e) => e.d.contains(node));
  const visible = () => entries.filter((e) => !e.d.hidden);
  on(stage, 'click', (ev) => {
    const e = of(ev.target);
    if (!e) return;
    if (ev.target.closest('.cindex-back')) { select(null); e.summary.focus({ preventScroll: true }); return; }
    if (ev.target.closest('summary')) { ev.preventDefault(); select(e, { focus: true }); }
  });
  // the browser's own find-in-page opens a details by itself: lift that card like any other
  for (const e of entries) on(e.d, 'toggle', () => { if (e.d.open && current !== e) select(e); });
  on(stage, 'keydown', (ev) => {
    const e = of(ev.target);
    if (!e) return;
    if (ev.key === 'Escape' && current) { const was = current; select(null); was.summary.focus({ preventScroll: true }); return; }
    if (ev.target !== e.summary) return;
    const list = visible(), at = list.indexOf(e);
    const next = { ArrowUp: list[at - 1], ArrowDown: list[at + 1], Home: list[0], End: list.at(-1) }[ev.key];
    if (next) { ev.preventDefault(); next.summary.focus(); }
  });
  on(input, 'input', () => search(input.value));
  on(input, 'keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const first = visible()[0]; if (first) select(first, { focus: true }); } });
  const fromHash = () => entries.find((e) => `#${e.d.id}` === decodeURIComponent(location.hash));
  if (o.hash) on(window, 'hashchange', () => { const e = fromHash(); if (e) { if (e.d.hidden) search(''); select(e, { focus: true, link: false }); root.scrollIntoView({ block: 'nearest' }); } });

  const ro = new ResizeObserver(() => { height(); room(); fit(); });
  document.fonts.load('700 1em ci-slab').then(() => { if (!dead) fit(); }); ro.observe(root);
  const linked = o.hash && fromHash();
  select(linked || entries.find((e) => e.d.id === o.open) || (o.open === false ? null : entries[0]) || null, { quiet: true, link: false });
  tabs(); height(); room();
  if (linked) requestAnimationFrame(() => { if (!dead) root.scrollIntoView({ block: 'nearest' }); });

  return {
    open(id) { const e = entries.find((x) => x.d.id === id); if (e) { if (e.d.hidden) search(''); select(e); } },
    close() { select(null); },
    search,
    get current() { return current?.d.id ?? null; },
    destroy() {
      if (dead) return;
      dead = true; ac.abort(); ro.disconnect();
      for (const a of root.getAnimations({ subtree: true })) a.cancel();
      added.forEach((undo) => undo());
      element.replaceChildren(...original);
    },
  };
}

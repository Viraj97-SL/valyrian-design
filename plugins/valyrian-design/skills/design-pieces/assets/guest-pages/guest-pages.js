/**
 * Guest pages: real quotations in a bound book, each with its name, date and source.
 *
 *   mount(element, { letters: [{ quote, name, role, date: '2026-05-14', source, href }] });
 *
 * A letter without words, a name, a date or a source is left out and named in the console.
 * With no letters the book says so. Without `letters`, it reads <figure> elements already in the element:
 *   <figure data-date="2026-05-14" data-source="Email" data-role="Homeowner">
 *     <blockquote><p>…</p></blockquote><figcaption>Name</figcaption></figure>
 *
 * api: { next(), previous(), go(i), index, length, destroy() }. Event: guest-pages:turn { index }.
 */
import { check, day } from './letters.js';

const file = (f) => new URL(f, import.meta.url).href;
/* The page rectangles in the photograph, as fractions. Written by the bake script. */
const GEO = {"ratio":1.39664,"left":[0.02492,0.03008,0.48584,0.87217],"right":[0.48584,0.03008,0.9502,0.87217]};

const DEFAULTS = { letters: null, label: 'Letters from our guests', locale: 'en-GB', write: null };
const WORDS = {
  previous: 'Previous', next: 'Next', source: 'Source', one: 'Letter {a} of {n}', two: 'Letters {a} and {b} of {n}',
  emptyTitle: 'No letters yet', emptyText: 'We only print what someone really wrote, with their name and the date. Nothing has arrived so far.',
};

const CSS = `
@font-face{font-family:'gp-book';src:url("${file('literata.woff2')}") format('woff2');font-weight:200 900;font-display:swap}
.gpages{container-type:inline-size;max-width:62rem;margin:0 auto;font-family:'gp-book',Georgia,serif;color:#1d1b22;text-align:left}
.gpages *{box-sizing:border-box}
.gpages-view{position:relative;overflow:hidden;aspect-ratio:${GEO.ratio};container-type:inline-size;touch-action:pan-y}
.gpages-world{position:absolute;inset:0;perspective:220cqw}
.gpages-world>img{display:block;width:100%;height:100%;pointer-events:none;user-select:none}
.gpages-page,.gpages-face{position:absolute;display:flex;flex-direction:column;padding:4.2cqw 4cqw 2.6cqw;font-size:max(13px,2cqw);overflow:hidden}
.gpages-page[data-side=left]{padding-right:4.4cqw}.gpages-page[data-side=right]{padding-left:4.6cqw}
.gpages-text{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin}
.gpages figure{margin:0}
.gpages [hidden]{display:none!important}
.gpages blockquote{margin:0;line-height:1.55;font-size:1.14em;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 6 6}
.gpages blockquote::before{content:'“';display:block;font-size:2.6em;line-height:.75;color:#8a2f24}
.gpages blockquote p{margin:0 0 .6em}
.gpages figcaption{margin-top:.9em;border-top:2px solid #8a2f24;padding-top:.6em;font-size:.92em;line-height:1.45;color:#3d3944;overflow-wrap:anywhere}
.gpages figcaption b{display:block;font-size:1.2em;color:#14255a}
.gpages figcaption span{display:block}
.gpages figcaption a{color:#14255a}
.gpages-folio{margin:.6em 0 0;font-size:.82em;color:#4a4552;text-align:right}
.gpages-page[data-side=left] .gpages-folio{text-align:left}
.gpages-empty{margin:auto 0;text-align:center;font-size:1.05em;line-height:1.6}
.gpages-empty strong{hyphens:manual;display:block;font-size:1.7em;font-weight:600;margin-bottom:.5em}
.gpages-empty a{display:inline-block;color:#14255a;font-size:1.2em;padding:.6em 0}
.gpages-leaf{position:absolute;transform-style:preserve-3d;z-index:2;pointer-events:none}
.gpages-face{inset:0;backface-visibility:hidden;background:linear-gradient(90deg,#b9b5ae,#d0cdc6 14%,#d3d0c9 80%,#c9c6bf);box-shadow:0 0 1.5cqw rgb(20 10 0/.28);width:100%;height:100%}
.gpages-face[data-back]{transform:rotateY(180deg)}
.gpages-bar{display:flex;gap:1rem;align-items:center;justify-content:center;flex-wrap:wrap;padding:.8rem 1rem;font-size:1rem}
.gpages-bar button{font:600 1rem 'gp-book',Georgia,serif;min-height:2.75rem;padding:0 1.2rem;color:#1d1b22;background:#e4e1da;border:1px solid #4a3a3a;border-radius:.3rem;cursor:pointer}
.gpages-bar button[aria-disabled=true]{opacity:.45;cursor:default}
.gpages-bar p{margin:0;min-width:13ch;text-align:center;background:#e4e1da;border-radius:.3rem;padding:.2rem .7rem}
.gpages :focus-visible{outline:3px solid #14255a;outline-offset:2px}
@container (max-width:599px){
 .gpages-view{aspect-ratio:${(0.505 * GEO.ratio).toFixed(3)}}
 .gpages-world{width:198%;left:-93%;right:auto}
 .gpages-page,.gpages-face{font-size:max(14px,2.05cqw);padding:4cqw 3.4cqw 2.4cqw 4.4cqw}
 .gpages-page[data-side=left]{visibility:hidden}
}
@media (forced-colors:active){.gpages-page{border:1px solid CanvasText}}
`;

const el = (tag, cls, props) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options }, t = { ...WORDS, ...options.words };
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController();
  const on = (target, n, f, x) => target.addEventListener(n, f, { signal: ac.signal, ...x });
  if (!document.getElementById('gpages-css')) document.head.append(el('style', '', { id: 'gpages-css', textContent: CSS }));

  const original = [...element.childNodes];
  const source = o.letters ?? [...element.querySelectorAll(':scope > figure')].map((f) => ({
    quote: [...f.querySelectorAll('blockquote p')].map((p) => p.textContent.trim()).join('\n\n') || f.querySelector('blockquote')?.textContent.trim(),
    name: f.querySelector('figcaption')?.textContent.trim(), ...f.dataset,
  }));
  const { kept: letters, refused } = check(source);
  for (const r of refused) console.warn(`guest-pages: letter ${r.index + 1} is not printed, it has no ${r.missing.join(', ')}`);

  const root = el('section', 'gpages');
  root.setAttribute('aria-label', o.label);
  const view = el('div', 'gpages-view'), world = el('div', 'gpages-world');
  const rect = (node, [x0, y0, x1, y1]) => Object.assign(node.style, { left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` });
  const pages = ['left', 'right'].map((side) => { const p = el('div', 'gpages-page'); p.dataset.side = side; rect(p, GEO[side]); return p; });
  world.append(el('img', '', { src: file('book.webp'), alt: '' }), ...pages);
  view.append(world);
  const bar = el('div', 'gpages-bar'), status = el('p');
  status.setAttribute('aria-live', 'polite');
  const prev = el('button', '', { type: 'button', textContent: t.previous }), next = el('button', '', { type: 'button', textContent: t.next });
  bar.append(prev, status, next);
  root.append(view, bar);
  element.replaceChildren(root);

  let index = 0, leaf = null, motion = null, dead = false;
  const single = () => root.clientWidth < 600;
  const per = () => (single() ? 1 : 2);

  function letter(i) {
    const l = letters[i];
    if (!l) return [];
    const text = el('div', 'gpages-text'), figure = el('figure'), quote = el('blockquote'), by = el('figcaption');
    quote.append(...String(l.quote).split(/\n{2,}/).map((p) => el('p', '', { textContent: p })));
    by.append(el('b', '', { textContent: l.name }));
    if (l.role) by.append(el('span', '', { textContent: l.role }));
    by.append(el('span', '', { textContent: day(l.date, o.locale) }));
    const from = el('span', '', { textContent: `${t.source}: ` });
    from.append(l.href ? el('a', '', { href: l.href, textContent: l.source }) : l.source);
    by.append(from);
    figure.append(quote, by); text.append(figure);
    return [text, el('p', 'gpages-folio', { textContent: String(i + 1) })];
  }
  function empty(side) {
    const box = el('div', 'gpages-empty');
    if (side === (single() ? 1 : 0)) box.append(el('strong', '', { textContent: t.emptyTitle }), el('span', '', { textContent: t.emptyText }));
    if (o.write && (single() || side === 1)) box.append(el('br'), el('a', '', { href: o.write.href, textContent: o.write.label }));
    return [box];
  }
  const content = (at, side) => (letters.length ? letter(single() ? at : at + side) : empty(side));
  const show = (side, nodes) => { const page = single() ? pages[1] : pages[side]; page.replaceChildren(...nodes); shrink(page); };

  /* a long letter is set smaller, down to about 12px, and after that the page scrolls */
  function shrink(page) {
    const text = page.querySelector('.gpages-text');
    page.style.fontSize = '';
    if (!text) return;
    let size = parseFloat(getComputedStyle(page).fontSize);
    const least = Math.max(12, size * .7);
    if (size < 13) page.style.fontSize = `${(size = 13)}px`;
    while (text.scrollHeight > text.clientHeight + 1 && size > least) page.style.fontSize = `${(size -= .5)}px`;
    if (text.scrollHeight > text.clientHeight + 1) { text.tabIndex = 0; text.setAttribute('role', 'region'); text.setAttribute('aria-label', letters[index]?.name ?? o.label); }
  }
  function labels() {
    const n = letters.length, a = index + 1, b = Math.min(n, index + per());
    bar.hidden = n <= per();
    status.textContent = n ? fill(b > a ? t.two : t.one, { a, b, n }) : '';
    prev.setAttribute('aria-disabled', index === 0);
    next.setAttribute('aria-disabled', index + per() >= n);
  }
  function still() { motion?.cancel(); motion = null; leaf?.remove(); leaf = null; }
  function draw() {
    still();
    index = Math.min(Math.max(0, index - (index % per())), Math.max(0, letters.length - 1));
    pages[0].replaceChildren();
    if (!single()) show(0, content(index, 0));
    show(1, content(index, single() ? 0 : 1));
    if (single() && !letters.length) show(1, empty(1));
    labels();
  }

  function go(to) {
    const step = per();
    to = Math.min(Math.max(0, to - (to % step)), Math.max(0, letters.length - 1 - ((letters.length - 1) % step)));
    if (to === index || !letters.length || dead) return;
    const forward = to > index, held = view.contains(document.activeElement);
    still();
    const from = index; index = to;
    if (calm.matches) draw();
    else {
      const one = single(), side = one || forward ? 1 : 0;
      leaf = el('div', 'gpages-leaf'); rect(leaf, GEO[side ? 'right' : 'left']);
      leaf.style.transformOrigin = side ? '0 50%' : '100% 50%';
      leaf.setAttribute('aria-hidden', 'true'); leaf.inert = true;
      const front = el('div', 'gpages-face'), back = el('div', 'gpages-face'); back.dataset.back = '';
      // the page in the air carries the old words on one side and the new on the other
      front.append(...content(one && !forward ? to : from, one ? 0 : side));
      back.append(...(one ? [] : content(to, 1 - side)));
      leaf.append(front, back); world.append(leaf);
      if (!one) { show(side, content(to, side)); } else if (forward) show(1, content(to, 0));
      const turned = `rotateY(${side ? -180 : 180}deg)`, lifted = `rotateY(${side ? -90 : 90}deg) translateZ(1px) skewY(${side ? -4 : 4}deg)`;
      const frames = [{ transform: 'rotateY(0deg)' }, { transform: lifted }, { transform: turned }];
      // on one page the leaf comes back in from the gutter when going back
      motion = leaf.animate(one && !forward ? frames.reverse() : frames, { duration: 700, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
      motion.onfinish = () => draw();
      labels();
    }
    if (held) (forward ? next : prev).focus({ preventScroll: true });
    element.dispatchEvent(new CustomEvent('guest-pages:turn', { detail: { index }, bubbles: true }));
  }

  on(prev, 'click', () => go(index - per()));
  on(next, 'click', () => go(index + per()));
  on(root, 'keydown', (e) => {
    if (e.target.closest('a')) return;
    const to = { ArrowLeft: index - per(), ArrowRight: index + per(), Home: 0, End: letters.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); go(to); }
  });
  let down = null;
  on(view, 'pointerdown', (e) => { down = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; });
  on(view, 'pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? per() : -per()));
  });

  let width = 0;
  const ro = new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; draw(); } });
  ro.observe(root);
  draw();
  document.fonts.load('1em gp-book').then(() => { if (!dead) draw(); });

  return {
    next: () => go(index + per()), previous: () => go(index - per()), go,
    get index() { return index; }, get length() { return letters.length; },
    destroy() { if (dead) return; dead = true; ac.abort(); ro.disconnect(); still(); element.replaceChildren(...original); },
  };
}

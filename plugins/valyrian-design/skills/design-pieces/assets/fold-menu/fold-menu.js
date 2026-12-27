/**
 * Fold menu: a menu for a large site as one folded sheet of paper. Each section is a panel.
 *
 *   const menu = mount(element, { brand: 'Town library', sections: [{ label: 'Visit', note: 'Two buildings', links: [{ label: 'Opening hours', href: '/visit/hours' }] }] });
 *   menu.open(1); menu.close(); menu.destroy();
 *   element.addEventListener('fold-menu:choose', e => e.detail);   // { label, href }, cancel it to use your own router
 *
 * How it works:
 *  1. The paper is two gradients measured off a render of a creased sheet, a grain tile, and a zigzag clip. So it
 *     stretches to any number of panels and any length of list, and the words stay live HTML.
 *  2. The words lean with their panel (a small skewY), at the angle of the fold.
 *  3. The DOM runs panel by panel, so Tab goes down one section and then on to the next.
 *  4. On a narrow box the same sheet folds the other way and fills the screen, as a modal dialog.
 */
const url = f => new URL(f, import.meta.url).href;
const FOLD = 16;

/** Wide layout needs about 168px a panel, and never less than 720px in all. */
export const isNarrow = (width, panels) => width < Math.max(720, panels * 168);
/** The lean, in degrees, of the words on panel i when it is `width` px wide: it follows the zigzag of the paper. */
export const lean = (i, width) => (width > 0 ? (i % 2 ? 1 : -1) * Math.atan(FOLD / width) * 180 / Math.PI : 0);

const CSS = `
@font-face{font-family:"Fold Sans";src:url("${url('instrumentsans.woff2')}") format("woff2");font-weight:400 700;font-display:swap}
@font-face{font-family:"Fold Serif";src:url("${url('instrumentserif.woff2')}") format("woff2");font-display:swap}
.fm{position:relative;font:16px/1.4 "Fold Sans",system-ui,sans-serif;color:#22211e;min-height:72px;--ground:#93a498}
.fm *{box-sizing:border-box}
.fm-bar{display:flex;align-items:center;gap:8px 30px;padding:14px clamp(16px,3vw,36px);background:var(--ground);min-height:72px}
.fm-brand{font:clamp(24px,3vw,31px)/1.05 "Fold Serif",serif;margin-right:14px}
.fm-note{display:block;font:12px/1.4 "Fold Sans",system-ui,sans-serif;color:#1e251f}
.fm button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.fm-top{font-weight:600;min-height:44px;border-bottom:2px solid transparent!important}
.fm-top[aria-expanded=true]{border-bottom-color:#22211e!important}
.fm-top:hover{text-decoration:underline;text-underline-offset:5px}
.fm .fm-menu{margin-left:auto;min-height:44px;padding:0 20px;background:#f4efe3;border-radius:8px;font-weight:600;box-shadow:0 1px 3px #0004}
.fm :focus-visible{outline:3px solid #14201a;outline-offset:2px;border-radius:4px}
.fm-sheet{position:absolute;left:0;top:100%;z-index:20;width:100%;max-width:none;max-height:none;margin:0;padding:10px clamp(10px,3vw,36px) 34px;border:0;background:var(--ground);color:inherit;overflow:auto}
.fm-sheet:not([open]){display:none}
.fm-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.fm-panel{position:relative;display:flex;flex-direction:column;transform-origin:0 50%}
.fm-lift{position:absolute;inset:0;filter:drop-shadow(0 12px 12px rgb(20 30 22/.28))}
.fm-paper{position:absolute;inset:0;background:url("${url('paper.webp')}"),linear-gradient(90deg,#f1ece0,#ece7da 8%,#e8e3d7 90%,#ded9ce);clip-path:polygon(0 ${FOLD}px,100% 0,100% calc(100% - ${FOLD}px),0 100%)}
.fm-panel:nth-child(even) .fm-paper{background:url("${url('paper.webp')}"),linear-gradient(90deg,#d5d1c8,#dbd7ce 12%,#d3d0c7 68%,#c8c5be);clip-path:polygon(0 0,100% ${FOLD}px,100% 100%,0 calc(100% - ${FOLD}px))}
.fm-words{position:relative;padding:38px clamp(12px,2vw,28px) 36px;transform:skewY(var(--lean,0deg))}
.fm h2{margin:0;font:clamp(27px,2.6vw,36px)/1.05 "Fold Serif",serif;font-weight:400;overflow-wrap:anywhere}
.fm-about{margin:7px 0 14px;font-size:13px;line-height:1.35;color:#403d34;min-height:2.7em}
.fm ul{list-style:none;margin:0;padding:0}
.fm a{display:flex;align-items:center;min-height:44px;padding:6px 0;border-top:1px solid #00000021;color:inherit;text-decoration:none;font-weight:500;font-size:15.5px;line-height:1.25;overflow-wrap:anywhere}
.fm a:hover{text-decoration:underline;text-underline-offset:4px}
.fm a[aria-current=page] span{font-weight:700;background:linear-gradient(transparent 62%,#e9c46a 62%)}
.fm-head{display:none}
.fm.narrow .fm-top{display:none}
.fm:not(.narrow) .fm-menu,.fm:not(.narrow) .fm-toggle{display:none}
.fm.narrow .fm-sheet{position:fixed;inset:0;height:100%;height:100dvh;padding:0 12px 24px}
.fm.narrow .fm-sheet::backdrop{background:var(--ground)}
.fm.narrow .fm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:76px}
.fm.narrow .fm-row{display:block}
.fm.narrow .fm-panel{transform-origin:50% 0}
.fm.narrow .fm-paper{background:url("${url('paper.webp')}"),linear-gradient(#faf6eb,#f1ecdf 55%,#d9d5ca);clip-path:polygon(9px 0,calc(100% - 9px) 0,100% 100%,0 100%)}
.fm.narrow .fm-panel:nth-child(even) .fm-paper{background:url("${url('paper.webp')}"),linear-gradient(#bfbcb4,#d6d3ca 45%,#e9e5da);clip-path:polygon(0 0,100% 0,calc(100% - 9px) 100%,9px 100%)}
.fm.narrow .fm-words{transform:none;padding:0 22px}
.fm.narrow .fm-about,.fm.narrow .fm-panel h2 .fm-label{display:none}
.fm.narrow .fm-toggle{display:flex;width:100%;min-height:68px;align-items:center;justify-content:space-between;gap:12px;text-align:left}
.fm-count{font:500 14px "Fold Sans",system-ui,sans-serif;white-space:nowrap}
.fm.narrow ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));column-gap:18px;padding-bottom:18px}
.fm.narrow ul[hidden]{display:none}
.fm.narrow a{min-height:56px}
@media (prefers-reduced-motion:reduce){.fm *{transition:none!important}}
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
};

/**
 * options: { sections: [{ label, note, links: [{ label, href }] }] (3 to 7), brand, brandNote, current: href,
 *            label='Main', menuLabel='Menu', closeLabel='Close', ground='#93a498', open: index or false }
 */
export function mount(element, options = {}) {
  const { sections = [], brand = '', brandNote = '', current, label = 'Main', menuLabel = 'Menu', closeLabel = 'Close', ground, open: start = false } = options;
  if (!document.getElementById('fold-menu-css')) document.head.append(el('style', { id: 'fold-menu-css' }, CSS));
  const ac = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const uid = `fm${Math.random().toString(36).slice(2, 7)}`;
  const root = el('nav', { class: 'fm', 'aria-label': label });
  if (ground) root.style.setProperty('--ground', ground);
  const name = () => el('div', { class: 'fm-brand' }, brand, brandNote ? el('span', { class: 'fm-note' }, brandNote) : null);
  const tops = sections.map((s, i) => el('button', { type: 'button', class: 'fm-top', 'aria-expanded': 'false', 'aria-controls': `${uid}-sheet`, 'data-i': i }, s.label));
  const menu = el('button', { type: 'button', class: 'fm-menu', 'aria-expanded': 'false', 'aria-controls': `${uid}-sheet` }, menuLabel);
  const close = el('button', { type: 'button', class: 'fm-menu' }, closeLabel);
  const panels = sections.map((s, i) => {
    const list = el('ul', { id: `${uid}-l${i}` }, ...s.links.map(l => el('li', {}, el('a', { href: l.href, 'aria-current': l.href === current ? 'page' : null }, el('span', {}, l.label)))));
    const toggle = el('button', { type: 'button', class: 'fm-toggle', 'aria-controls': `${uid}-l${i}` }, el('span', {}, s.label), el('span', { class: 'fm-count', 'aria-hidden': 'true' }));
    const words = el('div', { class: 'fm-words' }, el('h2', {}, el('span', { class: 'fm-label' }, s.label), toggle), el('p', { class: 'fm-about' }, s.note || ''), list);
    const node = el('section', { class: 'fm-panel' }, el('div', { class: 'fm-lift', 'aria-hidden': 'true' }, el('div', { class: 'fm-paper' })), words);
    return { node, words, list, toggle, n: s.links.length };
  });
  const sheet = el('dialog', { class: 'fm-sheet', id: `${uid}-sheet`, 'aria-label': label }, el('div', { class: 'fm-head' }, name(), close), el('div', { class: 'fm-row' }, ...panels.map(p => p.node)));
  root.append(el('div', { class: 'fm-bar' }, name(), ...tops, menu), sheet);
  element.append(root);

  let narrow = false, at = -1, from = null;
  const send = (type, detail) => element.dispatchEvent(new CustomEvent(`fold-menu:${type}`, { bubbles: true, cancelable: true, detail }));

  /** Narrow: one section open at a time. Wide: all of them. */
  function show(i) {
    panels.forEach((p, k) => {
      const on_ = !narrow || k === i;
      p.list.hidden = !on_;
      p.toggle.setAttribute('aria-expanded', String(on_));
      p.toggle.lastChild.textContent = on_ ? 'close −' : `${p.n} ${p.n === 1 ? 'page' : 'pages'} +`;
    });
    tops.forEach((b, k) => b.setAttribute('aria-expanded', String(sheet.open && k === i)));
    menu.setAttribute('aria-expanded', String(sheet.open));
  }
  function measure() {
    const w = root.clientWidth, next = isNarrow(w, sections.length);
    if (next !== narrow) { if (sheet.open) shut(false, true); narrow = next; root.classList.toggle('narrow', narrow); show(at); }
    panels.forEach((p, i) => p.words.style.setProperty('--lean', `${narrow ? 0 : lean(i, p.node.offsetWidth)}deg`));
    if (!narrow) sheet.style.maxHeight = `${Math.max(240, innerHeight - (root.getBoundingClientRect().bottom > innerHeight ? 0 : root.getBoundingClientRect().bottom))}px`;
    else sheet.style.maxHeight = '';
  }
  /** The sheet unfolds: each panel swings out from the one before. Under 400ms for seven panels. */
  function unfold() {
    if (!sheet.animate) return;
    if (calm.matches) { sheet.animate([{ opacity: 0 }, { opacity: 1 }], 120); return; }
    panels.forEach((p, i) => p.node.animate([
      { transform: narrow ? `translateY(${-i * 30}%) perspective(900px) rotateX(${i % 2 ? 70 : -70}deg)` : `translateX(${-i * 100}%) perspective(1100px) rotateY(${i % 2 ? -78 : 78}deg)`, opacity: .3 },
      { transform: 'none', opacity: 1 },
    ], { duration: 280, delay: i * 18, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'backwards' }));
  }
  function open(i = -1, focus = false) {
    const cur = sections.findIndex(s => s.links.some(l => l.href === current));
    at = i >= 0 ? i : Math.max(0, cur);
    const fresh = !sheet.open;
    if (fresh) {
      from = document.activeElement;
      if (narrow) sheet.showModal(); else sheet.show();
    }
    show(at); measure();
    if (fresh) { unfold(); send('open', { index: at }); }
    if (focus) (narrow ? panels[at].toggle : panels[at].list.querySelector('a'))?.focus({ preventScroll: !narrow });
    else if (fresh && !narrow) document.activeElement?.blur?.();
  }
  function shut(back = true, now = false) {
    if (!sheet.open) return;
    const end = () => { sheet.close(); show(at); if (back && from?.isConnected) from.focus(); send('close', {}); };
    if (now || calm.matches || !sheet.animate) end();
    else sheet.animate([{ opacity: 1 }, { opacity: 0 }], 120).finished.then(end, end);
  }

  tops.forEach((b, i) => on(b, 'click', () => (sheet.open && at === i ? shut() : open(i, true))));
  on(menu, 'click', () => open(-1, true));
  on(close, 'click', () => shut());
  on(sheet, 'cancel', e => { e.preventDefault(); shut(); });
  panels.forEach((p, i) => on(p.toggle, 'click', () => { at = p.list.hidden ? i : -1; show(at); }));
  on(sheet, 'click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (!send('choose', { label: a.textContent, href: a.getAttribute('href') })) e.preventDefault();
    else shut(false, true);
  });
  on(document, 'pointerdown', e => { if (sheet.open && !narrow && !root.contains(e.target)) shut(false); });
  on(root, 'keydown', e => {
    if (e.key === 'Escape' && sheet.open) { e.preventDefault(); shut(); return; }
    const a = e.target.closest?.('.fm-panel a'); if (!a || narrow) return;
    const i = panels.findIndex(p => p.node.contains(a)), links = [...panels[i].list.querySelectorAll('a')], k = links.indexOf(a);
    const side = d => { const l = panels[(i + d + panels.length) % panels.length].list.querySelectorAll('a'); return l[Math.min(k, l.length - 1)]; };
    const to = { ArrowDown: links[(k + 1) % links.length], ArrowUp: links[(k - 1 + links.length) % links.length], Home: links[0], End: links.at(-1), ArrowRight: side(1), ArrowLeft: side(-1) }[e.key];
    if (to) { e.preventDefault(); to.focus(); }
  });
  const ro = new ResizeObserver(measure); ro.observe(root);
  narrow = isNarrow(root.clientWidth, sections.length); root.classList.toggle('narrow', narrow); show(-1);
  if (start !== false) { open(start === true ? -1 : start); if (root.contains(document.activeElement)) document.activeElement.blur(); }

  return {
    element: root,
    open: i => open(i, true), close: () => shut(),
    get isOpen() { return sheet.open; },
    destroy() { ac.abort(); ro.disconnect(); if (sheet.open) sheet.close(); root.remove(); },
  };
}

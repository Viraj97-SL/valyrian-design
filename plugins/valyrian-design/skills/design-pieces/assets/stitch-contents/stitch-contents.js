/**
 * Stitch contents: a table of contents sewn down the margin. A thread follows you through the article; each stretch
 * of it is as long as its section takes to read.
 *
 *   const c = mount(aside, { article: '#story' });      // reads the h2 headings and counts the words
 *   c.destroy();
 *   aside.addEventListener('stitch-contents:section', e => e.detail);   // { index, id, title }
 *
 * How it works:
 *  1. Minutes come from the real words under each heading, and row heights are in proportion to them.
 *  2. One stitch, one pair of pricked holes and one needle were rendered; the thread is those, set side by side.
 *  3. One animation frame per burst of scrolling and no loop. On a narrow screen it becomes a bar with the thread across.
 */
import { countWords, current, fractions, minutes, readingLine, rows } from './reading.js';

export { countWords, current, fractions, minutes, readingLine, rows };
const url = f => new URL(f, import.meta.url).href;

const CSS = `
@font-face{font-family:"Stitch Sans";src:url("${url('hankengrotesk.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.sc{position:relative;font:16px/1.3 "Stitch Sans",system-ui,sans-serif;color:#22211e}
.sc *{box-sizing:border-box}
.sc-title{margin:0 40px 16px 0;text-align:right;font-weight:700;font-size:15px;color:#4f473a}
.sc ol{list-style:none;margin:0;padding:0}
.sc li{position:relative;display:flex;justify-content:flex-end;align-items:flex-start}
.sc a{display:block;flex:1;min-height:44px;padding:0 14px 6px 0;text-align:right;color:inherit;text-decoration:none;overflow-wrap:anywhere}
.sc a:hover b{text-decoration:underline;text-underline-offset:4px}
.sc a:focus-visible,.sc button:focus-visible{outline:3px solid #6f140d;outline-offset:2px;border-radius:5px}
.sc a b{display:block;font-weight:500}
.sc a small{display:block;font-size:12.5px;color:#5c5344}
.sc a[aria-current] b{font-weight:800;color:#8c1d13}
.sc-seam{position:relative;width:26px;flex:none;align-self:stretch}
.sc-s{position:absolute;left:1px;width:24px;height:40px;margin-top:-7px;background:url("${url('holes.webp')}") 0 0/24px 40px}
.sc-s.in{background-image:url("${url('stitch.webp')}")}
.sc-needle{position:absolute;width:110px;height:56px;background:url("${url('needle.webp')}") 0 0/110px 56px;pointer-events:none;z-index:1;transition:top .25s,left .25s}
.sc-foot{margin:14px 40px 0 0;text-align:right;font-weight:700;font-size:15px}
.sc-bar{display:none}
.sc.narrow{background:url("${url('paper.webp')}"),var(--sc-paper,#f1ecdf);box-shadow:0 3px 8px #0003;padding:10px 16px 4px}
.sc.narrow .sc-title,.sc.narrow .sc-foot,.sc.narrow .sc-seam{display:none}
.sc.narrow .sc-bar{display:block}
.sc-row{display:flex;justify-content:space-between;align-items:center;gap:12px}
.sc-now b{display:block;font-weight:800;color:#8c1d13;line-height:1.25}
.sc-now small{display:block;font-size:13px;color:#5c5344}
.sc button{font:600 15px "Stitch Sans",system-ui,sans-serif;min-height:44px;padding:0 14px;border:1.5px solid #22211e;border-radius:8px;background:none;color:inherit;cursor:pointer;flex:none}
.sc-across{position:relative;height:26px;overflow:hidden}
.sc-across .sc-s{top:-1px;margin:0;transform:rotate(-90deg) scale(.62)}
.sc-across .sc-needle{top:6px;transform:scale(.6) rotate(-12deg);transform-origin:12px 15px}
.sc.narrow ol{display:none;max-height:60vh;overflow:auto;padding:6px 0 10px}
.sc.narrow.open ol{display:block}
.sc.narrow li{height:auto!important}
.sc.narrow a{text-align:left;padding:8px 0;border-top:1px solid #0000001f}
@media (prefers-reduced-motion:reduce){.sc *{transition:none!important}}
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
};
const slug = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';

/** The words from one heading to the next, wherever the headings sit in the article. */
function wordsAfter(article, heads) {
  const range = document.createRange();
  return heads.map((h, i) => {
    range.setStartBefore(i ? h : article.firstChild ?? h);
    if (heads[i + 1]) range.setEndBefore(heads[i + 1]); else range.setEnd(article, article.childNodes.length);
    const box = el('div', {}, range.cloneContents());
    box.querySelectorAll('script,style,[hidden]').forEach(n => n.remove());
    box.querySelectorAll('p,li,h1,h2,h3,h4,td,th,figcaption,pre,blockquote,div').forEach(n => n.append(' '));
    return countWords(box.textContent, article.lang || document.documentElement.lang || undefined);
  });
}

/** options: { article: element or selector, headings='h2', wpm=220, title='Contents', breakpoint=760, needle=true } */
export function mount(element, options = {}) {
  const { headings = 'h2', wpm = 220, title = 'Contents', breakpoint = 760, needle = true } = options;
  const article = typeof options.article === 'string' ? document.querySelector(options.article) : options.article ?? document.querySelector('article');
  if (!article) { console.warn('stitch-contents: no article to read'); return { words: [], minutes: 0, refresh() {}, destroy() {} }; }
  if (!document.getElementById('stitch-contents-css')) document.head.append(el('style', { id: 'stitch-contents-css' }, CSS));
  const ac = new AbortController(), on = (t, n, f, o) => t.addEventListener(n, f, { signal: ac.signal, ...o });
  const narrowQ = matchMedia(`(max-width: ${breakpoint}px)`);

  const heads = [...article.querySelectorAll(headings)], added = [];
  for (const h of heads) if (!h.id) { let id = slug(h.textContent), k = 2; while (document.getElementById(id)) id = `${slug(h.textContent)}-${k++}`; h.id = id; added.push(h); }
  const words = wordsAfter(article, heads), total = words.reduce((a, b) => a + b, 0), all = minutes(total, wpm);

  const links = heads.map((h, i) => el('a', { href: `#${h.id}` }, el('b', {}, h.textContent), el('small', {})));
  const seams = heads.map(() => el('div', { class: 'sc-seam', 'aria-hidden': 'true' }));
  const items = heads.map((h, i) => el('li', {}, links[i], seams[i]));
  const list = el('ol', { id: 'sc-list' }, ...items);
  const nowName = el('b', {}), nowLeft = el('small', {});
  const button = el('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'sc-list' }, title);
  const across = el('div', { class: 'sc-across', 'aria-hidden': 'true' });
  const foot = el('p', { class: 'sc-foot' });
  const eye = () => (needle ? el('div', { class: 'sc-needle', 'aria-hidden': 'true' }) : null);
  const down = eye(), flat = eye();
  const root = el('nav', { class: 'sc', 'aria-label': title },
    el('p', { class: 'sc-title' }, `${title} · ${all} min read`),
    el('div', { class: 'sc-bar' }, el('div', { class: 'sc-row' }, el('div', { class: 'sc-now' }, nowName, nowLeft), button), across),
    list, foot);
  element.append(root);

  let narrow = false, raf = 0, at = -1, drawn = '';
  function build() {
    narrow = narrowQ.matches; root.classList.toggle('narrow', narrow); root.classList.remove('open'); button.setAttribute('aria-expanded', 'false');
    const high = rows(words, Math.max(360, Math.min(720, innerHeight - 190)), 48);
    items.forEach((li, i) => {
      li.style.height = `${high[i]}px`;
      seams[i].replaceChildren(...Array.from({ length: Math.max(1, Math.round(high[i] / 30)) }, (_, k) => el('span', { class: 'sc-s', style: `top:${k * 30 + 6}px` })));
    });
    across.replaceChildren(...Array.from({ length: Math.max(1, Math.floor((root.clientWidth - 40) / 17)) }, (_, k) => el('span', { class: 'sc-s', style: `left:${k * 17}px` })), ...(flat ? [flat] : []));
    drawn = ''; update();
  }
  function update() {
    raf = 0;
    if (!heads.length) return;
    const box = article.getBoundingClientRect(), tops = heads.map(h => h.getBoundingClientRect().top + scrollY), end = box.bottom + scrollY;
    const f = fractions(tops, end, readingLine(scrollY, innerHeight, end));
    const done = f.reduce((s, v, i) => s + v * words[i], 0) / (total || 1), k = current(f);
    const left = minutes(total * (1 - done), wpm), key = `${k}|${left}|${f.map((v, i) => Math.round(v * seams[i].childElementCount)).join()}|${Math.round(done * across.childElementCount)}`;
    if (key === drawn) return;
    drawn = key;
    const leftText = done > .995 ? 'All read' : `${left} min left of ${all}`;
    let tip = null;
    links.forEach((a, i) => {
      const n = seams[i].childElementCount, sewn = Math.round(f[i] * n);
      [...seams[i].children].forEach((s, j) => s.classList.toggle('in', j < sewn));
      if (i === k) { a.setAttribute('aria-current', 'location'); tip = [i, Math.min(sewn, n - 1)]; } else a.removeAttribute('aria-current');
      a.lastChild.textContent = f[i] > .995 ? 'read' : i === k && f[i] > 0 ? `you are here, ${minutes(words[i] * (1 - f[i]), wpm)} min left` : `${minutes(words[i], wpm)} min`;
    });
    if (down && tip && !narrow) {
      seams[tip[0]].append(down);
      down.style.left = '-1px'; down.style.top = `${tip[1] * 30 - 9}px`;
    }
    const stitches = [...across.querySelectorAll('.sc-s')], sewn = Math.round(done * stitches.length);
    stitches.forEach((s, j) => s.classList.toggle('in', j < sewn));
    if (flat) flat.style.left = `${sewn * 17 - 6}px`;
    nowName.textContent = heads[k].textContent; nowLeft.textContent = leftText; foot.textContent = leftText;
    if (k !== at) { at = k; element.dispatchEvent(new CustomEvent('stitch-contents:section', { bubbles: true, detail: { index: k, id: heads[k].id, title: heads[k].textContent } })); }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(update); };

  on(window, 'scroll', later, { passive: true });
  on(window, 'resize', build);
  on(button, 'click', () => button.setAttribute('aria-expanded', String(root.classList.toggle('open'))));
  on(list, 'click', e => { if (e.target.closest('a')) { root.classList.remove('open'); button.setAttribute('aria-expanded', 'false'); } });
  on(root, 'keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) { root.classList.remove('open'); button.setAttribute('aria-expanded', 'false'); button.focus(); } });
  const ro = new ResizeObserver(later); ro.observe(article);
  build();
  document.fonts?.ready.then(() => !ac.signal.aborted && later());

  return {
    element: root, words, minutes: all,
    refresh: () => { drawn = ''; update(); },
    destroy() { ac.abort(); ro.disconnect(); cancelAnimationFrame(raf); raf = 0; root.remove(); added.forEach(h => h.removeAttribute('id')); },
  };
}

// A wall of prints. Choose one and that same picture travels into its own view (View Transitions); without support
// the view simply changes. This is the one-page version for apps; index.html and print.html show it between two real
// pages, with travelling-print-pages.js and travelling-print.css.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const own = (f) => new URL(f, import.meta.url).href;
const PRINTS = [ // sample: pictures from made-up businesses
  { id: 'room', title: 'Room two', text: 'The window over the water, late in the day.', picture: own('room.webp') },
  { id: 'table', title: 'The corner table', text: 'Bread first, then whatever came in that morning.', picture: own('table.webp') },
  { id: 'watch', title: 'Orange dial', text: 'A small seconds hand and nothing more.', picture: own('watch.webp') },
  { id: 'chair', title: 'Ash chair', text: 'Rust wool on a pegged frame.', picture: own('chair.webp') },
  { id: 'breakfast', title: 'Breakfast', text: 'Eggs, figs, olives and a long morning.', picture: own('breakfast.webp') },
  { id: 'basin', title: 'The basin', text: 'Glazed tiles, no two the same green.', picture: own('basin.webp') },
];

export function mount(element, options = {}) {
  const prints = options.prints ?? PRINTS;
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'tp';
  root.innerHTML = `<style>
@font-face{font-family:"Tp Sans";src:url("${url('./figtree.woff2')}") format("woff2");font-weight:300 900;font-display:swap}
.tp{min-height:100svh;background:linear-gradient(165deg,#d8d2c6,#c9c2b6 55%,#b4ac9e);color:#1c1a16;font:400 1.0625rem/1.5 "Tp Sans",system-ui,sans-serif;padding:clamp(1.25rem,4vw,3.5rem);box-sizing:border-box}
.tp h2{margin:0 0 1.75rem;font-size:clamp(1.8rem,3.6vw,3rem);font-weight:650;line-height:1.1}
.tp ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:2.25rem 2rem;max-width:80rem}
.tp button,.tp .back{font:inherit;color:inherit;cursor:pointer;border:0}
.tp .print{display:block;width:100%;padding:12px 12px 0;text-align:left;background:url("${url('./paper.webp')}");box-shadow:0 1px 2px rgb(50 40 24/.35),0 18px 30px -12px rgb(50 40 24/.5);transition:transform .25s,box-shadow .25s}
.tp .print:hover{transform:translateY(-4px);box-shadow:0 2px 3px rgb(50 40 24/.3),0 30px 40px -16px rgb(50 40 24/.5)}
.tp :focus-visible{outline:3px solid #1c4f9c;outline-offset:4px}
.tp .print img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}.tp .print span{display:block;padding:.8rem .25rem 1rem;font-weight:600}
.tp .one{max-width:80rem}
.tp .one img{display:block;width:100%;height:min(66svh,44rem);object-fit:cover;box-shadow:0 30px 50px -20px rgb(50 40 24/.6)}
.tp .one h2{margin:1.5rem 0 .4rem;font-size:clamp(2.4rem,6vw,5rem)}.tp .one p{margin:0 0 1.25rem;font-size:1.25rem}
.tp .back{background:#1c1a16;color:#f6f2ea;border-radius:99px;min-height:46px;padding:0 1.4rem}
::view-transition-group(tp-print){animation-duration:.6s;animation-timing-function:cubic-bezier(.65,0,.25,1)}
::view-transition-old(tp-print){display:none}::view-transition-new(tp-print){animation:none;height:100%;width:100%;object-fit:cover}
::view-transition-old(root){animation:tp-out .18s ease-in both}::view-transition-new(root){animation:tp-in .34s .26s ease-out both}
@keyframes tp-out{to{opacity:0}}@keyframes tp-in{from{opacity:0}}
@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
</style><div class="stage"></div>`;
  element.append(root);
  const stage = root.querySelector('.stage');
  let open = null, last = 0;
  const wall = () => `<h2>Six views (sample)</h2><ul>${prints.map((p, i) => `<li><button class="print" data-i="${i}"><img alt="" src="${esc(p.picture)}"><span>${esc(p.title)}</span></button></li>`).join('')}</ul>`;
  const one = (p) => `<div class="one"><img alt="" src="${esc(p.picture)}"><h2 tabindex="-1">${esc(p.title)}</h2><p>${esc(p.text)}</p><button class="back">Back to all six</button></div>`;
  stage.innerHTML = wall();
  /** Shows print i, or the wall for null. The picture that is chosen carries the same transition name on both sides. */
  function show(i) {
    const from = i === null ? stage.querySelector('.one img') : stage.querySelector(`[data-i="${i}"] img`);
    const swap = () => {
      if (from) from.style.viewTransitionName = '';
      stage.innerHTML = i === null ? wall() : one(prints[i]);
      const to = i === null ? stage.querySelector(`[data-i="${last}"] img`) : stage.querySelector('.one img');
      to.style.viewTransitionName = 'tp-print';
      open = i; if (i !== null) last = i;
      root.scrollIntoView({ block: 'start', behavior: 'instant' });
      stage.querySelector(i === null ? `[data-i="${last}"]` : 'h2').focus({ preventScroll: true });
      root.dispatchEvent(new CustomEvent('travelling-print:change', { bubbles: true, detail: { id: i === null ? null : prints[i].id } }));
      return to.decode().catch(() => {});
    };
    if (!document.startViewTransition || still.matches) return swap(), null;
    if (from) from.style.viewTransitionName = 'tp-print';
    const t = document.startViewTransition(swap);
    t.finished.finally(() => { for (const img of stage.querySelectorAll('img')) img.style.viewTransitionName = ''; });
    return t;
  }
  const click = (e) => { const b = e.target.closest('.print'); if (b) show(+b.dataset.i); else if (e.target.closest('.back')) show(null); };
  const key = (e) => { if (e.key === 'Escape' && open !== null) show(null); };
  root.addEventListener('click', click); root.addEventListener('keydown', key);
  return { show, destroy() { root.remove(); } };
}

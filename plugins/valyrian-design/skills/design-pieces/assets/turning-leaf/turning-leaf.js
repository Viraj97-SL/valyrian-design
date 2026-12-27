// A flip board on two brass rings. Turning to another page lifts the leaf over the rings (View Transitions); without support it simply changes.
const PAGES = [ // sample: a made-up restaurant
  { title: 'The room', text: 'Ten tables and a counter by the fire.', picture: './1.webp' },
  { title: 'The table', text: 'Linen, stoneware, bread before anything.', picture: './2.webp' },
  { title: 'Supper', text: 'Three courses, chosen that morning.', picture: './3.webp' },
  { title: 'After', text: 'Stay as long as the candle lasts.', picture: './4.webp' },
];

export function mount(element, options = {}) {
  const pages = options.pages ?? PAGES;
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'tl';
  root.innerHTML = `<style>
@font-face{font-family:"Tl Serif";src:url("${url('./besley.woff2')}") format("woff2");font-weight:400 900;font-display:swap}
.tl{min-height:100vh;min-height:100svh;display:grid;place-content:center;justify-items:center;gap:1.5rem;padding:2rem 1rem;box-sizing:border-box;background:radial-gradient(110% 90% at 25% 0,#6b7b73,#56655e 55%,#414e48);color:#f5f1e8;font:400 1.0625rem/1.5 "Tl Serif",Georgia,serif}
.tl .board{position:relative;width:min(46rem,calc(100vw - 2rem),96svh)}
.tl .leaf{background:url("${url('./paper.webp')}");color:#1d1c18;border-radius:6px;padding:2.75rem clamp(.75rem,2.5vw,1.25rem) 1rem;box-shadow:0 2px 3px rgb(10 16 14/.4),0 30px 50px -18px rgb(10 16 14/.7)}
.tl .board::before,.tl .board::after{content:"";position:absolute;left:5px;right:5px;bottom:-5px;height:12px;background:url("${url('./paper.webp')}");filter:brightness(.82);border-radius:0 0 6px 6px;z-index:-1}
.tl .board::after{left:11px;right:11px;bottom:-10px;filter:brightness(.66);z-index:-2}
.tl .board{isolation:isolate}
.tl img.p{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}
.tl h2{margin:1rem 0 .2rem;font-size:clamp(1.6rem,4vw,2.4rem);font-weight:650;line-height:1.15}.tl .leaf p{margin:0}
.tl .rings{position:absolute;inset:-1.4rem 0 auto;display:flex;justify-content:space-between;padding:0 16%;view-transition-name:tl-rings;pointer-events:none}
.tl .rings i{width:2.6rem;height:4.6rem;background:url("${url('./ring.webp')}") center/contain no-repeat}
.tl nav{display:flex;gap:1rem;align-items:center}
.tl button{font:inherit;min-height:48px;min-width:7rem;border-radius:99px;border:1px solid #f5f1e8;background:transparent;color:inherit;cursor:pointer}
.tl button:hover{background:#f5f1e8;color:#1d1c18}.tl button:focus-visible{outline:3px solid #ffd58a;outline-offset:3px}
::view-transition-group(tl-leaf),::view-transition-group(tl-rings){animation:none}
::view-transition-group(tl-rings){z-index:3}
::view-transition-image-pair(tl-leaf){isolation:auto}
::view-transition-old(tl-leaf),::view-transition-new(tl-leaf){mix-blend-mode:normal;transform-origin:50% 0;animation-duration:.8s}
html[data-tl="on"]::view-transition-old(tl-leaf){z-index:2;animation-name:tl-up;animation-timing-function:cubic-bezier(.45,.05,.55,.95);animation-fill-mode:both}
html[data-tl="on"]::view-transition-new(tl-leaf){z-index:1;animation-name:tl-under;animation-fill-mode:both}
html[data-tl="back"]::view-transition-old(tl-leaf){z-index:1;animation-name:tl-under-out;animation-fill-mode:both}
html[data-tl="back"]::view-transition-new(tl-leaf){z-index:2;animation-name:tl-up;animation-direction:reverse;animation-timing-function:cubic-bezier(.45,.05,.55,.95);animation-fill-mode:both}
@keyframes tl-up{0%{transform:perspective(1600px) rotateX(0);filter:brightness(1);opacity:1}55%{filter:brightness(1.03)}85%{opacity:1}100%{transform:perspective(1600px) rotateX(128deg);filter:brightness(.8);opacity:0}}
@keyframes tl-under{0%{filter:brightness(.62)}70%,100%{filter:brightness(1)}}
@keyframes tl-under-out{0%,30%{filter:brightness(1)}100%{filter:brightness(.62)}}
</style><div class="board"><div class="leaf" aria-live="polite"><img class="p" alt="" src=""><h2></h2><p></p></div><div class="rings" aria-hidden="true"><i></i><i></i></div></div>
<nav aria-label="Turn the board"><button data-d="-1">Back</button><span></span><button data-d="1">Next</button></nav>`;
  element.append(root);
  const q = (s) => root.querySelector(s);
  const leaf = q('.leaf'), img = q('img.p');
  let at = 0;
  function fill() {
    const p = pages[at];
    img.src = url(p.picture); img.alt = p.title; q('h2').textContent = p.title; q('.leaf p').textContent = p.text;
    q('nav span').textContent = `${at + 1} of ${pages.length}`;
  }
  fill();
  function go(i) {
    const next = (i + pages.length) % pages.length, back = i < at;
    const swap = () => { at = next; fill(); root.dispatchEvent(new CustomEvent('turning-leaf:change', { bubbles: true, detail: { page: at } })); return img.decode().catch(() => {}); };
    if (!document.startViewTransition || still.matches) return swap(), null;
    document.documentElement.dataset.tl = back ? 'back' : 'on';
    leaf.style.viewTransitionName = 'tl-leaf';
    const t = document.startViewTransition(swap);
    t.finished.finally(() => { leaf.style.viewTransitionName = ''; delete document.documentElement.dataset.tl; });
    return t;
  }
  const click = (e) => { const b = e.target.closest('button'); if (b) go(at + +b.dataset.d); };
  root.addEventListener('click', click);
  return { go, destroy() { root.remove(); } };
}

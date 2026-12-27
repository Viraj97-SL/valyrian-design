// A pen that comes apart as the page is scrolled. A camera goes to the part being described; each part is a baked
// render, sharper for the parts that are seen close, and moved along the pen's own axis.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const own = (f) => new URL(f, import.meta.url).href;
// where each picture sits in the layout frame the renders share: x, y, width, height
const BOX = { cap: [320, 250, 1010, 470], nib: [500, 270, 820, 390], converter: [990, 290, 810, 320], barrel: [900, 255, 1175, 425] };
const ORDER = ['converter', 'nib', 'barrel', 'cap']; // back to front: the barrel hides the converter until it slides off
// one view a chapter: how far each part has moved, the stretch of the frame to look at, and how much of the width it takes
const VIEWS = [
  { off: { cap: 0, nib: 0, converter: 0, barrel: 0 }, see: [445, 1882], fill: .82 },
  { off: { cap: -850, nib: 0, converter: 0, barrel: 420 }, see: [560, 880], fill: .82 },
  { off: { cap: -1100, nib: -120, converter: 0, barrel: 640 }, see: [458, 2522], fill: .9 },
  { off: { cap: -1300, nib: -560, converter: 170, barrel: 1050 }, see: [1295, 1800], fill: .76 },
];
// on a phone, the chapter with three parts puts them in rows instead: each one's centre in the layout, and its row
const ROWS = { nib: [856, -250], converter: [1377, 0], barrel: [1487, 250] };
const CHAPTERS = [
  { title: 'A pen in four parts', text: 'Scroll, and it comes apart on the desk. Sample copy for a made-up maker.' },
  { title: 'The nib', text: 'Gold plate on steel, engraved by hand, split to carry the ink. Sample text.' },
  { title: 'Barrel off', text: 'It unscrews from the grip on a brass thread, and the ink is underneath. Sample text.' },
  { title: 'The converter', text: 'Fill it from any bottle. Turn the piston, wipe the nib, write. Sample text.' },
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/**
 * Where a scroll share from 0 to 1 is: the view it is moving from, how far to the next (0 to 1), and whose words show.
 * Each move takes most of its stretch and the next starts soon after; the words change only when the part has settled.
 */
export function timeline(share, chapters = VIEWS.length) {
  const s = clamp(share) * (chapters - 1), from = Math.min(chapters - 2, Math.floor(s));
  const move = ease(clamp((s - from) / .85));
  return { from, move, words: move > .99 ? from + 1 : from };
}

export function mount(element, options = {}) {
  const chapters = options.chapters ?? CHAPTERS;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'ta';
  root.innerHTML = `<style>
@font-face{font-family:"Ta Serif";src:url("${own('literata.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.ta{position:relative;height:380vh;background:#c4a070;color:#1c1408;font:400 1.3rem/1.5 "Ta Serif",Georgia,serif}
.ta .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:radial-gradient(120% 90% at 20% 0%,#d9b988,#c4a070 55%,#a98656)}
.ta .rig{position:absolute;left:50%;top:40%;width:0;height:0}
.ta .rig img{position:absolute;left:0;top:0;max-width:none;display:block;transform-origin:0 0}
.ta .say{position:absolute;left:clamp(1.25rem,6vw,6rem);bottom:clamp(1.5rem,7vh,5rem);max-width:34rem;right:1.25rem}
.ta h2{font:650 clamp(2.2rem,4.4vw,4rem)/1.08 "Ta Serif",Georgia,serif;margin:0 0 .6rem;letter-spacing:-.01em}
.ta p{margin:0}.ta .n{display:block;margin-bottom:.4rem;font-size:1.25rem}
.ta .flat{display:none}
@media (max-width:640px){.ta{font-size:1.25rem}.ta h2{font-size:2.2rem}.ta .rig{top:34%}}
@media (prefers-reduced-motion:reduce){.ta{height:auto}.ta .view{position:relative;height:auto;padding-bottom:1px}.ta .rig{position:relative;display:block;left:0;top:0;height:min(56vw,30rem);width:100%}.ta .view{overflow:hidden}.ta .say{display:none}.ta .flat{display:block;padding:1rem 1.25rem 3rem;max-width:40rem;margin:0 auto}}
</style><div class="view"><div class="rig" aria-hidden="true">${ORDER.map((n) => `<img data-p="${n}" alt="" src="${own(`${n}.webp`)}">`).join('')}</div>
<div class="say" aria-hidden="true"><span class="n"></span><h2></h2><p></p></div>
<div class="flat">${chapters.map((c) => `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>`).join('')}</div></div>`;
  // the moving words are a picture of the list; a screen reader gets the list, whole, at any scroll position
  const flat = root.querySelector('.flat');
  if (!still.matches) flat.style.cssText = 'display:block;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  element.append(root);
  const view = root.querySelector('.view'), rig = root.querySelector('.rig'), imgs = [...rig.children], say = root.querySelector('.say');
  let raf = 0, shown = -1;
  /** The camera and the parts for one view, in this window. */
  function frame(v, W, tall, whole) {
    const rows = tall && v === 2 && !whole;
    const at = {};
    for (const n of ORDER) at[n] = { x: BOX[n][0] + VIEWS[v].off[n], y: BOX[n][1] - 362 };
    let [x0, x1] = VIEWS[v].see;
    if (rows) {
      for (const [n, [cx, row]] of Object.entries(ROWS)) at[n] = { x: BOX[n][0] + (1200 - cx), y: BOX[n][1] - 362 + row };
      at.cap.x = -2000; x0 = 780; x1 = 1620;
    }
    return { at, k: (tall ? .92 : VIEWS[v].fill) * W / (x1 - x0), cx: (x0 + x1) / 2 };
  }
  function draw() {
    raf = 0;
    const r = root.getBoundingClientRect(), flatly = still.matches;
    const W = rig.parentElement.clientWidth, tall = W / innerHeight < .8;
    const t = flatly ? { from: 0, move: 0, words: 0 } : timeline(-r.top / Math.max(1, r.height - innerHeight), chapters.length);
    const a = frame(t.from, W, tall, flatly), b = frame(t.from + 1, W, tall, flatly);
    const k = Math.exp(mix(Math.log(a.k), Math.log(b.k), t.move)), cx = mix(a.cx, b.cx, t.move);
    rig.style.left = flatly ? '0' : '50%';
    for (const img of imgs) {
      const n = img.dataset.p, [, , w, h] = BOX[n];
      const x = (mix(a.at[n].x, b.at[n].x, t.move) - cx) * k + (flatly ? W / 2 : 0), y = mix(a.at[n].y, b.at[n].y, t.move) * k + (flatly ? rig.clientHeight / 2 : 0);
      img.style.width = `${w * k}px`; img.style.height = `${h * k}px`; img.style.transform = `translate3d(${x}px,${y}px,0)`;
    }
    if (t.words !== shown) {
      shown = t.words;
      const c = chapters[shown];
      say.querySelector('h2').textContent = c.title; say.querySelector('p').textContent = c.text;
      say.querySelector('.n').textContent = `${shown + 1} of ${chapters.length}`;
      root.dispatchEvent(new CustomEvent('taken-apart:chapter', { bubbles: true, detail: { chapter: shown } }));
    }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(wake); ro.observe(view);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); cancelAnimationFrame(raf); root.remove(); } };
}

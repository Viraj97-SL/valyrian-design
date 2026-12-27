// A pen that comes apart as the page is scrolled, in four chapters. The parts are baked renders moved along the pen's axis.
const BOX = { cap: [348, 277, 955, 418], nib: [534, 299, 754, 325], converter: [1016, 314, 770, 269], barrel: [928, 283, 1119, 367] };
const ORDER = ['converter', 'nib', 'barrel', 'cap']; // back to front: the barrel hides the converter until it slides off
const AT = [ // offset of each part in render pixels, per chapter
  { cap: 0, nib: 0, converter: 0, barrel: 0 },
  { cap: -720, nib: 0, converter: 0, barrel: 0 },
  { cap: -900, nib: -120, converter: -120, barrel: 640 },
  { cap: -1050, nib: -250, converter: 190, barrel: 1060 },
];
// on a phone: the chapter in which each part leaves, and the row it goes to
const OUT_AT = { cap: 0, barrel: 1, converter: 2, nib: 2 };
const ROW = { cap: -480, nib: -160, converter: 160, barrel: 480 };
const CHAPTERS = [
  { title: 'A pen in four parts', text: 'Scroll, and it comes apart on the desk. Sample copy for a made-up maker.' },
  { title: 'The nib', text: 'Gold-plated steel, slit to carry ink by capillary action. Sample text.' },
  { title: 'Barrel off', text: 'It unscrews from the grip. A brass thread, so it stays true. Sample text.' },
  { title: 'The converter', text: 'Refill from any bottle. Twist the piston, wipe the nib, write. Sample text.' },
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

export function mount(element, options = {}) {
  const chapters = options.chapters ?? CHAPTERS;
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'ta';
  root.innerHTML = `<style>
@font-face{font-family:"Ta Serif";src:url("${url('./cormorantgaramond.woff2')}") format("woff2");font-weight:300 700;font-display:swap}
.ta{position:relative;height:420vh;background:#c4a070;color:#1c1408;font:600 1.4rem/1.4 "Ta Serif",Georgia,serif}
.ta .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:radial-gradient(120% 90% at 20% 0%,#d9b988,#c4a070 55%,#a98656)}
.ta .rig{position:absolute;left:50%;top:44%;width:0;height:0}
.ta .rig img{position:absolute;max-width:none;display:block}
.ta .say{position:absolute;left:clamp(1.25rem,6vw,6rem);bottom:clamp(2rem,8vh,6rem);max-width:30rem;right:1.25rem}
.ta h2{font:600 clamp(2.4rem,5.4vw,5rem)/1 "Ta Serif",Georgia,serif;margin:0 0 .6rem}
.ta p{margin:0}.ta .n{display:block;margin-bottom:.6rem;font-size:1.2rem}
.ta .list{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-aspect-ratio:4/5){.ta .rig{top:38%}.ta .say{bottom:1.5rem}.ta h2{font-size:2.3rem}.ta p{font-size:1.25rem}}
@media (prefers-reduced-motion:reduce){.ta{height:auto}.ta .view{position:relative}}
</style><div class="view"><div class="rig" aria-hidden="true">${ORDER.map((n) => `<img data-p="${n}" alt="" src="${url(`./${n}.webp`)}">`).join('')}</div>
<div class="say"><span class="n"></span><h2></h2><p></p></div></div><div class="list">${chapters.map((c) => `<h3>${c.title}</h3><p>${c.text}</p>`).join('')}</div>`;
  element.append(root);
  const view = root.querySelector('.view'), rig = root.querySelector('.rig'), imgs = [...rig.children], say = root.querySelector('.say');
  let raf = 0, shown = -1;
  function draw() {
    raf = 0;
    const r = root.getBoundingClientRect(), n = chapters.length - 1;
    const p = still.matches ? 1 : clamp(-r.top / Math.max(1, r.height - innerHeight));
    const s = p * n, i = Math.min(n - 1, Math.floor(s)), t = ease(clamp((s - i - .18) / .64));
    const off = {};
    for (const k of ORDER) off[k] = AT[i][k] + (AT[i + 1][k] - AT[i][k]) * t;
    const tall = view.clientWidth / view.clientHeight < .8;
    const at = {};
    let k, cx, cy = 420;
    if (tall) { // a phone: each part leaves for a row of its own, so it stays large
      let span = 0;
      for (const n of ORDER) {
        const [x, y, w, h] = BOX[n], u = ease(clamp((s - OUT_AT[n] - .18) / .64));
        at[n] = [x + (1197 - (x + w / 2)) * u, y + (420 + ROW[n] - (y + h / 2)) * u];
        span = Math.max(span, Math.abs(at[n][0] - 1197), Math.abs(at[n][0] + w - 1197));
      }
      k = Math.min(view.clientWidth * .47 / span, view.clientHeight * .5 / 1300); cx = 1197;
    } else { // wide: the camera pulls back as the parts spread along the pen's axis
      for (const n of ORDER) at[n] = [BOX[n][0] + off[n], BOX[n][1]];
      const seen = p < .02 ? ['cap', 'barrel'] : ORDER;
      const x0 = Math.min(...seen.map((n) => at[n][0])), x1 = Math.max(...seen.map((n) => at[n][0] + BOX[n][2]));
      k = Math.min(view.clientWidth * .94 / (x1 - x0), .85); cx = (x0 + x1) / 2;
    }
    for (const img of imgs) {
      const n = img.dataset.p, [, , w, h] = BOX[n];
      img.style.width = `${w * k}px`; img.style.height = `${h * k}px`;
      img.style.transform = `translate3d(${(at[n][0] - cx) * k}px,${(at[n][1] - cy) * k}px,0)`;
      img.style.left = '0'; img.style.top = '0';
    }
    const c = Math.round(s);
    if (c !== shown) {
      shown = c;
      say.querySelector('h2').textContent = chapters[c].title; say.querySelector('p').textContent = chapters[c].text;
      say.querySelector('.n').textContent = `${c + 1} of ${chapters.length}`;
      root.dispatchEvent(new CustomEvent('taken-apart:chapter', { bubbles: true, detail: { chapter: c } }));
    }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(wake); ro.observe(view);
  still.addEventListener('change', wake);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); still.removeEventListener('change', wake); cancelAnimationFrame(raf); root.remove(); } };
}

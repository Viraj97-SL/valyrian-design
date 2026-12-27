// A mounted print that opens to the full width of the window as it is scrolled.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const own = (f) => new URL(f, import.meta.url).href;
const DATA = { // sample: a made-up small hotel
  title: 'The window in room two', text: 'Open it before the kettle. Sample picture and copy.',
  picture: own('view.webp'), alt: 'A bedroom with a window open over a calm sea', after: 'Rooms from £96 a night (sample price).',
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

/** The size the picture opens to: the window, unless the picture has fewer pixels than that. */
export function opening(W, H, naturalWidth, naturalHeight) {
  return { w: Math.min(W, naturalWidth || W), h: Math.min(H, naturalHeight || H) };
}

export function mount(element, options = {}) {
  const d = { ...DATA, ...options };
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'op';
  root.innerHTML = `<style>
@font-face{font-family:"Op Sans";src:url("${url('./bricolagegrotesque.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.op{position:relative;height:300vh;background:#e9e3d8;color:#1d1b17;font:400 1.125rem/1.5 "Op Sans",system-ui,sans-serif}
.op .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:linear-gradient(170deg,#f1ece3,#e9e3d8 55%,#d9d2c4)}
.op header{position:absolute;inset:0 1.25rem auto;text-align:center;padding-top:clamp(1.5rem,7vh,5rem)}
.op h2{margin:0;font-size:clamp(2rem,4.6vw,4.2rem);font-weight:650;line-height:1.05;text-wrap:balance}.op header p{margin:.6rem 0 0}
.op .mount{position:absolute;background:url("${url('./paper.webp')}");box-shadow:0 1px 2px rgb(60 48 30/.3),0 30px 60px -18px rgb(60 48 30/.45)}
.op .pic{position:absolute;inset:0;overflow:hidden}
.op .pic img{position:absolute;max-width:none}
.op .after{position:absolute;left:clamp(1rem,4vw,4rem);bottom:clamp(1rem,5vh,3rem);margin:0;padding:.9rem 1.2rem;background:#f6f2ea;border-radius:4px;box-shadow:0 8px 24px -8px rgb(30 22 10/.5);max-width:calc(100% - 4rem)}
@media (prefers-reduced-motion:reduce){.op{height:auto}.op .view{position:relative}}
</style><div class="view"><header><h2>${esc(d.title)}</h2><p>${esc(d.text)}</p></header><div class="mount"></div><div class="pic"><img alt="${esc(d.alt)}" src="${esc(d.picture)}"></div><p class="after">${esc(d.after)}</p></div>`;
  element.append(root);
  const q = (s) => root.querySelector(s);
  const view = q('.view'), mountEl = q('.mount'), pic = q('.pic'), img = q('.pic img'), head = q('header'), after = q('.after');
  let raf = 0;
  function draw() {
    raf = 0;
    const W = view.clientWidth, H = view.clientHeight, r = root.getBoundingClientRect();
    const p = still.matches ? 0 : ease(clamp((-r.top / Math.max(1, r.height - innerHeight) - .06) / .78));
    const ratio = img.naturalWidth / img.naturalHeight || 1.5;
    // the print at rest: 3:2 on wide screens, 4:5 on a phone
    const shape = W > H ? 1.5 : .8, w0 = Math.min(W * (W > H ? .46 : .78), H * .5 * shape), h0 = w0 / shape;
    const x0 = (W - w0) / 2, y0 = H * .34 + (H * .6 - h0) / 2;
    // it opens as far as the window, and never past the picture's own pixels
    const w1 = opening(W, H, img.naturalWidth, img.naturalHeight);
    const x = x0 + ((W - w1.w) / 2 - x0) * p, y = y0 + ((H - w1.h) / 2 - y0) * p, w = w0 + (w1.w - w0) * p, h = h0 + (w1.h - h0) * p;
    pic.style.clipPath = `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px)`;
    const full = Math.max(w1.w, w1.h * ratio), rest = Math.max(w0, h0 * ratio), iw = rest + (full - rest) * p;
    img.style.width = `${iw}px`;
    // keep the window of the room (about 60% across) in view while the crop changes
    const focus = .62, ix = Math.min(x, Math.max(x + w - iw, x + w / 2 - iw * focus));
    img.style.left = `${ix}px`; img.style.top = `${y + (h - iw / ratio) / 2}px`;
    const m = Math.max(10, Math.min(26, w0 * .035));
    Object.assign(mountEl.style, { left: `${x - m}px`, top: `${y - m}px`, width: `${w + 2 * m}px`, height: `${h + (2 + p) * m}px` });
    head.style.transform = `translateY(${-p * H * .2}px)`; head.style.opacity = String(clamp(1 - p * 3.2));
    after.style.opacity = still.matches ? '1' : String(clamp((p - .35) / .2));
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(wake); ro.observe(view); img.addEventListener('load', wake);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); cancelAnimationFrame(raf); root.remove(); } };
}

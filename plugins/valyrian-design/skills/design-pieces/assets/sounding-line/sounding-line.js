// A sounding line going down through water: the page is scrolled, the lead sinks, one number changes and the sea answers it.
const DATA = { // sample: a made-up harbour survey
  title: 'Off Pellmarsh quay',
  intro: 'Scroll to let the line run out. Sample survey, not for navigation.',
  depth: 42,
  marks: [
    { at: 4, title: 'Moorings', text: 'Small boats swing here.' },
    { at: 11, title: 'Weed line', text: 'The last of the long weed.' },
    { at: 19, title: 'Old chain', text: 'Keep anchors clear.' },
    { at: 28, title: 'The channel edge', text: 'The bank falls away.' },
    { at: 36, title: 'Cold water', text: 'Divers turn back here.' },
  ],
  bottom: 'Bottom. Shell and sand came up on the lead.',
};
// the water's colour by depth, as a share of the whole drop
const WATER = [[0, [31, 111, 124]], [.25, [20, 83, 100]], [.5, [13, 62, 81]], [.75, [10, 46, 63]], [1, [8, 34, 47]]];
const clamp = (v) => Math.min(1, Math.max(0, v));

/** Depth in metres for a scroll share from 0 to 1. The line rests for a moment at each end. */
export const depthAt = (share, max) => clamp((share - .03) / .9) * max;
export function colourAt(t) {
  const i = Math.max(1, WATER.findIndex(([s]) => s >= clamp(t)));
  const [a, p] = WATER[i - 1], [b, q] = WATER[i], u = clamp((t - a) / (b - a));
  return p.map((v, k) => Math.round(v + (q[k] - v) * u));
}

export function mount(element, options = {}) {
  const d = { ...DATA, ...options };
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'sl';
  root.innerHTML = `<style>
@font-face{font-family:"Sl Sans";src:url("${url('./familjengrotesk.woff2')}") format("woff2");font-weight:400 700;font-display:swap}
.sl{position:relative;height:600vh;background:#08222f;color:#fff;font:400 1.25rem/1.45 "Sl Sans",system-ui,sans-serif}
.sl .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;--x:66%}
.sl .surface,.sl .bed{position:absolute;left:0;width:100%;object-fit:cover}
.sl .surface{top:0;height:72%;object-position:50% 0;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}
.sl .bed{bottom:0;height:74%;object-position:50% 100%;-webkit-mask-image:linear-gradient(transparent,#000 34%);mask-image:linear-gradient(transparent,#000 34%)}
.sl .motes{position:absolute;inset:0;background:url("${url('./motes.webp')}");pointer-events:none}.sl .motes.far{background-size:360px;opacity:.5}
.sl .thing{position:absolute;pointer-events:none;-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)}
.sl .shade{position:absolute;left:var(--x);width:calc(var(--lh)*.55);height:calc(var(--lh)*.09);transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,rgb(3 16 20/.75),transparent)}
.sl .line{position:absolute;left:var(--x);top:0;width:var(--rw);margin-left:calc(var(--rw)/-2);background:url("${url('./rope.webp')}") repeat-y;background-size:100% auto}
.sl .lead{position:absolute;left:var(--x);transform:translateX(-50%);height:var(--lh)}
.sl .read{position:absolute;right:calc(100% - var(--x) + 3.2rem);white-space:nowrap;font-weight:600;font-size:clamp(3.2rem,9vw,8.5rem);line-height:1;letter-spacing:-.02em;padding:.1em .15em;border-radius:10px;text-shadow:0 2px 24px rgb(2 20 28/.6)}
.sl .read small{font-size:.35em;font-weight:500;margin-left:.15em}
.sl .m{position:absolute;left:clamp(1rem,7vw,7rem);max-width:min(20rem,calc(var(--x) - 3rem));border-top:2px solid rgb(255 255 255/.75);padding-top:.6rem}
.sl .m b{display:block;font-size:1.5rem;font-weight:600}
.sl header{position:absolute;left:clamp(1rem,7vw,7rem);bottom:clamp(1.5rem,9vh,6rem);max-width:min(30rem,calc(var(--x) - 3rem))}
.sl h2{margin:0 0 .6rem;font-size:clamp(2.2rem,4.6vw,4rem);line-height:1.05;font-weight:600}.sl header p{margin:0}
.sl .end{position:absolute;left:clamp(1rem,7vw,7rem);bottom:clamp(1.5rem,9vh,6rem);max-width:min(26rem,calc(var(--x) - 3rem));margin:0;background:rgb(5 24 32/.86);border-radius:6px;padding:.9rem 1.2rem;font-size:1.5rem;font-weight:600}
.sl .list{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-width:640px){.sl .view{--x:80%}.sl .read{right:auto;left:clamp(1rem,7vw,7rem);top:6svh!important;font-size:4.5rem}.sl .m{font-size:1.1rem}.sl .m b{font-size:1.25rem}}
@media (prefers-reduced-motion:reduce){.sl{height:auto}.sl .view{position:static;height:auto;overflow:visible;padding:2rem 1.25rem;background:#0d3e51}.sl .view>:not(header,.list,.bed){display:none}.sl .bed{position:static;display:block;height:auto;max-height:50svh;margin:0 0 1.5rem;transform:none!important;-webkit-mask-image:none;mask-image:none;border-radius:8px}.sl header{position:static}.sl .list{position:static;width:auto;height:auto;clip-path:none;margin:1.5rem 0 0;padding-left:1.2rem}}
</style><div class="view">
<img class="bed" alt="" src="${url('./bed.webp')}"><img class="surface" alt="" src="${url('./surface.webp')}">
<img class="thing" data-at="11" data-side="left" alt="" src="${url('./frond.webp')}"><img class="thing" data-at="19" data-side="right" alt="" src="${url('./chain.webp')}"><div class="motes far"></div><div class="motes near"></div><div class="marks" aria-hidden="true"></div>
<div class="shade"></div><div class="line"></div><img class="lead" alt="" src="${url('./lead.webp')}"><div class="read" aria-hidden="true"><span>0.0</span><small>m</small></div>
<header><h2>${d.title}</h2><p>${d.intro}</p></header><p class="end" aria-hidden="true">${d.bottom}</p>
<ol class="list">${d.marks.map((m) => `<li><b>${m.at} metres. ${m.title}.</b> ${m.text}</li>`).join('')}<li><b>${d.depth} metres.</b> ${d.bottom}</li></ol></div>`;
  element.append(root);
  const q = (s) => root.querySelector(s);
  const view = q('.view'), surface = q('.surface'), bed = q('.bed'), far = q('.far'), near = q('.near'), line = q('.line'), lead = q('.lead'), read = q('.read'), number = q('.read span'), head = q('header'), end = q('.end');
  const things = [...root.querySelectorAll('.thing')], shade = q('.shade');
  const marks = d.marks.map((m) => {
    const node = document.createElement('div');
    node.className = 'm'; node.innerHTML = `<b>${m.at} m. ${m.title}</b>${m.text}`;
    q('.marks').append(node); return node;
  });
  let raf = 0, told = -1;
  function draw() {
    raf = 0;
    const H = view.clientHeight, r = root.getBoundingClientRect();
    const depth = depthAt(-r.top / Math.max(1, r.height - innerHeight), d.depth), t = depth / d.depth;
    const ppm = H / 11; // to scale: the window shows eleven metres of water
    const landing = clamp((depth - d.depth + 4) / 4);
    const tip = H * (.66 + .14 * landing), lh = Math.min(H * .34, 300);
    view.style.background = `rgb(${colourAt(t)})`;
    view.style.setProperty('--lh', `${lh}px`); view.style.setProperty('--rw', `${lh * .066}px`);
    surface.style.transform = `translateY(${-depth * ppm * .8}px)`; surface.style.opacity = String(clamp(1 - depth / 12));
    bed.style.transform = `translateY(${(d.depth - depth) * ppm}px)`;
    far.style.backgroundPositionY = `${-depth * ppm * .45}px`; near.style.backgroundPositionY = `${-depth * ppm}px`;
    lead.style.top = `${tip - lh}px`; line.style.height = `${tip - lh + lh * .03}px`;
    read.style.top = `${tip - lh * .62}px`; number.textContent = depth.toFixed(1);
    read.style.background = `rgb(5 24 32 / ${.82 * landing})`; // the number stays readable over pale sand
    for (const img of things) { // what the lead passes on the way down
      const left = img.dataset.side === 'left', y = tip + (+img.dataset.at - depth) * ppm;
      img.style.top = `${y - H * .3}px`; img.style[left ? 'left' : 'right'] = '0'; img.style.width = left ? 'min(34%,30rem)' : 'min(52%,48rem)';
      img.hidden = y - H * .3 > H || y + H * .8 < 0;
    }
    shade.style.top = `${tip}px`; shade.style.opacity = String(clamp((depth - d.depth + 1.2) / 1.2));
    d.marks.forEach((m, i) => {
      const y = tip + (m.at - depth) * ppm;
      marks[i].style.top = `${y}px`; marks[i].style.opacity = String(y < H * .2 ? clamp((y / H - .06) / .14) : 1);
      marks[i].hidden = depth < 2.2 || y > H || y < 0;
    });
    head.style.opacity = String(clamp(1 - depth / 2)); head.style.visibility = depth < 2 ? 'visible' : 'hidden'; end.style.opacity = String(clamp((t - .97) / .03));
    const whole = Math.round(depth);
    if (whole !== told) { told = whole; root.dispatchEvent(new CustomEvent('sounding-line:depth', { bubbles: true, detail: { depth: whole } })); }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(wake); ro.observe(view);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); cancelAnimationFrame(raf); root.remove(); } };
}

// One measure travelled from end to end. By default a sounding line: the page is scrolled, the lead sinks, one number
// changes and the place answers it, until the lead lands. Give it another unit, range, marks and pictures and it is a
// climb, a thermometer or a price.
const own = (f) => new URL(f, import.meta.url).href;
const DATA = { // sample: a made-up harbour survey
  title: 'Off Pellmarsh quay',
  intro: 'Scroll to let the line run out. Sample survey, not for navigation.',
  unit: 'm', from: 0, to: 42,
  span: 11,          // units of the measure that the window shows at once: everything is drawn to this scale
  decimals: 1,
  direction: 'down', // or 'up': the marker climbs and the marks come from above
  marks: [
    { at: 4, title: 'Moorings', text: 'Small boats swing here.' },
    { at: 11, title: 'Weed line', text: 'The last of the long weed.' },
    { at: 19, title: 'Old chain', text: 'Keep anchors clear.', picture: own('chain.webp') },
    { at: 27, title: 'Crab pot', text: 'Lost on the ledge last winter.' },
    { at: 36, title: 'Cold water', text: 'Divers turn back here.' },
  ],
  bottom: 'Bottom. Shell and sand came up on the lead.',
  // start and end fill the window at the two ends, side runs beside the whole measure, weight hangs from cord,
  // dust is thrown up on arrival. Any of them may be null.
  pictures: { start: own('surface.webp'), end: own('bed.webp'), side: own('wall.webp'), weight: own('lead.webp'), cord: own('rope.webp'), dust: own('puff.webp'), specks: own('motes.webp'), still: own('rest.webp') },
  // the ground colour by share of the way; white lettering must read on every one
  colours: [[0, [31, 111, 124]], [.25, [20, 83, 100]], [.5, [13, 62, 81]], [.75, [10, 46, 63]], [1, [8, 34, 47]]],
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Where a scroll share from 0 to 1 is: how far along the measure (0 to 1), and how far through the arrival. */
export function travel(share) {
  const run = clamp((share - .02) / .84), land = clamp((share - .88) / .1);
  return { run: run * .97 + .03 * ease(clamp(land / .4)), land };
}
/** The reading for a share of the way. `to` may be below `from`, for a measure that counts down. */
export const valueAt = (run, from, to) => from + (to - from) * clamp(run);
/** Where on the screen a mark sits: below the marker while it is still ahead going down, above it going up. */
export const markY = (at, value, from, direction, unit, tip) => tip + (direction === 'up' ? -1 : 1) * (Math.abs(at - from) - Math.abs(value - from)) * unit;
export function colourAt(t, stops = DATA.colours) {
  const i = Math.max(1, stops.findIndex(([s]) => s >= clamp(t)));
  const [a, p] = stops[i - 1], [b, q] = stops[i], u = clamp((t - a) / (b - a));
  return p.map((v, k) => Math.round(v + (q[k] - v) * u));
}

export function mount(element, options = {}) {
  const d = { ...DATA, ...options };
  // your own range with our sea pictures would say things that are not true: marks and words are yours to give
  const pic = { ...DATA.pictures, ...options.pictures };
  const up = d.direction === 'up', total = Math.abs(d.to - d.from) || 1;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = `sl${up ? ' up' : ''}`;
  const img = (cls, src, extra = '') => (src ? `<img class="${cls}" alt="" src="${esc(src)}" ${extra}>` : '');
  const unit = `<small>${esc(d.unit)}</small>`;
  root.innerHTML = `<style>
@font-face{font-family:"Sl Sans";src:url("${own('familjengrotesk.woff2')}") format("woff2");font-weight:400 700;font-display:swap}
.sl{position:relative;height:600vh;background:#08222f;color:#fff;font:400 1.25rem/1.45 "Sl Sans",system-ui,sans-serif}
.sl .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;--x:56%}
.sl .view>*{pointer-events:none}
.sl .start,.sl .end{position:absolute;left:0;width:100%;object-fit:cover}
.sl .start{top:0;height:78%;object-position:50% 0;-webkit-mask-image:linear-gradient(#000 66%,transparent);mask-image:linear-gradient(#000 66%,transparent);transform-origin:50% 0}
.sl .start.sheen{opacity:.28;mix-blend-mode:soft-light;animation:sl-swell 4.6s ease-out 1 both}
@keyframes sl-swell{from{translate:-3% 0;scale:1.08}to{translate:0 0;scale:1.02}}
.sl .end{bottom:0;height:74%;object-position:50% 100%;-webkit-mask-image:linear-gradient(transparent,#000 36%);mask-image:linear-gradient(transparent,#000 36%)}
.sl.up .start{top:auto;bottom:0;transform-origin:50% 100%;scale:1 -1}.sl.up .end{bottom:auto;top:0;scale:1 -1}
.sl .dark,.sl .glow,.sl .hush{position:absolute;inset:0}
.sl .hush{display:none}
.sl .dark{background:radial-gradient(ellipse 34vmax 24vmax at var(--x) var(--tip),transparent 20%,rgb(3 18 27/.45) 60%,rgb(3 18 27/.82))}
.sl .glow{background:radial-gradient(ellipse 17vmax 12vmax at var(--x) var(--tip),rgb(120 205 190/.2),transparent);mix-blend-mode:screen}
.sl .side{position:absolute;top:0;max-width:none}
.sl .thing{position:absolute;max-width:none}
.sl .specks{position:absolute;inset:0;background-repeat:repeat}.sl .specks.far{background-size:360px;opacity:.5}
.sl .cord{position:absolute;left:var(--x);top:0;width:var(--rw)}
.sl .cord i{position:absolute;left:0;width:100%;margin-left:calc(var(--rw)/-2);transform-origin:0 0;background-repeat:repeat-y;background-size:100% auto}
.sl .weight{position:absolute;left:var(--x);height:var(--lh);transform-origin:50% 100%}
.sl .dust{position:absolute;left:var(--x);width:min(calc(var(--lh)*2.3),96vw);transform-origin:50% 78%;filter:brightness(1.1)}
.sl .read{position:absolute;right:calc(100% - var(--x) + 3.4rem);white-space:nowrap;font-weight:600;font-size:clamp(3.2rem,8vw,8rem);line-height:1;letter-spacing:-.02em;text-shadow:0 1px 3px rgb(2 20 28/.8),0 2px 28px rgb(2 20 28/.8)}
.sl .read small{font-size:.35em;font-weight:500;margin-left:.15em}
.sl .m,.sl header,.sl .last{position:absolute;left:clamp(1rem,6vw,6rem);max-width:min(20rem,calc(var(--x) - 3rem));text-shadow:0 1px 3px rgb(2 20 28/.8)}
.sl .m{border-top:2px solid rgb(255 255 255/.75);padding-top:.6rem}.sl .m b{display:block;font-size:1.5rem;font-weight:600}
.sl header,.sl .last{bottom:clamp(1.5rem,9vh,6rem);max-width:min(28rem,calc(var(--x) - 3rem));margin:0}
.sl h2{margin:0 0 .6rem;font-size:clamp(2.2rem,4.6vw,4rem);line-height:1.05;font-weight:600}.sl header p{margin:0}
.sl .last{font-size:1.5rem;font-weight:600}
.sl .rest,.sl .list{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (max-width:900px){.sl .hush{display:block;background:radial-gradient(ellipse 95% 24% at 12% 9%,rgb(5 34 46/.92) 35%,transparent)}.sl .view{--x:62%}.sl .read{right:auto;left:clamp(1rem,6vw,6rem);top:6svh!important;font-size:4.5rem}.sl .m,.sl header,.sl .last{max-width:calc(var(--x) - 3.5rem)}.sl .m{font-size:1.1rem}.sl .m b{font-size:1.25rem}.sl .last{bottom:auto;top:calc(6svh + 5.5rem)}}
@media (max-width:420px){.sl h2{font-size:1.9rem}.sl .last{font-size:1.25rem}}
@media (prefers-reduced-motion:reduce){.sl{height:auto}.sl .view{position:static;height:auto;overflow:visible;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr));gap:1.5rem 3rem;align-items:start;padding:clamp(1.25rem,5vw,4rem);background:#0d3e51!important}
.sl .view>:not(header,.list,.rest){display:none}.sl header{position:static;grid-column:1/-1;max-width:40rem}.sl .rest{position:static;width:100%;height:auto;clip-path:none;border-radius:6px}.sl .list{position:static;width:auto;height:auto;clip-path:none;margin:0;padding-left:1.4rem}.sl .list li{margin-bottom:.7rem}}
</style><div class="view">
${img('start', pic.start)}${img('start sheen', pic.start)}${img('end', pic.end)}<div class="hush"></div><div class="dark"></div><div class="glow"></div>
<div class="specks far"></div>${img('side', pic.side)}<div class="things"></div><div class="specks near"></div><div class="marks" aria-hidden="true"></div>
<div class="cord"></div>${img('weight', pic.weight)}${img('dust', pic.dust)}<div class="read" aria-hidden="true"><span></span>${unit}</div>
<header><h2>${esc(d.title)}</h2><p>${esc(d.intro)}</p></header><p class="last" aria-hidden="true">${esc(d.bottom)}</p>
${img('rest', pic.still, 'width="1200" height="900"')}
<ol class="list">${d.marks.map((m) => `<li><b>${esc(m.at)} ${esc(d.unit)}. ${esc(m.title)}.</b> ${esc(m.text)}</li>`).join('')}<li><b>${esc(d.to)} ${esc(d.unit)}.</b> ${esc(d.bottom)}</li></ol></div>`;
  element.append(root);
  const q = (s) => root.querySelector(s);
  const view = q('.view'), start = q('.start:not(.sheen)'), sheen = q('.sheen'), end = q('.end'), dark = q('.dark'), glow = q('.glow'), side = q('.side'), far = q('.far'), near = q('.near'),
    cord = q('.cord'), weight = q('.weight'), dust = q('.dust'), read = q('.read'), number = q('.read span'), head = q('header'), last = q('.last');
  if (pic.specks) for (const n of [far, near]) n.style.backgroundImage = `url("${pic.specks}")`;
  const pieces = Array.from({ length: pic.cord ? 30 : 0 }, () => {
    const i = document.createElement('i');
    i.style.backgroundImage = `url("${pic.cord}")`; cord.append(i); return i;
  });
  const marks = d.marks.map((m) => {
    const node = document.createElement('div');
    node.className = 'm'; node.innerHTML = `<b>${esc(m.at)} ${esc(d.unit)}. ${esc(m.title)}</b>${esc(m.text)}`;
    q('.marks').append(node);
    let thing = null;
    if (m.picture) {
      thing = document.createElement('img');
      thing.className = 'thing'; thing.alt = ''; thing.src = m.picture; q('.things').append(thing);
    }
    return { at: m.at, side: m.side === 'left' ? 'left' : 'right', node, thing };
  });
  let raf = 0, told = null;
  function draw() {
    raf = 0;
    if (still.matches) return;
    const H = view.clientHeight, W = view.clientWidth, r = root.getBoundingClientRect();
    const { run, land } = travel(-r.top / Math.max(1, r.height - innerHeight));
    const value = valueAt(run, d.from, d.to), gone = Math.abs(value - d.from), U = H / d.span, sign = up ? -1 : 1;
    const drop = ease(clamp(land / .4)), slack = up ? 0 : ease(clamp((land - .4) / .6));
    const near4 = clamp((gone - total + 5) / 5);
    const tip = H * (up ? .5 : .66 + .15 * drop), lh = Math.min(H * .34, 300), rw = lh * .066;
    const x = view.clientWidth * (parseFloat(getComputedStyle(view).getPropertyValue('--x')) / 100);
    view.style.background = `rgb(${colourAt(gone / total, d.colours)})`;
    view.style.setProperty('--lh', `${lh}px`); view.style.setProperty('--rw', `${rw}px`); view.style.setProperty('--tip', `${tip - lh * .2}px`);
    const away = `translateY(${-sign * gone * U * .8}px)`, fade = clamp(1 - gone / (d.span * 1.1));
    if (start) { start.style.transform = away; start.style.opacity = String(fade); }
    if (sheen) { sheen.style.transform = `${away} translateX(${gone * U * .12}px) scaleX(-1)`; sheen.style.opacity = String(.28 * fade); }
    if (end) end.style.transform = `translateY(${sign * (total - gone) * U}px)`;
    dark.style.opacity = glow.style.opacity = String(near4);
    if (side) { // from eight units before the start to four past the end, at the same scale as the marks
      const h = (total + 12) * U, wide = h / 9;
      side.style.height = `${h}px`; side.style.width = `${wide}px`;
      // the picture's own left quarter is open water, so a narrow window pushes less of it off than it keeps
      side.style.right = `${-Math.max(0, wide * .75 - W * .3)}px`;
      side.style.transform = `translateY(${markY(d.from - 8 * Math.sign(d.to - d.from), value, d.from, d.direction, U, tip) + (up ? 16 * U - h : -16 * U)}px)`;
    }
    far.style.backgroundPositionY = `${-sign * gone * U * .45}px`; near.style.backgroundPositionY = `${-sign * gone * U}px`;
    // the cord, in short lengths so that it can hang in a curve once the weight has landed
    const lean = slack * 8, ring = tip - lh * .97;
    const reach = up ? H - tip + lh * .03 : ring, step = reach / pieces.length;
    const bend = (u) => slack * (rw * 5 * Math.sin(Math.PI * u ** 1.7) + Math.sin(lean * Math.PI / 180) * lh * .96 * u ** 3);
    pieces.forEach((p, i) => {
      const a = bend(i / pieces.length), b = bend((i + 1) / pieces.length), top = (up ? tip - lh * .03 : 0) + i * step;
      p.style.top = `${top}px`; p.style.height = `${step + 1}px`; p.style.backgroundPositionY = `${-i * step}px`;
      p.style.transform = `translateX(${a}px) skewX(${Math.atan2(b - a, step) * 180 / Math.PI}deg)`;
    });
    if (weight) { weight.style.top = `${up ? tip - lh : tip - lh}px`; weight.style.transform = `translateX(-50%) rotate(${lean}deg)`; }
    if (dust) {
      const k = clamp((land - .34) / .66);
      dust.style.top = `${tip - lh * .72}px`; dust.style.transform = `translateX(-50%) scale(${.35 + 1.05 * ease(k)})`;
      dust.style.opacity = String(up || !k ? 0 : Math.min(1, k * 6) * (1 - .42 * k));
    }
    read.style.top = `${tip - lh * .62}px`; number.textContent = value.toFixed(d.decimals);
    for (const m of marks) {
      const y = markY(m.at, value, d.from, d.direction, U, tip);
      m.node.style.top = `${y}px`; m.node.hidden = gone < 2.2 * d.span / 11 || y > H || y < H * .08;
      m.node.style.opacity = String(clamp((y / H - .08) / .14));
      if (m.thing) {
        m.thing.style.width = `${W < 900 ? W * .55 : W * .42}px`; m.thing.style.top = `${y - H * .2}px`; m.thing.style[m.side] = '0';
      }
    }
    const lead = clamp(1 - gone / (d.span * .18));
    head.style.opacity = String(lead); head.style.visibility = lead > 0 ? 'visible' : 'hidden';
    last.style.opacity = String(clamp((land - .5) / .12));
    // the last marks leave before the closing words arrive
    if (land > .2) for (const m of marks) m.node.hidden = true;
    const whole = Math.round(value);
    if (whole !== told) { told = whole; root.dispatchEvent(new CustomEvent('sounding-line:value', { bubbles: true, detail: { value: whole, unit: d.unit } })); }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(wake); ro.observe(view);
  still.addEventListener('change', wake);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); still.removeEventListener('change', wake); cancelAnimationFrame(raf); root.remove(); } };
}

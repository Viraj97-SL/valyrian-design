// A number line you travel along: a boxwood rule slides under a brass cursor as the page is scrolled. Distances are to scale.
const DATA = { // sample: a made-up boatyard
  title: 'Pellmarsh yard, to scale (sample)',
  from: 1950, to: 2025,
  entries: [
    { at: 1952, title: 'One shed', text: 'Two people and a steam box.' },
    { at: 1963, title: 'The slipway', text: 'Boats up to nine metres.' },
    { at: 1969, title: 'First ferry', text: 'Larch on oak frames.' },
    { at: 1988, title: 'The long gap', text: 'Repairs only for a generation.' },
    { at: 2009, title: 'Building again', text: 'A day boat, then three more.' },
    { at: 2024, title: 'Electric launch', text: 'The first without an engine.' },
  ],
};
const TILE = 2400, MAJOR = 240, FIVE = 5; // render pixels: one repeat, one numbered division, years in it
const clamp = (v) => Math.min(1, Math.max(0, v));

export function mount(element, options = {}) {
  const data = { ...DATA, ...options };
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'tr';
  const years = [];
  for (let y = data.from; y <= data.to; y += FIVE) years.push(y);
  root.innerHTML = `<style>
@font-face{font-family:"Tr Sans";src:url("${url('./familjengrotesk.woff2')}") format("woff2");font-weight:400 700;font-display:swap}
.tr{position:relative;height:500vh;background:#b0beb8;color:#141a17;font:400 1.0625rem/1.45 "Tr Sans",system-ui,sans-serif}
.tr .view{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:linear-gradient(165deg,#c2cfc9,#b0beb8 50%,#9dada6)}
.tr h2{position:absolute;left:clamp(1.25rem,5vw,5rem);right:1.25rem;top:clamp(1.25rem,5vh,3.5rem);margin:0;font-size:clamp(1.4rem,2.6vw,2.4rem);font-weight:600;line-height:1.1}
.tr .now{position:absolute;left:50%;top:21%;transform:translateX(-50%);font-size:clamp(3.5rem,9vw,8rem);font-weight:600;line-height:1;letter-spacing:-.02em}
.tr .track{position:absolute;left:50%;top:var(--top);height:var(--h);width:0}
.tr .run{position:absolute;top:0;left:0;height:100%}
.tr .wood{position:absolute;top:0;height:100%;background:url("${url('./rule.webp')}") repeat-x;background-size:auto 100%}
.tr .y{position:absolute;top:50%;transform:translateX(-50%);font-weight:700;font-size:calc(var(--h)*.11);color:#1d0f03}
.tr .e{position:absolute;top:calc(100% + 2.2rem);width:min(15rem,70vw);margin-left:-1px;border-left:2px solid #141a17;padding:1.6rem 0 0 .9rem;margin-top:-1.6rem}
.tr .e.low{height:auto;padding-top:8.4rem;margin-top:-1.6rem}
.tr .e b{display:block;font-size:1.3rem;font-weight:600}.tr .e i{font-style:normal}
.tr .cur{position:absolute;left:50%;top:calc(var(--top) - var(--h)*.22);height:calc(var(--h)*1.3);transform:translateX(-50%);pointer-events:none}
.tr .list{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (prefers-reduced-motion:reduce){.tr{height:auto}.tr .view{position:relative;height:auto;padding:5rem 1.25rem 2rem}.tr .track,.tr .cur,.tr .now{display:none}.tr .list{position:static;width:auto;height:auto;clip-path:none;margin:0}}
</style><div class="view"><h2>${data.title}</h2><div class="now" aria-hidden="true"></div>
<div class="track" aria-hidden="true"><div class="run"><div class="wood"></div></div></div><img class="cur" alt="" src="${url('./cursor.webp')}">
<ol class="list">${data.entries.map((e) => `<li><b>${e.at}. ${e.title}</b> ${e.text}</li>`).join('')}</ol></div>`;
  element.append(root);
  const view = root.querySelector('.view'), run = root.querySelector('.run'), wood = root.querySelector('.wood'), now = root.querySelector('.now');
  for (const y of years) run.insertAdjacentHTML('beforeend', `<span class="y" data-y="${y}">${y}</span>`);
  for (const e of data.entries) run.insertAdjacentHTML('beforeend', `<div class="e" data-y="${e.at}"><b>${e.title}</b><i>${e.at}. ${e.text}</i></div>`);
  let raf = 0, unit = 1;
  function size() {
    const h = Math.min(260, Math.max(120, view.clientHeight * .24));
    view.style.setProperty('--h', `${h}px`); view.style.setProperty('--top', `${view.clientHeight * .42}px`);
    const scale = h / 521, major = MAJOR * scale; // 521: height of rule.webp
    unit = major / FIVE;
    const first = 12 * scale; // the first long mark in the picture
    const lead = Math.ceil(view.clientWidth / (TILE * scale)) * TILE * scale;
    wood.style.left = `${-lead - first}px`; wood.style.width = `${lead * 2 + (data.to - data.from) * unit + first}px`;
    for (const n of run.querySelectorAll('[data-y]')) n.style.left = `${(n.dataset.y - data.from) * unit}px`;
    // dates stay where they are; a note that would run into the one before it drops to a second row
    const free = [-Infinity, -Infinity];
    for (const n of run.querySelectorAll('.e')) {
      const x = parseFloat(n.style.left), row = x >= free[0] ? 0 : x >= free[1] ? 1 : free[0] <= free[1] ? 0 : 1;
      n.classList.toggle('low', row === 1); n.style.width = `${Math.min(220, view.clientWidth * .62)}px`; free[row] = x + Math.min(220, view.clientWidth * .62) + 12;
    }
    wake();
  }
  function draw() {
    raf = 0;
    const r = root.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const year = data.from + p * (data.to - data.from);
    run.style.transform = `translate3d(${-(year - data.from) * unit}px,0,0)`;
    now.textContent = Math.round(year);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true });
  const ro = new ResizeObserver(size); ro.observe(view);
  still.addEventListener('change', size);
  return { destroy() { removeEventListener('scroll', wake); ro.disconnect(); still.removeEventListener('change', size); cancelAnimationFrame(raf); root.remove(); } };
}

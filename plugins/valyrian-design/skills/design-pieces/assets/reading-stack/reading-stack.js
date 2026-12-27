// Cards that stack as the page is scrolled, each leaving its heading showing. CSS sticky does the stacking; no script is needed to read them.
const CARDS = [ // sample: a made-up small hotel
  { title: 'Arriving', picture: './arrive.webp', alt: 'A shuttered window over a pot of herbs', text: 'Come from two in the afternoon. Leave bags any time before. The blue shutters are ours.' },
  { title: 'Your room', picture: './room.webp', alt: 'A bed beside an open window over the sea at dawn', text: 'Four rooms, each facing the water. The window opens wide and the linen is changed every second day.' },
  { title: 'Breakfast', picture: './breakfast.webp', alt: 'Eggs, olives, figs and coffee on a wooden table', text: 'On the terrace from eight until half past ten. Tell us what you cannot eat the evening before.' },
  { title: 'Evening', picture: './evening.webp', alt: 'A lit lamp beside the bed', text: 'The door is locked at midnight. Your key opens it. Quiet on the stairs after eleven.' },
];
const clamp = (v) => Math.min(1, Math.max(0, v));

export function mount(element, options = {}) {
  const cards = options.cards ?? CARDS;
  const url = (f) => new URL(f, import.meta.url).href;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'rs';
  root.innerHTML = `<style>
@font-face{font-family:"Rs Serif";src:url("${url('./faustina.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.rs{--tab:4.25rem;background:#9fabb4;color:#1b1c1f;font:400 1.125rem/1.55 "Rs Serif",Georgia,serif;padding:8vh clamp(.75rem,4vw,3rem) 12vh}
.rs ol{list-style:none;margin:0 auto;padding:0;max-width:64rem}
.rs li{position:sticky;top:calc(4vh + var(--i)*var(--tab));margin-bottom:42vh;transform-origin:50% 0}
.rs li:last-child{margin-bottom:0}.rs ol::after{content:"";display:block;height:26vh}
.rs article{display:grid;grid-template-columns:1fr 1.25fr;grid-template-rows:var(--tab) 1fr;column-gap:2rem;height:min(31rem,68svh);background:url("${url('./paper.webp')}");border-radius:5px;overflow:hidden;
  box-shadow:0 -1px 1px rgb(30 38 48/.12),0 2px 3px rgb(30 38 48/.2),0 18px 36px -8px rgb(30 38 48/.42),inset 0 1px 0 #fff}
.rs h3{grid-column:1/-1;margin:0;padding:0 2rem;display:flex;align-items:center;justify-content:space-between;font-size:1.7rem;font-weight:600;border-bottom:1px solid rgb(27 28 31/.22)}
.rs h3 span{font-size:1rem;font-weight:400}
.rs p{margin:0;padding:2rem 0 2rem 2rem;align-self:center;font-size:clamp(1.125rem,1.7vw,1.45rem)}
.rs img{display:block;width:calc(100% - 1rem);height:calc(100% - 2rem);margin:1rem 1rem 1rem 0;object-fit:cover;min-height:0}
@media (max-width:640px){.rs{--tab:3.5rem}.rs article{grid-template-columns:1fr;grid-template-rows:var(--tab) 1fr auto;height:min(34rem,70svh)}.rs h3{padding:0 1.25rem;font-size:1.35rem}.rs img{grid-row:2;width:calc(100% - 2rem);height:calc(100% - 1rem);margin:1rem 1rem 0}.rs p{padding:1rem 1.25rem 1.4rem;font-size:1.05rem}}
@media (max-height:560px){.rs li{position:static;margin-bottom:2rem}.rs ol::after{display:none}.rs article{height:auto}}
</style><ol>${cards.map((c, i) => `<li style="--i:${i}"><article><h3>${c.title}<span>${i + 1} of ${cards.length}</span></h3><p>${c.text}</p><img src="${url(c.picture)}" alt="${c.alt}"></article></li>`).join('')}</ol>`;
  element.append(root);
  const items = [...root.querySelectorAll('li')];
  let raf = 0;
  function draw() {
    raf = 0;
    // a card gives way a little as the next one slides over it, so the pile reads as depth
    for (let i = 0; i < items.length - 1; i++) {
      const a = items[i].getBoundingClientRect(), b = items[i + 1].getBoundingClientRect();
      const t = still.matches ? 0 : clamp(1 - (b.top - a.top) / a.height);
      items[i].firstElementChild.style.cssText = `transform:scale(${1 - .012 * t * (items.length - 1 - i)});transform-origin:50% 0;filter:brightness(${1 - .07 * t})`;
    }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); wake();
  return { destroy() { removeEventListener('scroll', wake); removeEventListener('resize', wake); cancelAnimationFrame(raf); root.remove(); } };
}

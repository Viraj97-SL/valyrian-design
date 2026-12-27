// Cards that stack as the page is scrolled, each leaving its heading showing. CSS sticky does the stacking, so the
// cards read with no script at all; each heading is a link to its own card.
const own = (f) => new URL(f, import.meta.url).href;
const CARDS = [ // sample: a made-up small hotel
  { title: 'Arriving', picture: own('arrive.webp'), alt: 'A shuttered window over a pot of herbs', text: 'Come from two in the afternoon. Leave bags any time before. The blue shutters are ours.' },
  { title: 'Your room', picture: own('room.webp'), alt: 'A bed beside an open window over the sea at dawn', text: 'Four rooms, each facing the water. The window opens wide and the linen is changed every second day.' },
  { title: 'Breakfast', picture: own('breakfast.webp'), alt: 'Eggs, olives, figs and coffee on a wooden table', text: 'On the terrace from eight until half past ten. Tell us what you cannot eat the evening before.' },
  { title: 'Evening', picture: own('evening.webp'), alt: 'A lit lamp beside the bed', text: 'The door is locked at midnight. Your key opens it. Quiet on the stairs after eleven.' },
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** An id for a card, safe to put after # in an address. */
export const slug = (title, i) => `card-${i + 1}-${String(title).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'}`;

export function mount(element, options = {}) {
  const cards = options.cards ?? CARDS;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('section');
  root.className = 'rs';
  // headings stay showing for the first five; after that the cards lie on one another
  root.style.setProperty('--tabs', String(Math.min(cards.length, 5) - 1));
  root.innerHTML = `<style>
@font-face{font-family:"Rs Serif";src:url("${own('faustina.woff2')}") format("woff2");font-weight:300 800;font-display:swap}
.rs{--tab:4.25rem;background:#9fabb4;color:#1b1c1f;font:400 1.125rem/1.55 "Rs Serif",Georgia,serif;padding:5vh clamp(.75rem,4vw,3rem) 3vh}
.rs .deck{margin:0 auto;max-width:66rem}
.rs .mark{display:block;height:0;margin-top:34vh;scroll-margin-top:calc(3vh + var(--i)*var(--tab))}
.rs .card{position:sticky;top:calc(3vh + var(--i)*var(--tab));transform-origin:50% 0}
.rs .mark:first-child{margin-top:0}
.rs .deck::after{content:"";display:block;height:14vh}
.rs article{display:grid;grid-template-columns:1fr 1.3fr;grid-template-rows:var(--tab) 1fr;column-gap:2.5rem;height:min(42rem,calc(94vh - var(--tabs)*var(--tab)));height:min(42rem,calc(94svh - var(--tabs)*var(--tab)));min-height:26rem;background:url("${own('paper.webp')}");border-radius:5px;overflow:hidden;
  box-shadow:0 -1px 1px rgb(30 38 48/.12),0 2px 3px rgb(30 38 48/.2),0 18px 36px -8px rgb(30 38 48/.42),inset 0 1px 0 #fff}
.rs h3{grid-column:1/-1;margin:0;padding:0 2.25rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;font-size:1.7rem;font-weight:600;border-bottom:1px solid rgb(27 28 31/.22)}
.rs h3 a{color:inherit;text-decoration:none;min-height:44px;display:inline-flex;align-items:center}.rs h3 a:hover{text-decoration:underline}
.rs a:focus-visible{outline:3px solid #174a91;outline-offset:3px}
.rs h3 span{font-size:1rem;font-weight:400;white-space:nowrap}
.rs p{margin:0;padding:2.5rem 0 2.5rem 2.25rem;align-self:center;font-size:clamp(1.25rem,1.8vw,1.55rem)}
.rs img{display:block;width:calc(100% - 1.25rem);height:calc(100% - 2.5rem);margin:1.25rem 1.25rem 1.25rem 0;object-fit:cover;min-height:0}
@media (max-width:640px){.rs{--tab:3.5rem}.rs article{grid-template-columns:1fr;grid-template-rows:var(--tab) 1fr auto;height:min(40rem,calc(94vh - var(--tabs)*var(--tab)));height:min(40rem,calc(94svh - var(--tabs)*var(--tab)))}.rs h3{padding:0 1.25rem;font-size:1.4rem}.rs img{grid-row:2;width:calc(100% - 2rem);height:calc(100% - 1rem);margin:1rem 1rem 0}.rs p{grid-row:3;padding:1.1rem 1.25rem 1.5rem;font-size:1.125rem}}
@media (max-height:700px),(prefers-reduced-motion:reduce){.rs .card{position:static}.rs .mark{margin-top:2rem}.rs .deck::after{display:none}.rs article{height:auto;min-height:0}.rs img{height:auto;aspect-ratio:3/2;align-self:center}.rs .mark{scroll-margin-top:1rem}}
</style><div class="deck">${cards.map((c, i) => {
    const id = slug(c.title, i), at = `style="--i:${Math.min(i, 4)}"`;
    return `<span class="mark" id="${id}" ${at}></span><section class="card" ${at} aria-labelledby="${id}-h"><article><h3 id="${id}-h"><a href="#${id}">${esc(c.title)}</a><span>${i + 1} of ${cards.length}</span></h3><img src="${esc(c.picture)}" alt="${esc(c.alt)}" width="900" height="600"><p>${esc(c.text)}</p></article></section>`;
  }).join('')}</div>`;
  // the picture comes before the words in the markup (above them on a phone); beside them it is the right column
  root.querySelector('style').textContent += '@media (min-width:641px){.rs p{grid-column:1;grid-row:2}.rs img{grid-column:2;grid-row:2}}';
  element.append(root);
  const items = [...root.querySelectorAll('.card')];
  let raf = 0;
  function draw() {
    raf = 0;
    // a card gives way a little as the next one slides over it, so the pile reads as depth
    for (let i = 0; i < items.length - 1; i++) {
      const a = items[i].getBoundingClientRect(), b = items[i + 1].getBoundingClientRect();
      const t = still.matches ? 0 : clamp(1 - (b.top - a.top) / a.height);
      items[i].firstElementChild.style.cssText = t ? `transform:scale(${1 - .012 * t * Math.min(items.length - 1 - i, 4)});transform-origin:50% 0;filter:brightness(${1 - .07 * t})` : '';
    }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); wake();
  return { destroy() { removeEventListener('scroll', wake); removeEventListener('resize', wake); cancelAnimationFrame(raf); root.remove(); } };
}

/**
 * A removals firm's first screen, mostly type: finish the sentence and the price, the crew and the
 * stack of boxes answer. The controls are real <select>s in a real form, so it works without script.
 */
import { adopt, esc } from './hero-kit.js';
import { RATES, estimate } from './estimate.js';

export { RATES, estimate };

export const defaults = {
  brand: 'Tallowby Removals',
  nav: [{ label: 'What we move', href: '#what' }, { label: 'Packing', href: '#packing' }, { label: 'Call us', href: '#call' }],
  heading: 'What will your move cost?',
  sentence: ['We are moving a ', ' from the ', ', ', '.'],
  selected: { home: 'two', floor: '2', when: 'next' },
  rates: RATES,
  action: '#hold-a-date',
  book: 'Hold a date',
  note: 'A sample estimate. We confirm it after seeing your home.',
  stage: '#f0bd45',
  ink: '#1b150b',
  alt: 'A stack of taped cardboard boxes',
  pictures: { studio: 'boxes-studio.webp', one: 'boxes-one.webp', two: 'boxes-two.webp', three: 'boxes-three.webp', four: 'boxes-four.webp' },
};

const NAMES = { home: 'Size of home', floor: 'Floor you are leaving', when: 'When' };
const LISTS = { home: 'homes', floor: 'floors', when: 'when' };

export function html(options = {}, base = './') {
  const o = { ...defaults, ...options };
  const quote = estimate(o.selected, o.rates);
  const select = (key) => `<span class="pick"><select name="${key}" aria-label="${NAMES[key]}">${o.rates[LISTS[key]]
    .map((x) => `<option value="${esc(x.id)}"${x.id === o.selected[key] ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select></span>`;
  const [a, b, c, d] = o.sentence.map(esc);
  return `<section class="hk hero-move-sentence" style="--stage:${esc(o.stage)};--ink:${esc(o.ink)}" aria-label="${esc(o.brand)}">
  <nav class="nav"><b>${esc(o.brand)}</b><ul>${o.nav.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></nav>
  <form action="${esc(o.action)}" method="get">
    <h1>${esc(o.heading)}</h1>
    <p class="sentence">${a}${select('home')}${b}${select('floor')}${c}<span class="keep">${select('when')}${d}</span></p>
    <div class="answer">
      <output class="price">${esc(quote.price)}</output>
      <p class="crew">${esc(quote.crew)} ${esc(quote.load)}</p>
      <p class="rule">${esc(quote.rule)}</p>
      <p class="note">${esc(o.note)}</p>
      <button class="cta">${esc(o.book)}</button>
    </div>
  </form>
  <img class="boxes" src="${esc(base + o.pictures[quote.home.picture])}" width="1200" height="960" alt="${esc(o.alt)}" fetchpriority="high">
  <p class="sr" role="status"></p>
</section>`;
}

export function mount(element, options = {}) {
  const o = { ...defaults, ...options };
  const base = options.base ?? new URL('./', import.meta.url).href;
  const kit = adopt(element, 'hero-move-sentence', html(o, base), import.meta.url);
  const { root, on } = kit;
  const form = root.querySelector('form'), boxes = root.querySelector('.boxes');
  const status = root.querySelector('[role="status"]');
  const canvas = document.createElement('canvas').getContext('2d');
  const choice = () => Object.fromEntries(new FormData(form));

  // A select is as wide as its longest option; a sentence needs it as wide as the chosen one.
  const fit = () => {
    for (const select of form.querySelectorAll('select')) {
      const css = getComputedStyle(select);
      canvas.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      canvas.letterSpacing = css.letterSpacing;
      const text = select.options[select.selectedIndex].text;
      const room = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight);
      select.style.width = `${Math.ceil(canvas.measureText(text).width + room) + 2}px`;
    }
  };
  const answer = () => {
    const quote = estimate(choice(), o.rates);
    root.querySelector('.price').textContent = quote.price;
    root.querySelector('.crew').textContent = `${quote.crew} ${quote.load}`;
    root.querySelector('.rule').textContent = quote.rule;
    const src = base + o.pictures[quote.home.picture];
    if (!boxes.src.endsWith(o.pictures[quote.home.picture])) {
      const next = new Image();
      next.src = src;
      next.decode().then(() => {
        if (estimate(choice(), o.rates).home.picture !== quote.home.picture) return;
        boxes.src = src;
        boxes.classList.remove('landed');
        void boxes.offsetWidth; // restart the settle
        boxes.classList.add('landed');
      }).catch(() => {});
    }
    return quote;
  };

  on(form, 'change', () => {
    fit();
    const quote = answer();
    status.textContent = `${quote.price}. ${quote.crew} ${quote.load}`;
    kit.emit('change', { ...choice(), total: quote.total });
  });
  on(form, 'submit', (event) => {
    const book = new CustomEvent('hero-move-sentence:book', { detail: { ...choice(), total: estimate(choice(), o.rates).total }, bubbles: true, cancelable: true });
    if (!element.dispatchEvent(book)) event.preventDefault();
  });
  // A form restored by the back button keeps its choices: answer what is on screen.
  answer();
  fit();
  let dead = false;
  document.fonts.ready.then(() => !dead && fit());
  const resize = new ResizeObserver(fit);
  resize.observe(root);
  kit.add(() => { dead = true; resize.disconnect(); form.querySelectorAll('select').forEach((s) => s.style.removeProperty('width')); });

  return { destroy: () => kit.destroy() };
}

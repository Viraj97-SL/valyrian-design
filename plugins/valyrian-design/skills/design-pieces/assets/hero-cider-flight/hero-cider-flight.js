/**
 * A cider maker's first screen: four glasses on a board. Choose one and it comes forward, with its
 * tasting notes large above it.
 *
 * The picture is one render of the flight; each glass also has two small crops of it moved forward,
 * laid over the top. Radios and :has() do the choosing, so it works before (and without) the script,
 * which only adds the movement.
 */
import { adopt, esc, picture, reducedMotion, style } from './hero-kit.js';

const PLACES = /*GEO*/{"wide":{"glasses":[[0.1148,0.5094,0.2773,0.7851],[0.3165,0.5139,0.4761,0.7923],[0.5239,0.5139,0.6835,0.7923],[0.7227,0.5094,0.8852,0.7851]],"crops":[[0.0848,0.45080000000000003,0.37649999999999995,0.8201],[0.2865,0.4549,0.5671,0.8273],[0.4929,0.4549,0.7735,0.8273],[0.6835,0.45080000000000003,0.9752,0.8201]]},"tall":{"glasses":[[0.2078,0.5802,0.3476,0.7074],[0.3565,0.5813,0.4936,0.7091],[0.5064,0.5813,0.6435,0.7091],[0.6524,0.5802,0.7922,0.7074]],"crops":[[0.1778,0.5301,0.4737,0.7424000000000001],[0.3265,0.5311,0.6138,0.7441],[0.47619999999999996,0.5311,0.7635,0.7441],[0.6163,0.5301,0.9122,0.7424000000000001]]}}/*END*/;

export const defaults = {
  brand: 'Hollin Yard Cider',
  nav: [{ label: 'Our orchard', href: '#orchard' }, { label: 'Visit', href: '#visit' }, { label: 'Shop', href: '#shop' }],
  heading: 'Four glasses. Start anywhere.',
  ciders: [
    { name: 'Dry', taste: 'Sharp and clean, with a green apple bite.', from: 'Pressed from sharps and bittersharps.', with: 'Good with fried fish.' },
    { name: 'Orchard', taste: 'Ripe apple, a little honey, soft finish.', from: 'Pressed from a mix of the whole orchard.', with: 'Good with roast pork.' },
    { name: 'Vintage', taste: 'Bittersweet and deep, with a dry finish.', from: 'Pressed from one year’s bittersweets.', with: 'Good with a hard cheese.' },
    { name: 'Perry', taste: 'Pale, floral, gently sweet.', from: 'Pressed from perry pears.', with: 'Good with soft cheese.' },
  ],
  selected: 'Vintage',
  book: { label: 'Book a tasting', href: '#book-a-tasting' },
  note: 'Sample notes. Please drink responsibly. For over-18s.',
  alt: 'Four glasses of cider, each a different gold, on an ash board in low sun, with apples beside them',
  pictures: {
    wide: 'flight.webp', tall: 'flight-t.webp',
    moves: [0, 1, 2, 3].map((i) => [1, 2].map((step) => [`g${i}-${step}.webp`, `g${i}-${step}-t.webp`])),
  },
  places: PLACES,
};

const pct = (v) => `${+(v * 100).toFixed(2)}%`;
const box = ([x0, y0, x1, y1] = [0, 0, 0, 0], p = '') => ({ [`${p}x`]: pct(x0), [`${p}y`]: pct(y0), [`${p}w`]: pct(x1 - x0), [`${p}h`]: pct(y1 - y0) });
const centre = (g = [0, 0, 0, 0]) => pct((g[0] + g[2]) / 2);

// The words sit above every glass, not only the one they describe: its neighbours stand further back, so higher.
const highest = (place) => pct(Math.min(1, ...place.glasses.map((g) => g[1])) - 0.035);

export function html(options = {}, base = './') {
  const o = { ...defaults, ...options };
  const ciders = o.ciders.slice(0, 4);
  const found = ciders.findIndex((c) => c.name === o.selected);
  const chosen = found < 0 ? 0 : found;
  const { wide, tall } = o.places;
  const moves = ciders.map((_, i) => o.pictures.moves[i].map(([w, t], step) =>
    `<div class="move m${i} s${step + 1}" style="${style({ ...box(wide.crops[i]), ...box(tall.crops[i], 't') })}">${picture(base, w, t, '', 'loading="lazy"')}</div>`).join('')).join('');
  const glasses = ciders.map((c, i) => `
      <label class="glass" style="${style({ ...box(wide.glasses[i]), ...box(tall.glasses[i], 't') })}">
        <input class="sr" type="radio" name="cider" value="${i}"${i === chosen ? ' checked' : ''}><span class="tag">${esc(c.name)}</span></label>`).join('');
  const notes = ciders.map((c, i) => `
    <div class="note-card n${i}" style="${style({ at: centre(wide.glasses[i]), top: highest(wide), ttop: highest(tall) })}">
      <h2>${esc(c.name)}</h2><p class="taste">${esc(c.taste)}</p><p>${esc(c.from)} ${esc(c.with)}</p></div>`).join('');
  return `<section class="hk hero-cider-flight" aria-label="${esc(o.brand)}">
  <div class="art">${picture(base, o.pictures.wide, o.pictures.tall, o.alt, 'class="flight" fetchpriority="high"')}
    ${moves}
    <fieldset><legend class="sr">Choose a glass</legend>${glasses}
    </fieldset>
    <div class="notes">${notes}
    </div>
  </div>
  <nav class="nav"><b>${esc(o.brand)}</b><ul>${o.nav.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></nav>
  <h1>${esc(o.heading)}</h1>
  <div class="foot"><a class="cta" href="${esc(o.book.href)}">${esc(o.book.label)}</a><p>${esc(o.note)}</p></div>
  <p class="sr" role="status"></p>
</section>`;
}

export function mount(element, options = {}) {
  const o = { ...defaults, ...options };
  const base = options.base ?? new URL('./', import.meta.url).href;
  const kit = adopt(element, 'hero-cider-flight', html(o, base), import.meta.url);
  const { root, on } = kit;
  const status = root.querySelector('[role="status"]');
  const current = () => Number(root.querySelector('input:checked').value);
  let shown = current(), turn = 0;
  const timers = new Set();
  const wait = (ms) => new Promise((done) => { const t = setTimeout(() => { timers.delete(t); done(); }, ms); timers.add(t); });
  const set = (glass, step) => root.querySelectorAll(`.move.m${glass}`).forEach((m, i) => { m.dataset.on = String(i + 1 === step); });
  const rest = () => o.ciders.slice(0, 4).forEach((_, i) => set(i, i === shown ? 2 : 0));
  rest();
  root.dataset.moving = ''; // from here the script shows the crops, not :has()
  const fetched = () => Promise.all([...root.querySelectorAll('.move img')].map((img) => { img.loading = 'eager'; return img.decode().catch(() => {}); }));
  const ready = fetched();

  /** One glass goes home before the next comes out: their pictures overlap. */
  async function come(glass) {
    const mine = ++turn;
    await ready;
    const step = reducedMotion() ? 0 : 110;
    if (mine !== turn) return;
    if (shown !== glass && shown !== null) {
      if (step) { set(shown, 1); await wait(step); }
      if (mine !== turn) return;
      set(shown, 0);
    }
    shown = glass;
    if (step) { set(glass, 1); await wait(step); }
    if (mine !== turn) return;
    set(glass, 2);
  }

  on(root, 'change', (event) => {
    if (event.target.name !== 'cider') return;
    const cider = o.ciders[current()];
    status.textContent = `${cider.name}. ${cider.taste} ${cider.from} ${cider.with}`;
    come(current());
    kit.emit('change', { ...cider });
  });
  on(root.querySelector('.cta'), 'click', () => kit.emit('book', { ...o.ciders[current()] }));
  kit.add(() => { turn++; timers.forEach(clearTimeout); delete root.dataset.moving; });

  return {
    destroy: () => kit.destroy(),
    select(name) {
      const input = root.querySelectorAll('input[name="cider"]')[o.ciders.findIndex((c) => c.name === name)];
      if (!input) return false;
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
  };
}

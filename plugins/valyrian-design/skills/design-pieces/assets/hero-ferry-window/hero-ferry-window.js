/**
 * A ferry line's first screen: choose a sailing and the window shows the crossing in that light.
 *
 * Two render layers per light: the view, which rises and falls with the boat, and the cabin in front
 * of it, whose window is transparent. Changing the sailing lays the new pair over the old and fades.
 */
import { adopt, esc, picture, style } from './hero-kit.js';

const WINDOW = /*GEO*/{"wide":[0.3847,0.14179999999999998,0.9703,0.758],"tall":[0.19799999999999998,0.1777,0.802,0.7458]}/*END*/;
const lights = (name) => ({
  view: [`view-${name}.webp`, `view-${name}-t.webp`],
  cabin: [`cabin-${name}.webp`, `cabin-${name}-t.webp`],
});

export const defaults = {
  brand: 'Skerrow Ferries',
  nav: [{ label: 'Timetable', href: '#timetable' }, { label: 'Cars and bikes', href: '#vehicles' }, { label: 'My booking', href: '#booking' }],
  heading: ['Pick a sailing.', 'See your view.'],
  body: 'The window shows the light you would cross in. Times and fares are samples.',
  sailings: [
    { time: '07:10', note: 'Early light', fare: '£9', light: 'morning' },
    { time: '11:40', note: 'High sun', fare: '£12', light: 'noon' },
    { time: '15:20', note: 'Long shadows', fare: '£12', light: 'afternoon' },
    { time: '20:15', note: 'Sunset', fare: '£9', light: 'evening' },
  ],
  selected: '07:10',
  book: { label: 'Book the {time}, {fare}', href: '#book-{time}' },
  alt: 'Sea, two islands and a lighthouse through a rounded brass window, a mug and a ticket on the sill',
  lights: { morning: lights('morning'), noon: lights('noon'), afternoon: lights('afternoon'), evening: lights('evening') },
  window: WINDOW,
};

const fill = (text, s) => text.replaceAll('{time}', s.time).replaceAll('{fare}', s.fare);
const pct = (v) => `${+(v * 100).toFixed(2)}%`;
const box = ([x0, y0, x1, y1], p) => ({ [`${p}x`]: pct(x0), [`${p}y`]: pct(y0), [`${p}w`]: pct(x1 - x0), [`${p}h`]: pct(y1 - y0) });

function layers(o, base, light) {
  const l = o.lights[light];
  return {
    view: picture(base, l.view[0], l.view[1], '', 'fetchpriority="high"'),
    cabin: picture(base, l.cabin[0], l.cabin[1], o.alt, 'fetchpriority="high"'),
  };
}

export function html(options = {}, base = './') {
  const o = { ...defaults, ...options };
  const chosen = o.sailings.find((s) => s.time === o.selected) ?? o.sailings[0];
  const first = layers(o, base, chosen.light);
  const rows = o.sailings.map((s) => `
      <label><input class="sr" type="radio" name="sailing" value="${esc(s.time)}"${s === chosen ? ' checked' : ''}>
        <span class="row"><b>${esc(s.time)}</b><em>${esc(s.note)}</em><i>${esc(s.fare)}</i></span></label>`).join('');
  return `<section class="hk hero-ferry-window" style="--ax:.75" data-light="${esc(chosen.light)}" aria-label="${esc(o.brand)}">
  <div class="art" style="${style({ ...box(o.window.wide, ''), ...box(o.window.tall, 't') })}">
    <div class="sea"><div class="bob">${first.view}</div></div>
    <div class="cabin">${first.cabin}</div>
  </div>
  <nav class="nav"><b>${esc(o.brand)}</b><ul>${o.nav.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></nav>
  <div class="copy">
    <h1>${o.heading.map((line) => `<span>${esc(line)}</span>`).join(' ')}</h1>
    <p>${esc(o.body)}</p>
    <fieldset><legend class="sr">Sailing</legend>${rows}
    </fieldset>
    <a class="cta" href="${esc(fill(o.book.href, chosen))}">${esc(fill(o.book.label, chosen))}</a>
  </div>
  <p class="sr" role="status"></p>
</section>`;
}

export function mount(element, options = {}) {
  const o = { ...defaults, ...options };
  const base = options.base ?? new URL('./', import.meta.url).href;
  const kit = adopt(element, 'hero-ferry-window', html(o, base), import.meta.url);
  const { root, on } = kit;
  const cta = root.querySelector('.cta'), status = root.querySelector('[role="status"]');
  let chosen = o.sailings.find((s) => s.time === root.querySelector('input:checked')?.value) ?? o.sailings[0];
  let request = 0;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

  /** Lays the new light over the old one, waits for it to decode, then fades it in. */
  async function relight(light) {
    const mine = ++request;
    const tall = root.querySelector('.cabin img').currentSrc.endsWith('-t.webp');
    const next = ['view', 'cabin'].map((part) => {
      const img = new Image();
      const files = o.lights[light][part];
      img.dataset.wide = base + files[0];
      img.dataset.tall = base + files[1];
      img.src = base + files[+tall];
      img.alt = part === 'cabin' ? o.alt : '';
      img.className = 'next';
      return img;
    });
    try {
      await Promise.all(next.map((img) => img.decode()));
    } catch {
      if (mine === request) status.textContent = 'That view did not load. The sailing is still chosen.';
      return;
    }
    if (mine !== request) return;
    [root.querySelector('.bob'), root.querySelector('.cabin')].forEach((holder, i) => {
      const old = [...holder.children];
      const wrap = document.createElement('picture');
      wrap.append(next[i]);
      holder.append(wrap);
      next[i].getBoundingClientRect(); // start the fade from nothing
      next[i].classList.add('in');
      later(() => old.forEach((el) => el.remove()), 2600);
    });
    root.dataset.light = light;
  }

  on(root, 'change', (event) => {
    if (event.target.name !== 'sailing') return;
    chosen = o.sailings.find((s) => s.time === event.target.value);
    cta.textContent = fill(o.book.label, chosen);
    cta.href = fill(o.book.href, chosen);
    status.textContent = `${chosen.time}, ${chosen.note}, ${chosen.fare}.`;
    relight(chosen.light);
    kit.emit('change', { ...chosen });
  });
  on(cta, 'click', () => kit.emit('book', { ...chosen }));
  // The boat only moves while it can be seen.
  const seen = new IntersectionObserver(([entry]) => { root.dataset.still = String(!entry.isIntersecting); });
  seen.observe(root);
  kit.add(() => { request++; seen.disconnect(); timers.forEach(clearTimeout); });

  return {
    destroy: () => kit.destroy(),
    select(time) {
      const input = [...root.querySelectorAll('input[name="sailing"]')].find((i) => i.value === time);
      if (!input) return false;
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
  };
}

/**
 * A joiner's first screen: a bench seen from above. Pick up a tool and the sheet shows the work it
 * stands for.
 *
 * The bench is one render; each tool and its shadow are two more layers, so a chosen tool can lift
 * away from its shadow. Radios and :has() do all the choosing: it works with no script at all.
 */
import { adopt, esc, picture, style } from './hero-kit.js';

const PLACES = /*GEO*/{"wide":{"sheet":[0.0326,0.1196,0.4693,0.888],"tools":{"plane":[0.7026,0.2606,0.7946,0.5217],"mallet":[0.4752,0.205,0.6314,0.5425],"chisel":[0.8585,0.2124,0.9534,0.5842],"square":[0.5928,0.5989,0.8024,0.8477],"rule":[0.7861,0.6201,1.0062,0.7903]},"crops":{"plane":[0.6906,0.2486,0.8595999999999999,0.5917000000000001],"mallet":[0.4632,0.19299999999999998,0.6963999999999999,0.6125],"chisel":[0.8465,0.2004,1,0.6542000000000001],"square":[0.5808,0.5869,0.8674,0.9177],"rule":[0.7741,0.6081,1,0.8603000000000001]}},"tall":{"sheet":[0.2037,0.0747,0.7993,0.5512],"tools":{"plane":[0.464,0.5747,0.5484,0.734],"mallet":[0.2365,0.5583,0.3633,0.7676],"chisel":[0.6425,0.5336,0.7157,0.7655],"square":[0.2844,0.7615,0.534,0.9058],"rule":[0.503,0.7701,0.7472,0.8817]},"crops":{"plane":[0.452,0.5627,0.6134,0.804],"mallet":[0.22449999999999998,0.5463,0.4283,0.8375999999999999],"chisel":[0.6305,0.5216,0.7807,0.8354999999999999],"square":[0.2724,0.7494999999999999,0.599,0.9758],"rule":[0.491,0.7581,0.8122,0.9517]}}}/*END*/;
const PICTURED = ['plane', 'mallet', 'chisel', 'square', 'rule'];

export const defaults = {
  brand: 'Orrin & Vale',
  trade: 'joiners',
  nav: [{ label: 'Our work', href: '#work' }, { label: 'Workshop visits', href: '#visits' }, { label: 'Ask for a quote', href: '#quote' }],
  heading: 'Pick up a tool. See what we make with it.',
  tools: [
    { id: 'plane', name: 'Plane', service: 'Doors that close', text: 'Hung, eased and fitted to the frame you have.', photo: 'work-plane.webp', alt: 'A blue panelled front door in its frame' },
    { id: 'mallet', name: 'Mallet', service: 'Frames and gates', text: 'Pegged oak joints that can be taken apart and mended.', photo: 'work-mallet.webp', alt: 'A five-bar oak field gate' },
    { id: 'chisel', name: 'Chisel', service: 'Sash window repair', text: 'New cills and rails, spliced into the old frame.', photo: 'work-chisel.webp', alt: 'A white sash window in a brick wall' },
    { id: 'square', name: 'Square', service: 'Fitted cupboards', text: 'Made for the alcove, square where the wall is not.', photo: 'work-square.webp', alt: 'Green alcove cupboards with oak shelves above' },
    { id: 'rule', name: 'Rule', service: 'A visit to measure', text: 'We measure, sketch and send a written price.', photo: 'work-rule.webp', alt: 'A measured sketch of a room on squared paper' },
  ],
  selected: 'plane',
  ask: { label: 'Ask about this', href: '#ask-{id}' },
  note: 'The pictures of work are samples.',
  alt: 'A pale beech workbench with a drawing sheet, wood shavings and brass screws',
  pictures: { wide: 'bench.webp', tall: 'bench-t.webp' },
  places: PLACES,
};

const pct = (v) => `${+(v * 100).toFixed(2)}%`;
const box = ([x0, y0, x1, y1] = [0, 0, 0, 0], p = '') => ({ [`${p}x`]: pct(x0), [`${p}y`]: pct(y0), [`${p}w`]: pct(x1 - x0), [`${p}h`]: pct(y1 - y0) });

export function html(options = {}, base = './') {
  const o = { ...defaults, ...options };
  const tools = o.tools.filter((t) => PICTURED.includes(t.id));
  const chosen = tools.find((t) => t.id === o.selected) ?? tools[0];
  const { wide, tall } = o.places;
  const both = (kind, id) => style({ ...box(wide[kind][id]), ...box(tall[kind][id], 't') });
  const layers = PICTURED.map((id) => ['shade', 'tool'].map((part) =>
    `<div class="${part} is-${id}" style="${both('crops', id)}">${picture(base, `${part}-${id}.webp`, `${part}-${id}-t.webp`, '')}</div>`).join('')).join('');
  return `<section class="hk hero-joiner-bench" style="${style({ ...box(wide.sheet, ''), ...box(tall.sheet, 't') })}" aria-label="${esc(`${o.brand}, ${o.trade}`)}">
  <div class="art">${picture(base, o.pictures.wide, o.pictures.tall, o.alt, 'class="bench" fetchpriority="high"')}
    ${layers}
    ${tools.map((t) => `<label class="hit is-${t.id}" for="hjb-${t.id}" style="${both('tools', t.id)}" aria-hidden="true"><span class="tag">${esc(t.name)}</span></label>`).join('\n    ')}
    <div class="sheet">
      <p class="who"><b>${esc(o.brand)}</b>, ${esc(o.trade)}</p>
      <h1>${esc(o.heading)}</h1>
      <div class="choose">
        <form><fieldset><legend class="sr">Choose a tool</legend>
          ${tools.map((t) => `<label><input class="sr" type="radio" name="tool" id="hjb-${t.id}" value="${t.id}"${t === chosen ? ' checked' : ''}><span class="row"><b>${esc(t.name)}</b><span>${esc(t.service)}</span></span></label>`).join('\n          ')}
        </fieldset></form>
        <div class="works">
          ${tools.map((t) => `<figure class="is-${t.id}"><img src="${esc(base + t.photo)}" width="640" height="480" loading="lazy" alt="${esc(t.alt)}"><figcaption><b>${esc(t.service)}.</b> <span>${esc(t.text)}</span></figcaption><a class="cta" href="${esc(o.ask.href.replaceAll('{id}', t.id))}">${esc(o.ask.label)}<span class="sr">: ${esc(t.service)}</span></a></figure>`).join('\n          ')}
        </div>
      </div>
      <p class="note">${esc(o.note)}</p>
    </div>
  </div>
  <nav class="nav"><ul>${o.nav.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></nav>
</section>`;
}

export function mount(element, options = {}) {
  const o = { ...defaults, ...options };
  const base = options.base ?? new URL('./', import.meta.url).href;
  const kit = adopt(element, 'hero-joiner-bench', html(o, base), import.meta.url);
  const { root, on } = kit;
  const tool = (id) => ({ ...o.tools.find((t) => t.id === id) });
  on(root, 'change', (event) => { if (event.target.name === 'tool') kit.emit('change', tool(event.target.value)); });
  on(root, 'submit', (event) => event.preventDefault());
  on(root, 'click', (event) => {
    if (event.target.closest('.cta')) kit.emit('ask', tool(root.querySelector('input:checked').value));
  });
  return {
    destroy: () => kit.destroy(),
    select(id) {
      const input = root.querySelector(`input[name="tool"][value="${CSS.escape(id)}"]`);
      if (!input) return false;
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
  };
}

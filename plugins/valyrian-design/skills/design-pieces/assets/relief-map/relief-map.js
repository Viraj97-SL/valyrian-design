/**
 * Relief map: a carved limewood relief with pins, and the same places as a list beside it. No map tiles, no requests.
 *
 *   const m = mount(element, { places: [{ name: 'Ferry slip', x: .5, y: .66, note: 'Boats on the hour', status: 'Open now' }] });
 *   m.select(2); m.destroy();
 *   element.addEventListener('relief-map:choose', e => e.detail);   // { index, name, href }
 *
 * x and y are fractions of the picture, from its left and top. The relief is rendered from straight above
 * (make-relief.py), so they are also fractions of your height map, and a pin lands on its spot at every size.
 */
const url = f => new URL(f, import.meta.url).href;
export const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));

/** Where a pin's point goes, as CSS percentages. */
export const spot = p => ({ left: `${+(clamp01(p.x) * 100).toFixed(3)}%`, top: `${+(clamp01(p.y) * 100).toFixed(3)}%` });

/** Which names would cover one already placed (or another pin), and so are shown as numbers. Boxes are [x, y, w, h]. */
export function crowded(boxes, pins) {
  const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const kept = [];
  return boxes.map((box, i) => {
    const bad = kept.some(k => hit(k, box)) || pins.some((p, j) => j !== i && hit(p, box));
    if (!bad) kept.push(box);
    return bad;
  });
}

const CSS = `
@font-face{font-family:"Relief Serif";src:url("${url('youngserif.woff2')}") format("woff2");font-display:swap}
@font-face{font-family:"Relief Sans";src:url("${url('figtree.woff2')}") format("woff2");font-weight:300 900;font-display:swap}
.rm{container-type:inline-size;font:15px/1.45 "Relief Sans",system-ui,sans-serif;color:#22211e;background:#dfd9ce;padding:clamp(12px,2.4vw,36px);min-height:100%}
.rm *{box-sizing:border-box}
.rm-in{display:grid;gap:clamp(14px,2.4vw,34px);max-width:1440px;margin:0 auto}
@container (min-width:880px){.rm-in{grid-template-columns:minmax(0,2.3fr) minmax(280px,1fr);align-items:start}}
.rm-board{position:relative;width:100%;background:#5b8290;border:clamp(5px,1vw,12px) solid #6d4a2e;border-radius:3px;box-shadow:0 1px 0 #b58a62 inset,0 0 0 1px #4a311d,0 18px 30px -10px #0007}
.rm-field{position:relative;aspect-ratio:var(--ratio,4/3)}
.rm-field>img{position:absolute;inset:0;width:100%;height:100%;display:block;box-shadow:inset 0 0 12px #0006}
.rm-field:after{content:"";position:absolute;inset:0;box-shadow:inset 3px 4px 9px #0006;pointer-events:none}
.rm-pin{position:absolute;z-index:1;width:64px;height:64px;margin:-30px 0 0 -20px;padding:0;border:0;background:url("${url('pin.webp')}") 0 0/64px 64px;transform-origin:20px 30px;cursor:pointer;transition:translate .2s}
.rm-pin[aria-pressed=true]{background-image:url("${url('pin-on.webp')}");z-index:2;translate:0 -3px}
.rm-tag{position:absolute;z-index:3;transform:translate(13px,-22px);margin:0;padding:4px 9px;border:0;border-radius:5px;background:#fbf8f1;color:#22211e;font:700 13.5px/1.25 "Relief Sans",system-ui,sans-serif;white-space:nowrap;box-shadow:0 2px 5px #0006;cursor:pointer}
.rm-tag.flip{transform:translate(calc(-100% - 13px),-22px)}
.rm-tag.num{min-width:22px;padding:2px 6px;text-align:center}
.rm-tag[aria-pressed=true]{background:#22211e;color:#fff;z-index:4}
.rm h2{margin:0;font:clamp(22px,3cqi,34px)/1.15 "Relief Serif",serif;font-weight:400}
.rm-lede{margin:8px 0 14px;color:#47443b}
.rm ol{list-style:none;margin:0;padding:0}
.rm li{border-top:1px solid #0000001f}
.rm li:first-child{border:0}
.rm-row{display:grid;grid-template-columns:22px 1fr auto;gap:2px 12px;width:100%;min-height:52px;padding:10px 12px;border:0;border-radius:9px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rm-row:hover{background:#0000000d}
.rm-row b{font:19px/1.3 "Relief Serif",serif;font-weight:400}
.rm-row strong{font:18px/1.3 "Relief Serif",serif;font-weight:400;overflow-wrap:anywhere}
.rm-row em{font-style:normal;font-weight:600;font-size:13px;line-height:1.8;text-align:right;max-width:13ch}
.rm-row span{grid-column:2/-1;font-size:14px;color:#47443b}
.rm-row[aria-pressed=true]{background:#22211e;color:#fbf8f1}
.rm-row[aria-pressed=true] span{color:#d8d3c6}
.rm-more{display:inline-block;margin:10px 12px 0;font-weight:700;color:inherit;min-height:44px;line-height:44px}
.rm :is(button,a):focus-visible{outline:3px solid #14130f;outline-offset:2px}
.rm-field :is(button):focus-visible{outline-color:#fff}
@container (max-width:560px){.rm-pin{scale:.72}}
@media (prefers-reduced-motion:reduce){.rm *{transition:none!important}}
`;

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
};

/**
 * options: { places: [{ name, x, y, note, status, href }], image (your own relief), ratio=4/3 (its width over height),
 *            title='Places', lede, alt (what the picture shows), selected=0 }
 */
export function mount(element, options = {}) {
  const { places = [], image = url('relief.webp'), ratio = 4 / 3, title = 'Places', lede = '', alt = 'A relief model seen from above. The places marked on it are listed beside it.', selected = 0 } = options;
  if (!document.getElementById('relief-map-css')) document.head.append(el('style', { id: 'relief-map-css' }, CSS));
  const ac = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal });
  // the list is the way in by keyboard and screen reader; pins and their tags are for pointers
  const pins = places.map((p, i) => el('button', { type: 'button', class: 'rm-pin', tabindex: '-1', 'aria-hidden': 'true', 'data-i': i }));
  const tags = places.map((p, i) => el('button', { type: 'button', class: 'rm-tag', tabindex: '-1', 'aria-hidden': 'true', 'data-i': i }, p.name));
  places.forEach((p, i) => { Object.assign(pins[i].style, spot(p)); Object.assign(tags[i].style, spot(p)); });
  const rows = places.map((p, i) => el('button', { type: 'button', class: 'rm-row', 'data-i': i, 'aria-pressed': 'false' },
    el('b', {}, String(i + 1)), el('strong', {}, p.name), el('em', {}, p.status || ''), el('span', {}, p.note || '')));
  const more = el('a', { class: 'rm-more' });
  const img = el('img', { src: image, alt, width: 1600, height: Math.round(1600 / ratio), decoding: 'async' });
  const field = el('div', { class: 'rm-field' }, img, ...pins, ...tags);
  field.style.setProperty('--ratio', ratio);
  const list = el('ol', {}, ...rows.map(r => el('li', {}, r)));
  const root = el('section', { class: 'rm', 'aria-label': title },
    el('div', { class: 'rm-in' }, el('div', { class: 'rm-board' }, field), el('div', {}, el('h2', {}, title), lede ? el('p', { class: 'rm-lede' }, lede) : null, list, more)));
  element.append(root);

  let at = -1;
  function layout() {
    const w = field.clientWidth, h = field.clientHeight;
    if (!w) return;
    tags.forEach((t, i) => { t.classList.remove('num'); t.textContent = places[i].name; t.classList.toggle('flip', places[i].x * w + 16 + t.offsetWidth > w); });
    const narrow = root.clientWidth < 560;
    const box = tags.map(t => [t.offsetLeft + (t.classList.contains('flip') ? -t.offsetWidth - 13 : 13), t.offsetTop - 22, t.offsetWidth, t.offsetHeight]);
    const heads = places.map(p => [p.x * w - 9, p.y * h - 18, 18, 20]);
    // the chosen place keeps its name: it is placed first
    const order = [...places.keys()].sort((a, b) => (b === at) - (a === at) || a - b);
    const bad = crowded(order.map(i => box[i]), order.map(i => heads[i]));
    order.forEach((i, k) => {
      if (!narrow && !bad[k]) return;
      tags[i].classList.add('num'); tags[i].textContent = String(i + 1);
      tags[i].classList.toggle('flip', places[i].x > .94);
    });
  }
  function select(i, tell = false) {
    if (!places[i]) return;
    at = i;
    for (const set of [pins, tags, rows]) set.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i)));
    const p = places[i];
    more.hidden = !p.href;
    if (p.href) { more.href = p.href; more.textContent = `More about ${p.name}`; }
    layout();
    if (tell) element.dispatchEvent(new CustomEvent('relief-map:choose', { bubbles: true, detail: { index: i, name: p.name, href: p.href } }));
  }
  on(root, 'click', e => { const b = e.target.closest('[data-i]'); if (b) select(+b.dataset.i, true); });
  on(list, 'keydown', e => {
    const k = rows.indexOf(e.target.closest('button'));
    const to = { ArrowDown: k + 1, ArrowUp: k - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (k < 0 || to === undefined) return;
    e.preventDefault(); const n = (to + rows.length) % rows.length; rows[n].focus(); select(n, true);
  });
  const ro = new ResizeObserver(layout); ro.observe(field);
  select(selected);
  document.fonts?.ready.then(() => !ac.signal.aborted && layout());

  return {
    element: root, select: i => select(i),
    get selected() { return at; },
    destroy() { ac.abort(); ro.disconnect(); root.remove(); },
  };
}

/**
 * Ink colophon: how a site was made, with its colours drawn down on cards. Each card is a button that
 * copies the ink's code, and says whether black or white words can be read on it.
 *
 *   mount(element, { inks: [{ name: 'Harbour', hex: '#22345c' }], facts: ['Set in Gloock and Figtree.'],
 *     links: [{ title: 'Source', path: '/source' }] });
 *   element.addEventListener('ink-colophon:copy', (e) => e.detail.hex);
 *
 * The paint is one rendered stroke in grey, coloured in the page, so any ink works.
 */
import { asset, dress, el, fill, settings } from './nd.js';
import { textOn } from './contrast.js';

const url = (f) => asset(f, import.meta.url);
const DEFAULTS = {
  inks: [], facts: [], links: [],
  labels: {
    headline: 'How this site was made', inks: 'The inks', copy: 'Copy {hex}', copied: 'Copied {hex}.', failed: 'Could not copy. The code is {hex}.',
    reads: '{text} words, {ratio} to 1', black: 'Black', white: 'White', links: 'Footer',
  },
};
const CSS = `
.ic{display:grid;align-content:center;background-color:#c6c6c2;color:#17191c;font:400 17px/1.6 'IC Figtree',system-ui,sans-serif;--focus:#0b4a8f}
.ic-in{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;max-width:1280px;margin:0 auto;padding:44px 16px 24px}
.ic h2{font:400 clamp(36px,8.6cqw,64px)/1.04 'IC Gloock',Georgia,serif;margin-bottom:18px}
.ic-facts p{margin-bottom:8px}
.ic ul.ic-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(124px,100%),1fr));gap:12px;align-content:start}
.ic-cards li{display:flex}
.ic-card{display:flex;flex-direction:column;width:100%;padding:12px 10px 14px;border:0;background:url('${url('card.webp')}') 0 0/100% 100%;text-align:left;line-height:1.35;transition:transform .2s;filter:drop-shadow(0 6px 6px #0002)}
.ic-card:hover{transform:translateY(-4px)}
.ic-card:active{transform:translateY(0)}
.ic-paint{display:block;position:relative;width:86%;aspect-ratio:306/460;margin:0 auto 10px;isolation:isolate}
.ic-paint i,.ic-paint img{position:absolute;inset:0;width:100%;height:100%;-webkit-mask:var(--smear) 0 0/100% 100%;mask:var(--smear) 0 0/100% 100%}
.ic-paint img{mix-blend-mode:hard-light}
.ic-card b{font:400 21px/1.2 'IC Gloock',Georgia,serif}
.ic-card code{font:600 14px/1.5 'IC Figtree',system-ui,sans-serif;letter-spacing:.04em}
.ic-chip{margin-top:8px;padding:6px 8px;border-radius:4px;font-size:13px;line-height:1.3;font-weight:600}
.ic-status{min-height:1.6em;font-weight:600}
.ic-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:12px}
.ic-knife{width:min(260px,60%);height:auto;margin-left:auto}
@container (min-width:900px){.ic-paint{aspect-ratio:306/600}.ic-in{grid-template-columns:minmax(0,4fr) minmax(0,8fr);column-gap:48px;padding:80px 48px 32px}.ic-foot{grid-column:1/-1}}
`;

export function mount(element, options = {}) {
  const o = settings(DEFAULTS, options);
  dress('ink-colophon', CSS, [['IC Figtree', 'figtree.woff2'], ['IC Gloock', 'gloock.woff2']], import.meta.url);
  const status = el('p', { class: 'ic-status', role: 'status' });
  async function copy(hex) {
    let ok = true;
    try { await navigator.clipboard.writeText(hex); } catch { ok = false; }
    status.textContent = fill(ok ? o.labels.copied : o.labels.failed, { hex });
    if (ok) element.dispatchEvent(new CustomEvent('ink-colophon:copy', { bubbles: true, detail: { hex } }));
  }
  const cards = o.inks.map((ink) => {
    const on = textOn(ink.hex);
    const hex = ink.hex.toUpperCase();
    const paint = el('span', { class: 'ic-paint', 'aria-hidden': 'true' }, el('i', { style: `background:${hex}` }), el('img', { src: url('smear.webp'), alt: '' }));
    paint.style.setProperty('--smear', `url('${url('smear.webp')}')`);
    return el('li', {}, el('button', { class: 'ic-card', type: 'button', onclick: () => copy(hex) },
      paint, el('b', {}, ink.name), el('code', {}, hex),
      el('span', { class: 'ic-chip', style: `background:${hex};color:${on.color}` }, fill(o.labels.reads, { text: o.labels[on.name], ratio: (Math.floor(on.ratio * 10) / 10).toFixed(1) })),
      el('span', { class: 'nd-sr' }, fill(o.labels.copy, { hex }))));
  });
  const section = el('footer', { class: 'nd ic' }, el('div', { class: 'ic-in' },
    el('div', { class: 'ic-facts' }, el('h2', {}, o.labels.headline), o.facts.map((f) => el('p', {}, f)),
      el('nav', { 'aria-label': o.labels.links }, el('ul', { class: 'nd-links' }, o.links.map((l) => el('li', {}, el('a', { href: l.path }, l.title)))))),
    el('ul', { class: 'ic-cards', 'aria-label': o.labels.inks }, cards),
    el('div', { class: 'ic-foot' }, status, el('img', { class: 'ic-knife', src: url('knife.webp'), alt: '', width: 760, height: 130 }))));
  section.style.backgroundImage = `url('${url('paper.webp')}')`;
  element.append(section);
  return { copy, destroy() { section.remove(); } };
}

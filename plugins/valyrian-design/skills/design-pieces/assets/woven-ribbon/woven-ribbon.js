/**
 * Woven ribbon: a quiet strip between two sections, for services, products or client names. A woven
 * label tape with a stitched edge; your words are real text in the thread colour, and the weave lies
 * over them. 88px tall unless you say otherwise.
 *
 *   const strip = mount(element, { items: ['Audits', 'Data pipelines', { title: 'Support', href: '/support' }] });
 *   element.addEventListener('woven-ribbon:select', e => e.detail);    // { index, item }
 *   strip.pause(); strip.play(); strip.next(); strip.setItems([...]); strip.destroy();
 *
 *   ribbon: any CSS colour for the tape. thread: the lettering; left out, whichever reads best.
 *   stage: the page colour round the tape. edge: 'fade' melts the ends into the page.
 *
 * No canvas: the tape is one small weave picture, and everything moves by the same whole device pixels,
 * so the letters stay sharp.
 */
import { marquee, el } from './marquee.js';
import { colour, hex, ink, contrast, fade } from './stage-option.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FILES = { weave: url('./weave.webp'), font: url('./instrumentsans.woff2') };
const CSS = `
@font-face{font-family:"WR Instrument";src:url("${FILES.font}") format("woff2");font-weight:400 700;font-display:swap}
.woven-ribbon{font-family:"WR Instrument",system-ui,sans-serif;color:var(--thread);text-align:left;isolation:isolate}
.woven-ribbon .wr-tape,.woven-ribbon .wr-weave{position:absolute;left:0;right:0;top:var(--inset);bottom:var(--inset);pointer-events:none}
.woven-ribbon .wr-tape{background:var(--tape) url("${FILES.weave}") 0 0/32px 32px;background-blend-mode:soft-light;box-shadow:0 1px 1px rgb(0 0 0/.22),0 5px 10px -3px rgb(20 12 0/.35)}
.woven-ribbon .wr-weave{z-index:2;background:url("${FILES.weave}") 0 0/32px 32px;mix-blend-mode:soft-light;opacity:.62;
  box-shadow:inset 0 2px 1px rgb(255 255 255/.45),inset 0 -2px 2px rgb(0 0 0/.55),inset 0 14px 16px -12px rgb(255 255 255/.5),inset 0 -16px 18px -12px rgb(0 0 0/.55)}
.woven-ribbon .wr-stitch{position:absolute;left:0;right:0;height:2px;top:var(--at);z-index:1;pointer-events:none;background:repeating-linear-gradient(90deg,var(--thread) 0 7px,transparent 7px 12px);opacity:.6;filter:drop-shadow(0 1px 0 rgb(0 0 0/.35))}
.woven-ribbon canvas{display:none}
.woven-ribbon .wr-keeper{position:absolute;z-index:3;right:0;width:64px;top:calc(var(--inset) - 3px);bottom:calc(var(--inset) - 3px);pointer-events:none;border-radius:4px 0 0 4px;
  background:linear-gradient(90deg,rgb(255 240 200/.55),transparent 7px),repeating-linear-gradient(180deg,rgb(255 255 255/.07) 0 1px,transparent 1px 3px),linear-gradient(180deg,#8d672c,#f3d896 14%,#c59a4f 34%,#a87c36 62%,#d9b46a 82%,#6e4d1d);box-shadow:-5px 0 9px -3px rgb(0 0 0/.5)}
.woven-ribbon li{height:100%;display:flex;align-items:center;white-space:nowrap}
.woven-ribbon li a{display:flex;align-items:center;width:auto;height:calc(100% - var(--inset)*2 - 14px)}
.woven-ribbon .mq-label{display:flex;align-items:baseline;gap:.55em;font-size:var(--size);font-weight:600;letter-spacing:.015em;text-shadow:0 1px 0 rgb(0 0 0/.18)}
.woven-ribbon .mq-text{font-size:.68em;font-weight:500;letter-spacing:.02em}
.woven-ribbon .mq-logo{display:inline-block;align-self:center;width:4em;height:1.3em;background:currentColor;-webkit-mask:var(--src) center/contain no-repeat;mask:var(--src) center/contain no-repeat}
.woven-ribbon .mq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.woven-ribbon li::after{content:"";width:.42em;height:.42em;margin:0 calc(var(--size)*1.05);background:currentColor;transform:rotate(45deg);font-size:var(--size);opacity:.75;box-shadow:0 0 0 .16em var(--tape),0 0 0 .24em currentColor}
.woven-ribbon .mq-pause{z-index:4;right:10px;top:50%;bottom:auto;margin-top:-22px;background:radial-gradient(circle at 34% 28%,#8a6a50,#4a3222 55%,#24160d);color:#f6ead8;box-shadow:inset 0 0 0 4px rgb(0 0 0/.22),inset 0 1px 1px 4px rgb(255 235 210/.18),0 3px 6px rgb(0 0 0/.45)}
.woven-ribbon.still{overflow:visible}
.woven-ribbon.still .wr-keeper{display:none}
.woven-ribbon.still ul{position:relative;gap:4px 0;padding:calc(var(--inset) + 16px) 16px}
.woven-ribbon.still li{position:relative;height:auto;white-space:normal;min-width:0}
.woven-ribbon.still li a{height:auto;min-height:28px}
.woven-ribbon.still .mq-label{flex-wrap:wrap}
.woven-ribbon.still li::after{display:none}
.woven-ribbon.still ul{column-gap:32px}
`;

function renderer({ element, still }, opts) {
  let parts = [], H = 88, inset = 8, dpr = 1;
  const given = colour(opts.ribbon), tape = given ? hex(given) : '#1f3a4d', set = colour(opts.thread);
  // a thread colour that cannot be read on the tape is not used
  const thread = set && contrast(set, colour(tape)) >= 4.5 ? hex(set) : ink(colour(tape), '#1c1712', '#f3e9d2');
  return {
    size(w, h) {
      H = still ? opts.height : h; dpr = devicePixelRatio || 1;
      inset = clamp(Math.round(H * .08), 4, 10);
      const st = element.style;
      st.setProperty('--tape', tape); st.setProperty('--thread', thread); st.setProperty('--inset', `${inset}px`);
      st.setProperty('--size', `${Math.round(clamp(H * .24, 16, 28))}px`); st.setProperty('--focus', thread);
      if (colour(opts.stage)) st.backgroundColor = opts.stage;
      parts.forEach(n => n.remove());
      parts = [el('div', 'wr-tape', element), el('div', 'wr-weave', element)];
      for (const at of [inset + 5, H - inset - 7]) { const s = el('div', 'wr-stitch', element); s.style.setProperty('--at', `${at}px`); if (still && at > H / 2) { s.style.top = 'auto'; s.style.bottom = `${inset + 5}px`; } parts.push(s); }
      parts.push(el('div', 'wr-keeper', element));
      element.prepend(parts[0]);
    },
    measure(card) {
      const { item, li, body } = card;
      body.replaceChildren();
      const label = el('span', 'mq-label', body);
      if (item.logo) {
        el('span', 'mq-logo', label).style.setProperty('--src', `url("${new URL(item.logo, document.baseURI).href.replace(/"/g, '%22')}")`);
        el('span', 'mq-sr', label, item.title ?? 'Logo');
      } else if (item.title) el('span', 'mq-title', label, item.title);
      if (item.text) el('span', 'mq-text', label, item.text);
      card.w = still ? 0 : Math.ceil(li.getBoundingClientRect().width);
    },
    draw(cards, { offset, W }) {
      const snap = n => Math.round(n * dpr) / dpr;
      // the button covers the right end, so words pass beneath it
      for (const c of cards) {
        const on = c.x < W && c.x + c.w > 0;                // the keeper on the right holds the button
        c.li.style.visibility = on || !c.copy ? '' : 'hidden';   // the real ones stay, so that Tab can reach every link
        c.li.style.transform = `translateX(${snap(c.x)}px)`;
      }
      const run = -snap(((offset % 384) + 384) % 384);
      parts[0].style.backgroundPositionX = parts[1].style.backgroundPositionX = `${run}px`;
      parts[2].style.backgroundPositionX = parts[3].style.backgroundPositionX = `${run}px`;
      return false;
    },
    destroy() { parts.forEach(n => n.remove()); parts = []; element.style.backgroundColor = ''; for (const p of ['--tape', '--thread', '--inset', '--size', '--focus']) element.style.removeProperty(p); },
  };
}

/**
 * @param {HTMLElement} element  as wide as it is given
 * @param {object} [options] items, ribbon, thread, stage, edge ('fade'), height (64 to 120), speed, label, onSelect
 */
export function mount(element, { items = [], ribbon, thread, stage, edge, height = 88, speed = 28, label = 'What we do', onSelect } = {}) {
  height = clamp(height, 64, 120);
  if (!element.clientHeight) element.style.height = `${height}px`;
  const m = marquee(element, { name: 'woven-ribbon', items, css: CSS, speed, height, label, gap: 0, onSelect, renderer: ctx => renderer(ctx, { ribbon, thread, stage, height }) });
  const unfade = edge === 'fade' ? fade(element, { wide: true, x: .06, y: .001, bottom: .001 }) : null;
  return { ...m, destroy() { unfade?.(); m.destroy(); element.style.height = ''; } };
}

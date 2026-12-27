/**
 * Woven ribbon: a quiet strip between two sections, for services, products or client names. A jacquard
 * label tape with a selvedge and a slight ripple, its lettering woven out of the threads themselves,
 * running under a brass keeper. 88px tall unless you say otherwise.
 *
 *   const strip = mount(element, { items: ['Audits', 'Data pipelines', { title: 'Support', href: '/support' }] });
 *   element.addEventListener('woven-ribbon:select', e => e.detail);    // { index, item }
 *   strip.pause(); strip.play(); strip.next(); strip.setItems([...]); strip.destroy();
 *
 *   ribbon: any CSS colour for the tape. thread: the lettering; left out, whichever reads best.
 *   stage: the page colour round the tape. edge: 'fade' melts the ends into the page.
 *
 * The parts that matter: a shader lays warp over weft, thread by thread; where the lettering is, the
 * weft of the second colour comes to the face, one row of weave at a time, as a loom does it. The words
 * are also real text in the page, laid over the woven ones and left clear, so links, selection and screen
 * readers work. Under reduced motion, or without WebGL, that text shows on a still tape.
 */
import { marquee, el } from './marquee.js';
import { painter, sheet, load, SHADERS, HEAD } from './gl.js';
import { colour, hex, ink, contrast, fade } from './stage-option.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FILES = { weave: url('./weave.webp'), font: url('./instrumentsans.woff2') };
const CSS = `
@font-face{font-family:"WR Instrument";src:url("${FILES.font}") format("woff2");font-weight:400 700;font-display:swap}
.woven-ribbon{font-family:"WR Instrument",system-ui,sans-serif;color:var(--thread);text-align:left;isolation:isolate}
.woven-ribbon .wr-tape{display:none}
.woven-ribbon li{height:100%;display:flex;align-items:center;white-space:nowrap;color:transparent}
.woven-ribbon li a{display:flex;align-items:center;width:auto;height:var(--tape-h);color:transparent;text-decoration-color:var(--thread)}
.woven-ribbon .mq-label{display:flex;align-items:baseline;gap:.55em;font-size:var(--size);font-weight:650;letter-spacing:.025em}
.woven-ribbon .mq-text{font-size:.66em;font-weight:600}
.woven-ribbon .mq-logo{display:inline-block;align-self:center;width:4em;height:1.3em}
.woven-ribbon .mq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.woven-ribbon li::after{content:"";width:calc(var(--size)*2.6);height:1px}
.woven-ribbon .wr-keeper{position:absolute;z-index:3;right:0;width:64px;top:calc(var(--top) - 5px);height:calc(var(--tape-h) + 10px);pointer-events:none;border-radius:4px 0 0 4px;
  background:linear-gradient(90deg,rgb(255 240 200/.55),transparent 7px),repeating-linear-gradient(180deg,rgb(255 255 255/.07) 0 1px,transparent 1px 3px),linear-gradient(180deg,#8d672c,#f3d896 14%,#c59a4f 34%,#a87c36 62%,#d9b46a 82%,#6e4d1d);box-shadow:-5px 3px 9px -2px rgb(0 0 0/.45),0 7px 9px -4px rgb(0 0 0/.35)}
.woven-ribbon .mq-pause{z-index:4;right:10px;top:50%;bottom:auto;margin-top:-22px;background:radial-gradient(circle at 34% 28%,#8a6a50,#4a3222 55%,#24160d);color:#f6ead8;box-shadow:inset 0 0 0 4px rgb(0 0 0/.22),inset 0 1px 1px 4px rgb(255 235 210/.18),0 3px 6px rgb(0 0 0/.45)}
.woven-ribbon.still{overflow:visible}
.woven-ribbon.still .wr-keeper{display:none}
.woven-ribbon.still .wr-tape{display:block;position:absolute;inset:4px 0;pointer-events:none;background:var(--tape) url("${FILES.weave}") 0 0/32px 32px;background-blend-mode:soft-light;box-shadow:inset 0 3px 0 rgb(255 255 255/.14),inset 0 -3px 0 rgb(0 0 0/.3),0 6px 10px -4px rgb(20 12 0/.4)}
.woven-ribbon.still ul{position:relative;gap:4px 32px;padding:20px 16px}
.woven-ribbon.still li{position:relative;height:auto;white-space:normal;min-width:0;color:inherit}
.woven-ribbon.still li a{height:auto;min-height:28px;color:inherit}
.woven-ribbon.still .mq-label{flex-wrap:wrap}
.woven-ribbon.still li::after{display:none}
.woven-ribbon.still .mq-logo{background:currentColor;-webkit-mask:var(--src) center/contain no-repeat;mask:var(--src) center/contain no-repeat}
`;

// uv: thread space, px along the tape and down from its upper edge. `mask` says where the lettering is.
const WEAVE = HEAD + `uniform sampler2D tex; uniform vec3 ground, letter; uniform float pitch, tall, start, span, words;
void main(){
  float edge = min(uv.y, tall - uv.y);
  // the selvedge: the edge thread turns back on itself in little loops
  float loop = 0.9 * abs(sin(uv.x / pitch * 1.5708));
  float alpha = clamp((edge - loop) * 1.6 + 0.3, 0.0, 1.0); if (alpha <= 0.0) discard;
  vec2 cell = floor(uv / pitch), f = fract(uv / pitch);
  float over = mod(cell.x + cell.y, 2.0);
  float along = over > 0.5 ? f.y : f.x, across = over > 0.5 ? f.x : f.y;
  float round_ = sqrt(max(0.0, 1.0 - pow(across * 2.0 - 1.0, 2.0)));
  float dome = 0.55 + 0.45 * sin(along * 3.14159);
  float shade = 0.66 + 0.42 * round_ * dome + 0.1 * (1.0 - across) * round_;
  float yarn = 0.94 + 0.12 * hash(vec2(over > 0.5 ? cell.x : 7.0, over > 0.5 ? 3.0 : cell.y));
  vec3 c = ground * shade * yarn;
  // two rows of thread a little in from each edge, and the close-packed selvedge itself
  float band = step(abs(edge - pitch * 3.4), pitch * 0.55);
  c = mix(c, mix(ground, letter, 0.55) * (0.72 + 0.36 * round_), band);
  float sel = 1.0 - step(pitch * 1.7, edge);
  c = mix(c, ground * (0.62 + 0.55 * abs(sin((uv.x + uv.y * 1.4) / pitch * 1.5708))), sel);
  if (words > 0.5) {
    // weft floats of the second colour, a whole row of the weave at a time
    vec2 at = vec2((uv.x - start) / span, (cell.y + 0.5) * pitch / tall);
    float m = (at.x < 0.0 || at.x > 1.0) ? 0.0 : texture(tex, at).a;
    float on = smoothstep(0.3, 0.62, m);
    if (on <= 0.0) discard;
    float float_ = sqrt(max(0.0, 1.0 - pow(f.y * 2.0 - 1.0, 2.0)));
    float tie = 1.0 - 0.14 * step(abs(mod(cell.x + cell.y * 2.0, 5.0)), 0.5);
    c = letter * (0.8 + 0.27 * float_) * tie * (0.96 + 0.08 * hash(vec2(cell.y, floor(uv.x / (pitch * 5.0)))));
    alpha *= on;
  }
  c *= lit;
  o = vec4(clamp(c, 0.0, 1.0) * alpha, alpha); }`;

function renderer({ element, canvas, still, redraw, lose }, opts) {
  const gl = still ? null : painter(canvas);
  if (!still && !gl) return null;
  const given = colour(opts.ribbon), tape = given ?? colour('#1f3a4d'), set = colour(opts.thread);
  // a thread colour that cannot be read on the tape is not used
  const thread = set && contrast(set, tape) >= 4.5 ? set : colour(ink(tape, '#1c1712', '#f6ecd6'));
  let parts = [], W = 0, H = 88, tall = 64, top = 8, size = 26, pitch = 2, dpr = 1, dead = false;
  const textures = new Map(), logos = new Map();
  const lost = e => { e.preventDefault(); if (!dead) lose(); };
  canvas.addEventListener('webglcontextlost', lost);

  /** The lettering as the loom's pattern: white where the second colour comes up. */
  function pattern(card, logo) {
    const w = card.w, k = dpr, c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.round(tall * k) }), g = c.getContext('2d');
    g.scale(k, k); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    const font = s => `650 ${s}px "WR Instrument", system-ui, sans-serif`, base = tall / 2 + size * .36, { item } = card;
    let x = 0;
    if ('letterSpacing' in g) g.letterSpacing = `${size * .025}px`;
    if (logo) { const bw = size * 4, bh = size * 1.3, s = Math.min(bw / logo.width, bh / logo.height); g.drawImage(logo, (bw - logo.width * s) / 2, (tall - logo.height * s) / 2, logo.width * s, logo.height * s); x = bw + size * .55; }
    else if (item.title && !item.logo) { g.font = font(size); g.fillText(item.title, x, base); x += g.measureText(item.title).width + size * .55; }
    if (item.text) { g.font = font(size * .66).replace('650', '600'); g.fillText(item.text, x, base); }
    // a small woven diamond before the next one
    const cx = w - size * 1.3, r = size * .26;
    g.beginPath(); g.moveTo(cx - r, tall / 2); g.lineTo(cx, tall / 2 - r); g.lineTo(cx + r, tall / 2); g.lineTo(cx, tall / 2 + r); g.closePath(); g.fill();
    g.lineWidth = Math.max(1.4, size * .07); g.strokeStyle = '#fff';
    g.beginPath(); g.moveTo(cx - r * 2, tall / 2); g.lineTo(cx, tall / 2 - r * 2); g.lineTo(cx + r * 2, tall / 2); g.lineTo(cx, tall / 2 + r * 2); g.closePath(); g.stroke();
    return c;
  }
  function paint(card) {
    const key = `${card.index}:${card.w}`;
    if (textures.has(key)) return;
    textures.set(key, gl.texture(pattern(card, null)));
    if (card.item.logo) {
      if (!logos.has(card.item.logo)) logos.set(card.item.logo, load(new URL(card.item.logo, document.baseURI).href).catch(() => null));
      logos.get(card.item.logo).then(img => { if (!dead && img) { gl.free(textures.get(key)); textures.set(key, gl.texture(pattern(card, img))); redraw(); } });
    }
  }

  return {
    size(w, h) {
      W = w; H = still ? opts.height : h; dpr = Math.min(2, devicePixelRatio || 1);
      top = Math.round(clamp(H * .11, 7, 13)); tall = H - top * 2 - 2;
      size = Math.round(clamp(tall * .46, 18, 44));
      pitch = Math.max(2, Math.round(clamp(size * .085, 2, 3.2) * dpr)) / dpr;     // whole device pixels, so nothing shimmers
      const st = element.style;
      st.setProperty('--tape', hex(tape)); st.setProperty('--thread', hex(thread)); st.setProperty('--size', `${size}px`);
      st.setProperty('--top', `${top}px`); st.setProperty('--tape-h', `${tall}px`); st.setProperty('--focus', still ? hex(thread) : ink(colour(opts.stage) ?? [1, 1, 1]));
      if (colour(opts.stage)) st.backgroundColor = opts.stage;
      gl?.resize(w, H, dpr);
      textures.forEach(t => gl.free(t)); textures.clear();
      parts.forEach(n => n.remove());
      parts = [el('div', 'wr-tape', element), el('div', 'wr-keeper', element)];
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
    draw(cards, { offset }) {
      if (!gl) return false;
      gl.clear();
      const snap = n => Math.round(n * dpr) / dpr, run = snap(offset);
      // the ripple belongs to the tape, so it travels with it
      const wave = x => Math.sin((x + run) * Math.PI * 2 / 470) * 2.6 + Math.sin((x + run) * Math.PI * 2 / 197 + 1.3) * .9;
      const slope = x => (wave(x + 2) - wave(x - 2)) / 4;
      const tapeAt = (x0, x1, dy = 0, grow = 0) => sheet((u, v) => { const x = x0 + u * (x1 - x0); return [x, top + wave(x) + dy - grow + v * (tall + grow * 2), 1 - slope(x) * 2.4 + .05 - .1 * v]; },
        Math.max(1, Math.ceil((x1 - x0) / 12)), 1, (u, v) => [x0 + u * (x1 - x0) + run, v * tall]);
      // its shadow on the page, further off where the ripple lifts
      for (const [dy, blur, a] of [[7, 7, .2], [3, 2.5, .2]]) {
        gl.draw(SHADERS.shadow, sheet((u, v) => { const x = -10 + u * (W + 20); return [x, top + wave(x) + dy - blur * 2 + v * (tall + blur * 4)]; }, Math.ceil(W / 14), 1, (u, v) => [0, (v - .5) * (tall + blur * 4)]),
          { half_: [1e5, tall / 2], radius: 0, blur, ink: [.09, .05, .02, a] });
      }
      const look = { ground: tape, letter: thread, pitch, tall };
      gl.draw(WEAVE, tapeAt(-10, W + 10), { ...look, words: 0, start: 0, span: 1 });
      for (const c of cards) {
        const on = c.x < W && c.x + c.w > 0, x = snap(c.x);
        c.li.style.visibility = on || !c.copy ? '' : 'hidden';   // the real ones stay, so that Tab can reach every link
        c.li.style.transform = `translate(${x}px,${on ? snap(wave(x + c.w / 2)) : 0}px)`;
        if (!on) continue;
        paint(c);
        gl.draw(WEAVE, tapeAt(x, x + c.w), { ...look, tex: textures.get(`${c.index}:${c.w}`), words: 1, start: x + run, span: c.w });
      }
      return false;
    },
    destroy() {
      dead = true; canvas.removeEventListener('webglcontextlost', lost); gl?.destroy(); parts.forEach(n => n.remove()); parts = [];
      element.style.backgroundColor = ''; for (const p of ['--tape', '--thread', '--size', '--top', '--tape-h', '--focus']) element.style.removeProperty(p);
    },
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

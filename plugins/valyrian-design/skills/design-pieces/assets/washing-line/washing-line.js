/**
 * Washing line: your proofs, posters or photographs pegged on twine against a sunlit wall. A breeze
 * moves the paper from the pegs down and the shadows move with it. The captions are real text.
 *
 *   const line = mount(element, { items: [{ title: 'Autumn fair', text: 'Two colours', image: 'fair.jpg', href: '/fair' }] });
 *   element.addEventListener('washing-line:select', e => e.detail);     // { index, item }
 *   line.pause(); line.play(); line.next(); line.setItems([...]); line.destroy();
 *
 *   stage: any CSS colour for the wall. edge: 'fade' melts the ends into the page.
 *
 * The parts that matter: each sheet is a mesh that bends out from the pegs, drawn with WebGL; its
 * shadow is the same mesh thrown further the further that row of paper stands off the wall. The caption
 * is an HTML element given the matrix of the paper under it, so it stays sharp and stays put.
 * Under reduced motion, or without WebGL, the sheets hang still in rows with every word showing.
 */
import { marquee, el } from './marquee.js';
import { painter, sheet, load, SHADERS, HEAD } from './gl.js';
import { colour, hex, ink, fade } from './stage-option.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FILES = { peg: url('./peg.webp'), twine: url('./twine.webp'), plaster: url('./plaster.webp'), dapple: url('./dapple.webp'), font: url('./fraunces.woff2') };
const PAPER = '#f3eee2';
const CSS = `
@font-face{font-family:"WL Fraunces";src:url("${FILES.font}") format("woff2");font-weight:100 900;font-display:swap}
.washing-line{--focus:#14100c;font-family:"WL Fraunces",Georgia,serif;color:#221c17}
.washing-line .mq-cap{position:absolute;left:0;right:0;bottom:0;padding:8px 12px 14px;box-sizing:border-box;line-height:1.2;overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto}
.washing-line .mq-title{display:block;font-weight:620;font-size:var(--title,20px);text-wrap:balance}
.washing-line .mq-text{display:block;margin-top:4px;font-size:13.5px;color:#554a40}
.washing-line .only .mq-cap{top:0;display:flex;flex-direction:column;justify-content:safe center}
.washing-line .mq-pause{background:radial-gradient(circle at 34% 28%,#e3bd86,#a8763f 70%,#7d5228);color:#24140a;box-shadow:0 1px 0 #f0d3a4 inset,0 5px 9px rgb(30 16 4/.35)}
.washing-line.still li{background:${PAPER};box-shadow:8px 12px 14px rgb(40 26 10/.28)}
.washing-line.still li img{display:block;position:absolute;object-fit:cover}
.washing-line.still li::before{content:"";position:absolute;z-index:1;top:-20px;left:calc(50% - 10px);width:20px;height:70px;background:url("${FILES.peg}") center/contain no-repeat}
`;

// paper against a low sun: its own shade, and a little warm light coming through where it lifts off the wall
const SHEET = HEAD + `uniform sampler2D tex;
void main(){ vec4 c = texture(tex, uv); float through = smoothstep(0.45, 1.0, uv.y) * smoothstep(0.95, 1.15, lit);
  c.rgb *= mix(vec3(0.93, 0.93, 1.0), vec3(1.02, 0.96, 0.88), smoothstep(0.82, 1.04, lit)) * lit;
  c.rgb += vec3(0.08, 0.04, 0.0) * through * c.a; o = vec4(min(c.rgb, vec3(c.a)), c.a); }`;

/** A wall in the evening: the caller's colour, warm from the left, cooler to the right, leaves overhead. */
function wall(element, stage) {
  const c = colour(stage), base = c ? hex(c) : '#d6bd97';
  element.style.backgroundColor = base;
  element.style.backgroundImage = `url("${FILES.dapple}"), linear-gradient(102deg, rgb(255 180 92/.85), rgb(255 208 140/.35) 34%, rgb(128 128 128/0) 52%, rgb(38 48 104/.62)), radial-gradient(75% 95% at 8% 12%, rgb(255 236 200/.7), rgb(255 236 200/0)), url("${FILES.plaster}")`;
  element.style.backgroundSize = 'cover, 100% 100%, 100% 100%, 360px 360px';
  element.style.backgroundPosition = 'right top, 0 0, 0 0, 0 0';
  element.style.backgroundBlendMode = 'multiply, soft-light, soft-light, soft-light';
  element.style.setProperty('--focus', ink(c ?? colour(base)));
}

function renderer({ canvas, element, still, redraw, lose }) {
  const gl = still ? null : painter(canvas);
  if (!still && !gl) return null;
  let W = 0, H = 0, dpr = 1, cardH = 360, lineY = 70, dead = false, assets = null;
  const textures = new Map(), pictures = new Map();
  const lost = e => { e.preventDefault(); if (!dead) lose(); };
  canvas.addEventListener('webglcontextlost', lost);
  if (gl) Promise.all([load(FILES.peg), load(FILES.twine)]).then(([peg, twine]) => {
    if (dead) return;
    assets = { peg: gl.texture(peg), twine: gl.texture(twine, { repeat: true }) }; redraw();
  }).catch(() => !dead && lose());

  const picture = src => {
    // a picture from another site has to allow it (CORS), or the sheet stays blank
    if (!pictures.has(src)) pictures.set(src, load(src).catch(() => null));
    return pictures.get(src);
  };

  /** The sheet itself: paper, then the client's picture inside its margin. */
  function print(card, img) {
    const { w, ph, m } = card.state, k = dpr, c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(cardH * k) }), g = c.getContext('2d');
    g.scale(k, k); g.fillStyle = PAPER; g.fillRect(0, 0, w, cardH);
    let s = 3 + card.index * 977; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * cardH / 26; i++) { g.fillStyle = r() < .5 ? 'rgba(120,100,70,.10)' : 'rgba(255,255,255,.5)'; g.fillRect(r() * w, r() * cardH, r() * 1.8 + .4, .7); }
    if (card.item.image) {
      if (img) {
        const box = [m, m, w - m * 2, ph - m], scale = Math.max(box[2] / img.width, box[3] / img.height), sw = box[2] / scale, sh = box[3] / scale;
        g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, ...box);
      } else { g.fillStyle = '#ded5c2'; g.fillRect(m, m, w - m * 2, ph - m); }
    }
    g.strokeStyle = 'rgba(90,70,40,.18)'; g.strokeRect(.5, .5, w - 1, cardH - 1);
    return c;
  }

  function paint(card, img) {
    const key = `${card.index}:${card.state.w}`;
    if (textures.has(key)) gl.free(textures.get(key));
    try { textures.set(key, gl.texture(print(card, img))); }
    catch { textures.set(key, gl.texture(print(card, null))); }   // a picture from another site that forbids reading
    redraw();
  }

  return {
    size(w, h) {
      W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1);
      lineY = Math.round(clamp(h * .16, 40, 96));
      // room is left under the sheets for their shadows, so nothing is cut off
      cardH = Math.round(clamp(Math.min((h - lineY - 34) / 1.24, w * 1.2), 120, 480));
      wall(element, this.stage);
      gl?.resize(w, h, dpr);
    },
    measure(card) {
      const { item, li, body } = card, m = Math.round(clamp(cardH * .035, 7, 16)), widest = Math.min(cardH * 1.45, W * .76);
      body.replaceChildren();
      const cap = el('span', 'mq-cap', body);
      if (item.title) el('span', 'mq-title', cap, item.title);
      if (item.text) el('span', 'mq-text', cap, item.text);
      li.classList.toggle('only', !item.image);
      let aspect = .8, w;
      const width = () => Math.round(clamp(item.image ? (cardH * .68) * aspect + m * 2 : cardH * .66 + String(item.title ?? '').length, Math.min(150, widest), widest));
      const settle = () => {
        w = width(); card.w = w;
        li.style.width = `${w}px`; li.style.height = `${cardH}px`;
        let size = clamp(cardH * (item.image ? .058 : .1), 15, item.image ? 26 : 40);
        li.style.setProperty('--title', `${size}px`);
        // long words and long captions make the letters smaller, never the paper taller
        const most = item.image ? cardH * .42 : cardH - 24;
        const tall = () => (item.image ? cap.scrollHeight : [...cap.children].reduce((n, c) => n + c.offsetHeight + 4, 16));
        while (size > 12 && (tall() > most || cap.scrollWidth > w)) li.style.setProperty('--title', `${--size}px`);
        const capH = item.image ? Math.min(most, cap.offsetHeight) : 0;
        card.state.w = w; card.state.m = m; card.state.ph = cardH - Math.max(capH, m * 2); card.state.capH = cap.offsetHeight;
        if (!item.image) { cap.style.maxHeight = `${cardH}px`; cap.style.overflow = 'hidden'; }
        else { cap.style.maxHeight = `${most}px`; cap.style.overflow = 'hidden'; }
        if (still && item.image) {
          let img = body.querySelector('img');
          if (!img) { img = el('img', '', body); img.src = item.image; img.alt = item.alt ?? ''; }
          Object.assign(img.style, { left: `${m}px`, top: `${m}px`, width: `${w - m * 2}px`, height: `${card.state.ph - m}px` });
        }
      };
      settle();
      if (item.image && !still) { const a = el('span', 'mq-alt', body, item.alt ?? ''); a.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'; }
      if (gl) paint(card, null);
      // the width stays as first laid out, so the row never jumps when a picture arrives
      if (item.width && item.height) { aspect = item.width / item.height; settle(); if (gl) paint(card, null); }
      if (item.image && gl) picture(item.image).then(img => { if (!dead && img) paint(card, img); });
    },
    draw(cards, { velocity, dt, time, paused, offset }) {
      if (!assets || !gl) return false;
      gl.clear();
      const sag = clamp(W * .022, 8, 30), line = x => lineY - sag + sag * (1 - ((x - W / 2) / (W / 2 + 60)) ** 2) * 1.6;
      const acc = dt ? clamp((velocity - (this.was ?? velocity)) / dt, -3000, 3000) : 0; this.was = velocity;
      let moving = false;
      const shown = [];
      for (const c of cards) {
        const on = c.x < W + 80 && c.x + c.w > -80;
        // copies off screen are hidden; the real ones stay, so that Tab can reach every link
        c.li.style.visibility = on || !c.copy ? '' : 'hidden';
        if (!on) { c.li.style.transform = `translate(${c.x}px,${H * .4}px)`; continue; }
        const s = c.state, seed = c.at * .013;
        // one breeze crossing the wall, with its gusts
        const gust = paused ? 0 : Math.max(0, Math.sin(time * .9 - c.x * .006) * .6 + Math.sin(time * 2.3 - c.x * .011 + seed) * .4);
        const swayTo = paused ? 0 : .012 * Math.sin(time * 1.3 + seed) + gust * .03 - velocity * .00012;
        const liftTo = paused ? .09 : .1 + gust * .2 + .025 * Math.sin(time * 3.1 + seed * 2) + Math.min(.12, Math.abs(velocity) * .0002);
        s.a ??= .01 * Math.sin(seed * 9); s.va ??= 0; s.b ??= .11 + .05 * Math.sin(seed * 5); s.vb ??= 0;
        if (!paused) {
          s.va += ((swayTo - s.a) * 16 - s.va * 2.1 + acc * .00035) * dt; s.a += s.va * dt;
          s.vb += ((liftTo - s.b) * 24 - s.vb * 3.4) * dt; s.b += s.vb * dt;
          moving = true;
        }
        shown.push(c);
      }
      // paper shapes: (u across, v down from the pegs) to the screen
      const shape = c => {
        const s = c.state, w = c.w, h = cardH, y0 = line(c.x + w * .14), y1 = line(c.x + w * .86), top = (y0 + y1) / 2 - 9, slope = Math.atan2(y1 - y0, w * .72), a = slope + clamp(s.a, -.16, .16), cx = c.x + w / 2;
        const ca = Math.cos(a), sa = Math.sin(a), b = clamp(s.b, -.04, .34), curl = c.index % 2 ? 1 : -1;
        // one bottom corner curls towards you; the sheet has a soft cockle down its length
        const corner = (u, v) => Math.max(0, curl * (u - .5) * 2) ** 2 * v ** 5;
        const z = (u, v) => b * v * v + .2 * corner(u, v) + .02 * Math.sin(u * 4.2 + c.index * 2) * v;
        const at = (u, v) => {
          const lift = z(u, v), grow = 1 + lift * .16, dx = (u - .5) * w * grow - corner(u, v) * curl * w * .04, dy = v * h * (1 - lift * lift * .5) + lift * h * .02 - corner(u, v) * h * .045;
          const light = .93 + (2 * b * v) * .24 + Math.cos(u * 4.2 + c.index * 2) * .055 * v + corner(u, v) * .03 - (u - .5) * .09 - .025 - (v < .03 ? .06 : 0);
          return [cx + dx * ca - dy * sa, top + dx * sa + dy * ca, light];
        };
        return { at, z, top, cx, a, w, h };
      };
      const shapes = shown.map(shape);
      // shadows first: paper's, thrown down and to the right by a sun high on the left
      shapes.forEach((p, i) => {
        const pad = 26;
        const v = (u, t) => { const uu = -pad / p.w + u * (1 + 2 * pad / p.w), vv = -pad / p.h + t * (1 + 2 * pad / p.h), cu = clamp(uu, 0, 1), cv = clamp(vv, 0, 1); const [x, y] = p.at(uu, vv); const far = 16 + p.z(cu, cv) * p.h * .5; return [x + far * .7 + cv * p.h * .1, y + far + cv * p.h * .17]; };
        gl.draw(SHADERS.shadow, sheet(v, 8, 12, (u, t) => [(u - .5) * (p.w + 2 * pad), (t - .5) * (p.h + 2 * pad)]), { half_: [p.w / 2, p.h / 2], radius: 3, blur: 3 + clamp(shown[i].state.b, 0, .3) * 18, ink: [.13, .12, .24, .42] });
      });
      // the twine and its shadow, running along with the sheets
      const tile = 190, run = offset % tile;
      const rope = (dx, dy, thick) => sheet((u, t) => { const x = -20 + u * (W + 40); return [x + dx, line(x) + dy + (t - .5) * thick]; }, 40, 1, (u, t) => [(-20 + u * (W + 40) + run) / tile, t]);
      gl.draw(SHADERS.shadow, sheet((u, t) => { const x = -20 + u * (W + 40); return [x + 16, line(x) + 22 + (t - .5) * 14]; }, 40, 1, (u, t) => [0, (t - .5) * 14]), { half_: [9999, 1.5], radius: 0, blur: 3, ink: [.16, .12, .2, .3] });
      gl.draw(SHADERS.image, rope(0, 0, 10), { tex: assets.twine, alpha: 1, warm: [1.04, .98, .9] });
      shapes.forEach((p, i) => {
        const c = shown[i];
        const tex = textures.get(`${c.index}:${c.w}`);
        if (tex) gl.draw(SHEET, sheet(p.at, 14, 22), { tex });
        // pegs grip the line and the top edge
        const pegH = clamp(cardH * .17, 36, 76), pegW = pegH * 128 / 448, both = c.w > 130;
        for (const u of both ? [.14, .86] : [.5]) {
          const x = c.x + u * c.w, y = line(x), tilt = p.a * .5 + Math.sin(c.at * .07 + u * 9) * .07, ct = Math.cos(tilt), st = Math.sin(tilt);
          const peg = (dx, dy) => sheet((i, j) => { const lx = (i - .5) * pegW, ly = (j - .42) * pegH; return [x + lx * ct - ly * st + dx, y + lx * st + ly * ct + dy, 1.02]; });
          gl.draw(SHADERS.shadow, sheet((i, j) => { const lx = (i - .5) * (pegW + 12), ly = (j - .42) * (pegH + 12); return [x + lx * ct - ly * st + 9, y + lx * st + ly * ct + 12]; }, 1, 1, (i, j) => [(i - .5) * (pegW + 12), (j - .5) * (pegH + 12)]), { half_: [pegW * .36, pegH * .46], radius: 4, blur: 4, ink: [.14, .1, .16, .3] });
          gl.draw(SHADERS.shadow, sheet((i, j) => { const lx = (i - .5) * (pegW + 6), ly = (j - .42) * (pegH + 6); return [x + lx * ct - ly * st + 2.5, y + lx * st + ly * ct + 3]; }, 1, 1, (i, j) => [(i - .5) * (pegW + 6), (j - .5) * (pegH + 6)]), { half_: [pegW * .34, pegH * .47], radius: 3, blur: 1.6, ink: [.1, .06, .08, .42] });
          gl.draw(SHADERS.image, peg(0, 0), { tex: assets.peg, alpha: 1, warm: [1.08, .97, .86] });
        }
        // the words take the shape of the paper under them
        const capH = c.item.image ? Math.min(c.state.capH, cardH * .42) : cardH, v = 1 - capH / 2 / cardH;
        const [mx, my] = p.at(.5, v), [ax, ay] = p.at(.4, v), [bx, by] = p.at(.6, v), [cx, cy] = p.at(.5, v - .06), [dx, dy] = p.at(.5, v + .06);
        const a = (bx - ax) / (.2 * c.w), b = (by - ay) / (.2 * c.w), cc = (dx - cx) / (.12 * cardH), d = (dy - cy) / (.12 * cardH);
        const lx = c.w / 2, ly = v * cardH, snap = n => Math.round(n * dpr) / dpr;
        c.li.style.transform = `matrix(${a},${b},${cc},${d},${snap(mx - a * lx - cc * ly)},${snap(my - b * lx - d * ly)})`;
      });
      return moving;
    },
    destroy() {
      dead = true; canvas.removeEventListener('webglcontextlost', lost); gl?.destroy();
      element.style.backgroundImage = element.style.backgroundColor = element.style.backgroundSize = element.style.backgroundPosition = element.style.backgroundBlendMode = '';
    },
  };
}

/**
 * @param {HTMLElement} element  fills this box; 460px high if it has no height of its own
 * @param {object} [options] items, stage, edge ('fade'), speed (px a second), height, label, onSelect
 */
export function mount(element, { items = [], stage, edge, speed = 30, height = 460, label = 'Pinned up', onSelect } = {}) {
  const m = marquee(element, {
    name: 'washing-line', items, css: CSS, speed, height, label, gap: 26, onSelect,
    renderer: ctx => { const r = renderer(ctx); if (r) r.stage = stage; return r; },
  });
  const unfade = edge === 'fade' ? fade(element, { wide: true, x: .09, y: .001, bottom: .001 }) : null;
  return { ...m, destroy() { unfade?.(); m.destroy(); } };
}

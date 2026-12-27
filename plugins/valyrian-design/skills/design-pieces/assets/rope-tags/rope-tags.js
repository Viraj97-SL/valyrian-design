/**
 * Rope tags: client or partner names burnt into wooden tags, hung on a rope that runs over brass
 * pulleys. An answer to the row of grey logos. Names are real text; a one-colour SVG logo can be burnt
 * in instead.
 *
 *   const rope = mount(element, { items: ['Corner Bakery', { title: 'Hill Farm', logo: 'hill.svg', href: 'https://…' }] });
 *   element.addEventListener('rope-tags:select', e => e.detail);      // { index, item }
 *   rope.pause(); rope.play(); rope.next(); rope.setItems([...]); rope.destroy();
 *
 *   wall: 'dark' or 'light'. stage: any CSS colour for the wall. edge: 'fade' melts the ends into the page.
 *
 * The parts that matter: every tag is a pendulum of its own, with its own length, so they never swing
 * in step. The pulley turns by the distance the rope has run divided by its radius. The boards are drawn
 * to fit their words, with the grain, a rounded edge and the light worked out per pixel.
 */
import { marquee, el } from './marquee.js';
import { painter, sheet, load, SHADERS, HEAD } from './gl.js';
import { colour, hex, ink, fade } from './stage-option.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FILES = { rope: url('./rope.webp'), wheel: url('./wheel.webp'), wood: url('./wood.webp'), plaster: url('./plaster.webp'), font: url('./youngserif.woff2') };
const WALLS = { dark: '#2c3534', light: '#d9d2c2' };
const CSS = `
@font-face{font-family:"RT Young";src:url("${FILES.font}") format("woff2");font-display:swap}
.rope-tags{font-family:"RT Young",Georgia,serif;color:#210d03}
.rope-tags .mq-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:18px 14px 8px;box-sizing:border-box;line-height:1.12;overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto;mix-blend-mode:multiply}
.rope-tags .mq-title{display:block;max-width:100%;font-size:var(--title,26px);text-wrap:balance;text-shadow:0 0 1px rgb(40 12 0/.9),0 0 7px rgb(120 56 8/.55)}
.rope-tags .mq-text{display:block;max-width:100%;font:600 12px/1.3 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#2b1204}
.rope-tags .mq-logo{display:block;width:72%;height:var(--logo,40px);background:#2a1004;-webkit-mask:var(--src) center/contain no-repeat;mask:var(--src) center/contain no-repeat;filter:drop-shadow(0 0 3px rgb(120 56 8/.6))}
.rope-tags .mq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.rope-tags li{border-radius:14px}
.rope-tags .mq-pause{background:radial-gradient(circle at 34% 28%,#f1d08f,#b3843c 62%,#775320);color:#201304;box-shadow:0 1px 0 #ffe7b8 inset,0 5px 10px rgb(0 0 0/.4)}
.rope-tags.still li{background:linear-gradient(rgb(232 192 138/.55),rgb(214 170 116/.55)),url("${FILES.wood}") center/cover;box-shadow:0 1px 0 rgb(255 225 180/.6) inset,0 -3px 6px rgb(60 25 0/.45) inset,6px 10px 14px rgb(0 0 0/.4)}
.rope-tags.still .mq-face{position:relative;min-height:inherit;height:100%}
`;
// a board cut to any size: rounded or arched, edge rounded over, lit from the upper left
const BOARD = HEAD + `uniform sampler2D tex; uniform vec2 half_, grain; uniform float shape, radius, tone;
float cut(vec2 q){ float d = box(q, half_, radius);
  if (shape == 1.0) { float r = half_.x * 1.25; d = max(box(q, half_, 9.0), length(q - vec2(0.0, -half_.y + r)) - r + min(0.0, -(q.y - (-half_.y + r))) * 1000.0); }
  if (shape == 2.0) d = box(q, half_, min(half_.x, half_.y) * 0.62);
  return d; }
void main(){ float d = cut(uv); if (d > 1.0) discard;
  vec2 n = vec2(cut(uv + vec2(1.0, 0.0)) - cut(uv - vec2(1.0, 0.0)), cut(uv + vec2(0.0, 1.0)) - cut(uv - vec2(0.0, 1.0)));
  n = normalize(n + 1e-5);
  float bevel = 1.0 - smoothstep(0.0, 9.0, -d);
  vec3 N = normalize(vec3(n * bevel * 1.25, 1.0 - bevel * 0.45));
  vec3 L = normalize(vec3(-0.55, -0.6, 0.6));
  vec3 c = texture(tex, grain + uv / vec2(560.0, 280.0)).rgb * (1.0 + tone);
  float lamp = 0.62 + 0.62 * max(dot(N, L), 0.0);
  c = mix(c, vec3(0.88, 0.69, 0.46) * (1.0 + tone), 0.52);          // pale oak: the burnt letters must read
  c *= lamp * vec3(1.06, 0.99, 0.9) * (1.04 - 0.1 * (uv.y / half_.y));
  c += vec3(1.0, 0.82, 0.55) * pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 22.0) * bevel * 0.35;
  c *= 1.0 - 0.3 * smoothstep(-2.5, 0.0, d) * step(0.0, n.y);
  float a = clamp(0.5 - d, 0.0, 1.0) * lit; o = vec4(c * a, a); }`;

function renderer({ canvas, element, still, redraw, lose }, opts) {
  const gl = still ? null : painter(canvas);
  if (!still && !gl) return null;
  const base = colour(opts.stage) ? hex(colour(opts.stage)) : WALLS[opts.wall] ?? WALLS.dark;
  let W = 0, H = 0, dpr = 1, ropeY = 90, R = 40, dead = false, tex = null, turned = 0;
  const lost = e => { e.preventDefault(); if (!dead) lose(); };
  canvas.addEventListener('webglcontextlost', lost);
  if (gl) Promise.all([load(FILES.rope), load(FILES.wheel), load(FILES.wood)]).then(([rope, wheel, wood]) => {
    if (dead) return;
    tex = { rope: gl.texture(rope, { repeat: true }), wheel: gl.texture(wheel), wood: gl.texture(wood, { repeat: true }) }; redraw();
  }).catch(() => !dead && lose());

  return {
    size(w, h) {
      W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1);
      ropeY = Math.round(h > 480 ? h * .34 : clamp(h * .2, 44, 120)); R = Math.round(clamp(Math.min(h * .1, w * .07), 24, 54));
      element.style.backgroundColor = base;
      element.style.backgroundImage = `radial-gradient(120% 90% at 18% 0%, rgb(255 214 160/.42), rgb(255 255 255/0) 60%), linear-gradient(100deg, rgb(255 255 255/0) 55%, rgb(10 20 50/.35)), url("${FILES.plaster}")`;
      element.style.backgroundSize = '100% 100%, 100% 100%, 380px 380px';
      element.style.backgroundBlendMode = 'soft-light, soft-light, soft-light';
      element.style.setProperty('--focus', ink(colour(base)));
      gl?.resize(w, h, dpr);
    },
    measure(card) {
      const { item, li, body } = card;
      body.replaceChildren();
      const face = el('span', 'mq-face', body);
      if (item.logo) {
        const logo = el('span', 'mq-logo', face); logo.style.setProperty('--src', `url("${new URL(item.logo, document.baseURI).href.replace(/"/g, '%22')}")`);
        el('span', 'mq-sr', face, item.title ?? item.alt ?? 'Logo');
      } else if (item.title) el('span', 'mq-title', face, item.title);
      if (item.text) el('span', 'mq-text', face, item.text);
      const room = still ? 420 : H - ropeY - 70, base_ = clamp(Math.min(H * .068, W * .07), 17, 32);
      const max = Math.round(Math.min(W * .74, 340)), title = String(item.title ?? '');
      // the board is made to fit its words, not the other way round
      face.style.cssText = `position:static;width:max-content;max-width:${max}px`;
      li.style.setProperty('--title', `${base_}px`); li.style.setProperty('--logo', `${base_ * 2}px`);
      li.style.width = li.style.height = 'auto';
      let w = item.logo ? Math.max(170, base_ * 7) : clamp(Math.ceil(face.scrollWidth) + 24, Math.min(132, max), max);
      face.style.cssText = `position:static;width:${w}px`;
      let size = base_, need = face.scrollHeight;
      while (size > 12 && (need > room || face.scrollWidth > w)) { li.style.setProperty('--title', `${--size}px`); need = face.scrollHeight; }
      const h = Math.round(clamp(need + 34, Math.min(w * .5, room), Math.max(80, room)));
      face.style.cssText = '';
      card.w = w; li.style.width = `${w}px`; li.style.height = `${h}px`;
      card.state.h = h; card.state.shape = [0, 1, 0, 2][card.index % 4];
      if (card.state.shape && (title.length > 18 || item.logo)) card.state.shape = 0;          // curved boards only for short names
    },
    draw(cards, { velocity, dt, time, paused, offset }) {
      if (!tex || !gl) return false;
      gl.clear();
      const two = W > 700, left = two ? R + Math.max(18, W * .035) : -999, right = W - R - Math.max(18, W * .035);
      // the rope sags between the pulleys and leaves the picture past them
      const sag = clamp(W * .03, 8, 36), a = two ? left : -40, z = right;
      const line = x => x > z ? ropeY + (x - z) * .02 : x < a ? ropeY + (a - x) * .02 : ropeY + sag * 4 * ((x - a) / (z - a)) * (1 - (x - a) / (z - a));
      const acc = dt ? clamp((velocity - (this.was ?? velocity)) / dt, -3000, 3000) : 0; this.was = velocity;
      // the wheel turns by the rope that has passed: angle = distance / radius
      turned = offset / R;
      const step = Math.PI * 2 / 5, f = Math.floor(((turned % step) + step) % step / step * 12) % 12;
      const thick = clamp(R * .26, 8, 13), tile = thick * 512 / 48, run = offset % tile;
      const shade = (cx, cy, hw, hh, radius, blur, strength, angle = 0) => {
        const c = Math.cos(angle), s = Math.sin(angle), pw = hw + blur * 2, ph = hh + blur * 2;
        gl.draw(SHADERS.shadow, sheet((u, v) => { const x = (u - .5) * 2 * pw, y = (v - .5) * 2 * ph; return [cx + x * c - y * s, cy + x * s + y * c]; }, 1, 1, (u, v) => [(u - .5) * 2 * pw, (v - .5) * 2 * ph]), { half_: [hw, hh], radius, blur, ink: [.02, .015, .03, strength] });
      };
      const wheels = two ? [left, right] : [right];
      const rope = (pts, u0, width, dx = 0, dy = 0) => {
        const out = []; let s = u0;
        const P = pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], tx = r[0] - q[0], ty = r[1] - q[1], l = Math.hypot(tx, ty) || 1; if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return [p[0] + dx, p[1] + dy, -ty / l, tx / l, s / tile]; });
        for (let i = 0; i < P.length - 1; i++) {
          const [x, y, nx, ny, u] = P[i], [X, Y, Nx, Ny, U] = P[i + 1], k = width / 2;
          const A = [x - nx * k, y - ny * k, u, 0, 1], B = [x + nx * k, y + ny * k, u, 1, 1], C = [X - Nx * k, Y - Ny * k, U, 0, 1], D = [X + Nx * k, Y + Ny * k, U, 1, 1];
          out.push(...A, ...B, ...C, ...B, ...D, ...C);
        }
        return out;
      };
      const main = Array.from({ length: 61 }, (_, i) => { const x = -30 + i / 60 * (W + 60); return [x, line(x)]; });
      for (const x of wheels) shade(x + 12, line(x) + R + 18, R * .82, R * .82, R * .82, 9, .42);
      gl.draw(SHADERS.shadow, rope(main, 0, 16, 14, 26).map((v, i) => (i % 5 === 2 ? 0 : i % 5 === 3 ? (v - .5) * 16 : v)), { half_: [1e4, 2], radius: 0, blur: 4, ink: [.02, .015, .03, .45] });
      for (const x of wheels) {
        const cy = line(x) + R - thick * .3, fx = (f % 4) / 4, fy = Math.floor(f / 4) / 3;
        gl.draw(SHADERS.image, sheet((u, v) => [x + (u - .5) * R * 2.08, cy + (v - .5) * R * 2.08, 1.06], 1, 1, (u, v) => [fx + u / 4, fy + v / 3]), { tex: tex.wheel, alpha: 1, warm: [1.04, .99, .92] });
      }
      gl.draw(SHADERS.image, rope(main, run, thick), { tex: tex.rope, alpha: 1, warm: [1.05, .98, .9] });
      let moving = false;
      for (const c of cards) {
        const on = c.x < W + 120 && c.x + c.w > -120;
        // copies off screen are hidden; the real ones stay, so that Tab can reach every link
        c.li.style.visibility = on || !c.copy ? '' : 'hidden';
        if (!on) { c.li.style.transform = `translate(${c.x}px,${H * .4}px)`; continue; }
        const s = c.state, h = s.h, w = c.w, seed = c.index * 2.39 + 1;
        // a pendulum each: longer and heavier boards swing slower
        const drop = clamp(H * .06, 18, 34) + (c.index * 37 % 3) * 5, k = 2600 / (drop + h * .5);
        s.a ??= .02 * Math.sin(seed * 7); s.va ??= 0;
        if (!paused) {
          const air = .012 * Math.sin(time * (1.1 + (c.index % 3) * .23) + seed) - velocity * .00016;
          s.va += ((air - s.a) * k * .35 - s.va * 1.15 + acc * .0009 * (1 - (c.index % 4) * .1)) * dt; s.a = clamp(s.a + s.va * dt, -.3, .3);
          moving = true;
        }
        const x1 = c.x + w * .2, x2 = c.x + w * .8, y1 = line(x1), y2 = line(x2), px = (x1 + x2) / 2, py = (y1 + y2) / 2, ang = Math.atan2(y2 - y1, x2 - x1) * .6 + s.a;
        const ca = Math.cos(ang), sa = Math.sin(ang), top = drop;
        const at = (lx, ly) => [px + lx * ca - ly * sa, py + lx * sa + ly * ca];
        const mid = at(0, top + h / 2), radius = 14;
        shade(mid[0] + 20, mid[1] + 24, w / 2, h / 2, s.shape === 2 ? Math.min(w, h) * .31 : radius, 9, .5, ang);
        gl.draw(BOARD, sheet((u, v) => [...at((u - .5) * (w + 4), top - 2 + v * (h + 4)), 1], 1, 1, (u, v) => [(u - .5) * (w + 4), (v - .5) * (h + 4)]),
          { tex: tex.wood, half_: [w / 2, h / 2], grain: [(seed * .173) % 1, (seed * .371) % 1], shape: s.shape, radius, tone: ((c.index * 7) % 5 - 2) * .055 });
        for (const side of [-1, 1]) {
          const lx = side * w * .3, hole = at(lx, top + (s.shape ? 17 : 13)), up = [px + lx * ca, line(px + lx * ca) - thick * .25];
          shade(hole[0], hole[1], 5, 5, 5, 1.2, .85);
          gl.draw(SHADERS.image, rope([up, [(up[0] + hole[0]) / 2, (up[1] + hole[1]) / 2], hole], c.index * 31, thick * .55), { tex: tex.rope, alpha: 1, warm: [1.02, .96, .88] });
          gl.draw(SHADERS.image, rope([[up[0] - thick * .45, up[1] - 1], [up[0] + thick * .45, up[1] + 2]], c.index * 13, thick * .75), { tex: tex.rope, alpha: 1, warm: [1.02, .96, .88] });
          gl.draw(SHADERS.image, rope([[hole[0] - thick * .42, hole[1]], [hole[0] + thick * .42, hole[1] + 1]], c.index * 17, thick * .8), { tex: tex.rope, alpha: 1, warm: [1, .94, .86] });
        }
        const o = at(-w / 2, top), snap = n => Math.round(n * dpr) / dpr;
        c.li.style.transform = `matrix(${ca},${sa},${-sa},${ca},${snap(o[0])},${snap(o[1])})`;
      }
      return moving;
    },
    destroy() {
      dead = true; canvas.removeEventListener('webglcontextlost', lost); gl?.destroy();
      element.style.backgroundImage = element.style.backgroundColor = element.style.backgroundSize = element.style.backgroundBlendMode = '';
    },
  };
}

/**
 * @param {HTMLElement} element  fills this box; 340px high if it has no height of its own
 * @param {object} [options] items, wall ('dark' | 'light'), stage, edge ('fade'), speed, height, label, onSelect
 */
export function mount(element, { items = [], wall = 'dark', stage, edge, speed = 34, height = 340, label = 'Names on the line', onSelect } = {}) {
  const m = marquee(element, { name: 'rope-tags', items, css: CSS, speed, height, label, gap: 34, onSelect, renderer: ctx => renderer(ctx, { wall, stage }) });
  const unfade = edge === 'fade' ? fade(element, { wide: true, x: .08, y: .001, bottom: .001 }) : null;
  return { ...m, destroy() { unfade?.(); m.destroy(); } };
}

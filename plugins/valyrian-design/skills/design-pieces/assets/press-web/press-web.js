/**
 * Press web: today's notices printed on newsprint that runs over steel rollers. The words are yours;
 * they bend with the paper. Under the press is the same news as a real list of links, and moving
 * through that list brings each notice up onto the web.
 *
 *   const press = mount(element, { masthead: 'The Wendlemere Post', items: [{ kicker: 'Ferry', title: '…', text: '…', href: '/…' }] });
 *   element.addEventListener('press-web:select', e => e.detail);        // { index, item }
 *   press.pause(); press.play(); press.next(); press.setItems([...]); press.destroy();
 *
 *   light: 'day' or 'night'. stage: any CSS colour for the room. edge: 'fade' melts the ends into the page.
 *
 * The parts that matter: the paper's path is a belt over rollers, built from circles and their tangents,
 * and one period of it repeats. Notices are placed by length along the paper, so they never stretch.
 * A roller turns by the paper that has passed divided by its radius. Words are drawn at twice the
 * size they are shown at, so they stay sharp on the curve.
 */
import { marquee, el } from './marquee.js';
import { painter, SHADERS, HEAD } from './gl.js';
import { colour, hex, ink, fade } from './stage-option.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FONT = url('./newsreader.woff2');
const ROOMS = { day: '#d5d0c6', night: '#1d1a19' };
const PITCH = 1.02;                                     // how far down the camera looks, in radians
const CSS = `
@font-face{font-family:"PW Newsreader";src:url("${FONT}") format("woff2");font-weight:200 800;font-display:swap}
.press-web{font-family:"PW Newsreader",Georgia,serif;text-align:left}
.press-web canvas{height:var(--stage);bottom:auto}
.press-web.linked{cursor:pointer}
.press-web ul{position:static;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr));gap:0 24px;padding:calc(var(--stage) + 4px) 24px 16px}
.press-web li{position:static;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);padding:8px 0 9px;line-height:1.35;opacity:.86}
.press-web li:hover,.press-web li:focus-within{opacity:1}
.press-web li[aria-hidden]{display:none}
.press-web .mq-title{display:block;font-size:14px;font-weight:600;overflow-wrap:break-word;hyphens:auto}
.press-web .mq-kicker{display:block;font:600 10px/1.5 system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase}
.press-web .mq-text{display:block;font-size:12.5px;overflow-wrap:break-word}
.press-web .mq-pause{top:calc(var(--stage) - 56px);bottom:auto;background:radial-gradient(circle at 34% 28%,#fdfdfd,#a9abb0 58%,#5c5f66);color:#15171a;box-shadow:0 0 0 3px rgb(20 20 22/.55),0 5px 10px rgb(0 0 0/.35)}
.press-web.still canvas{display:none}
.press-web.still ul{display:block;max-width:40rem;margin:0 auto;padding:20px}
.press-web.still li{position:static}
`;

const STEEL = HEAD + `uniform float turn, night;
void main(){
  float a = uv.x, c = cos(a), s = sin(a);                       // round the roller, from the far side
  vec3 n = vec3(s, 0.0, c), v = vec3(0.0, -0.5234, 0.8521), r = reflect(-v, n);
  float room = mix(0.36, 0.05, night) + 0.2 * smoothstep(-0.2, 1.0, r.z);
  float boxes = 0.95 * exp(-pow((r.x + 0.45) / 0.13, 2.0)) + 0.55 * exp(-pow((r.x - 0.62) / 0.06, 2.0)) + 0.35 * exp(-pow((r.z - 0.9) / 0.1, 2.0));
  float t = a + turn, grain = hash(vec2(floor(uv.y * 190.0), 3.0)) * 0.09 + 0.035 * sin(t * 3.0 + uv.y * 9.0) + 0.05 * step(0.985, hash(floor(vec2(t * 9.0, uv.y * 22.0))));
  vec3 col = vec3(0.93, 0.95, 0.98) * (room + boxes * mix(0.9, 0.8, night) + grain - 0.06);
  col *= mix(vec3(1.0), vec3(1.0, 0.92, 0.82), night);
  // the sheet lies close by, and polished steel shows it, lines of type and all
  float near = smoothstep(0.35, -0.55, r.z) * smoothstep(0.98, 0.7, abs(uv.y));
  float type = step(0.55, fract(a * 7.0 + turn * 2.0)) * step(0.35, hash(floor(vec2((a + turn) * 7.0, uv.y * 26.0))));
  vec3 page = vec3(0.9, 0.85, 0.74) * mix(1.0, 0.55, night) * (1.0 - 0.3 * type);
  col = mix(col, page * (0.55 + 0.45 * smoothstep(-0.9, 0.1, r.z)), near * 0.72) + vec3(0.9) * pow(max(boxes - 0.45, 0.0), 2.0) * mix(1.0, 0.6, night);
  o = vec4(col * lit, 1.0); }`;
// newsprint, with the faint shine that fresh ink has where the light catches it
const PAGE = HEAD + `uniform sampler2D tex; uniform vec3 warm;
void main(){ vec4 c = texture(tex, uv); float ink = smoothstep(0.55, 0.15, dot(c.rgb, vec3(0.333)));
  c.rgb *= warm * lit; c.rgb += vec3(0.07, 0.075, 0.085) * ink * smoothstep(0.9, 1.06, lit); o = c; }`;
const CAP = HEAD + `uniform float turn, night;
void main(){
  float d = length(uv); if (d > 1.0) discard;
  float a = atan(uv.y, uv.x) - turn;
  vec3 col = vec3(0.6, 0.62, 0.66) * (0.8 + 0.28 * sin(atan(uv.y, uv.x) * 2.0 + 1.2)) + 0.05 * sin(d * 90.0);
  col *= 1.0 - 0.45 * smoothstep(0.86, 1.0, d);
  for (int i = 0; i < 5; i++) { float q = 6.2832 * float(i) / 5.0 - turn; float h = length(uv - 0.66 * vec2(cos(q), sin(q))); col = mix(vec3(0.07), col, smoothstep(0.085, 0.11, h)); }
  if (d < 0.36) col = vec3(0.74, 0.56, 0.3) * (0.82 + 0.36 * sin(atan(uv.y, uv.x) * 2.0 + 1.0)) * (1.0 - 0.3 * smoothstep(0.3, 0.36, d));
  if (d < 0.14) col = vec3(0.09) + 0.3 * step(0.085, max(abs(cos(a) * d), abs(sin(a) * d)) );
  if (d < 0.085) col = vec3(0.1);
  col *= mix(1.0, 0.6, night);
  float al = clamp((1.0 - d) * 40.0, 0.0, 1.0); o = vec4(col * al, al); }`;
const FLAT = HEAD + `uniform vec4 ink; void main(){ o = vec4(ink.rgb, 1.0) * ink.a * lit; }`;

/** One period of the paper's path: over a big roller, down, under a small one, up again. */
function belt(period, ra, rb) {
  const C = [-1, 0, 1, 2].flatMap(k => [[k * period, 0, ra, 1], [k * period + period / 2, 0, rb, -1]]);
  const out = C.slice(0, -1).map(([ax, az, r, s], i) => { const [bx, bz, R] = C[i + 1]; return Math.atan2(bz - az, bx - ax) + s * Math.acos(clamp((r + R) / Math.hypot(bx - ax, bz - az), -1, 1)); });
  const pts = [], add = (x, z) => { const p = pts.at(-1); if (!p || Math.hypot(x - p[0], z - p[1]) > 2) pts.push([x, z]); };
  for (let i = 1; i < C.length - 1; i++) {
    const [x, z, r, s] = C[i], from = out[i - 1] + Math.PI, to = out[i];
    let d = ((to - from) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (s === 1 && d > 0) d -= Math.PI * 2;
    for (let k = 0; k <= 24; k++) { const q = from + d * k / 24; add(x + Math.cos(q) * r, z + Math.sin(q) * r); }
    const [nx, nz, nr] = C[i + 1], p0 = [x + Math.cos(to) * r, z + Math.sin(to) * r], p1 = [nx + Math.cos(to + Math.PI) * nr, nz + Math.sin(to + Math.PI) * nr];
    for (let k = 1; k < 40; k++) add(p0[0] + (p1[0] - p0[0]) * k / 40, p0[1] + (p1[1] - p0[1]) * k / 40);
  }
  // cut out one period, crest to crest, and measure along it
  const start = pts.findIndex((p, i) => i && pts[i - 1][0] < 0 && p[0] >= 0 && p[1] > 0), end = pts.findIndex((p, i) => i > start && pts[i - 1][0] < period && p[0] >= period && p[1] > 0);
  const P = pts.slice(start, end + 1), S = [0];
  P[0] = [0, ra]; P[P.length - 1] = [period, ra];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const length = S.at(-1);
  return {
    length,
    /** Where the paper is, and which way it faces, `s` along it. */
    at(s) {
      const n = Math.floor(s / length), t = s - n * length;
      let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] < t) lo = m; else hi = m; }
      const f = (t - S[lo]) / (S[hi] - S[lo] || 1), [ax, az] = P[lo], [bx, bz] = P[hi], l = Math.hypot(bx - ax, bz - az) || 1;
      return { x: n * period + ax + (bx - ax) * f, z: az + (bz - az) * f, nx: -(bz - az) / l, nz: (bx - ax) / l };
    },
  };
}

function renderer({ canvas, element, still, redraw, lose }, opts) {
  const gl = still ? null : painter(canvas);
  if (!still && !gl) return null;
  const night = opts.light === 'night', base = colour(opts.stage) ? hex(colour(opts.stage)) : ROOMS[night ? 'night' : 'day'];
  let W = 0, H = 0, dpr = 1, half = 120, ra = 50, rb = 20, period = 800, path = null, noticeW = 360, D = 1000, cy = 0, dead = false, origin = 0, hit = [];
  const textures = new Map();
  const lost = e => { e.preventDefault(); if (!dead) lose(); };
  canvas.addEventListener('webglcontextlost', lost);
  const cos = Math.cos(PITCH), sin = Math.sin(PITCH);
  /** World (x right, y away, z up) to the screen. */
  const project = (x, y, z) => { const depth = D + y * cos - z * sin, k = D / depth; return [W / 2 + x * k, cy - (y * sin + z * cos) * k]; };

  /** One notice as it comes off the press: kicker, headline, rules, columns. */
  function print(item, w) {
    const k = dpr * 1.2, h = half * 2, c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }), g = c.getContext('2d');
    g.scale(k, k); g.fillStyle = '#e9e3d4'; g.fillRect(0, 0, w, h);
    let seed = 11 + w; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h / 18; i++) { g.fillStyle = rnd() < .55 ? 'rgba(90,80,60,.11)' : 'rgba(255,255,255,.4)'; g.fillRect(rnd() * w, rnd() * h, rnd() * 1.6 + .3, .6); }
    const pad = 14, col = '#161412', font = (size, weight) => `${weight} ${size}px "PW Newsreader", Georgia, serif`;
    g.fillStyle = col; g.fillRect(0, 7, w, 2.5); g.fillRect(0, 12, w, .8); g.fillRect(0, h - 10, w, 1.5); g.fillRect(w - 1, 24, .8, h - 40);
    g.textBaseline = 'top';
    const mast = clamp(h * .055, 9, 14);
    g.font = font(mast, 700); g.textAlign = 'center'; g.fillText(opts.masthead.toUpperCase(), w / 2, 18, w - pad * 2); g.textAlign = 'left';
    let y = 18 + mast + 7; g.fillRect(pad, y - 3, w - pad * 2, .8);
    if (item.kicker) { g.font = `700 ${clamp(h * .05, 9, 13)}px system-ui,sans-serif`; g.fillStyle = '#8f2417'; g.fillText(String(item.kicker).toUpperCase(), pad, y + 4, w - pad * 2); y += clamp(h * .05, 9, 13) + 9; g.fillStyle = col; }
    const wrap = (text, width, most = 99) => {
      const lines = [''];
      for (let word of String(text).split(/\s+/).filter(Boolean)) {
        while (g.measureText(word).width > width && word.length > 4) {      // a very long word is broken with a hyphen
          let n = word.length - 2; while (n > 2 && g.measureText(word.slice(0, n) + '-').width > width) n--;
          if (lines.at(-1)) lines.push(''); lines[lines.length - 1] = word.slice(0, n) + '-'; lines.push(''); word = word.slice(n);
        }
        const t = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (g.measureText(t).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = t;
      }
      if (lines.length > most) { lines.length = most; lines[most - 1] = lines[most - 1].replace(/.{2}$/, '') + '…'; }
      return lines;
    };
    let size = clamp(h * .16, 18, 40), lines;
    const room = item.text ? (h - y) * .6 : h - y - 14;
    do { g.font = font(size, 800); lines = wrap(item.title ?? '', w - pad * 2); } while (lines.length * size * 1.04 > room && --size > 13);
    y += 2; for (const line of lines.slice(0, Math.floor((h - y - 12) / (size * 1.04)))) { g.fillText(line, pad, y); y += size * 1.04; }
    if (item.text && y < h - 40) {
      y += 6; g.fillRect(pad, y, w - pad * 2, .8); y += 7;
      const body = clamp(h * .09, 13, 21), cols = w > 340 && String(item.text).length > 90 ? 2 : 1, cw = (w - pad * 2 - (cols - 1) * 16) / cols;
      g.font = font(body, 450); g.fillStyle = '#242019';
      const rows = Math.max(1, Math.floor((h - 14 - y) / (body * 1.22))), all = wrap(item.text, cw, rows * cols), per = Math.max(1, Math.ceil(all.length / cols));
      all.forEach((line, i) => g.fillText(line, pad + Math.floor(i / per) * (cw + 16), y + (i % per) * body * 1.22));
    }
    return c;
  }
  const paint = card => {
    const key = `${card.index}:${card.w}`;
    if (!textures.has(key)) textures.set(key, gl.texture(print(card.item, card.w)));
    card.state.tex = textures.get(key);
  };

  return {
    size(w) {
      W = w; dpr = Math.min(2, devicePixelRatio || 1);
      H = Math.round(clamp(opts.height, 220, Math.max(260, w * .95)));
      element.style.setProperty('--stage', `${H}px`);
      D = Math.max(900, W * 1.15);
      half = Math.round(H * .34 / sin);
      ra = Math.round(H * .175); rb = Math.round(H * .06);
      period = Math.round(clamp(W * .72, 430, 900));
      cy = H * .5 + ra * .03;
      path = belt(period, ra, rb);
      origin = 0;                                              // a crest is in the middle of the window
      noticeW = Math.round(clamp(W * .36, 260, 440));
      const text = night ? '#f1ece0' : ink(colour(base));
      Object.assign(element.style, { backgroundColor: base, color: text });
      element.style.backgroundImage = night
        ? `radial-gradient(90% ${H}px at 30% 0, rgb(255 214 160/.2), transparent 70%)`
        : `radial-gradient(90% ${H}px at 25% 0, rgb(255 250 238/.75), transparent 70%)`;
      element.style.backgroundRepeat = 'no-repeat';
      element.style.setProperty('--focus', text);
      gl?.resize(W, H, dpr);
      textures.forEach(t => gl.free(t)); textures.clear();
    },
    window: () => Math.round(W * 1.5),
    measure(card) {
      const { item, body } = card;
      body.replaceChildren();
      if (item.kicker) el('span', 'mq-kicker', body, item.kicker);
      el('span', 'mq-title', body, item.title ?? '');
      if (item.text) el('span', 'mq-text', body, item.text);
      card.w = still ? W : noticeW;
      card.state.tex = null;
    },
    draw(cards, { offset }) {
      if (!gl) return false;
      gl.clear(); hit = [];
      const reach = W * .75 + 60;
      // the paper passes the middle of the window at offset + half the window
      const run = offset, sx = s => path.at(s).x;
      const view = Math.round(W * 1.5), mid = view / 2;
      const flat = (pts, value = 1) => { const out = []; for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) out.push(p[0], p[1], 0, 0, value); return out; };
      const first = Math.floor((-reach - origin) / period), last = Math.ceil((reach - origin) / period);
      const crests = [], troughs = [];
      for (let k = first; k <= last; k++) { crests.push(origin + k * period); troughs.push(origin + k * period + period / 2); }
      // shadow of the whole press on the floor
      const floor = -ra - half * .42;
      {
        const [, y0] = project(-reach, half * .8, floor), y1 = Math.min(H - 30, project(reach, -half * 1.12, floor)[1]), hh = (y1 - y0) / 2, hw = reach, soft = 26;
        const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
        gl.draw(SHADERS.shadow, q.flatMap(([u, v]) => [W / 2 + u * (hw + soft), y0 + hh + v * (hh + soft), u * (hw + soft), v * (hh + soft), 1]), { half_: [hw, hh], radius: 30, blur: soft, ink: [.07, .045, .03, night ? .6 : .24] });
      }
      // the side frame behind the rollers
      for (const [z0, z1, c] of [[-ra * .55, ra * .35, [.14, .16, .17]], [ra * .35, ra * .4, [.52, .55, .58]], [ra * .4, ra * .48, [.27, .3, .32]]]) gl.draw(FLAT, flat([project(-reach, half + 34, z0), project(reach, half + 34, z0), project(reach, half + 34, z1), project(-reach, half + 34, z1)]), { ink: [...c, 1] });
      const roller = (x, r) => {
        const out = [], end = half + clamp(H * .05, 12, 24), N = 36, turn = (run / r) % (Math.PI * 2);
        const span = (y0, y1, rad, dim = 1) => {
          for (let i = 0; i < N; i++) {
            const a = -Math.PI / 2 - .5 + i / N * (Math.PI + 1), b = -Math.PI / 2 - .5 + (i + 1) / N * (Math.PI + 1);
            const p = (q, y) => [...project(x + Math.sin(q) * rad, y, Math.cos(q) * rad), q, (y / half), dim];
            out.push(...p(a, y0), ...p(b, y0), ...p(a, y1), ...p(b, y0), ...p(b, y1), ...p(a, y1));
          }
        };
        span(-end, end + 30, r);
        gl.draw(STEEL, out, { turn: -turn, night: night ? 1 : 0 });
        const cap = (y, rad) => {
          const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
          gl.draw(CAP, q.flatMap(([u, v]) => [...project(x + u * rad, y, v * rad), u, -v, 1]), { turn: -turn, night: night ? 1 : 0 });
        };
        cap(-end - 1, r * .995);
        out.length = 0; span(-end - 16, -end - 1, r * .2, .8); gl.draw(STEEL, out, { turn: -turn, night: night ? 1 : 0 }); cap(-end - 16, r * .2);
      };
      crests.forEach(x => roller(x, ra));
      // where on the paper the window's edges are
      const s0 = -reach * path.length / period, s1 = reach * path.length / period;
      const rows = 10, L = [-.62, .78];
      // light falls off round each roller and towards the ends, and each small roller presses a shade into the sheet
      const lightAt = p => {
        const under = ((((p.x - origin - period / 2) % period) + period * 1.5) % period) - period / 2;
        const shade = .26 * Math.exp(-((under + rb * .9) ** 2) / (rb * rb * 2.2)) + (p.z < 0 ? .1 * Math.min(1, -p.z / ra) : 0);
        const far = Math.min(1, Math.abs(p.x) / (W * .7)) ** 2;
        return clamp(.36 + .74 * Math.max(0, p.nx * L[0] + p.nz * L[1]) - shade, .3, 1.1) * (night ? .8 - .42 * far : 1.03 - .2 * far);
      };
      const strip = (a, b, tex, uOf) => {
        const n = Math.max(1, Math.ceil((b - a) / 7)), out = [];
        let prev = null;
        for (let i = 0; i <= n; i++) {
          const s = a + (b - a) * i / n, p = path.at(s), l = lightAt(p), u = uOf(s), col = [];
          for (let j = 0; j <= rows; j++) { const v = j / rows; col.push([...project(p.x, half - v * half * 2, p.z + 1.2), u, v, l]); }
          if (prev) for (let j = 0; j < rows; j++) out.push(...prev[j], ...col[j], ...prev[j + 1], ...col[j], ...col[j + 1], ...prev[j + 1]);
          prev = col;
        }
        gl.draw(PAGE, out, { tex, warm: night ? [1.02, .95, .84] : [1.02, 1, .96] });
      };
      // blank paper first, then each notice where it has got to
      this.blank ??= gl.texture(print({}, 64));
      for (const c of cards) if (!c.state.tex) paint(c);
      const spans = cards.map(c => ({ c, a: c.x - mid, b: c.x - mid + c.w })).filter(q => q.b > s0 && q.a < s1).sort((p, q) => p.a - q.a);
      let from = s0;
      for (const q of spans) {
        if (q.a > from + .5) strip(from, q.a, this.blank, () => .5);
        strip(Math.max(q.a, s0), Math.min(q.b, s1), q.c.state.tex, s => (s - q.a) / q.c.w);
        hit.push({ c: q.c, a: sx(q.a), b: sx(q.b) }); from = q.b;
      }
      if (from < s1) strip(from, s1, this.blank, () => .5);
      troughs.forEach(x => roller(x, rb));
      return false;
    },
    /** The notice under a point of the stage, if the point is on the paper. */
    pick(x, y) {
      if (y > H || Math.abs(y - (cy - ra * cos * .5)) > half * sin + ra) return null;
      return hit.find(h => { const l = W / 2 + h.a, r = W / 2 + h.b; return x >= l && x <= r; })?.c ?? null;
    },
    destroy() {
      dead = true; canvas.removeEventListener('webglcontextlost', lost); gl?.destroy();
      for (const k of ['backgroundColor', 'backgroundImage', 'backgroundRepeat', 'color']) element.style[k] = '';
      element.style.removeProperty('--stage');
    },
  };
}

/**
 * @param {HTMLElement} element  as wide as it is given; the press is `height` px and the list follows
 * @param {object} [options] items [{ kicker, title, text, href }], masthead, light, stage, edge, speed, height, label, onSelect
 */
export function mount(element, { items = [], masthead = 'Notices', light = 'day', stage, edge, speed = 40, height = 420, label = 'Notices on the press', onSelect } = {}) {
  let view = null;
  const m = marquee(element, {
    name: 'press-web', items, css: CSS, speed, height, label, gap: 0, onSelect, auto: true,
    renderer: ctx => (view = renderer(ctx, { light, stage, masthead: String(masthead), height })),
  });
  // a click on the paper follows the same link as the list does
  const under = e => { if (e.target !== element && e.target.tagName !== 'UL') return null; const r = element.getBoundingClientRect(); return view?.pick?.(e.clientX - r.left, e.clientY - r.top); };
  const click = e => { const c = under(e); if (c) c.body.click(); };
  const hover = e => element.classList.toggle('linked', !!under(e)?.item.href);
  element.addEventListener('click', click); element.addEventListener('pointermove', hover);
  const unfade = edge === 'fade' ? fade(element, { wide: true, x: .07, y: .001, bottom: .001 }) : null;
  return { ...m, destroy() { element.removeEventListener('click', click); element.removeEventListener('pointermove', hover); element.classList.remove('linked'); unfade?.(); m.destroy(); } };
}

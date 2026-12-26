/**
 * Passport stamp: a desk stamp in a steel frame on a sheet of laid paper, used as a button. Press it: it
 * lifts across, comes down, its die block sinks with a clack and leaves your words and the date in ink
 * that never prints quite the same way twice.
 *
 *   const stamp = mount(element, { text: 'Visited', place: 'The Reading Room', ink: '#2c4596' });
 *   element.addEventListener('passport-stamp:stamp', e => e.detail);   // { count, text, date, x, y }
 *   stamp.stamp(); stamp.clear(); stamp.count; stamp.destroy();
 *
 * It is a plain keepsake mark: keep it unlike any official stamp, seal or record.
 *
 * How it works, the parts that matter:
 *  1. The desk stamp is path traced in Blender in layers, looking down at an angle without perspective, so
 *     that moving it is moving pictures and pressing is the die block sliding down inside its frame. Its
 *     shadow is its own traced picture.
 *  2. Each impression is inked on a canvas: uneven pressure, thin where the paper's fibres stand up, heavier
 *     at the edges of the letters, turned a degree or two.
 *  3. The paper is drawn with the chain and laid lines of its mould, and the ink is pressed a little into it.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x);
const COS = .788, SIN = .616, SPAN = 5.4;       // the camera of the bake: 38 degrees from upright; units across a sprite
const YAW = 10 * Math.PI / 180;                 // the stamp lies turned a little, and prints that way
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tInk,tFoot,tTop,tFront,tShadow; uniform vec2 uRes; uniform float uCss,uUnit; uniform vec4 uSheet,uAt; uniform float uFocus;   // uAt: footprint centre, height, squeeze
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
/* how high the surface of the paper stands, in css pixels */
float tooth(vec2 p){ return (n2(p*.55)*.5+n2(p*1.3)*.25+n2(p*.21)*.45)*.55 + .24*sin(p.y*2.2+n2(p*.05)*1.5) + (n2(vec2(p.x*.06,p.y*.9))-.5)*.25; }
const vec3 L=normalize(vec3(-.55,-.50,.67));
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uCss, css=uRes/uCss; vec3 col;
  // ---- the desk: dark brown hide ----
  float g1=n2(p*.33), g2=n2(p*.11+7.), crease=smoothstep(.07,.0,abs(n2(p*.052+3.)-.5));
  vec3 dN=normalize(vec3((n2(p*.33+vec2(.5,0.))-g1)*.9+(n2(p*.11+7.+vec2(.2,0.))-g2)*1.4,(n2(p*.33+vec2(0.,.5))-g1)*.9+(n2(p*.11+7.+vec2(0.,.2))-g2)*1.4,1.));
  float pool=1.-.55*length((p/css-vec2(.3,.2))*vec2(1.,.8));
  col=lin(vec3(.30,.20,.16))*(.8+.35*n2(p*.012))*(1.-.22*crease)*(.45+1.1*max(0.,dot(dN,L))*pool)+vec3(.9,.8,.7)*pow(max(0.,dot(dN,normalize(L+vec3(0.,0.,1.)))),18.)*.035*pool;
  // ---- the sheet ----
  vec2 sc=p-uSheet.xy-uSheet.zw*.5; float d=rr(sc,uSheet.zw*.5,3.)+(n2(p*.21)-.5)*2.2+(n2(p*.9)-.5);
  float under=rr(sc-vec2(7.,11.),uSheet.zw*.5,6.); col*=1.-.62*smoothstep(26.,-6.,under)*step(0.,d);
  if(d<1.){
    float e=.8; float h=tooth(p); vec2 sl=vec2(tooth(p+vec2(e,0.))-h,tooth(p+vec2(0.,e))-h)/e;
    vec2 iuv=sc/uSheet.zw+.5; vec4 ink=texture(tInk,iuv); float a1=texture(tInk,iuv+vec2(1./uSheet.z,0.)).a-ink.a, a2=texture(tInk,iuv+vec2(0.,1./uSheet.w)).a-ink.a;
    sl+=vec2(-a1,-a2)*.55;                                             // the rubber presses the inked parts in
    vec3 N=normalize(vec3(-sl*.55,1.));
    float chain=smoothstep(1.6,.0,abs(fract(p.x/41.+n2(vec2(p.y*.01,1.))*.04)-.5)*41.), cloud=n2(p*.016)*.6+n2(p*.05)*.4;
    vec3 paper=lin(vec3(.945,.915,.845))*(.95+.09*cloud)*(1.+.035*chain)*(1.-.05*smoothstep(.45,.9,sin(p.y*2.2+n2(p*.05)*1.5)));
    float speck=smoothstep(.955,.99,n2(p*.42+19.)); paper=mix(paper,paper*vec3(.72,.62,.55),speck*.6); paper*=1.-.10*smoothstep(.90,.99,n2(mat2(.8,.6,-.6,.8)*p*vec2(.06,.8)));
    vec3 ic=ink.a>0.?lin(ink.rgb/max(ink.a,1e-3)):vec3(0.);
    vec3 c=paper*mix(vec3(1.),ic,clamp(ink.a*1.04,0.,1.));
    c*=vec3(.34,.36,.42)+vec3(1.04,.98,.90)*max(0.,dot(N,L))*(.90+.22*pool);
    col=mix(col,c,smoothstep(1.,-.6,d)); }
  // ---- the stamp's shadow, path traced; lifted, it slides away from the window, spreads and thins ----
  float u=uUnit, h=uAt.z; vec2 foot=uAt.xy; float side=${SPAN.toFixed(2)}*u; vec2 corner=foot-side*.5-vec2(0.,1.1*SIN_*u);
  { vec2 su=(p-corner-vec2(.62,.45)*u*h)/side; if(all(greaterThan(su,vec2(0.)))&&all(lessThan(su,vec2(1.)))){ float a=textureLod(tShadow,su,h*3.2+uAt.w*.6).a; col*=1.-min(1.,a*1.05)/(1.+h*.75); } }
  // ---- the stamp itself: the foot, then the housing over it ----
  vec2 fu=(p-corner+vec2(0.,h*SIN_*u))/side; vec2 tu=(p-corner+vec2(0.,(h-uAt.w)*SIN_*u))/side;
  if(all(greaterThan(fu,vec2(0.)))&&all(lessThan(fu,vec2(1.)))){ vec4 t=texture(tFoot,fu); vec3 c=pow(t.a>0.?t.rgb/t.a:vec3(0.),vec3(2.2)); col=mix(col,c,t.a); }
  if(all(greaterThan(tu,vec2(0.)))&&all(lessThan(tu,vec2(1.)))){ vec4 t=texture(tTop,tu); vec3 c=pow(t.a>0.?t.rgb/t.a:vec3(0.),vec3(2.2)); col=mix(col,c,t.a); }
  if(all(greaterThan(fu,vec2(0.)))&&all(lessThan(fu,vec2(1.)))){ vec4 t=texture(tFront,fu); vec3 c=pow(t.a>0.?t.rgb/t.a:vec3(0.),vec3(2.2)); col=mix(col,c,t.a); }
  // the ring that shows the keyboard is on it
  float ring=abs(rr(p-foot-vec2(0.,(-.62-h*SIN_)*u),vec2(2.08,1.72)*u,.4*u)); col=mix(col,vec3(.02,.014,.01),uFocus*smoothstep(3.0,1.6,ring));      // dark ink ring: it has to show on cream
  vec2 v=gl_FragCoord.xy/uRes-.5; col*=1.-.22*dot(v,v); col=col/(1.+max(col-.8,0.)*.7); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)*.010; o=vec4(col,1.);
}`.replace(/COS_/g, COS.toFixed(3)).replace(/SIN_/g, SIN.toFixed(3));

const CSS = `@font-face{font-family:"Stamp Face";src:url("${url('oswald.woff2')}") format("woff2");font-weight:200 700;font-display:block}
.ps{position:relative;overflow:hidden;background:#3b2a22;-webkit-user-select:none;user-select:none;touch-action:manipulation;cursor:pointer}
.ps>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ps-btn{position:absolute;margin:0;padding:0;border:0;border-radius:22%;background:none;color:transparent;font-size:1px;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent}
.ps-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ps.flat{background:#efe6d2;display:grid;place-content:center;justify-items:center;gap:22px;cursor:auto}
.ps.flat .ps-btn{position:static;width:auto!important;height:auto!important;border-radius:10px;padding:14px 30px;background:#8f2a20;color:#fff6e8;font:600 18px/1.2 "Stamp Face",system-ui,sans-serif;box-shadow:0 5px 0 #5a1812;outline-offset:4px}.ps.flat .ps-btn:focus-visible{outline:3px solid #2b1c12}
.ps-mark{border:4px double currentColor;border-radius:10px;padding:14px 26px;text-align:center;font:600 30px/1.25 "Stamp Face",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;transform:rotate(-3deg);min-width:220px;min-height:96px}
.ps-mark small{display:block;font-size:15px;font-weight:500}`;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const day = d => typeof d === 'string' ? d : `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const random = seed => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** One impression, inked on its own canvas: w by h pixels of rubber, never printed evenly. */
function inked(mark, w, h, ink) {
  const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w)); c.height = Math.max(8, Math.round(h)); const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, s = W / 300, rnd = random(mark.seed);
  g.fillStyle = g.strokeStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  const box = (inset, lw, r) => { g.lineWidth = lw * s; g.beginPath(); g.roundRect(inset * s, inset * s, W - inset * 2 * s, H - inset * 2 * s, r * s); g.stroke(); };
  box(6, 6, 20); box(15, 2, 13);
  const text = (t, y, size, weight, track, room = 252) => { g.font = `${weight} ${size * s}px "Stamp Face", "Arial Narrow", sans-serif`; g.letterSpacing = `${track * s}px`; const wide = g.measureText(t).width; if (wide > room * s) { g.font = `${weight} ${size * s * room * s / wide}px "Stamp Face", "Arial Narrow", sans-serif`; g.letterSpacing = `${track * s * room * s / wide}px`; } g.fillText(t, W / 2, y * H); };
  text(mark.place.toUpperCase(), .205, 21, 500, 3.2); text(mark.text.toUpperCase(), .465, 62, 700, 2.5); g.fillRect(28 * s, H * .665, W - 56 * s, 2.2 * s); text(mark.date.toUpperCase(), .80, 30, 600, 4);
  const img = g.getImageData(0, 0, W, H), a = img.data, alpha = new Float32Array(W * H); for (let i = 0; i < W * H; i++) alpha[i] = a[i * 4 + 3] / 255;
  const grid = Array.from({ length: 256 }, rnd), noise = (x, y) => { const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy, at = (p, q) => grid[((p & 15) + (q & 15) * 16) & 255]; return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy; };
  const tilt = rnd() * 6.28, tx = Math.cos(tilt), ty = Math.sin(tilt);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!alpha[i]) continue;
    const press = .90 + .26 * ((x / W - .5) * tx + (y / H - .5) * ty), blot = noise(x / (26 * s), y / (22 * s)), grain = noise(x / (2.1 * s) + 3, y / (1.7 * s) + 9), fine = rnd();
    const r = Math.max(1, Math.round(1.8 * s)), edge = alpha[i] - Math.min(x >= r ? alpha[i - r] : 0, x < W - r ? alpha[i + r] : 0, y >= r ? alpha[i - r * W] : 0, y < H - r ? alpha[i + r * W] : 0);
    let k = press * (.66 + .42 * blot) + edge * .24; k -= Math.max(0, grain - .60) * 1.5 * (1.25 - press * .6) + (fine < .05 ? .4 : 0); if (blot < .30) k -= (.30 - blot) * 1.3;
    a[i * 4 + 3] = clamp(alpha[i] * clamp(k, 0, .97)) * 255;
  }
  g.putImageData(img, 0, 0); return c;
}

/**
 * Smooth in motion, sharp at rest. Slow frames lower the resolution, but only while something moves and never in the first
 * second, when shaders compile; 0.3 s after it comes to rest every pixel is back, and pictures at rest are rationed.
 */
function pacer(fps = 30, heavy = true) {
  let age = 0, still = 0, run = 0, low = 1, was = 1, n = 0, bad = 0, sum = 0, mean = 0, given = false, shown = 0, gap = 0, late = 0, back = 9;
  const P = {
    scale: 1, get calm() { return P.scale === 1; },
    /** Pixels per CSS pixel: 2 at most, 1.5 for heavy shaders on a phone, and 2.6 million in all. */
    ratio(w, h, least = 0) { const phone = heavy && Math.min(innerWidth, innerHeight) < 600 && matchMedia('(pointer:coarse)').matches; return Math.min(Math.max(devicePixelRatio || 1, least), phone ? 1.5 : 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    /** Is the next picture at rest due? Slow machines get fewer of them. */
    due(now, every = Math.max(gap, 1000 / fps / low)) { if (now - shown < every - 4) return false; shown = now; return true; },
    /** After each picture: seconds since the last one, and whether anything moves. True when the size has to change. */
    tick(raw, moving, limit = 1 / 42) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw; run = moving ? run + raw : 0; back += raw;
      if (!moving || given || age < 1) n = bad = sum = 0;
      else { n++; sum += raw; if (raw > limit) bad++;
        if (n === 24 || sum > .7) { const m = sum / n; if (bad > n * .6) { if (mean && m > mean * .9 && m < .036) { low = was; given = true; } // fewer pixels did not help: the screen itself is slow
          else if (low > .5) { was = low; mean = m; low = Math.max(.5, low * Math.min(.85, Math.sqrt(limit * .7 / m))); } } n = bad = sum = 0; } }
      if (still > .6) { late = raw > Math.max(gap / 1000, 1 / fps / low) * 1.3 ? Math.max(0, late) + 1 : Math.min(0, late) - 1; // even that is too much: leave the machine half its time, and ask again later
        if (late > 3) { gap = Math.min(160, raw * 2000); late = 0; } else if (late < -24) { gap *= .6; late = 0; } }
      const want = moving ? run > (back < 2 ? .4 : .1) ? low : P.scale : still > .28 ? 1 : P.scale; if (want === P.scale) return false; if (!moving) back = 0; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { text='Visited', place='The Reading Room', date=today, ink='#2b4592', first=true, label }
 * events:  passport-stamp:stamp {count, text, date, x, y}    x and y run 0 to 1 across the sheet
 */
export function mount(element, options = {}) {
  const o = { text: 'Visited', place: 'The Reading Room', date: new Date(), ink: '#2b4592', first: true, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  element.classList.add('ps'); const css = make('style'); css.textContent = CSS; const btn = make('button', 'ps-btn'), live = make('div', 'ps-sr'); btn.type = 'button'; live.setAttribute('role', 'status'); element.append(css, btn, live);
  const name = () => { const l = o.label ?? `Stamp: ${o.text}, ${day(o.date)}`; btn.setAttribute('aria-label', l); btn.textContent = l; }; name();
  let marks = [], total = 0, dead = false, stage = null, seq = 7;
  // the next free place on the sheet, if the hand does not choose one
  const SLOTS = [[0, 0], [1, .5], [0, 1], [1, 0], [0, .5], [1, 1], [.5, .25], [.5, .75]];   // across and down the free part of the page
  function record(x, y, quiet) {
    const rnd = random(seq += 101); const mark = { x: clamp(x + (rnd() - .5) * .025), y: clamp(y + (rnd() - .5) * .025), turn: (rnd() - .5) * .15, seed: seq, text: String(o.text), place: String(o.place), date: day(o.date), ink: o.ink };
    marks.push(mark); if (marks.length > 24) marks.shift(); if (quiet) return mark; total++;
    live.textContent = `Stamped: ${mark.text}, ${mark.date}. ${total} ${total === 1 ? 'time' : 'times'}.`;
    element.dispatchEvent(new CustomEvent('passport-stamp:stamp', { bubbles: true, detail: { count: total, text: mark.text, date: mark.date, x: +mark.x.toFixed(3), y: +mark.y.toFixed(3) } })); return mark;
  }
  if (o.first) record(0, 0, true);
  const flat = () => { element.classList.add('flat'); const m = make('div', 'ps-mark'); m.style.color = o.ink; element.insertBefore(m, btn); btn.textContent = `Stamp: ${o.text}`; on(btn, 'click', () => { const k = record(.5, .5); m.innerHTML = ''; const s = make('small'), d = make('small'); s.textContent = k.place; d.textContent = k.date; m.append(s, k.text, d); }); element.dataset.ready = ''; };
  const api = {
    stamp: (x, y) => stage?.press(x, y), clear() { marks = []; total = 0; stage?.redraw(); live.textContent = 'The page is clear.'; }, get count() { return total; },
    set(next) { Object.assign(o, next); name(); },
    destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); [css, btn, live].forEach(n => n.remove()); element.querySelector(':scope>.ps-mark')?.remove(); element.classList.remove('ps', 'flat'); delete element.dataset.ready; },
  };
  const ro = new ResizeObserver(() => { if (!dead) stage?.resize(); });
  try { stage = build(); } catch (e) { console.warn('passport-stamp: no WebGL, drawing it flat', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tInk', 'tFoot', 'tTop', 'tFront', 'tShadow', 'uRes', 'uCss', 'uUnit', 'uSheet', 'uAt', 'uFocus'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
    const tex = [0, 1, 2, 3, 4].map(texture); ['tInk', 'tFoot', 'tTop', 'tFront', 'tShadow'].forEach((n, i) => gl.uniform1i(U[n], i));
    const layer = make('canvas'), lg = layer.getContext('2d');
    const pace = pacer(20); let raf = 0, last = 0, seen = true, manual = false, ready = false, live_ = true, vw = 1, vh = 1, unit = 80, sheet = [0, 0, 1, 1], rest = [0, 0], job = null, focus = 0, settle = calm.matches ? 9 : 0;
    const at = { x: 0, y: 0, h: calm.matches ? 0 : .9, c: 0 };

    function layout() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const tall = vw < vh * .9;
      unit = tall ? Math.min(vw / 5.6, vh / 10) : Math.min(vw / 9.8, vh / 5.5);
      const m = Math.max(12, Math.min(vw, vh) * .045); sheet = tall ? [m, m, vw - m * 2, vh - m * 2] : [Math.max(m, (vw - unit * 13) / 2), m, Math.min(vw - m * 2, unit * 13), vh - m * 2];
      rest = tall ? [sheet[0] + sheet[2] * .60, sheet[1] + sheet[3] * .76] : [sheet[0] + sheet[2] * .755, sheet[1] + sheet[3] * .56];
      if (!job) { at.x = rest[0]; at.y = rest[1]; }
      const side = unit * 4.1; Object.assign(btn.style, { left: `${rest[0] - side / 2}px`, top: `${rest[1] - unit * 2.2}px`, width: `${side}px`, height: `${unit * 3.1}px` });
    }
    /** Where an impression goes, in css pixels, keeping clear of the stamp at rest. */
    function spot(mark) {
      const tall = vw < vh * .9, w = 3.1 * unit, h = 1.8 * COS * unit, area = tall ? [sheet[0], sheet[1], sheet[2], sheet[3] * .56] : [sheet[0], sheet[1], sheet[2] * .56, sheet[3]];
      return [area[0] + w * .56 + Math.max(0, area[2] - w * 1.12) * mark.x, area[1] + h * 1.02 + Math.max(0, area[3] - h * 2.04) * mark.y, w, h];
    }
    function print(mark) {
      const [x, y, w] = mark.free ? [sheet[0] + mark.x * sheet[2], sheet[1] + mark.y * sheet[3], 3.1 * unit] : spot(mark), k = layer.width / sheet[2], img = inked(mark, w * k, 1.8 * unit * k, mark.ink);
      lg.save(); lg.translate((x - sheet[0]) * k, (y - sheet[1]) * k); lg.scale(1, COS); lg.rotate(YAW + mark.turn); lg.drawImage(img, -img.width / 2, -img.height / 2); lg.restore();
    }
    function upload() { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer); }
    function redraw() { const k = Math.min(2, devicePixelRatio || 1, 1600 / sheet[2]); layer.width = Math.max(2, Math.round(sheet[2] * k)); layer.height = Math.max(2, Math.round(sheet[3] * k)); lg.clearRect(0, 0, layer.width, layer.height); marks.forEach(print); upload(); render(); poke(); }
    function size() { const r = pace.ratio(vw, vh); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function render() {
      if (!ready) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uCss, canvas.width / vw); gl.uniform1f(U.uUnit, unit); gl.uniform4fv(U.uSheet, sheet); gl.uniform4f(U.uAt, at.x, at.y, at.h, at.c); gl.uniform1f(U.uFocus, focus); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* one press: across and up, down, squeeze, ink, release, back */
    function step(dt) {
      let busy = false; const see = btn.matches(':focus-visible') ? 1 : 0; focus += (see - focus) * Math.min(1, dt * 16); if (Math.abs(see - focus) > .02) busy = true;
      if (job) {
        job.t += dt; const t = job.t, [tx, ty] = job.to, go = ease(clamp(t / .34)), home = ease(clamp((t - .88) / .46));
        at.x = rest[0] + (tx - rest[0]) * go * (1 - home); at.y = rest[1] + (ty - rest[1]) * go * (1 - home);
        at.h = t < .34 ? 1.25 * Math.sin(clamp(t / .34) * 1.5708) : t < .50 ? 1.25 * (1 - ((t - .34) / .16) ** 2) : t < .80 ? 0 : t < 1.34 ? .9 * Math.sin(clamp((t - .80) / .54) * 3.14159) : 0;
        at.c = t < .48 ? 0 : t < .58 ? .55 * ease((t - .48) / .10) : t < .70 ? .55 : .55 * (1 - ease(clamp((t - .70) / .12)));
        if (!job.done && t >= .60) { job.done = true; print(job.mark); upload(); }
        if (t >= 1.36) { job = null; at.x = rest[0]; at.y = rest[1]; at.h = at.c = 0; settle = 1.2; }
        busy = true;
      } else if (settle < .5) { settle += dt; at.h = Math.abs(Math.cos(settle * 11)) * .9 * Math.exp(-settle * 8) * (settle < .5 ? 1 : 0); busy = true; if (settle >= .5) at.h = 0; }
      return busy;
    }
    function press(x, y) {
      if (!ready || job) return;
      let mark;
      if (x == null) { const [sx, sy] = SLOTS[(total + (o.first ? 1 : 0)) % SLOTS.length], [px, py] = spot({ x: sx, y: sy }); mark = record((px - sheet[0]) / sheet[2], (py - sheet[1]) / sheet[3]); mark.free = true; }
      else { const hw = 1.7 * unit / sheet[2], hh = 1.2 * COS * unit / sheet[3]; mark = record(clamp(x, hw, 1 - hw), clamp(y, hh, 1 - hh)); mark.free = true; }
      const to = [sheet[0] + mark.x * sheet[2], sheet[1] + mark.y * sheet[3]];
      if (calm.matches) { print(mark); upload(); render(); poke(); return; }
      job = { t: 0, to, mark, done: false }; poke();
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, live_)) size(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live_ = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live_ || !pace.calm)) raf = requestAnimationFrame(frame); }   // at rest nothing is drawn
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live_ = true; wake(); };

    on(btn, 'click', e => { e.stopPropagation(); press(); }); on(btn, 'focus', poke); on(btn, 'blur', poke);
    on(element, 'click', e => { if (e.target !== canvas && e.target !== element) return; const r = element.getBoundingClientRect(); press((e.clientX - r.left - sheet[0]) / sheet[2], (e.clientY - r.top - sheet[1]) / sheet[3]); });
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); layout(); size();
    const images = [], load = (file, i) => new Promise((ok, no) => { const img = new Image(); images.push(img); img.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); if (i === 4) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } } ok(); }; img.onerror = no; img.src = url(file); });
    const font = new FontFace('Stamp Face', `url("${url('oswald.woff2')}")`, { weight: '200 700' }); document.fonts.add(font);
    Promise.all([load('foot.webp', 1), load('top.webp', 2), load('front.webp', 3), load('shadow.webp', 4), font.load().catch(() => {})]).then(() => { if (dead || !stage) return; ready = true; redraw(); element.dataset.ready = ''; })
      .catch(e => { console.warn('passport-stamp: a picture did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { press, redraw, resize() { job = null; at.h = at.c = 0; layout(); size(); if (ready) redraw(); },
      destroy() { cancelAnimationFrame(raf); raf = 0; io.disconnect(); images.forEach(i => { i.onload = i.onerror = null; }); document.fonts.delete(font); tex.forEach(t => gl.deleteTexture(t)); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

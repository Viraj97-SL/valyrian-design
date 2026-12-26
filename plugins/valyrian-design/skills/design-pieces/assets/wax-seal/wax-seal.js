/**
 * wax-seal: a submit button that is a pool of molten sealing wax.
 *
 * The trick: the wax is a height field. Every frame a small shader paints its height
 * into a texture (pool, squeezed rim, crest, cracks); the wax mesh, the paper and the
 * shadows all read that one texture, so light, contact and shape can never disagree.
 *
 * mount(element, options) -> { press(), fail(), reset(), setLabel(), state, destroy() }
 *   stage: any CSS colour for the envelope (its writing turns light or dark). edge: 'fade' melts it into the page.
 * Events on element: "wax-seal:press", "wax-seal:sealed", "wax-seal:error", "wax-seal:reset"
 */
import * as THREE from '../_shared/three.module.min.js';
import { PAPER, SCRIPT, CAPITALS } from './wax-seal.assets.js';
import { colour, ink as inkOn, hex, fade } from './stage-option.js';

const EXPOSURE = 1.22; // of the finished picture

/**
 * The light the paper has to send out for `rgb` (sRGB, 0 to 1) to appear on screen: the grade's ACES curve and its two
 * colour matrices, run backwards.
 */
function unfilmAces(rgb) {
  const lin = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const mul = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const back = mul([[0.64304, 0.31119, 0.04578], [0.05927, 0.93144, 0.00929], [0.00596, 0.06393, 0.93012]], lin);
  const fit = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081);
  const curve = back.map((v) => { let lo = 0, hi = 40; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (fit(m) < v) lo = m; else hi = m; } return lo; });
  return mul([[1.76474, -0.67578, -0.08896], [-0.14703, 1.16025, -0.01322], [-0.03634, -0.16244, 1.19877]], curve).map((v) => Math.max(0, v) / EXPOSURE);
}

const DEFAULTS = {
  label: 'Seal the letter', sealedLabel: 'Sealed', errorLabel: 'The seal broke. Try again', busyLabel: 'Sealing',
  motto: 'SIGILLVM · NOCTIS · ET · LVNAE · ',
  wax: '#7d0c10',
  type: 'submit',
  onSubmit: null, // may return a promise: the stamp stays down until it settles, a rejection cracks the wax
  resettable: true, manual: false,
};
const FIELD = 3.9; // world units covered by the height texture

/* ---------------- the crest: drawn once, turned into relief ---------------- */

// Exact distance transform (Felzenszwalb): how far is each pixel from the outside of a shape?
function distance(mask, n) {
  const d = new Float32Array(n * n), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = mask[i * 4 + 3] / 255 > 0.5 ? 1e8 : 0;
  const line = (o, s) => {
    for (let i = 0; i < n; i++) f[i] = d[o + i * s];
    let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
    for (let q = 1; q < n; q++) {
      let x; do { const r = v[k]; x = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (x <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = x; z[k + 1] = 1e9;
    }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[o + q * s] = (q - r) * (q - r) + f[r]; }
  };
  for (let x = 0; x < n; x++) line(x, n);
  for (let y = 0; y < n; y++) line(y * n, 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);
  return d;
}

function crestTexture(motto, n = 768) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  const H = new Float32Array(n * n), u = n / 2;
  /** Adds one layer of relief: `height`, with an edge that rounds over `bevel` (both in crest units). */
  const layer = (height, bevel, draw) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.setTransform(u, 0, 0, u, u, u);
    g.lineCap = g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#000'; draw(g);
    const d = distance(g.getImageData(0, 0, n, n).data, n), b = bevel * u;
    for (let i = 0; i < H.length; i++) if (d[i]) { const t = 1 - Math.min(1, d[i] / b); H[i] += height * Math.sqrt(1 - t * t); }
  };
  const both = (f) => (g) => { f(g); g.save(); g.scale(-1, 1); f(g); g.restore(); };
  const path = (s) => new Path2D(s);
  const fore = path('M.05-.13C.14-.33.38-.53.67-.50C.72-.49.71-.44.67-.39C.59-.28.57-.17.53-.05C.36 .0.18.0.06.02Z');
  const hind = path('M.05 .0C.24 .02.40 .0.47 .10C.50 .20.42 .28.35 .31C.29 .40.37 .50.33 .63C.30 .68.22 .64.22 .54C.23 .42.12 .33.05 .2Z');
  // moth: hind wings lie lowest, fore wings over them, then the furred body
  layer(0.34, 0.05, both((g) => g.fill(hind)));
  layer(0.42, 0.06, both((g) => { g.fill(fore); g.lineWidth = 0.05; g.stroke(fore); }));
  layer(-0.17, 0.012, both((g) => {
    g.lineWidth = 0.013;
    for (const s of ['M.09-.13C.24-.30.42-.40.62-.44', 'M.10-.11C.26-.22.44-.29.61-.33', 'M.10-.08C.26-.13.42-.18.565-.21', 'M.10-.04C.25-.06.40-.08.53-.11',
      'M.10 .05C.22 .07.33 .07.44 .13', 'M.09 .09C.2 .14.3 .18.38 .26', 'M.08 .14C.17 .22.25 .32.275 .56']) g.stroke(path(s));
    g.lineWidth = 0.011; g.stroke(path('M.62-.36C.55-.25.53-.17.49-.07')); g.stroke(path('M.43 .11C.45 .2.38 .25.31 .29'));
  }));
  layer(0.26, 0.022, both((g) => { g.lineWidth = 0.03; for (const [x, y, r] of [[0.41, -0.27, 0.062], [0.29, 0.155, 0.048]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } }));
  layer(0.2, 0.02, both((g) => { for (const [x, y] of [[0.41, -0.27], [0.29, 0.155]]) { g.beginPath(); g.arc(x, y, 0.02, 0, 7); g.fill(); } }));
  layer(0.62, 0.06, (g) => { g.beginPath(); g.ellipse(0, -0.09, 0.07, 0.125, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 0.16, 0.052, 0.18, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -0.235, 0.047, 0, 7); g.fill(); });
  layer(-0.16, 0.01, (g) => { g.lineWidth = 0.013; for (let i = 0; i < 7; i++) { const y = 0.05 + i * 0.041; g.beginPath(); g.moveTo(-0.06, y - 0.012); g.quadraticCurveTo(0, y + 0.022, 0.06, y - 0.012); g.stroke(); } });
  // feathered antennae
  layer(0.4, 0.014, both((g) => {
    g.lineWidth = 0.02; g.stroke(path('M.02-.27C.05-.38.16-.43.30-.62')); g.lineWidth = 0.011;
    for (let i = 1; i < 12; i++) { const t = i / 12, k = 1 - t, x = 3 * k * k * t * 0.05 + 3 * k * t * t * 0.16 + t ** 3 * 0.3 + k ** 3 * 0.02, y = -(k ** 3 * 0.27 + 3 * k * k * t * 0.38 + 3 * k * t * t * 0.43 + t ** 3 * 0.62); const l = 0.05 * Math.sin(Math.PI * (0.15 + t * 0.8)); g.beginPath(); g.moveTo(x - l, y - l * 0.5); g.lineTo(x, y); g.lineTo(x + l * 0.35, y - l * 1.1); g.stroke(); }
  }));
  // crescent, stars, rings, motto and beads
  layer(0.55, 0.045, (g) => { g.beginPath(); g.arc(0, -0.575, 0.115, -0.55, Math.PI + 0.55); g.bezierCurveTo(-0.075, -0.515, 0.075, -0.515, 0.098, -0.635); g.fill(); });
  layer(0.4, 0.02, both((g) => { for (const [x, y, r] of [[0.0, -0.655, 0.034], [0.5, 0.42, 0.045], [0.115, 0.58, 0.034], [0.6, 0.2, 0.026]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.3 : r; g.lineTo(x + q * Math.sin(a), y - q * Math.cos(a)); } g.closePath(); g.fill(); } }));
  layer(0.4, 0.012, (g) => { g.lineWidth = 0.02; g.beginPath(); g.arc(0, 0, 0.745, 0, 7); g.stroke(); });
  layer(0.5, 0.017, (g) => {
    g.font = '600 0.142px "Wax Seal Capitals", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // canvas text below 1px is unreliable, so letters are set at 100x and scaled back
    const k = 0.01; g.font = '600 14.4px "Wax Seal Capitals", Georgia, serif';
    const w = [...motto].map((ch) => g.measureText(ch).width * k + 0.022), sum = w.reduce((a, b) => a + b), fit = (Math.PI * 2 * 0.80) / sum;
    let s = 0; [...motto].forEach((ch, i) => { const a = ((s + w[i] / 2) / sum) * Math.PI * 2 - Math.PI * 0.82; s += w[i]; g.save(); g.rotate(a); g.translate(0, -0.795); g.scale(k * Math.min(fit, 1.15), k); g.fillText(ch, 0, 0); g.lineWidth = 0.7; g.strokeText(ch, 0, 0); g.restore(); });
  });
  layer(0.5, 0.017, (g) => { for (let i = 0; i < 84; i++) { const a = (i / 84) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 0.945, Math.sin(a) * 0.945, 0.0185, 0, 7); g.fill(); } });
  // wax never takes a perfectly sharp edge; the wide blur becomes crevice darkness
  const blur = (src, r) => { let a = src; for (let k = 0; k < 2; k++) for (const s of [1, n]) { const o = new Float32Array(a.length), t = s === 1 ? n : 1; for (let j = 0; j < n; j++) { let m = 0; for (let i = -r; i < n; i++) { if (i + r < n) m += a[j * t + (i + r) * s]; if (i - r - 1 >= 0) m -= a[j * t + (i - r - 1) * s]; if (i >= 0) o[j * t + i * s] = m / (2 * r + 1); } } a = o; } return a; };
  const fine = blur(H, 2), wide = blur(H, 9), out = new Uint16Array(n * n * 2);
  for (let i = 0; i < H.length; i++) { out[i * 2] = THREE.DataUtils.toHalfFloat(fine[i]); out[i * 2 + 1] = THREE.DataUtils.toHalfFloat(wide[i]); }
  const t = new THREE.DataTexture(out, n, n, THREE.RGFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/* ---------------- shaders ---------------- */

const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.1));}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

const OUTLINE = `
  float outline(float a){
    float r=1.30+.045*sin(a*2.+.7+seed)+.030*sin(a*3.+2.1)+.018*sin(a*5.+seed*3.)+.010*sin(a*9.+1.);
    r+=.17*exp(-pow(abs(sin((a-1.05)*.5))*5.2,2.))+.08*exp(-pow(abs(sin((a+2.35)*.5))*6.5,2.));  // two runs of wax
    return r+bulge*(.10+.045*sin(a*3.+seed*2.)+.035*sin(a*7.+4.));
  }
`;

// Paints: r = height, g = crevice, b = crack wall, a = freshly broken face
const FIELD_GLSL = `
  uniform float imprint,bulge,crack,heat,time,seed;uniform sampler2D crest;${NOISE}${OUTLINE}
  vec2 wax(vec2 p){
    float r=length(p),a=atan(p.y,p.x),R=outline(a),d=R-r;
    if(d<=0.)return vec2(0.);
    // molten pool: surface tension holds a fat rounded lip and an almost level middle
    float e=clamp(d/.34,0.,1.);float pool=.205*pow(1.-pow(1.-e,2.6),.55);
    pool+=heat*(.03*(1.-r*r)+.010*sin(p.x*3.7+p.y*2.1-time*1.5)+.012*sin(p.x*3.1+time*1.1)*sin(p.y*2.7-time*.8))*smoothstep(0.,.4,d);
    pool-=.02*smoothstep(1.1,0.,r)*(1.-heat);
    // pressed: a flat cast of the die inside, wax squeezed up and over outside it
    vec2 c=p-vec2(.018,-.012);float rc=length(c),q=.075;c=mat2(cos(q),-sin(q),sin(q),cos(q))*c;
    vec2 cr=texture2D(crest,clamp(c/.99,-1.,1.)*.5+.5).rg*step(rc,.985);
    float floor_=.088+.012*c.x+.008*c.y+.098*cr.x+.002*vn(c*4.);
    float t=clamp((rc-.985)/max(R-.985,.05),0.,1.);
    float lump=.035*sin(a*4.+seed)+.028*sin(a*7.+1.3)+.018*sin(a*11.+seed*5.);
    float rim=(.232+bulge*.055+lump)*pow(1.-pow(t,2.3),.5)*(1.-.22*smoothstep(.35,0.,t));
    float cast_=mix(floor_,rim,smoothstep(.975,1.045,rc));
    return vec2(mix(pool,cast_,imprint),clamp((cr.y-cr.x)*1.3,0.,1.)*imprint);
  }
  void main(){
    vec2 p=(v-.5)*${FIELD.toFixed(1)};
    if(crack<=.001){vec2 w=wax(p);gl_FragColor=vec4(w,0.,0.);return;}
    // broken: rigid shards, each slid outwards from the centre and tipped a little
    vec2 j=vec2(fbm(p*3.3+3.),fbm(p*3.3+31.))-.47;j+=(vec2(vn(p*17.),vn(p*17.+9.))-.5)*.10;
    float d1=9.,d2=9.;vec2 id=vec2(0.);vec2 b1=vec2(0.),b2=vec2(0.);
    for(int i=0;i<9;i++){float f=float(i);float a=f*2.399+.5,rr=i==0?.12:(.42+.62*fract(f*.618));vec2 s=vec2(cos(a),sin(a))*rr;
      vec2 o=s*(1.+.075*crack);float d=length(p+j*.34-o);if(d<d1){d2=d1;b2=b1;d1=d;b1=o;id=s;}else if(d<d2){d2=d;b2=o;}}
    float edge=(d2*d2-d1*d1)/(2.*max(length(b1-b2),.05));
    float gap=(.012+.020*vn(p*6.))*crack;
    vec2 local=p-id*.075*crack;vec2 w=wax(local);
    vec2 tip=(h22(id*7.3+seed)-.5)*.11*crack;
    float up=dot(local-id,tip)+.018*crack*h21(id);
    float cut=smoothstep(gap,gap+.012,edge);
    w.x=w.x>0.?max(0.,w.x+up*smoothstep(0.,.08,w.x))*cut:0.;
    gl_FragColor=vec4(w,1.-smoothstep(gap,gap+.05,edge),(1.-cut)*crack);
  }`;

const LIGHT = new THREE.Vector3(-0.62, 0.66, -0.46).normalize();
// Shared by wax and paper: one light, soft-shadowed by the wax relief and by the brass die above it.
const SHARED = `
  uniform sampler2D field;uniform vec4 die;uniform vec3 key;uniform float waxOn;
  vec4 F(vec2 p){return texture2D(field,p/${FIELD.toFixed(1)}+.5);}
  float shade(vec3 p,float n){
    float s=1.,t=.018+.02*n;for(int i=0;i<16;i++){vec3 q=p+key*t;s=min(s,.5+.5*clamp((q.y-F(q.xz).r)/(t*.16),-1.,1.));t*=1.23;if(q.y>.42)break;}
    s=smoothstep(0.,1.,s);
    float k=1.;for(int i=0;i<9;i++){float y=die.y+float(i)*.34;float up=max(y-p.y,0.);vec2 q=p.xz+key.xz/key.y*up;
      float w=.03+.22*up;float R=i<1?1.0:i<2?.9:i<5?.34:.50;k*=mix(1.,smoothstep(R-w,R+w,length(q-die.xz)),(i<2?.8:.45)/(1.+up*.35));}
    return s*k;
  }
  float under(vec3 p){float up=max(die.y-p.y,0.);return mix(1.,smoothstep(.75,1.5,length(p.xz-die.xz)+up*.42),exp(-up*.9));}`;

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

export function mount(element, options = {}) {
  const o = { ...DEFAULTS, ...options };
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

  /* ---- the real control ---- */
  const button = document.createElement('button');
  button.type = o.type; button.className = 'wax-seal-button';
  Object.assign(button.style, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', aspectRatio: '1', borderRadius: '50%',
    border: 0, padding: 0, background: 'none', cursor: 'pointer', touchAction: 'manipulation', outline: 'none', WebkitTapHighlightColor: 'transparent' });
  const live = document.createElement('span'); live.setAttribute('role', 'status');
  Object.assign(live.style, { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' });
  element.append(button, live);

  // a stage colour of the caller's own: the envelope is that colour on screen, and the writing on it turns to suit
  const own = colour(o.stage), writing = own && inkOn(own, '#2a1712'), before = element.style.background;
  let unfade = () => {};
  if (own) element.style.background = hex(own);
  if (o.edge === 'fade') element.style.background = 'transparent';

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0, state = 'idle', label = '', stage = 0, clock = 0, held = false, pending = null, failed = false, dead = false;
  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`wax-seal:${name}`, { bubbles: true, detail }));

  /* ---- the look ---- */
  const ink = { want: '', shown: '', wipe: 0 };
  let film = darkroom(element, { fov: 26, film: 'aces', bloom: 0.10, threshold: own ? 8 : 1.6, vignette: own ? 0 : 0.7, manual: o.manual, update,
    busy: () => held || (stage > 0 && stage < 4) || ink.wipe < 1 || (stage === 0 && imprint > 0) || Math.abs(drop.v) + Math.abs(slide.v) + Math.abs(crackS.v) > 0.05 || Math.abs(hoverTo - hover) + Math.abs(focusTo - focus) > 0.02,
    lost() { film.destroy(); film = scene3 = null; caption = fallback(element, button); caption.textContent = button.getAttribute('aria-label') || button.textContent; }, // the photograph takes over, and still works
    before() { // repaint the height field only while the wax is alive
      if (!scene3) return; const u = scene3.field.u, sig = [u.imprint, u.bulge, u.crack, u.heat].map((x) => x.value.toFixed(4)).join() + (u.heat.value > 0.01 ? u.time.value : '');
      if (sig !== scene3.sig) { scene3.sig = sig; scene3.field.draw(scene3.fieldRT); }
    },
    resize(camera, w, h) {
      // keep the seal at the same share of a wide stage, and inside a narrow one
      const d = Math.max(8.5, 7.7 / Math.min(1.2, w / h)); const a = 0.96;
      camera.position.set(0, Math.sin(a) * d, Math.cos(a) * d); camera.lookAt(0, 0, 0.12);
      button.style.width = `${(3.0 / (2 * Math.tan((camera.fov * Math.PI) / 360) * d)) * h}px`;
    } });
  if (film && o.edge === 'fade') unfade = fade(element.querySelector('canvas'), element.clientWidth < 600 ? { wide: true, x: 0.035, y: 0.08, bottom: 0.035 } : { wide: true, x: 0.16, y: 0.16, bottom: 0.035 });
  let caption = film ? null : fallback(element, button);
  const say = (name, text, aloud = true) => { state = name; element.dataset.state = name; label = text; button.setAttribute('aria-label', text); if (aloud) live.textContent = text; ink.want = text; if (caption) caption.textContent = text; };
  say('idle', o.label, false);

  const ready = film ? build() : Promise.resolve();
  let U = null, scene3 = null;

  async function build() {
    const faces = [new FontFace('Wax Seal Script', `url(${SCRIPT})`), new FontFace('Wax Seal Capitals', `url(${CAPITALS})`, { weight: '400 800' })];
    const paper = new Image(); paper.src = PAPER;
    await Promise.all([...faces.map((f) => f.load().then((x) => document.fonts.add(x)).catch(() => {})), paper.decode()]);
    if (dead) return;
    const { renderer, scene, camera, pass } = film;
    const env = softboxes(renderer, [
      { at: [-4.6, 8.2, -9], size: [9, 6.5], color: [1, 0.95, 0.88], power: 5, soft: 0.07, bars: 0 },       // big softbox, behind and above
      { at: [-11, 3.2, 1.5], size: [1.6, 9], color: [1, 0.8, 0.6], power: 6, soft: 0.25 },      // warm strip, left
      { at: [10, 3.6, -3], size: [1.1, 8], color: [0.62, 0.74, 1], power: 4.5, soft: 0.25 },   // cool strip, right
      { at: [-3, 5, 11], size: [2.2, 8], color: [1, 0.88, 0.74], power: 6, soft: 0.3 },
    ], [0.03, 0.026, 0.024]);
    scene.environment = env.texture; scene.background = new THREE.Color(0.004, 0.003, 0.003);

    const fieldRT = new THREE.WebGLRenderTarget(1400, 1400, { type: renderer.extensions.has('OES_texture_float_linear') && renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const crest = crestTexture(o.motto);
    const field = pass({ imprint: { value: 0 }, bulge: { value: 0 }, crack: { value: 0 }, heat: { value: 1 }, time: { value: 0 }, seed: { value: 1 }, crest: { value: crest } }, 'paint();', FIELD_GLSL.replace('void main()', 'void paint()'));

    const paperTex = new THREE.Texture(paper); paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping; paperTex.anisotropy = 8; paperTex.generateMipmaps = true; paperTex.needsUpdate = true;
    const inkCanvas = document.createElement('canvas'); inkCanvas.width = 1024; inkCanvas.height = 160;
    const inkTex = new THREE.CanvasTexture(inkCanvas); inkTex.anisotropy = 8;
    U = { field: { value: fieldRT.texture }, die: { value: new THREE.Vector4(0, 9, 0, 1) }, key: { value: LIGHT }, waxOn: { value: 1 },
      heat: field.u.heat, crack: field.u.crack, bulge: field.u.bulge, seed: field.u.seed, waxColor: { value: new THREE.Color(o.wax) }, paperTex: { value: paperTex }, inkTex: { value: inkTex }, wipe: { value: 0 }, focus: { value: 0 }, brass: { value: new THREE.Color(0.75, 0.42, 0.15) },
      uOwn: { value: own ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(own ? unfilmAces(own) : [0, 0, 0])) }, uInk: { value: new THREE.Vector3(...(own ? unfilmAces(colour(writing)) : [0, 0, 0])) } };

    const light = new THREE.DirectionalLight(new THREE.Color(1, 0.88, 0.74), 3.4); light.position.copy(LIGHT).multiplyScalar(10); scene.add(light);

    /* wax: a disc of rings, pulled up by the field; normals come from the field, not the mesh */
    const rings = 150, spokes = 260, pos = [], idx = [];
    for (let i = 0; i <= rings; i++) for (let j = 0; j < spokes; j++) { const r = 1 - (1 - i / rings) ** 1.7, a = (j / spokes) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
    for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) { const a = i * spokes + j, b = i * spokes + ((j + 1) % spokes), c = a + spokes, d = b + spokes; idx.push(a, b, c, b, d, c); }
    const disc = new THREE.BufferGeometry(); disc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); disc.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); disc.setIndex(idx);
    const waxMat = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, ior: 1.47, alphaToCoverage: true }), {
      vertex: `float a=atan(position.z,position.x);transformed.xz*=(outline(a)+.004)*(1.+.13*max(crack,0.));vec2 q=transformed.xz;transformed.y=(F(q).r*2.+F(q+vec2(.005,0.)).r+F(q-vec2(.005,0.)).r+F(q+vec2(0.,.005)).r+F(q-vec2(0.,.005)).r)/6.-.004;`,
      vertexHead: `uniform float bulge,seed,crack;${OUTLINE}`, fragmentHead: `uniform float bulge,seed;${OUTLINE}`,
      color: `vec4 f=F(P.xz);// the silhouette is cut analytically, so it stays smooth at any size
        float d_=crack>.001?(f.r-.004):outline(atan(P.z,P.x))-length(P.xz);diffuseColor.a=clamp(d_/max(fwidth(d_),1e-4)+.5,0.,1.);if(diffuseColor.a<.02)discard;
        float e=mix(.0052,.022,heat*heat);vec2 g=vec2(F(P.xz+vec2(e,0.)).r-F(P.xz-vec2(e,0.)).r,F(P.xz+vec2(0.,e)).r-F(P.xz-vec2(0.,e)).r)/(2.*e);
        // skin: faint orange-peel and dust that only shows once the wax has set
        float sk=fbm(P.xz*34.)-.5,pk=vn(P.xz*88.);g+=(1.-heat)*(vec2(vn(P.xz*46.),vn(P.xz*46.+7.))-.5)*.05;
        N=normalize(vec3(-g.x,1.,-g.y));vec3 nw=fwidth(N);float busy=min(.45,dot(nw,nw)*.6);float thin=exp(-f.r*11.);
        vec3 deep=waxColor;diffuseColor.rgb=mix(deep*.62,deep*vec3(1.25,1.4,1.4),.35+.5*(1.-heat)*(.5+sk*.3));
        diffuseColor.rgb*=1.-.42*f.g;diffuseColor.rgb=mix(diffuseColor.rgb,deep*vec3(1.5,2.6,2.6)+.012,f.b*.55*step(.02,crack));`,
      rough: 'roughnessFactor=mix(mix(.235,.33,clamp(sk+pk*.55,0.,1.)),.045,smoothstep(0.,1.,heat));roughnessFactor=mix(roughnessFactor,.62,f.b*step(.02,crack));roughnessFactor=sqrt(roughnessFactor*roughnessFactor+busy);',
      light: `float sh=shade(P+N*.012,h21(gl_FragCoord.xy));float un=under(P);float ao=(1.-.62*f.g)*mix(.45,1.,smoothstep(0.,.10,f.r))*un;
        reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=mix(1.,ao,.75);
        // light soaks through the wax: shadows bleed red and thin lips glow
        float wrap=clamp(dot(N,key)*.5+.5,0.,1.);
        reflectedLight.directDiffuse+=waxColor*vec3(1.,.55,.5)*(.16+.55*thin)*wrap*wrap*(.35+.65*sh)*un;
        // the die is mirrored in wet wax as it comes down
        vec3 vd=normalize(P-cameraPosition),rd=reflect(vd,N);float tt=(die.y-P.y)/max(rd.y,.02);vec2 hit=P.xz+rd.xz*tt-die.xz;float in_=smoothstep(1.08,1.02,length(hit))*step(0.,die.y-P.y)*exp(-tt*.10);
        float lit=.5+.9*smoothstep(.2,1.05,length(hit))*smoothstep(1.,-.6,dot(normalize(hit),vec2(-.8,-.6)));reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,brass*.05*lit,in_*.93);`,
    }, U);
    const wax = new THREE.Mesh(disc, waxMat); wax.frustumCulled = false; scene.add(wax);

    /* paper: a heavy cotton envelope whose flap runs under the wax */
    const paperMat = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, specularIntensity: 0.45, sheen: 0.25, sheenRoughness: 0.6, sheenColor: 0xfff0dc }), {
      color: `vec2 uv=P.xz*.62;float fib=texture2D(paperTex,uv).r*.6+texture2D(paperTex,uv*2.3+.37).r*.4;float e=.0011;
        vec2 g=vec2(texture2D(paperTex,uv+vec2(e,0.)).r-texture2D(paperTex,uv-vec2(e,0.)).r,texture2D(paperTex,uv+vec2(0.,e)).r-texture2D(paperTex,uv-vec2(0.,e)).r)*.62;
        g+=.028*vec2(cos(P.x*1.1+P.z*.7),sin(P.z*.9-P.x*.4));
        // flap edge: a rounded V
        float ax=sqrt(P.x*P.x+.05);float s=(P.z-(.98-.60*ax))*.857+.006*(fib-.5);vec2 out_=normalize(vec2(sign(P.x)*.60*abs(P.x)/ax,1.));
        float lip=smoothstep(-.034,-.004,s)*(1.-smoothstep(-.004,.004,s));g-=out_*lip*.95;
        float fall=1.-.72*(1.-smoothstep(0.,.085,s))*smoothstep(-.003,.004,s);float seam=1.-.35*exp(-max(s,0.)*9.)*smoothstep(-.003,.004,s);
        vec4 f=F(P.xz);N=normalize(vec3(-g.x,1.,-g.y));
        gSeam=seam;gTex=(1.+.10*(fib-.5))*(.95+.10*fbm(P.xz*1.3))*(1.-.04*step(.8,fib));
        vec3 tone=mix(vec3(.74,.655,.53),vec3(.82,.75,.63),smoothstep(.25,.75,fib));tone*=.93+.10*fbm(P.xz*1.3);tone*=1.-.05*step(.8,fib);
        // hot wax leaves a faint oily halo in the fibres
        float near=0.;for(int i=0;i<8;i++){float a=float(i)*.785;near+=step(.004,F(P.xz+vec2(cos(a),sin(a))*.075).r);}tone*=1.-.17*vec3(.7,1.,1.15)*near*.125;gHalo=1.-.17*vec3(.7,1.,1.15)*near*.125;
        // ink
        vec2 iu=vec2(P.x/3.3+.5,.5-(P.z-1.93)/.5156);float it=0.;if(all(greaterThan(iu,vec2(0.)))&&all(lessThan(iu,vec2(1.))))it=texture2D(inkTex,iu).a*smoothstep(iu.x-.03,iu.x+.03,wipe*1.1-.05);
        tone=mix(tone,vec3(.045,.020,.016),it*(.80+.18*fib));gInk=it;gLeaf=0.;
        // keyboard focus: a hairline of gold leaf rubbed into the paper
        float rr=length(P.xz-vec2(.02,.03));float leaf=focus*smoothstep(.030,.018,abs(rr-1.72))*smoothstep(.22,.42,fib+.12*vn(P.xz*30.));
        diffuseColor.rgb=mix(tone,vec3(.95,.60,.22),leaf);gLeaf=leaf;`,
      rough: 'roughnessFactor=mix(mix(.92,.80,fib)-.25*it,.26,leaf);', metal: 'metalnessFactor=leaf;',
      light: `float sh=shade(vec3(P.x,.0,P.z),h21(gl_FragCoord.xy))*fall;float un=under(P);
        float oc=0.;for(int i=0;i<10;i++){float a=float(i)*2.4,r=.05+.032*float(i);oc+=F(P.xz+vec2(cos(a),sin(a))*r).r/(r+.10);}oc=exp(-oc*.115);
        float pool=exp(-dot(P.xz-vec2(-.35,-.1),P.xz-vec2(-.35,-.1))*.055);sh*=pool;oc*=.35+.65*pool;
        reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh;reflectedLight.indirectDiffuse*=oc*un*seam;reflectedLight.indirectSpecular*=oc*un;
        reflectedLight.indirectDiffuse+=waxColor*(1.-oc)*.12*un; // red bounce beside the wax
        // the caller's colour: full where the light is open, darker only where the wax and the die shade it
        vec3 nw_=normalize(N);gLit=.62*(sh/pool)*max(dot(nw_,key),0.)/key.y*un+.38*min(oc/(.35+.65*pool),1.)*un;`,
      head: 'float gSeam,gTex,gInk,gLeaf,gLit;vec3 gHalo;',
      end: `if(uOwn>.5){vec3 c=uFlat*gTex*gHalo*gSeam*mix(.35,1.,gLit);c=mix(c,uInk,gInk);gl_FragColor.rgb=mix(c,gl_FragColor.rgb,gLeaf);}`,
    }, U);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(26, 20).rotateX(-Math.PI / 2), paperMat); scene.add(sheet);

    /* the stamp: turned walnut on an old brass die */
    const lathe = (pts, mat, sub = 6) => { const c = new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'); return new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(pts.length * sub).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y)), 96), mat); };
    const hard = (pts, mat) => { // straight turnings with a small chamfer on every corner
      const out = []; pts.forEach(([r, y], i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return out.push(new THREE.Vector2(r, y)); for (const q of [a, b]) { const l = Math.hypot(q[0] - r, q[1] - y), t = Math.min(0.022, l * 0.4) / l; out.push(new THREE.Vector2(r + (q[0] - r) * t, y + (q[1] - y) * t)); } });
      const g = new THREE.LatheGeometry(out, 128); return new THREE.Mesh(g, mat); };
    const brass = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.25 }), {
      color: `float a=atan(P.z,P.x);float turn=vn(vec2(P.y*230.,1.))*.6+vn(vec2(P.y*70.,4.))*.4;float pat=fbm(vec2(a*3.,P.y*4.))*.7+fbm(P.xz*9.)*.4;
        diffuseColor.rgb=mix(vec3(.80,.50,.19),vec3(.36,.17,.055),smoothstep(.42,.78,pat));`,
      rough: 'roughnessFactor=.17+.16*turn+.34*smoothstep(.42,.75,pat);', light: 'reflectedLight.directSpecular*=.7;' }, U, true);
    const walnut = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.85, clearcoatRoughness: 0.12 }), {
      color: `float gr=fbm(vec2(P.x*9.+P.z*7.+fbm(P.xy*2.)*2.,P.y*1.3));float line=fbm(vec2(atan(P.z,P.x)*16.,P.y*2.2));diffuseColor.rgb=mix(vec3(.085,.028,.012),vec3(.36,.135,.052),gr*.7+line*.45);` }, U, true);
    const stamp = new THREE.Group();
    stamp.add(hard([[0, 0], [0.985, 0], [1.0, 0.035], [1.0, 0.15], [0.955, 0.17], [0.955, 0.21], [1.0, 0.235], [1.0, 0.30], [0.86, 0.36], [0.44, 0.46], [0.30, 0.60], [0.30, 0.78], [0.37, 0.80], [0.37, 0.90], [0.30, 0.92], [0.27, 0.99]], brass));
    stamp.add(lathe([[0.27, 0.96], [0.34, 1.02], [0.36, 1.12], [0.29, 1.28], [0.27, 1.5], [0.36, 1.85], [0.50, 2.2], [0.55, 2.5], [0.46, 2.78], [0.24, 2.94], [0.0, 2.98]], walnut));
    scene.add(stamp);
    scene3 = { field, fieldRT, stamp, wax, inkCanvas, inkTex, renderer, env, crest, paperTex };
    writeInk(); ink.wipe = 1; film.size(); film.wake();
  }

  /** Adds our own colour, normal, roughness and shadowing to a standard three.js material. */
  function patch(material, { vertex = '', vertexHead = '', fragmentHead = '', color = '', rough = '', metal = '', light = '', head = '', end = '' }, uniforms, local = false) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      const decl = `uniform float heat,crack,wipe,focus,uOwn;uniform vec3 waxColor,brass,uFlat,uInk;uniform sampler2D paperTex,inkTex;`;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;${SHARED}${vertexHead}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}\nvP=${local ? 'position' : '(modelMatrix*vec4(transformed,1.)).xyz'};`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;${decl}${NOISE}${SHARED}${fragmentHead}${head}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${end}`)
        .replace('#include <color_fragment>', `vec3 P=vP,N=vec3(0.);${color}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=metalness;${metal}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif(dot(N,N)>0.)normal=normalize((viewMatrix*vec4(N,0.)).xyz);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${light}`);
    };
    material.customProgramCacheKey = () => color + vertex; return material;
  }

  function writeInk() {
    const { inkCanvas: c, inkTex } = scene3, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    let px = 92; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${px}px "Wax Seal Script", Georgia, serif`;
    const w = g.measureText(ink.want).width; if (w > 980) g.font = `${(px * 980) / w}px "Wax Seal Script", Georgia, serif`;
    g.fillText(ink.want, 512, 84); inkTex.needsUpdate = true; ink.shown = ink.want;
  }

  /* ---- motion ---- */
  const drop = new Spring(3.6, 120, 17);     // height of the die above the paper
  const slide = new Spring(1, 230, 25);       // 1 = waiting off to the side, 0 = over the wax
  const tilt = new Spring(0.16, 70, 9);
  const bulge = new Spring(0, 150, 9);       // squeezed rim: loose, so it overshoots
  const crackS = new Spring(0, 260, 15);
  if (film) film.grade.exposure.value = EXPOSURE;
  let imprint = 0, heat = 1, hover = 0, hoverTo = 0, focusTo = 0, focus = 0;

  /* stage: 0 waiting, 1 coming down, 2 pressing, 3 lifting, 4 at rest */
  function begin() {
    slide.k = 230; slide.c = 25;
    if (state === 'pressing') return;
    if (state === 'sealed') return o.resettable ? reset() : undefined;
    if (state === 'error') { crackS.to = 0; }
    failed = false; pending = null; say('pressing', o.busyLabel); button.setAttribute('aria-busy', 'true'); emit('press');
    const work = o.onSubmit?.(); pending = work?.then ? work : null;
    // the outcome must arrive even if the picture is off screen and no frames are drawn
    const settle = () => { pending = null; clearTimeout(timer); timer = setTimeout(() => { if (!dead && !o.manual && state === 'pressing') { imprint = 1; heat = 0; stage = 3; clock = 0; held = false; crackS.to = failed ? 1 : 0; finish(); } }, 3000); };
    Promise.resolve(pending).then(settle, () => { failed = true; settle(); });
    if (calm.matches || !film) { stage = 2; clock = 0; } else { stage = 1; clock = 0; }
    if (!film) setTimeout(function wait() { if (dead) return; pending ? setTimeout(wait, 60) : finish(); }, 300);
  }
  function finish() {
    button.removeAttribute('aria-busy'); held = false;
    if (failed) { say('error', o.errorLabel); emit('error'); } else { say('sealed', o.sealedLabel); emit('sealed'); }
  }
  function fail() { failed = true; if (stage === 0 || stage === 4) { if (imprint > 0.5) { crackS.to = 1; finish(); } } }
  function reset() { say('idle', o.label); stage = 0; crackS.to = 0; bulge.to = 0; emit('reset'); }

  function update(dt, time) {
    if (!scene3) return;
    clock += dt;
    const quiet = calm.matches;
    if (stage === 1) { // swing in over the wax first, then fall
      slide.to = 0; tilt.to = 0; const over = Math.abs(slide.x) < 0.09; drop.to = over ? 0.1 : 1.25; drop.k = over ? 240 : 110; drop.c = 15; if (drop.x < 0.27) { stage = 2; clock = 0; } }
    if (stage === 2) {
      const deep = held ? 0.092 : 0.104; drop.to = deep; drop.k = 90; drop.c = 24; if (!quiet) { bulge.to = held ? 1.15 : 0.95; }
      imprint = quiet ? Math.min(1, imprint + dt * 2.5) : Math.max(imprint, Math.min(1, 1 - (drop.x - 0.104) / 0.12));
      heat = Math.max(quiet ? 0 : 0.72, heat - dt * 0.5);
      if (quiet) bulge.set(imprint);
      if (clock > (quiet ? 0.5 : 0.62) && !held && !pending) { imprint = 1; stage = 3; clock = 0; if (failed) { crackS.to = 1; if (quiet) crackS.set(1); } finish(); }
    }
    if (stage === 3) { // wax grips the brass for a moment, then lets go with a small rock
      drop.k = clock < 0.16 ? 14 : 34; drop.c = 9; drop.to = 3.6; tilt.to = 0.16; if (clock > 0.34) { slide.to = 1; slide.k = 50; slide.c = 13; } bulge.to = 1; if (clock > 1.6) stage = 4;
    }
    if (stage === 0) { drop.k = 40; drop.c = 11; drop.to = 3.6 - hover * 2.2; slide.to = 1 - hover * 0.32; imprint = Math.max(0, imprint - dt * (quiet ? 4 : 1.15)); heat += (1 - heat) * (1 - Math.exp(-dt * 3.2)); if (quiet) bulge.set(0); }
    if (stage >= 3) heat += (0 - heat) * (1 - Math.exp(-dt * (quiet ? 8 : 0.95)));
    hover += (hoverTo - hover) * (1 - Math.exp(-dt * 7)); focus += (focusTo - focus) * (1 - Math.exp(-dt * 12));
    for (const s of [drop, slide, tilt, bulge, crackS]) s.step(dt);
    drop.x = Math.max(drop.x, 0.088);
    if (ink.want !== ink.shown) { ink.wipe -= dt * 5; if (ink.wipe <= 0 || quiet) { ink.wipe = quiet ? 1 : 0; writeInk(); } } else ink.wipe = Math.min(1, ink.wipe + dt * 1.5);

    const { field, stamp } = scene3, ease = imprint * imprint * (3 - 2 * imprint);
    const breathe = quiet ? 0 : Math.sin(time * 1.3) * 0.05 * slide.x;
    stamp.position.set(slide.x * 2.25, drop.x + breathe, slide.x * -1.75);
    stamp.rotation.set(tilt.x * 0.9 - 0.10 * slide.x, 0.4, -tilt.x * 1.5 + (stage === 3 ? Math.sin(clock * 13) * 0.02 * Math.exp(-clock * 4) : 0));
    stamp.visible = !quiet;
    U.die.value.set(stamp.position.x, quiet ? 40 : stamp.position.y, stamp.position.z, 1);
    U.wipe.value = ink.wipe; U.focus.value = focus;
    Object.assign(field.u.imprint, { value: ease }); field.u.bulge.value = bulge.x; field.u.crack.value = Math.max(0, crackS.x); field.u.heat.value = heat; field.u.time.value = quiet ? 0 : time;
  }

  /* ---- input ---- */
  const on = (n, f) => button.addEventListener(n, f);
  on('pointerdown', (e) => { if (e.button) return; held = true; if (state === 'idle' || state === 'error') { begin(); eat = true; } });
  let eat = false;
  const release = () => { held = false; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  // click covers keyboard, assistive tech and sealed -> reset; the press itself already began on pointerdown
  on('click', () => { if (eat) { eat = false; return; } begin(); });
  on('pointerenter', (e) => { hoverTo = e.pointerType === 'mouse' ? 1 : 0; }); on('pointerleave', () => { hoverTo = 0; });
  on('focus', () => { focusTo = button.matches(':focus-visible') ? 1 : 0; }); on('blur', () => { focusTo = 0; });

  return {
    ready, button, press: begin, fail, reset, setLabel(text) { o.label = text; if (state === 'idle') say('idle', text, false); }, get state() { return state; },
    tick: (dt) => film?.tick(dt), advance: (s) => film?.advance(s), // for capture with { manual: true }
    destroy() {
      dead = true; clearTimeout(timer); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); button.remove(); live.remove(); unfade(); if (caption) { element.querySelector(':scope > img[src$="still.webp"]')?.remove(); caption.remove(); } element.style.background = before;
      if (scene3) { scene3.fieldRT.dispose(); scene3.env.dispose(); scene3.crest.dispose(); scene3.paperTex.dispose(); scene3.inkTex.dispose(); } film?.destroy();
    },
  };
}

/** No WebGL: the photograph of the finished seal, with the same button on top. */
function fallback(element, button) {
  const img = new Image(); img.src = new URL('./still.webp', import.meta.url); img.alt = '';
  Object.assign(img.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }); element.prepend(img);
  Object.assign(button.style, { width: 'min(60%, 420px)' });
  button.addEventListener('focus', () => { button.style.outline = '3px solid #d9a441'; }); button.addEventListener('blur', () => { button.style.outline = 'none'; });
  const text = document.createElement('span'); text.setAttribute('aria-hidden', 'true');
  Object.assign(text.style, { position: 'absolute', left: 0, right: 0, bottom: '4%', textAlign: 'center', font: 'italic 28px Georgia, serif', color: '#2a1712', pointerEvents: 'none' });
  element.append(text); return text;
}

/* ------------------------------------------------------------------ *
 *  The dark room: renderer, softbox environment, film-like finish.
 * ------------------------------------------------------------------ */

/** Turns a list of light cards into a reflection map. Reflections make the material. */
function softboxes(renderer, cards, base = [0.012, 0.012, 0.014], size = 512) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { b: { value: new THREE.Vector3(...base) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 b;varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(b*(1.+.9*y),1.);}',
  })));
  for (const { at, size: [w, h], color = [1, 1, 1], power = 1, soft = 0.12, look = [0, 0, 0], bars = 0 } of cards) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { c: { value: new THREE.Vector3(...color).multiplyScalar(power) }, a: { value: new THREE.Vector3(w, h, soft) }, bars: { value: bars } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // brighter in the middle and feathered at the rim, like cloth in front of a lamp
      fragmentShader: `uniform vec3 c,a;uniform float bars;varying vec2 u;void main(){vec2 p=(.5-abs(u-.5))*a.xy;float s=a.z*min(a.x,a.y);
        float e=smoothstep(0.,s,p.x)*smoothstep(0.,s,p.y);float g=.55+.75*exp(-dot(u-.5,u-.5)*5.);
        if(bars>0.)e*=smoothstep(.0,.035,abs(fract(u.x*bars)-.5)-.03)*smoothstep(.0,.035,abs(fract(u.y*bars)-.5)-.03);gl_FragColor=vec4(c*g*e,1.);}`,
    }));
    m.position.set(...at); m.lookAt(...look); s.add(m);
  }
  const g = new THREE.PMREMGenerator(renderer);
  const rt = g.fromScene(s, 0, 0.1, 100, { size });
  g.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt;
}

const FILM = {
  // ACES (Hill fit): rich, saturated warm colours. AgX: fire goes to white gracefully.
  aces: `vec3 film(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;
    c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
    return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}`,
  agx: `vec3 film(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,0.);
    c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;
    c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
    float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=l+(c-l)*1.28;
    c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
    return pow(clamp(c,0.,1.),vec3(2.2));}`,
};

function darkroom(host, { fov = 28, film = 'aces', bloom = 0.35, threshold = 1.1, vignette = 0.55, manual = false, busy = () => true, lost,
  warp = '', warpHead = '', warpUniforms = {}, update, before, resize }) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = true;
  host.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 80);

  const T = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...T, samples: 4 });
  const chain = Array.from({ length: 5 }, () => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...T, depthBuffer: false })));
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const pass = (uniforms, body, head = '') => {
    const material = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;${head}\nvoid main(){${body}}` });
    const m = new THREE.Mesh(tri, material); m.frustumCulled = false;
    return { u: uniforms, material, draw(target) { renderer.setRenderTarget(target); renderer.render(m, quadCam); } };
  };
  const down = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: -1 } }, `
    vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px*vec2(1.,-1.)).rgb;c/=8.;
    if(k>=0.){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-k)/max(l,1e-4);}gl_FragColor=vec4(c,1.);`,
  'uniform sampler2D t;uniform vec2 px;uniform float k;');
  const up = pass({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `
    vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(b,v+px*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y)));
    gl_FragColor=vec4(texture2D(t,v).rgb+c/16.*.9,1.);`, 'uniform sampler2D t,b;uniform vec2 px;');
  const grade = pass({ t: { value: main.texture }, b: { value: null }, bloom: { value: bloom }, time: { value: 0 }, res: { value: new THREE.Vector2() },
    exposure: { value: 1 }, ...warpUniforms }, `
    vec2 q=v;${warp}
    vec3 c=texture2D(t,q).rgb+texture2D(b,q).rgb*bloom;
    vec2 p=(v-.5)*vec2(min(1.,res.x/res.y),1.);c*=mix(1.,smoothstep(.95,.12,length(p)),${vignette.toFixed(2)});
    c=film(c*exposure);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
    float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453);
    c+=(n-.5)*.022*(1.-.6*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);`,
  `uniform sampler2D t,b;uniform float bloom,time,exposure;uniform vec2 res;${warpHead}${FILM[film]}`);

  const pace = pacer(); let w = 0, h = 0, raf = 0, last = 0, time = 0, seen = true, dead = false;
  function size() {
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = pace.ratio(r.width, r.height);
    w = Math.max(2, Math.round(r.width * dpr)); h = Math.max(2, Math.round(r.height * dpr));
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); main.setSize(w, h);
    chain.forEach((c, i) => c.forEach((t) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))));
    grade.u.res.value.set(w, h); camera.aspect = r.width / r.height; resize?.(camera, r.width, r.height); camera.updateProjectionMatrix();
  }
  function draw(dt) {
    time += dt; update(dt, time); before?.();
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    let src = main;
    chain.forEach(([d], i) => { down.u.t.value = src.texture; down.u.px.value.set(1 / src.width, 1 / src.height); down.u.k.value = i ? -1 : threshold; down.draw(d); src = d; });
    for (let i = chain.length - 2; i >= 0; i--) {
      up.u.t.value = chain[i][0].texture; up.u.b.value = src.texture; up.u.px.value.set(1 / src.width, 1 / src.height); up.draw(chain[i][1]); src = chain[i][1];
    }
    grade.u.b.value = src.texture; grade.u.time.value = time; grade.draw(null);
  }
  function loop(now) {
    raf = 0; if (dead || !seen || document.hidden) return;
    const moving = busy(); if (!moving && !pace.due(now)) { raf = requestAnimationFrame(loop); return; }
    const gap = last ? now - last : 16; last = now;
    if (pace.tick(gap / 1000, moving)) size();
    draw(Math.min(gap / 1000, 0.05));
    if (!raf) raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!manual && !raf && !dead && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  const ro = new ResizeObserver(() => { size(); if (manual && w) draw(0); }); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); io.observe(host);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!dead) lost?.(); });
  return { renderer, scene, camera, canvas, grade: grade.u, pass, size, wake, tick: draw,
    advance(s) { for (; s > 1e-6; s -= 1 / 60) { const dt = Math.min(s, 1 / 60); time += dt; update(dt, time); } },
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake);
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
      main.dispose(); chain.flat().forEach((t) => t.dispose()); tri.dispose(); renderer.dispose(); canvas.remove();
    } };
}

/** A damped spring, stepped finely so it never explodes. */
class Spring {
  constructor(x, k, c) { this.x = this.to = x; this.v = 0; this.k = k; this.c = c; }
  step(dt) { for (let t = dt; t > 1e-6; t -= 1 / 240) { const s = Math.min(t, 1 / 240); this.v += ((this.to - this.x) * this.k - this.v * this.c) * s; this.x += this.v * s; } return this.x; }
  set(x) { this.x = this.to = x; this.v = 0; }
}

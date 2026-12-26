/**
 * obsidian-hold: press and hold a slab of polished obsidian to confirm.
 *
 * The trick: the hairline cracks are a real network. The moment a finger lands we run
 * Dijkstra over the stone from that exact point, cheap along cracks and dear through glass.
 * The result is a map of arrival times, and the lava is simply "everywhere the front has reached".
 * So it always starts under the finger, forks at junctions and never teleports.
 *
 * mount(element, options) -> { start(x?, z?), cancel(), reset(), setLabel(), progress, state, destroy() }
 * Events: "obsidian-hold:start", ":progress" (detail 0..1), ":cancel", ":confirm", ":reset"
 */
import * as THREE from '../_shared/three.module.min.js';
import { INSCRIPTION } from './obsidian-hold.assets.js';

const DEFAULTS = {
  label: 'Hold to confirm', doneLabel: 'Confirmed',
  hold: 1700,        // milliseconds to hold
  resetAfter: 0,     // milliseconds before the stone heals; 0 = stay confirmed
  onConfirm: null, manual: false,
};
const W = 4.4, D = 3.0, TOP = 0.46; // field size and slab height in world units
const LIGHT = new THREE.Vector3(-0.5, 0.72, -0.48).normalize();

/* ---------------- the crack network, on the CPU so it can be walked ---------------- */

const fract = (x) => x - Math.floor(x);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

/** Distance to the nearest crack: borders of a jittered cell pattern, some of them left out. */
function crackAt(x, y, scale, keep, salt) {
  x += (noise(x * 2.1 + salt, y * 2.1) - 0.5) * 0.34 + (noise(x * 8, y * 8 + salt) - 0.5) * 0.075 + (noise(x * 24, y * 24) - 0.5) * 0.02;
  y += (noise(x * 2.1, y * 2.1 + salt + 40) - 0.5) * 0.34 + (noise(x * 8 + 9, y * 8 + salt) - 0.5) * 0.075 + (noise(x * 24 + 5, y * 24) - 0.5) * 0.02;
  x = x / scale + 50; y = y / scale + 50; const cx = Math.floor(x), cy = Math.floor(y); let a = 9, b = 9, ax = 0, ay = 0, bx = 0, by = 0, ai = 0, bi = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const u = cx + i, v = cy + j, px = u + 0.1 + 0.8 * hash(u + salt, v), py = v + 0.1 + 0.8 * hash(v + 9.2, u + salt), q = (px - x) ** 2 + (py - y) ** 2, id = hash(u * 1.3, v * 2.7 + salt);
    if (q < a) { b = a; bx = ax; by = ay; bi = ai; a = q; ax = px; ay = py; ai = id; } else if (q < b) { b = q; bx = px; by = py; bi = id; }
  }
  return fract((ai + bi) * 91.7) > keep ? 1 : ((b - a) / (2 * Math.max(0.12, Math.hypot(ax - bx, ay - by)))) * scale;
}
const CW = 660, CH = 450;
function crackMap() {
  const out = new Float32Array(CW * CH);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const x = ((i + 0.5) / CW - 0.5) * W, y = ((j + 0.5) / CH - 0.5) * D; out[j * CW + i] = Math.min(crackAt(x, y, 0.86, 0.94, 3), crackAt(x, y, 0.40, 0.42, 17) + 0.004); }
  return out;
}

const GW = 220, GH = 150;
/** Dijkstra from the finger. Returns arrival distances, already widened so hairlines sample cleanly. */
function arrivals(cracks, x, z) {
  const n = GW * GH, cost = new Float32Array(n), dist = new Float32Array(n).fill(1e9), kx = CW / GW, ky = CH / GH;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let c = 1; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) c = Math.min(c, cracks[Math.floor((j + a / 3) * ky) * CW + Math.floor((i + b / 3) * kx)]); cost[j * GW + i] = c < 0.014 ? 1 : 7; }
  const heap = [], push = (d, k) => { let i = heap.length; heap.push([d, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let s = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[s][0]) s = c; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
  const si = Math.min(GW - 1, Math.max(0, Math.floor((x / W + 0.5) * GW))), sj = Math.min(GH - 1, Math.max(0, Math.floor((z / D + 0.5) * GH)));
  dist[sj * GW + si] = 0; push(0, sj * GW + si); const step = W / GW;
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue; const i = k % GW, j = (k - i) / GW;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = i + u, b = j + v; if ((!u && !v) || a < 0 || b < 0 || a >= GW || b >= GH) continue; const m = b * GW + a, e = Math.fround(d + step * (u && v ? 1.414 : 1) * cost[m]); if (e < dist[m]) { dist[m] = e; push(e, m); } }
  }
  const out = new Uint16Array(n);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let m = 1e9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < GW && b < GH) m = Math.min(m, dist[b * GW + a]); } out[j * GW + i] = THREE.DataUtils.toHalfFloat(Math.min(m, 60)); }
  return out;
}

/* ---------------- the inscription: a V-cut, from the distance to each letter's edge ---------------- */

function distance(alpha, w, h, inside) { // two-pass chamfer; plenty for letters
  const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) { const a = alpha[i * 4 + 3] / 255; d[i] = inside ? (a > 0.02 ? (a < 0.98 ? a : 99) : 0) : a < 0.98 ? (a > 0.02 ? 1 - a : 99) : 0; }
  const s = Math.SQRT2;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - w] + 1, d[k - w - 1] + s, d[k - w + 1] + s); }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const k = y * w + x; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + w] + 1, d[k + w + 1] + s, d[k + w - 1] + s); }
  return d;
}
const TW = 1320, TH = 900;
function inscription(text) {
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d', { willReadFrequently: true });
  const t = text.toUpperCase(), track = 0.085;
  // short labels sit on one line, long ones on two, like a carved plaque
  const words = t.split(' '), lines = t.length > 11 && words.length > 1 ? (() => { let best = [t, ''], gap = 1e9; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), q = Math.abs(a.length - b.length); if (q < gap) { gap = q; best = [a, b]; } } return best; })() : [t];
  const width = (l, px) => { g.font = `500 ${px}px "Obsidian Inscription", Georgia, serif`; return [...l].reduce((a, ch) => a + g.measureText(ch).width + px * track, -px * track); };
  const px = Math.min(118, ...lines.map((l) => (118 * 720) / width(l, 118))); g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => { let x = TW / 2 - width(l, px) / 2; const y = TH / 2 + px * 0.33 + (i - (lines.length - 1) / 2) * px * 1.24; for (const ch of l) { g.fillText(ch, x, y); x += g.measureText(ch).width + px * track; } });
  const a = g.getImageData(0, 0, TW, TH).data, d = distance(a, TW, TH, true), e = distance(a, TW, TH, false), out = new Uint16Array(TW * TH * 2), u = W / TW;
  for (let i = 0; i < d.length; i++) { out[i * 2] = THREE.DataUtils.toHalfFloat(d[i] * u); out[i * 2 + 1] = THREE.DataUtils.toHalfFloat(Math.min(e[i] * u, 1)); }
  return out;
}

/* ---------------- shaders ---------------- */

const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

const HX = 1.80, HZ = 1.16, CORNER = 0.42;
/** Walks round the rim, a rounded rectangle. t in 0..1 -> [x, z, outward x, outward z] */
function rim(t) {
  const r = CORNER, sides = [2 * (HX - r), 2 * (HZ - r)], arc = (Math.PI / 2) * r; let s = fract(t) * 2 * (sides[0] + sides[1] + 2 * arc);
  for (let k = 0; k < 4; k++) {
    const L = sides[k % 2], q = (-k * Math.PI) / 2, c = Math.cos(q), n = Math.sin(q), out = (x, y, u, v) => [x * c - y * n, x * n + y * c, u * c - v * n, u * n + v * c], hx = k % 2 ? HZ : HX, hy = k % 2 ? HX : HZ;
    if (s < L) return out(-L / 2 + s, hy, 0, 1); s -= L;
    if (s < arc) { const w = Math.PI / 2 - s / r; return out(hx - r + r * Math.cos(w), hy - r + r * Math.sin(w), Math.cos(w), Math.sin(w)); } s -= arc;
  }
  return [0, HZ, 0, 1];
}
/** Where each flake was struck off: position on the rim, outward direction, how it bites. Big blows first, then the small ones that tidy the rim. */
const FLAKES = 48, BIG = 46;
function flakes() {
  const where = [], how = [];
  for (let i = 0; i < FLAKES; i++) {
    const big = i < BIG, t = big ? (i + 0.95 * hash(i, 1)) / BIG : (i - BIG + 0.9 * hash(i, 2)) / (FLAKES - BIG); where.push(new THREE.Vector4(...rim(t)));
    how.push(big ? new THREE.Vector4(0.05 + 0.15 * hash(i, 3), 0.16 + 0.75 * hash(i, 4) ** 1.6, 0.27 + 0.13 * hash(i, 5), 0) : new THREE.Vector4(0.10 + 0.14 * hash(i, 6), 0.05 + 0.16 * hash(i, 7), 0.05 + 0.05 * hash(i, 8), 1));
  }
  return { where: { value: where }, how: { value: how } };
}
/** A mesh whose rings hug the rim, so the sharp edge is dense and the flat top is cheap. */
function slabMesh(spokes = 760, rings = 96) {
  const pos = [], idx = [];
  for (let k = 0; k <= rings; k++) for (let j = 0; j < spokes; j++) { const [x, z, u, v] = rim(j / spokes); if (k < 6) pos.push((x - u * 0.38) * (k / 6), 0, (z - v * 0.38) * (k / 6)); else { const o = -0.38 + 0.74 * ((k - 6) / (rings - 6)); pos.push(x + u * o, 0, z + v * o); } }
  for (let k = 0; k < rings; k++) for (let j = 0; j < spokes; j++) { const a = k * spokes + j, b = k * spokes + ((j + 1) % spokes); idx.push(a, a + spokes, b, b, a + spokes, b + spokes); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
}

// Knapped stone: a flat top with flakes struck off the rim. Each is a shallow bowl; where two meet there is a sharp ridge.
const SLAB = `${NOISE}uniform vec4 where[${FLAKES}],how[${FLAKES}];
  void slab(){
    vec2 p=(v-.5)*vec2(${W},${D.toFixed(1)});float h=${TOP}+.004*(vn(p*1.7)-.5);float rip=0.;
    vec2 j=.022*vec2(sin(p.x*2.3+p.y*3.1)+.4*sin(p.y*7.7+1.),sin(p.x*3.7-p.y*1.9+2.)+.4*sin(p.x*8.3));
    for(int i=0;i<${FLAKES};i++){vec4 w=where[i],b=how[i];vec2 q=p+j-w.xy;float s=dot(q,w.zw),t=dot(q,vec2(-w.w,w.z));if(abs(t)>1.2)continue;
      float x=(s+b.x-t*t/(2.*b.y))/b.z;if(x<=0.)continue;
      float f=b.w<.5?${TOP}*(1.-x*(1.42-.42*x)):(x<1.?${TOP}-1.5*b.z*x*(1.4-.5*x):9.);
      if(f<h){h=f;float d=length(vec2(s+b.x+.02,t));rip=.5+.5*sin(d*(b.w<.5?46.:90.)+.8*sin(p.x*2.+p.y*3.+float(i)));rip*=smoothstep(1.1,.1,x);}}
    // the sawn wall behind the flakes, and a whisper of a bevel where it meets the top
    vec2 o=abs(p+j*.6)-vec2(1.80,1.16)+.26;float sd=length(max(o,0.))-.26;float wall=${TOP}*(1.-(sd+.01)/.25)+.022*sin(p.x*5.+p.y*4.)*sin(p.x*2.1-p.y*6.+1.);float k=clamp(.5+.5*(wall-h)/.045,0.,1.);h=mix(wall,h,k)-.045*k*(1.-k);
    gl_FragColor=vec4(max(h,-.06),rip,0.,1.);
  }`;

const FIELD = `
  uniform sampler2D slab,cut,crackTex,arriveTex;uniform vec3 key;uniform vec2 finger;uniform float front,temp,flare,set_,time,reach;
  vec2 uvOf(vec2 p){return p/vec2(${W},${D.toFixed(1)})+.5;}
  float H(vec2 p){return texture2D(slab,uvOf(p)).r;}
  float shade(vec3 p,float n){float s=1.,t=.02+.03*n;for(int i=0;i<16;i++){vec3 q=p+key*t;s=min(s,.5+.5*clamp((q.y-H(q.xz))/(t*.14),-1.,1.));t*=1.24;if(q.y>.64)break;}return smoothstep(0.,1.,s);}
  // x: distance to the nearest crack, y: when the lava gets there
  vec2 crackAt(vec2 p){
    vec2 c=vec2(texture2D(crackTex,uvOf(p)).r,texture2D(arriveTex,uvOf(p)).r);
    // a small star of fresh cracks right under the finger
    vec2 q=p-finger;float r=length(q);if(r<.62){q+=(vec2(vn(p*9.),vn(p*9.+7.))-.5)*.10*smoothstep(0.,.3,r)+(vec2(vn(p*30.),vn(p*30.+7.))-.5)*.012;float a=atan(q.y,q.x)/6.28318*7.+vn(finger*31.)*7.;float k=floor(a+.5);float len=.14+.40*h21(vec2(mod(k,7.),2.));float d=abs(a-k)/7.*6.28318*length(q)+smoothstep(len*.8,len,r);d+=.011*smoothstep(0.,len,r);if(d<c.x)c=vec2(d,r);}
    return c;
  }
  // blackbody-ish ramp for t 0..1.4
  vec3 fire(float t){return vec3(1.,.09,.008)*smoothstep(.0,.5,t)*1.1+vec3(1.4,.42,.03)*smoothstep(.35,.9,t)*2.2+vec3(2.2,1.5,.6)*smoothstep(.85,1.4,t)*3.;}
  vec4 lava(vec2 p,float letters){ // rgb light, a = how open the crack is
    vec2 c=crackAt(p);float age=front*reach-c.y;float on=smoothstep(0.,.10,age);
    float w=(.0030+.0105*smoothstep(0.,1.5,age)+.005*flare)*smoothstep(0.,.5,temp)*(.35+1.3*vn(p*4.));w*=mix(.22,1.,letters);
    float flow=vn(vec2(c.y*7.-time*2.4,c.x*40.))*.6+vn(vec2(c.y*19.-time*4.,3.))*.4;
    float core=smoothstep(w,w*.3,c.x)*on;float T=temp*(.18+1.05*flow)*(.55+.45*smoothstep(w,0.,c.x))+flare*.40+.5*smoothstep(.30,.0,age)*on;
    vec3 l=fire(T)*core;
    float g=on*temp;l+=vec3(1.,.085,.012)*g*(.30*exp(-c.x*42.)+.055*exp(-c.x*9.))*(.3+1.1*flow)*mix(.45,1.,letters)*(1.+1.1*flare);
    return vec4(l,core);
  }`;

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
  const button = document.createElement('button'); button.type = 'button'; button.className = 'obsidian-hold-button';
  Object.assign(button.style, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', borderRadius: '9%', border: 0, padding: 0, background: 'none', color: 'transparent', font: '16px serif',
    cursor: 'pointer', touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', outline: 'none', WebkitTapHighlightColor: 'transparent' });
  const hidden = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' };
  const live = document.createElement('span'); live.setAttribute('role', 'status'); Object.assign(live.style, hidden);
  const hint = document.createElement('span'); hint.id = `obsidian-hint-${Math.random().toString(36).slice(2, 8)}`; hint.textContent = `Press and hold for ${(o.hold / 1000).toFixed(1)} seconds. Let go to cancel.`; Object.assign(hint.style, hidden);
  button.setAttribute('aria-describedby', hint.id); element.append(button, hint, live);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let state = 'idle', dead = false, progress = 0, gfx = null, U = null, shown = '', timer = 0, since = 0, auto = false;
  let temp = 0, set = 0, hover = 0, hoverTo = 0, focus = 0, focusTo = 0, told = -1;
  const flare = new Spring(0, 26, 8), press = new Spring(0, 300, 16), lean = [new Spring(0, 40, 9), new Spring(0, 40, 9)];
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(`obsidian-hold:${n}`, { bubbles: true, detail }));
  const go = (s) => { state = s; element.dataset.state = s; };
  let film = darkroom(element, { fov: 24, film: 'aces', bloom: 0.42, threshold: 1.3, vignette: 0.6, manual: o.manual, update,
    busy: () => state === 'holding' || temp > 0.02 || flare.x > 0.02 || lean.some((s) => Math.abs(s.to - s.x) > 0.03) || Math.abs(hoverTo - hover) + Math.abs(focusTo - focus) > 0.02,
    lost() { film.destroy(); film = gfx = null; caption = fallback(element, button); caption.textContent = button.textContent; }, // the photograph takes over, and still works
    // heat haze: bend the finished picture above the hot stone, with rising noise
    warpHead: `uniform float haze;uniform vec2 hot;uniform float hotR;float hz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5);return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y)-.5;}`,
    warpUniforms: { haze: { value: 0 }, hot: { value: new THREE.Vector2(0.5, 0.5) }, hotR: { value: 0.2 } },
    warp: `if(haze>.001){vec2 d=v-hot;d.x*=res.x/res.y;float m=exp(-d.x*d.x/(hotR*hotR))*smoothstep(-.12,.10,d.y)*smoothstep(.62,.08,d.y)*haze;
      vec2 k=vec2(v.x*res.x/res.y,v.y);q+=m*vec2(hz(k*vec2(26.,13.)-vec2(0.,time*2.3))+.5*hz(k*vec2(55.,30.)-vec2(3.,time*3.7)),hz(k*vec2(24.,12.)-vec2(9.,time*2.1)))*vec2(.0125,.009);}`,
    resize(camera, w, h) {
      const d = Math.max(9.2, 10.6 / Math.min(1.3, w / h)), a = 0.92; camera.position.set(0, Math.sin(a) * d, Math.cos(a) * d); camera.lookAt(0, 0.22, 0.02);
      const px = h / (2 * Math.tan((camera.fov * Math.PI) / 360) * d); button.style.width = `${3.7 * px}px`; button.style.height = `${2.25 * px}px`;
    } });
  if (film) film.grade.exposure.value = 1.45;
  let caption = film ? null : fallback(element, button);
  const name = (t) => { button.textContent = t; if (caption) caption.textContent = t; if (gfx && t !== shown) carve(t); };
  go('idle'); name(o.label);
  const ready = film ? build() : Promise.resolve();

  function carve(text) { shown = text; gfx.cut.image.data.set(inscription(text)); gfx.cut.needsUpdate = true; }

  async function build() {
    await new FontFace('Obsidian Inscription', `url(${INSCRIPTION})`, { weight: '400 800' }).load().then((f) => document.fonts.add(f)).catch(() => {});
    if (dead) return;
    const { renderer, scene, pass } = film;
    const env = softboxes(renderer, [
      { at: [-4.2, 10, -8.5], size: [14, 8], color: [0.90, 0.95, 1], power: 3.0, soft: 0.5 },   // cool softbox behind: the sheen on the polish
      { at: [9.5, 3.4, -2], size: [2.4, 9], color: [1, 0.66, 0.38], power: 5, soft: 0.3 },         // warm card, right
      { at: [-10, 3.2, 2.5], size: [2.4, 9], color: [0.62, 0.78, 1], power: 4.5, soft: 0.3 },      // cool card, left
      { at: [1.5, 4.2, 11], size: [10, 3.4], color: [0.92, 0.95, 1], power: 3.0, soft: 0.35 },       // long low card in front, picks out the flakes
      { at: [-1.5, -3.4, 9], size: [17, 7], color: [1, 0.93, 0.86], power: 1.5, soft: 0.6 },           // the lit table, seen in the steep walls
      { at: [2, 0.2, 11], size: [12, 1.6], color: [1, 0.95, 0.9], power: 1.6, soft: 0.5 },
    ], [0.022, 0.024, 0.030]);
    scene.environment = env.texture; scene.background = new THREE.Color(0.002, 0.002, 0.002);
    const tex = (data, w, h, format, type) => { const t = new THREE.DataTexture(data, w, h, format, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    const cracks = crackMap(), half = new Uint16Array(cracks.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(cracks[i]);
    const crackTex = tex(half, CW, CH, THREE.RedFormat, THREE.HalfFloatType), arriveTex = tex(new Uint16Array(GW * GH), GW, GH, THREE.RedFormat, THREE.HalfFloatType);
    const cut = tex(inscription(o.label), TW, TH, THREE.RGFormat, THREE.HalfFloatType); shown = o.label;
    const precise = renderer.extensions.has('OES_texture_float_linear') && renderer.extensions.has('EXT_color_buffer_float');
    const slabRT = new THREE.WebGLRenderTarget(1600, 1090, { type: precise ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const stone = pass(flakes(), 'slab();', SLAB); stone.draw(slabRT); stone.material.dispose();

    const v = (value) => ({ value });
    U = { slab: v(slabRT.texture), cut: v(cut), crackTex: v(crackTex), arriveTex: v(arriveTex), key: v(LIGHT), finger: v(new THREE.Vector2(0, 0.6)), front: v(0), temp: v(0), flare: v(0), set_: v(0), time: v(0), reach: v(4), focus: v(0) };

    const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.95, 0.88), 3.6); sun.position.copy(LIGHT).multiplyScalar(10); scene.add(sun);
    const forge = new THREE.PointLight(new THREE.Color(1, 0.2, 0.03), 0, 0, 1.8); scene.add(forge);

    const grid = slabMesh();
    const glass = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, ior: 1.52 }), {
      vertex: 'transformed.y=H(position.xz)-.004;',
      color: `vec2 f=texture2D(slab,uvOf(P.xz)).rg;if(f.r<-.02)discard;float e=.004;
        vec2 g=vec2(H(P.xz+vec2(e,0.))-H(P.xz-vec2(e,0.)),H(P.xz+vec2(0.,e))-H(P.xz-vec2(0.,e)))/(2.*e);float side=smoothstep(.08,.3,length(g));
        // conchoidal ripples on the flakes, a lapidary's faint waviness on the top
        vec2 gr=vec2(dFdx(f.g),dFdy(f.g));float rp=(texture2D(slab,uvOf(P.xz+vec2(e,0.))).g-texture2D(slab,uvOf(P.xz-vec2(e,0.))).g);float rq=(texture2D(slab,uvOf(P.xz+vec2(0.,e))).g-texture2D(slab,uvOf(P.xz-vec2(0.,e))).g);
        g+=vec2(rp,rq)*.12*side;g+=(1.-side)*.012*(vec2(vn(P.xz*2.6),vn(P.xz*2.6+9.))-.5);
        // V-cut letters
        vec2 cu=texture2D(cut,uvOf(P.xz)).rg;float e2=.0034;vec2 cg=vec2(texture2D(cut,uvOf(P.xz+vec2(e2,0.))).r-texture2D(cut,uvOf(P.xz-vec2(e2,0.))).r,texture2D(cut,uvOf(P.xz+vec2(0.,e2))).r-texture2D(cut,uvOf(P.xz-vec2(0.,e2))).r)/(2.*e2);
        float letter=smoothstep(.0015,.006,cu.r);g-=cg*.85*letter;float away=smoothstep(.0,.075,cu.g);
        // hairlines
        vec2 cr=crackAt(P.xz);vec4 lv=lava(P.xz,away);float hair=smoothstep(.0055,.001,texture2D(crackTex,uvOf(P.xz)).r)*(1.-letter);
        float seam=smoothstep(.0072,.0035,cr.x-.003*vn(P.xz*6.))*set_*(1.-letter*.6)*smoothstep(-.05,.0,front*reach-cr.y)*mix(.0,1.,smoothstep(.02,.09,cu.g));
        g+=hair*.22*(vec2(vn(P.xz*30.),vn(P.xz*30.+4.))-.5)*(1.-seam);
        N=normalize(vec3(-g.x,1.,-g.y));
        diffuseColor.rgb=vec3(.0045,.0042,.0050);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.545,.52)*(.86+.28*vn(P.xz*90.)),letter);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.26),seam);diffuseColor.rgb*=1.-.8*lv.a;`,
      rough: 'float smudge=smoothstep(.45,.8,fbm(P.xz*1.9+3.));roughnessFactor=mix(.035+.05*smudge,.07,side);roughnessFactor=mix(roughnessFactor,.72,letter);roughnessFactor=mix(roughnessFactor,.30,seam);roughnessFactor=mix(roughnessFactor,.9,lv.a);vec3 nw=fwidth(N);roughnessFactor=sqrt(roughnessFactor*roughnessFactor+min(.3,dot(nw,nw)*.5));',
      metal: 'metalnessFactor=seam;',
      light: `float sh=shade(P+N*.012,h21(gl_FragCoord.xy));reflectedLight.directDiffuse*=mix(1.,sh,.8);reflectedLight.directSpecular*=sh*.02;
        float low=smoothstep(0.,.35,f.r);reflectedLight.indirectSpecular*=.35+.65*low;reflectedLight.indirectSpecular*=1.-.55*hair*(1.-seam);
        vec3 V=normalize(cameraPosition-P);
        // smoky translucency where the glass is thin
        float thin=side*pow(1.-clamp(f.r/.46,0.,1.),1.5);reflectedLight.directDiffuse+=vec3(.060,.042,.030)*thin*(.4+.6*sh);
        // gold sheen: bubbles drawn out in the flow, seen only near the mirror angle
        float band=fbm(vec2(P.x*.7+P.z*1.5+fbm(P.xz*1.1)*2.4,P.x*.35-P.z*.5)*3.2);float sheen=pow(max(dot(reflect(-V,normalize(N+vec3(.10,0.,.02))),normalize(vec3(-.22,.72,-.66))),0.),9.);
        reflectedLight.directSpecular+=vec3(.62,.44,.21)*smoothstep(.42,.75,band)*sheen*.075*(1.-letter)*(1.-side);
        // fire inside the stone also lights the walls of the letters
        totalEmissiveRadiance+=lv.rgb*(1.-letter*.93);
        totalEmissiveRadiance+=vec3(1.,.30,.10)*letter*temp*.10*smoothstep(0.,.6,front*reach-cr.y);
        // keyboard focus: a line of fire-light runs all the way round the rim
        totalEmissiveRadiance+=vec3(1.9,.62,.14)*focus*side*smoothstep(${TOP-0.075},${TOP-0.03},f.r);`,
    });
    const slab = new THREE.Mesh(grid, glass); slab.frustumCulled = false; scene.add(slab);

    const ash = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.85 }), {
      color: `vec2 q=P.xz;float e=.006;
        #define AS(p) (fbm((p)*1.4)*.03+vn((p)*47.)*.0012+vn((p)*110.)*.0014)
        float a0=AS(q);vec2 g=vec2(AS(q+vec2(e,0.))-a0,AS(q+vec2(0.,e))-a0)/e;N=normalize(vec3(-g.x,1.,-g.y));
        float grit=vn(q*85.)*.5+vn(q*190.)*.5,cloud=fbm(q*1.1+fbm(q*2.3));
        diffuseColor.rgb=mix(vec3(.135,.128,.128),vec3(.235,.222,.215),cloud*.75+(grit-.5)*.5);`,
      rough: 'roughnessFactor=.50+.25*grit;',
      light: `float sh=shade(vec3(P.x,.002,P.z),h21(gl_FragCoord.xy));float oc=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=.06+.05*float(i);oc+=max(H(P.xz+vec2(cos(a),sin(a))*r),0.)/(r+.16);}oc=exp(-oc*.17);
        float pool=exp(-dot(P.xz-vec2(-.5,-.5),P.xz-vec2(-.5,-.5))*.075);sh*=pool;reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh;reflectedLight.indirectDiffuse*=oc*(.3+.7*pool);reflectedLight.indirectSpecular*=oc;`,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 22).rotateX(-Math.PI / 2), ash); scene.add(ground);

    /* sparks */
    const N = 90, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('life', new THREE.BufferAttribute(new Float32Array(N), 1));
    const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: v(1) },
      vertexShader: 'attribute float life;varying float l;uniform float px;void main(){l=life;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.5,px*(.003+.007*life));}',
      fragmentShader: 'varying float l;void main(){if(l<=0.)discard;float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(9.,2.6,.4)*l*l*smoothstep(1.,.1,d),1.);}' }));
    sparks.frustumCulled = false; scene.add(sparks);
    gfx = { env, slabRT, cracks, arriveTex, crackTex, cut, forge, sparks, bits: Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), rate: 1 })), next: 0, sun, slab };
    film.size(); film.wake();
  }

  function patch(material, { vertex = '', color = '', rough = '', metal = '', light = '' }) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;${NOISE}${FIELD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}\nvP=(modelMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float focus;${NOISE}${FIELD}`)
        .replace('#include <color_fragment>', `vec3 P=vP,N;${color}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;${rough}`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=metalness;${metal}`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(N,0.)).xyz);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${light}`);
    };
    material.customProgramCacheKey = () => color; return material;
  }

  /* ---- behaviour ---- */
  function start(x = 0, z = 0.78) {
    if (state === 'done' || state === 'holding') return;
    go('holding'); progress = temp > 0.15 ? progress * temp : 0; press.to = 1; told = -1;
    // the promise is a real 1.7 s, so the clock on the wall decides, not the frame rate
    const from = progress; since = performance.now() - from * o.hold; if (!o.manual) { clearTimeout(timer); timer = setTimeout(confirm, o.hold * (1 - from)); }
    if (gfx) {
      x = Math.max(-1.6, Math.min(1.6, x)); z = Math.max(-0.95, Math.min(0.95, z)); U.finger.value.set(x, z);
      const a = arrivals(gfx.cracks, x, z); gfx.arriveTex.image.data.set(a); gfx.arriveTex.needsUpdate = true;
      let far = 0; for (let j = 20; j < GH - 20; j += 3) for (let i = 25; i < GW - 25; i += 3) far = Math.max(far, Math.min(9, THREE.DataUtils.fromHalfFloat(a[j * GW + i]))); U.reach.value = far * 0.95;
    }
    emit('start');
    if (!film) (function run() { if (dead || state !== 'holding') return; progress = (performance.now() - since) / o.hold; button.style.boxShadow = `inset ${button.offsetWidth * progress}px 0 0 #ff5a1f55`; requestAnimationFrame(run); }());
  }
  function cancel() { if (state !== 'holding') return; clearTimeout(timer); go('idle'); auto = false; press.to = 0; button.style.boxShadow = 'none'; live.textContent = 'Let go too soon. Cancelled.'; emit('cancel', progress); }
  function confirm() {
    if (dead || state !== 'holding') return; clearTimeout(timer); go('done'); auto = false; progress = 1; press.to = 0; flare.v = calm.matches ? 0 : 13; live.textContent = o.doneLabel; name(o.doneLabel); emit('progress', 1); emit('confirm'); o.onConfirm?.();
    if (o.resetAfter) timer = setTimeout(reset, o.resetAfter);
  }
  function reset() { if (dead || state === 'idle') return; clearTimeout(timer); go('idle'); press.to = 0; name(o.label); button.style.boxShadow = 'none'; emit('reset'); }

  function update(dt, time) {
    if (!gfx) return; const quiet = calm.matches, k = (r) => 1 - Math.exp(-dt * r);
    if (state === 'holding') {
      progress = Math.min(1, o.manual ? progress + dt / (o.hold / 1000) : (performance.now() - since) / o.hold); temp += (1 - temp) * k(9);
      const tick = Math.floor(progress * 20); if (tick !== told) { told = tick; emit('progress', progress); }
      if (progress >= 1 && o.manual) confirm();
    } else if (state === 'done') { temp += (0 - temp) * k(flare.x > 0.25 ? 0 : 1.5); set += (1 - set) * k(1.6); }
    else { temp += (0 - temp) * k(3.4); set += (0 - set) * k(2.2); if (temp < 0.01 && set < 0.01) progress = 0; }
    flare.step(dt); press.step(dt); hover += (hoverTo - hover) * k(6); focus += (focusTo - focus) * k(10); lean.forEach((s) => s.step(dt));
    const f = Math.max(0, flare.x), breath = 0.92 + 0.08 * Math.sin(time * 7.3) * Math.sin(time * 4.1);
    U.front.value = 1 - (1 - progress) ** 1.25; U.temp.value = temp * (quiet ? 1 : breath); U.flare.value = f; U.set_.value = set; U.time.value = quiet ? 0 : time; U.focus.value = focus;
    const { forge, sparks, bits, slab } = gfx, F = U.finger.value;
    forge.position.set(F.x * (1 - progress * 0.7), 0.95, F.y * (1 - progress * 0.7)); forge.intensity = temp * (1.0 + 6 * progress) * breath + f * 16;
    slab.position.y = -0.018 * press.x + 0.02 * f; // the slab gives a little under the hand
    // the lamps drift, and lean with the pointer, so the polish is never still
    film.scene.environmentRotation.set(0, (quiet ? 0 : Math.sin(time * 0.33) * 0.05) + lean[0].x * 0.16, lean[1].x * 0.05);
    film.grade.haze.value = quiet ? 0 : Math.min(1.6, temp * (0.35 + progress) + f);
    const q = new THREE.Vector3(F.x * (1 - progress), 0.5, F.y * (1 - progress) - 0.2).project(film.camera); film.grade.hot.value.set(q.x / 2 + 0.5, q.y / 2 + 0.5); film.grade.hotR.value = 0.16 + 0.34 * progress;
    // sparks leave the open cracks
    if (!quiet) { gfx.next -= dt * (temp * progress * (state === 'holding' ? 20 : 3) + f * 130); while (gfx.next < 0) { gfx.next += 1; const b = bits.find((s) => s.life <= 0); if (!b) { gfx.next = 0; break; }
      for (let t = 0; t < 14; t++) { const x = (Math.random() - 0.5) * 3.2, z = (Math.random() - 0.5) * 1.9, i = Math.floor((z / D + 0.5) * CH) * CW + Math.floor((x / W + 0.5) * CW), g = Math.floor((z / D + 0.5) * GH) * GW + Math.floor((x / W + 0.5) * GW);
        if (gfx.cracks[i] < 0.03 && THREE.DataUtils.fromHalfFloat(gfx.arriveTex.image.data[g]) < U.front.value * U.reach.value) { b.life = 1; b.rate = 0.7 + Math.random() * 1.1; b.p.set(x, TOP, z); b.v.set((Math.random() - 0.5) * 0.7, 0.8 + Math.random() * (1.2 + 2.2 * f), (Math.random() - 0.5) * 0.7); break; } } } }
    bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt * b.rate; b.v.y += (0.5 - b.v.y * 0.9) * dt; b.v.x += Math.sin(time * 5 + i) * 1.4 * dt; b.p.addScaledVector(b.v, dt); } b.p.toArray(sparks.geometry.attributes.position.array, i * 3); sparks.geometry.attributes.life.array[i] = Math.max(0, b.life); });
    sparks.geometry.attributes.position.needsUpdate = sparks.geometry.attributes.life.needsUpdate = true; sparks.material.uniforms.px.value = film.renderer.domElement.height / (2 * Math.tan((film.camera.fov * Math.PI) / 360));
  }

  /* ---- input ---- */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), hit = new THREE.Vector3();
  const where = (e) => { if (!film) return []; const r = element.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), film.camera); return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : []; };
  const on = (n, f, t = button) => t.addEventListener(n, f);
  on('pointerdown', (e) => { if (e.button) return; try { button.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } start(...where(e)); });
  on('pointerup', cancel); on('pointercancel', cancel); on('lostpointercapture', cancel); on('contextmenu', (e) => e.preventDefault());
  on('pointerenter', () => { hoverTo = 1; }); on('pointerleave', () => { hoverTo = 0; lean[0].to = lean[1].to = 0; });
  on('pointermove', (e) => { const r = element.getBoundingClientRect(); lean[0].to = ((e.clientX - r.left) / r.width) * 2 - 1; lean[1].to = ((e.clientY - r.top) / r.height) * 2 - 1; });
  on('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(); } else if (e.key === 'Escape') cancel(); });
  on('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cancel(); } });
  // A screen reader or switch device sends a bare click and cannot hold: run the hold by itself, a second click stops it.
  on('click', (e) => { if (e.detail) return; if (state === 'holding' && auto) return cancel(); if (state === 'idle') { auto = true; live.textContent = 'Confirming. Activate again to cancel.'; start(); } });
  on('focus', () => { focusTo = button.matches(':focus-visible') ? 1 : 0; }); on('blur', () => { focusTo = 0; cancel(); });

  return { ready, button, start, cancel, reset, setLabel(t) { o.label = t; if (state !== 'done') name(t); }, get progress() { return progress; }, get state() { return state; },
    tick: (dt) => film?.tick(dt), advance: (s) => film?.advance(s),
    destroy() { dead = true; clearTimeout(timer); button.remove(); hint.remove(); live.remove(); caption?.remove(); if (gfx) { gfx.env.dispose(); gfx.slabRT.dispose(); gfx.arriveTex.dispose(); gfx.crackTex.dispose(); gfx.cut.dispose(); } film?.destroy(); } };
}

/** No WebGL: a photograph of the slab, the same control, progress shown as a plain fill. */
function fallback(element, button) {
  const img = new Image(); img.src = new URL('./still.webp', import.meta.url); img.alt = '';
  Object.assign(img.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }); element.prepend(img);
  Object.assign(button.style, { width: 'min(74%, 640px)', height: '56%' });
  button.addEventListener('focus', () => { button.style.outline = '3px solid #ff8a3c'; }); button.addEventListener('blur', () => { button.style.outline = 'none'; });
  const text = document.createElement('span'); text.setAttribute('aria-hidden', 'true'); Object.assign(text.style, { position: 'absolute', left: 0, right: 0, bottom: '4%', textAlign: 'center', font: '20px Georgia, serif', letterSpacing: '.08em', color: '#e8e0d6', pointerEvents: 'none' });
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

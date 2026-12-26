/**
 * Mist valley: a living background of mist over dark water at first light.
 *
 * The trick: the land is real geometry with thousands of pines standing in it, so
 * there is a true depth for every pixel. The mist is then ray marched at low
 * resolution against that depth and against a shadow map drawn from the sun, which is
 * what cuts the light into shafts between the trees. Frames are blended over time, so
 * a few steps per pixel are enough, and the result is upsampled without bleeding over
 * tree edges.
 */
import * as THREE from '../_shared/three.module.min.js';

/* ---------- finishing passes and noise ---------- */

const FULLSCREEN_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

// Final grade: bloom from truly bright pixels, ACES (Hill fit), vignette, grain.
const GRADE_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene, tBloom;
uniform float uTime, uBloom, uExposure, uVignette;
vec3 aces(vec3 v){
  v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
  vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);
}
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 soft(float l){ vec2 d = exp2(l)/vec2(textureSize(tBloom,0))*.75;
  return .25*(textureLod(tBloom,vUv+d,l).rgb+textureLod(tBloom,vUv-d,l).rgb
            +textureLod(tBloom,vUv+vec2(d.x,-d.y),l).rgb+textureLod(tBloom,vUv+vec2(-d.x,d.y),l).rgb); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  c += uBloom*(soft(0.)*.3+soft(1.)*.26+soft(2.)*.2+soft(3.)*.14+soft(4.)*.1);
  vec2 q = vUv-.5; c *= 1.-uVignette*smoothstep(.12,.62,dot(q,q)*1.6);
  c = aces(c*uExposure);
  c = mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c));
  c += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.022;
  gl_FragColor = vec4(c,1.);
}`;

const BRIGHT_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tScene; uniform float uThreshold;
void main(){
  vec2 d = 1.5/vec2(textureSize(tScene,0)); vec3 s = vec3(0.);
  for(int i=0;i<4;i++){ vec2 o = vec2(i&1,i>>1)*2.-1.; vec3 c = min(texture2D(tScene,vUv+o*d).rgb, vec3(12.));
    float l = max(c.r,max(c.g,c.b)); s += c*smoothstep(uThreshold,uThreshold*2.2,l); }
  gl_FragColor = vec4(s*.25,1.);
}`;

const NOISE_GLSL = /* glsl */`
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

// Tiling 48^3 noise. Red: four-octave clouds. Green: one soft octave for bending.
function fogVolume(weather = 77, n = 48) {
  let seed = weather; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;   // the same seed gives the same weather
  const oct = f => { const g = new Float32Array(f * f * f).map(rnd), w = i => ((i % f) + f) % f, s = t => t * t * (3 - 2 * t);
    return (x, y, z) => { x *= f / n; y *= f / n; z *= f / n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), q = s(z - Z); let r = 0;
      for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; r += g[w(X + a) + f * (w(Y + b) + f * w(Z + c))] * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? q : 1 - q); } return r; }; };
  const o = [oct(4), oct(8), oct(16), oct(24)], lo = oct(5), data = new Uint8Array(n * n * n * 2); let i = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = o[0](x, y, z) * .52 + o[1](x, y, z) * .27 + o[2](x, y, z) * .14 + o[3](x, y, z) * .07; data[i++] = Math.max(0, Math.min(255, ((v - .5) * 1.7 + .5) * 255)); data[i++] = lo(x, y, z) * 255; }
  const t = new THREE.Data3DTexture(data, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/* ---------- the valley ---------- */

// One light setup per hour: night, blue hour, first sun. Everything is linear light.
const HOURS = [
  { at: 0,   az: 2.4, el: 18.6, light: [.105, .140, .200], amb: [.0080, .0118, .0195], low: [.0125, .0175, .027], high: [.0022, .0038, .0082], sun: [.34, .37, .42], glow: .10, exp: 3.0, disc: .99989 },
  { at: .5,  az: 0.,  el: 16.,  light: [.05, .07, .10],    amb: [.030, .046, .072],    low: [.088, .096, .122],  high: [.012, .025, .054],     sun: [.20, .24, .32], glow: .03, exp: 3.1, disc: .99989 },
  { at: .5001, az: 5.6, el: 6.0, light: [.22, .13, .09],   amb: [.030, .046, .072],    low: [.088, .096, .122],  high: [.012, .025, .054],     sun: [.5, .25, .15],  glow: .25, exp: 3.1, disc: .99965 },
  { at: .75, az: 5.6, el: 9.2,  light: [1.75, .94, .48],   amb: [.056, .092, .142],    low: [.33, .225, .20],    high: [.038, .074, .140],     sun: [7., 3.4, 1.5],  glow: .8,  exp: 1.32, disc: .99965 },
  { at: 1,   az: 5.6, el: 11.4, light: [2.3, 1.50, .88],   amb: [.092, .140, .205],    low: [.56, .42, .335],    high: [.085, .158, .265],     sun: [15., 9.5, 5.4], glow: .85, exp: 1.1, disc: .99965 },
];

const SKY_GLSL = /* glsl */`
uniform vec3 uSunDir, uSun, uLight, uAmb, uLow, uHigh; uniform float uGlow, uNight, uTime, uDisc;
vec3 skyColor(vec3 d){
  float e = max(d.y,0.); vec3 c = mix(uLow,uHigh,1.-exp(-e*5.2));
  float s = max(dot(d,uSunDir),0.); vec3 warm = uSun/(max(uSun.r,max(uSun.g,uSun.b))+1e-4);
  c += uLow*warm*uGlow*(pow(s,7.)*1.1+pow(s,60.)*2.2);
  // long thin cloud, lit from below
  vec2 q = d.xz/max(d.y+.10,.04); float cl = fbm(vec3(q.x*.55,q.y*1.9,3.+uTime*.004)); cl = smoothstep(.50,.78,cl)*smoothstep(.02,.14,d.y)*smoothstep(.65,.2,d.y);
  c = mix(c, uLow*mix(vec3(.75),warm*1.35,uGlow)*(.55+1.2*pow(s,5.)), cl*.55);
  { float k = smoothstep(uDisc-.00004,uDisc+.00007,s); vec3 face = uSun; if(uNight>.01) face *= mix(1.,.62+.6*fbm(d*62.+3.),uNight); c += face*k*(1.-cl*.6); }
  if(uNight>.01&&d.y>.0){ vec3 g = d*210., i = floor(g); float h = h31(i); if(h>.9935){ vec3 o = vec3(h31(i+7.),h31(i+13.),h31(i+29.))*.5+.25; float r = length(fract(g)-o);
    c += smoothstep(.17,.0,r)*pow(h31(i+41.),4.)*vec3(.75,.85,1.)*(.8+.2*sin(uTime*1.3+h*900.))*uNight*smoothstep(.02,.25,d.y)*(1.-cl); } }
  return c; }`;

// used only in the mirrored pass, where the volumetric mist is not drawn
const PLAIN_FOG = /* glsl */`
uniform float uMirror;
vec3 plainFog(vec3 c, vec3 P, vec3 eye){ if(uMirror<.5) return c; float d = length(P-eye); float f = 1.-exp(-d*.0024*exp(-max(P.y,0.)*.022)-.10*smoothstep(20.,60.,d)); vec3 r = normalize(P-eye); vec3 m = skyColor(normalize(vec3(r.x,abs(r.y)*.4+.02,r.z)))*.72; return mix(c,m,f); }`;

const MIST_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tDepth, tShadow, tStir, tPrev; uniform highp sampler3D tFog; uniform mat4 uInv, uSunMat; uniform vec3 uEye; uniform float uFrame, uKeep, uDrift, uThick; uniform vec2 uSize;
${NOISE_GLSL}
${SKY_GLSL}
float seen(vec3 P){ vec4 s = uSunMat*vec4(P,1.); vec3 q = s.xyz*.5+.5; if(q.x<.0||q.x>1.||q.y>1.||q.z<0.) return q.y>1.?1.:.35; return step(q.z-.0016,texture2D(tShadow,q.xy).r); }
float density(vec3 P, vec4 st, float t){
  P.xy += st.xy*min(t*.45,34.); float y = max(P.y,0.);
  vec3 w = vec3(P.x,P.y*2.2,P.z); vec3 dr = vec3(uDrift,0.,uDrift*.35);
  float a = texture(tFog,w*.0072+dr*.010).r, b = texture(tFog,w*.0215+dr*.026+a*.10).r, c = texture(tFog,w*.071+dr*.055+b*.14).r;
  float n = a*.52+b*.32+c*.16;
  float top = 1.6+7.5*smoothstep(.36,.72,a);                                         // the bank swells and sinks
  float low = smoothstep(1.,.0,y/top)*smoothstep(.27,.64,n)*.046;
  float mid = exp(-pow((P.y-13.-10.*a)/6.5,2.))*smoothstep(.50,.74,n)*.013*smoothstep(40.,130.,-P.z);   // torn shelves on the slopes
  float haze = .00075*exp(-y/70.);
  return (low+mid)*(1.-.88*st.z)*uThick+haze; }
void main(){
  float z = texture2D(tDepth,vUv).r; vec4 h = uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 P = h.xyz/h.w, d = P-uEye; float dist = length(d); d /= dist; bool sky = z>.99999; if(sky) dist = 1500.;
  vec4 st = texture2D(tStir,vUv);
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.61803399);
  const int N = 38; float t0 = 7., k = log(max(dist,8.)/t0)/float(N), T = 1.; vec3 S = vec3(0.);
  float mu = dot(d,uSunDir), g = .74, ph = (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.086+.016;
  vec3 up = uAmb*1.3, side = mix(skyColor(normalize(vec3(d.x,.10,d.z)))*.62,uAmb*1.9,.62);
  for(int i=0;i<N;i++){
    float t = t0*exp((float(i)+j)*k), dt = t*k; vec3 Q = uEye+d*t; if(Q.y>95.&&d.y>0.) break;
    float de = density(Q,st,t); if(de<1e-5) continue;
    float v = seen(Q); float own = exp(-de*14.);                                       // a thick bank shades itself
    vec3 L = uLight*ph*v*own*1.6 + mix(up*(.55+.45*smoothstep(-2.,14.,Q.y)),side*.75,smoothstep(20.,420.,t));
    float a = 1.-exp(-de*dt); S += T*a*L; T *= 1.-a; if(T<.01) break; }
  vec4 now = vec4(S,T); vec4 old = texture2D(tPrev,vUv); gl_FragColor = mix(now,old,uKeep);
}`;

const JOIN_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tScene, tMist, tDepth; uniform vec2 uMist; uniform float uNear, uFar;
float lin(float z){ return uNear*uFar/(uFar-z*(uFar-uNear)); }
void main(){
  // depth-aware upsampling: of the four nearest mist pixels, trust those at a similar distance
  float z = lin(texture2D(tDepth,vUv).r); vec2 p = vUv*uMist-.5, i = floor(p), f = p-i; vec4 m = vec4(0.); float w = 0.;
  for(int k=0;k<4;k++){ vec2 o = vec2(k&1,k>>1), u = (i+o+.5)/uMist; float a = (o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)+.02, q = lin(texture2D(tDepth,u).r); a *= 1./(.03+abs(q-z)/z); m += texture2D(tMist,u)*a; w += a; }
  m /= w; gl_FragColor = vec4(texture2D(tScene,vUv).rgb*m.a+m.rgb,1.); }`;

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), h = (a, b) => hash(a * 1.7 + b * 57.3); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const fbm2 = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 5.2; y = y * 2.03 + 1.7; a *= .5; } return s; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ISLE = { x: -3.5, d: 66, rx: 12.5, rd: 6 };

/** Ground height in metres at x, and d metres in front of the viewer. Below zero is lake. */
function ground(x, d, isle = true) {
  const cx = 5 * Math.sin(d * .021), w = (7.5 + d * .235) * (1 - ss(150, 235, d)) - 60 * ss(190, 260, d) + 4.5 * (fbm2(x * .03 + 9, d * .045) - .5) * 2;
  const s = Math.abs(x - cx) - w; let h = s > 0 ? 1.0 * (1 - Math.exp(-s / 3)) + Math.pow(s, 1.2) * .13 * (.6 + fbm2(x * .02, d * .02)) + (fbm2(x * .12, d * .12) - .45) * 1.6 * ss(0, 8, s) : Math.max(-2, s * .25);
  const r = Math.hypot((x - ISLE.x) / ISLE.rx, (d - ISLE.d) / ISLE.rd) + (fbm2(x * .16, d * .2 + 3) - .5) * .7 + (fbm2(x * .7, d * .7) - .5) * .22; if (isle && r < 1) h = Math.max(h, 1.5 * Math.sqrt(1 - r) + (fbm2(x * .9 + 4, d * .9) - .4) * 1.3 * Math.sqrt(1 - r));
  if (d > 160) { const a = Math.atan2(x, d), gap = Math.exp(-(((a - .15) / .15) ** 2)); const rid = 1 - Math.abs(2 * fbm2(x * .0031 + 3, d * .0036 + 8, 5) - 1); h += ss(170, 900, d) * (190 * rid * rid + 55 * ss(.1, .55, Math.abs(a - .1))) * (1 - .86 * gap) * (.8 + .4 * fbm2(x * .013, d * .013)); }
  return h;
}

/* ---------- the control ---------- */

const CSS = `
.mv{position:relative;overflow:hidden;background:#141a22 center/cover no-repeat;color:#e8e6df}
.mv>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mv-hold{position:absolute;right:clamp(12px,2.4vw,28px);bottom:clamp(12px,2.8vh,26px);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#0a0f1566;color:inherit;cursor:pointer;opacity:.7}
.mv-hold:hover{opacity:1;background:#0a0f15aa}.mv-hold:focus-visible{opacity:1;outline:2px solid #f3e6cf;outline-offset:3px}
.mv-hold i{position:absolute;inset:14px 15px;border:solid currentColor;border-width:0 4px}
.mv-hold[aria-pressed=true] i{inset:13px 13px 13px 17px;border-width:9px 0 9px 14px;border-color:transparent transparent transparent currentColor;width:0;height:0}`;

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
 * Mist valley background.
 * options: { hour=.78 (0 night .. 1 sunrise), scroll=false | true | scrolling element, stir=1, thickness=1, weather=21 (seed), controls=true, pauseLabel='Pause the mist', pines='./pines.webp', fallback='./still.webp' }
 * api:     hour, pause(), play(), paused, destroy()
 * events:  hour {hour}, pause, play
 */
export function mount(element, options = {}) {
  const o = { hour: .78, scroll: false, stir: 1, thickness: 1, weather: 21, controls: true, pauseLabel: 'Pause the mist', pines: new URL('./pines.webp', import.meta.url).href, fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  element.classList.add('mv');
  const css = document.createElement('style'); css.textContent = CSS; element.append(css);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mv-hold'; btn.innerHTML = '<i></i>'; btn.setAttribute('aria-label', o.pauseLabel); btn.setAttribute('aria-pressed', 'false'); if (o.controls) element.append(btn);

  let goal = Math.min(1, Math.max(0, o.hour)), hour = goal, paused = false, engine = null;
  const setHour = h => { h = Math.min(1, Math.max(0, +h || 0)); if (h === goal) return; goal = h; emit('hour', { hour: h }); engine?.nudge(); };
  const pause = on => { if (on === paused) return; paused = on; btn.setAttribute('aria-pressed', on); emit(on ? 'pause' : 'play'); engine?.nudge(); };
  btn.addEventListener('click', () => pause(!paused));

  const sc = o.scroll === true ? document.scrollingElement : o.scroll || null, src = o.scroll === true ? window : sc;
  const onScroll = () => { const m = sc.scrollHeight - sc.clientHeight; setHour(m > 0 ? sc.scrollTop / m : 0); };
  if (src) { src.addEventListener('scroll', onScroll, { passive: true }); onScroll(); hour = goal; }

  const api = { get hour() { return goal; }, set hour(h) { setHour(h); }, pause: () => pause(true), play: () => pause(false), get paused() { return paused; },
    destroy() { src?.removeEventListener('scroll', onScroll); engine?.destroy(); css.remove(); btn.remove(); element.classList.remove('mv'); element.style.backgroundImage = ''; } };
  try { engine = build(); } catch (err) { console.warn('mist-valley: no WebGL, showing the still', err); element.style.backgroundImage = `url("${o.fallback}")`; btn.hidden = true; }
  return api;

  function build() {
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
    const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true'); element.prepend(canvas);
    const camera = new THREE.PerspectiveCamera(36, 1, 1, 2600); camera.position.set(0, 3.6, 0); const eye = camera.position;
    const HF = THREE.HalfFloatType, rt = (opt = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, ...opt });
    const main = rt({ samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), mirror = rt({ samples: 2 }), joined = rt({ depthBuffer: false }), bright = rt({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    let mistA = rt({ depthBuffer: false }), mistB = rt({ depthBuffer: false });
    const shadow = new THREE.WebGLRenderTarget(2048, 1024, { depthTexture: new THREE.DepthTexture(2048, 1024, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const fog = fogVolume(Math.max(1, o.weather | 0));

    const V = () => new THREE.Vector3(), light = { uSunDir: { value: V() }, uSun: { value: V() }, uLight: { value: V() }, uAmb: { value: V() }, uLow: { value: V() }, uHigh: { value: V() }, uGlow: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uDisc: { value: 1 } };
    const uMirror = { value: 0 }, uEye = { value: eye }; const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);

    // sky: far quad
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: light, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD; ${NOISE_GLSL}${SKY_GLSL} void main(){ gl_FragColor = vec4(skyColor(normalize(vD)),1.); }` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = 5; root.add(sky);

    // land: rows get wider apart with distance, so every pixel sees about the same detail
    const ROWS = 210, COLS = 190, pos = new Float32Array(ROWS * COLS * 3), idx = [];
    for (let r = 0; r < ROWS; r++) { const d = 9 * Math.pow(1900 / 9, r / (ROWS - 1)), half = d * .98 + 6; for (let c = 0; c < COLS; c++) { const x = (c / (COLS - 1) * 2 - 1) * half, i = (r * COLS + c) * 3; pos[i] = x; pos[i + 1] = ground(x, d, false); pos[i + 2] = -d; if (r < ROWS - 1 && c < COLS - 1) { const a = r * COLS + c; idx.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS); } } }
    const landGeo = new THREE.BufferGeometry(); landGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); landGeo.setIndex(idx); landGeo.computeVertexNormals();
    const landMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...light, uMirror, uEye }, vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP, vN; uniform vec3 uEye; ${NOISE_GLSL}${SKY_GLSL}${PLAIN_FOG} void main(){ if(vP.y<-.02&&uMirror>.5) discard; vec3 N = normalize(vN); float n = fbm(vP*vec3(.8,1.6,.8)), f = fbm(vP*.05); vec3 alb = mix(vec3(.010,.013,.010),vec3(.040,.040,.030),n*n*1.4)*(.6+.8*f);
        alb = mix(alb,vec3(.007,.007,.008),smoothstep(.55,.05,vP.y)); vec3 c = alb*(uAmb*3.2*(N.y*.6+.4)+uLight*max(dot(N,uSunDir),0.)*.35); gl_FragColor = vec4(plainFog(c,vP,uEye),1.); }` });
    const land = new THREE.Mesh(landGeo, landMat); land.frustumCulled = false; root.add(land);
    // the islet gets its own fine patch: its waterline is what the eye rests on
    const isleGeo = new THREE.PlaneGeometry(36, 20, 170, 80); { const p = isleGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + ISLE.x, d = ISLE.d - p.getY(i); p.setXYZ(i, x, Math.max(-1, ground(x, d)), -d); } isleGeo.computeVertexNormals(); const n = isleGeo.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    const isle = new THREE.Mesh(isleGeo, landMat); isle.frustumCulled = false; root.add(isle);

    // pines: instanced cards from one Cycles render (red = light from behind the shoulder, green = open sky)
    const atlas = new THREE.TextureLoader().load(o.pines, () => { ready = true; shadowDirty = true; engine?.nudge(); }); atlas.anisotropy = 4; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.premultiplyAlpha = false; atlas.colorSpace = THREE.NoColorSpace; let ready = false;
    const KIND = [[.1, .098], [.3, .072], [.496, .119], [.7, .062], [.9, .080]], list = []; let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const plant = (x, d, h, k = Math.floor(rnd() * 5)) => list.push({ x, d, h, k, y: ground(x, d) - h * .02 });
    // the islet is the subject, so it is planted by hand
    [[-6.6, 66, 17.5, 0], [-3.2, 67, 23, 2], [.6, 66.5, 15.5, 4], [-9.6, 65.5, 11, 1], [3.6, 66, 9, 0], [-1.2, 64.4, 8.5, 1], [-11.8, 66, 6.2, 2], [5.6, 66.3, 5.2, 4], [-5, 63.6, 5, 0]].forEach(t => plant(...t));
    // dark uprights at the edges of the frame
    [[-15.5, 30, 21, 2], [-18.5, 34, 25, 0], [-13.6, 27, 9, 4], [-21, 40, 22, 3], [18.4, 38, 24, 4], [21.5, 42, 27, 2], [16.6, 35, 12, 1], [24, 47, 21, 0]].forEach(t => plant(...t));
    for (let i = 0; i < 26000 && list.length < 5200; i++) { const d = 36 * Math.pow(900 / 36, Math.pow(rnd(), .72)), x = (rnd() * 2 - 1) * (d * .80 + 8), g = ground(x, d); if (g < .5 || Math.hypot((x - ISLE.x) / 16, (d - ISLE.d) / 10) < 1) continue; if (fbm2(x * .02 + 40, d * .02) + rnd() * .25 < .47) continue; if (g > 120 + rnd() * 60) continue; plant(x, d, (9 + 13 * Math.pow(rnd(), .7)) * (1 + .15 * ss(200, 700, d))); }
    list.sort((a, b) => a.d - b.d);                                      // near first: early depth test saves fill
    const card = new THREE.InstancedBufferGeometry(); card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(list.length * 4), ak = new Float32Array(list.length * 4); list.forEach((t, i) => { at.set([t.x, t.y, -t.d, t.h], i * 4); ak.set([KIND[t.k][0], KIND[t.k][1], rnd() < .3 ? 1 : -1, rnd()], i * 4); });
    card.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); card.setAttribute('aKind', new THREE.InstancedBufferAttribute(ak, 4)); card.instanceCount = list.length;
    const PINE_VERT = `attribute vec4 aAt, aKind; varying vec2 vT; varying vec3 vP; varying float vR; uniform float uTime, uWind; void main(){ float h = aAt.w; vT = vec2(aKind.x+aKind.y*position.x*aKind.z,position.y); vR = aKind.w;
      vec3 p = vec3(aAt.x+position.x*aKind.y*2.5*h,aAt.y+position.y*h,aAt.z); p.x += position.y*position.y*h*.006*uWind*(sin(uTime*.9+aAt.x*.3+aKind.w*6.)+.5*sin(uTime*2.1+aKind.w*20.)); vP = p; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
    const uWind = { value: 1 };
    const pineMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...light, uMirror, uEye, uWind, tPine: { value: atlas } }, vertexShader: PINE_VERT,
      fragmentShader: `varying vec2 vT; varying vec3 vP; varying float vR; uniform sampler2D tPine; uniform vec3 uEye; ${NOISE_GLSL}${SKY_GLSL}${PLAIN_FOG}
        void main(){ if(vP.y<-.02&&uMirror>.5) discard; vec4 t = texture2D(tPine,vT); vec2 px = vT*vec2(1920.,768.); float lod = max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); float a = t.a*(1.+lod*.32); a = (a-.42)/max(fwidth(a),.06)+.5; if(a<.05) discard;
        float sky = t.g, rim = t.r; vec3 c = vec3(.020,.030,.024)*(.7+.6*vR)*uAmb*sky*7. + uLight*rim*rim*vec3(.045,.040,.022)*1.5; gl_FragColor = vec4(plainFog(c,vP,uEye),clamp(a,0.,1.)); }` });
    const pines = new THREE.Mesh(card, pineMat); pines.frustumCulled = false; root.add(pines);
    // what the sun sees
    const depthScene = new THREE.Scene(), sunCam = new THREE.OrthographicCamera(-170, 170, 120, -60, 1, 1500);
    const pineDepth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tPine: { value: atlas }, uTime: light.uTime, uWind }, vertexShader: PINE_VERT, fragmentShader: 'varying vec2 vT; varying vec3 vP; varying float vR; uniform sampler2D tPine; void main(){ if(texture2D(tPine,vT).a<.4) discard; gl_FragColor = vec4(1.); }' });
    const landDepth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
    const pd = new THREE.Mesh(card, pineDepth), ld = new THREE.Mesh(landGeo, landDepth), id = new THREE.Mesh(isleGeo, landDepth); pd.frustumCulled = ld.frustumCulled = false; id.frustumCulled = false; depthScene.add(pd, ld, id); let shadowDirty = true;

    // lake
    const uStir = { value: null }, uRes = { value: new THREE.Vector2() }, uDrift = { value: 0 };
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(1200, 420), new THREE.ShaderMaterial({ uniforms: { ...light, uEye, tMirror: { value: mirror.texture }, uRes, tFog: { value: fog }, uDrift }, vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vP; uniform vec3 uEye; uniform sampler2D tMirror; uniform highp sampler3D tFog; uniform vec2 uRes; uniform float uDrift; ${NOISE_GLSL}${SKY_GLSL}
        float wave(vec2 p){ return texture(tFog,vec3(p*vec2(.018,.045),uTime*.012)).r*1.2+texture(tFog,vec3(p*vec2(.07,.16)+.3,uTime*.030)).r*.32+texture(tFog,vec3(p*vec2(.31,.52),uTime*.06)).r*.07; }
        void main(){ vec3 V = uEye-vP; float d = length(V); V /= d; vec2 e = vec2(.12+d*.004,0.); float w = wave(vP.xz); vec2 g = vec2(wave(vP.xz+e)-w,wave(vP.xz+e.yx)-w)/e.x;
          // still water with cat's paws: patches where the breeze touches it
          float paw = smoothstep(.45,.72,texture(tFog,vec3(vP.xz*vec2(.004,.010)+uDrift*.004,.4)).r); float k = mix(.02,.27,paw)*smoothstep(260.,30.,d);
          vec3 N = normalize(vec3(-g.x*k*.5,1.,-g.y*k)); float nv = max(dot(N,V),0.), F = .02+.98*pow(1.-nv,5.);
          vec2 uv = gl_FragCoord.xy/uRes+vec2(N.x*.35,-abs(N.z)*.55-N.z*.25)*vec2(1.,1.)*min(1.,14./d+.12); vec3 r = vec3(0.); for(int i=-2;i<=2;i++) r += texture2D(tMirror,uv+vec2(0.,float(i)*.0022*(1.+paw*2.))).rgb*(i==0?.32:.17);
          vec3 c = r*mix(.48,1.,F)*vec3(.86,.93,.97)+vec3(.0035,.0060,.0065)*uAmb*9.; gl_FragColor = vec4(c,1.); }` })); lake.rotation.x = -Math.PI / 2; lake.position.z = -211; scene.add(lake);

    // ---- passes
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qc = new THREE.Camera(); const mats = [];
    const pass = (f, u) => { const m = new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }); mats.push(m); return m; };
    const sunMat = new THREE.Matrix4(), inv = new THREE.Matrix4(), mistSize = new THREE.Vector2();
    const mistM = pass(MIST_FRAG, { ...light, tDepth: { value: main.depthTexture }, tShadow: { value: shadow.depthTexture }, tStir: uStir, tPrev: { value: null }, tFog: { value: fog }, uInv: { value: inv }, uSunMat: { value: sunMat }, uEye, uFrame: { value: 0 }, uKeep: { value: 0 }, uDrift, uThick: { value: o.thickness }, uSize: { value: mistSize } });
    const joinM = pass(JOIN_FRAG, { tScene: { value: main.texture }, tMist: { value: null }, tDepth: { value: main.depthTexture }, uMist: { value: mistSize }, uNear: { value: camera.near }, uFar: { value: camera.far } });
    const brightM = pass(BRIGHT_FRAG, { tScene: { value: joined.texture }, uThreshold: { value: .85 } });
    const gradeM = pass(GRADE_FRAG, { tScene: { value: joined.texture }, tBloom: { value: bright.texture }, uTime: light.uTime, uBloom: { value: .42 }, uExposure: { value: 1 }, uVignette: { value: .42 } });
    const blit = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(quad, qc); };

    // ---- stirring: a coarse grid over the picture that carries push and clearing, and forgets slowly
    const GW = 40, GH = 26, grid = new Float32Array(GW * GH * 4), next = new Float32Array(GW * GH * 4), half = new Uint16Array(GW * GH * 4);   // vx vy clear pushx  (pushy in own array)
    const push = new Float32Array(GW * GH * 2), stirTex = new THREE.DataTexture(half, GW, GH, THREE.RGBAFormat, HF); stirTex.minFilter = stirTex.magFilter = THREE.LinearFilter; stirTex.needsUpdate = true; uStir.value = stirTex; let stirLive = 0;
    function stirStep(dt) {
      if (stirLive <= 0) return; stirLive -= dt; const s = (a, x, y, c, n) => { x = Math.max(0, Math.min(GW - 1.001, x)); y = Math.max(0, Math.min(GH - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, p = (j * GW + i) * n + c; return (a[p] * (1 - u) + a[p + n] * u) * (1 - v) + (a[p + GW * n] * (1 - u) + a[p + GW * n + n] * u) * v; };
      const kv = Math.exp(-dt * .55), kc = Math.exp(-dt * .20), kp = Math.exp(-dt * .14);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const q = (y * GW + x) * 4, vx = grid[q], vy = grid[q + 1], X = x - vx * dt * GW, Y = y - vy * dt * GH;
        const L = s(grid, X - 1, Y, 0, 4), Rr = s(grid, X + 1, Y, 0, 4), D = s(grid, X, Y - 1, 0, 4), U = s(grid, X, Y + 1, 0, 4), c = s(grid, X, Y, 0, 4), m = Math.min(1, dt * 1.6);
        next[q] = (c + ((L + Rr + D + U) / 4 - c) * m) * kv; const l2 = s(grid, X - 1, Y, 1, 4), r2 = s(grid, X + 1, Y, 1, 4), d2 = s(grid, X, Y - 1, 1, 4), u2 = s(grid, X, Y + 1, 1, 4), c2 = s(grid, X, Y, 1, 4); next[q + 1] = (c2 + ((l2 + r2 + d2 + u2) / 4 - c2) * m) * kv;
        next[q + 2] = s(grid, X, Y, 2, 4) * kc; }
      grid.set(next); const h = THREE.DataUtils.toHalfFloat;
      for (let i = 0; i < GW * GH; i++) { push[i * 2] = (push[i * 2] + grid[i * 4] * dt * 1.4) * kp; push[i * 2 + 1] = (push[i * 2 + 1] + grid[i * 4 + 1] * dt * 1.4) * kp; half[i * 4] = h(-push[i * 2]); half[i * 4 + 1] = h(-push[i * 2 + 1]); half[i * 4 + 2] = h(Math.min(1, grid[i * 4 + 2])); half[i * 4 + 3] = 0; }
      stirTex.needsUpdate = true;
    }
    let lastP = null;
    function onMove(e) {
      const r = element.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height, now = performance.now();
      if (lastP && now - lastP.t < 160 && !paused) { const dt = Math.max(8, now - lastP.t) / 1000; brush(x, y, (x - lastP.x) / dt, (y - lastP.y) / dt); } lastP = { x, y, t: now };
    }
    function brush(x, y, vx, vy) { const sp = Math.hypot(vx, vy), lim = Math.min(1, .9 / (sp + 1e-4)); vx *= lim; vy *= lim; const a = element.clientWidth / Math.max(1, element.clientHeight), k = o.stir * (calm.matches ? .3 : 1); stirLive = 26;
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const dx = ((i + .5) / GW - x) * a, dy = (j + .5) / GH - y, w = Math.exp(-(dx * dx + dy * dy) / .0085), q = (j * GW + i) * 4; if (w < .01) continue; grid[q] += (vx * .55 - grid[q]) * w * .30 * k; grid[q + 1] += (vy * .55 - grid[q + 1]) * w * .30 * k; grid[q + 2] = Math.min(1, grid[q + 2] + w * Math.min(1, sp) * .20 * k); } }
    element.addEventListener('pointermove', onMove, { passive: true });

    // ---- the hour
    const tmp = V(); function setLight(h) {
      let i = HOURS.findIndex(k => k.at >= h); i = Math.max(1, i); const a = HOURS[i - 1], b = HOURS[i], t = Math.min(1, Math.max(0, (h - a.at) / (b.at - a.at))), m = (p, q) => p + (q - p) * t, set = (u, k) => light[u].value.set(m(a[k][0], b[k][0]), m(a[k][1], b[k][1]), m(a[k][2], b[k][2]));
      set('uLight', 'light'); set('uAmb', 'amb'); set('uLow', 'low'); set('uHigh', 'high'); set('uSun', 'sun'); light.uGlow.value = m(a.glow, b.glow); light.uNight.value = 1 - ss(.22, .5, h);
      const fade = 1 - Math.exp(-(((h - .5) / .07) ** 2)); light.uLight.value.multiplyScalar(fade); light.uSun.value.multiplyScalar(fade);    // moon down, sun not yet up
      const az = m(a.az, b.az) * Math.PI / 180, el = m(a.el, b.el) * Math.PI / 180; light.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      light.uDisc.value = a.disc; gradeM.uniforms.uExposure.value = m(a.exp, b.exp); shadowDirty = true;
    }
    let firstShadow = true; function drawShadow() { shadowDirty = false; if (firstShadow) { firstShadow = false; fresh = 3; }   // drop frames lit before the trees arrived
      const c = tmp.set(0, 6, -105); sunCam.position.copy(c).addScaledVector(light.uSunDir.value, 950); sunCam.up.set(0, 1, 0); sunCam.lookAt(c); sunCam.updateMatrixWorld(true); sunCam.updateProjectionMatrix(); sunMat.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); renderer.setRenderTarget(shadow); renderer.clear(); renderer.render(depthScene, sunCam); }

    // ---- loop
    const pace = pacer(); let W = 1, H = 1, frameNo = 0, fresh = 3, mirrorAge = 9;
    function resize() { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const dpr = pace.ratio(W, H); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); const w = Math.max(1, Math.floor(W * dpr)), h = Math.max(1, Math.floor(H * dpr)); main.setSize(w, h); joined.setSize(w, h); mirror.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); bright.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); uRes.value.set(w, h);
      const q = Math.min(.5, 760 / Math.max(W, H)) * Math.sqrt(pace.scale); mistSize.set(Math.max(2, Math.round(W * q)), Math.max(2, Math.round(H * q))); mistA.setSize(mistSize.x, mistSize.y); mistB.setSize(mistSize.x, mistSize.y);
      const a = W / H; camera.aspect = a; camera.fov = a < 1 ? 46 : 36; camera.lookAt(tmp.set(0, 3.6 + 100 * (a < 1 ? .10 : .085), -100)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); inv.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); fresh = 3; }
    function step(dt) {
      if (!paused) { const s = calm.matches ? .25 : 1; light.uTime.value += dt * s; uDrift.value += dt * s * 1.15; stirStep(dt); } uWind.value = calm.matches ? 0 : 1;
      if (Math.abs(goal - hour) > .0002) { hour += (goal - hour) * (1 - Math.exp(-dt * (calm.matches ? 12 : 2.6))); if (Math.abs(goal - hour) < .0003) hour = goal; setLight(hour); fresh = Math.max(fresh, 1); }
    }
    function render(n = 1) {
      if (shadowDirty && ready) drawShadow(); lake.visible = false; uMirror.value = 1; root.scale.y = -1; root.position.y = 0; root.updateMatrixWorld(true);
      renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, camera);
      lake.visible = true; uMirror.value = 0; root.scale.y = 1; root.updateMatrixWorld(true); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
      for (let i = 0; i < n; i++) { const m = mistM.uniforms; m.uFrame.value = frameNo++ % 64; m.uKeep.value = fresh > 0 ? (fresh > 2 ? 0 : .6) : .88; if (fresh > 0) fresh--; m.tPrev.value = mistA.texture; blit(mistM, mistB); [mistA, mistB] = [mistB, mistA]; }
      joinM.uniforms.tMist.value = mistA.texture; blit(joinM, joined); blit(brightM, bright); blit(gradeM, null);
    }
    let raf = 0, last = 0, seen = true, dead = false, manual = false, gone = false, settle = 0;
    function frame(now) { raf = requestAnimationFrame(frame); const still = hour === goal; if (still && !(lastP && now - lastP.t < 300) && !pace.due(now, 1000 / 30)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; let n = 1; if (pace.tick(raw, !paused || !still, 1 / 24)) { resize(); n = 4; } /* mist never rests, so it keeps its speed; a paused valley is sharp */ step(Math.min(raw, .05)); render(n); if (paused && hour === goal && ++settle > 40 && pace.calm) wake(); }
    function wake() { const on = seen && !document.hidden && !dead && !manual && !(paused && hour === goal && settle > 40 && pace.calm) && !gone; if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const nudge = () => { settle = 0; wake(); };
    const ro = new ResizeObserver(() => { resize(); nudge(); if (!raf) render(8); }), io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }), vis = () => wake(), lost = e => { e.preventDefault(); gone = true; wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${o.fallback}")`; }, back = () => { gone = false; canvas.style.visibility = ''; element.style.backgroundImage = ''; shadowDirty = true; fresh = 3; nudge(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    setLight(hour); resize(); ro.observe(element); io.observe(element); wake();
    /** Step the clock by hand: for tests and frame-exact recording. */
    api.advance = s => { manual = true; wake(); const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) step(s / n); render(24); }; api.resume = () => { manual = false; nudge(); };
    api.brush = brush; api.isReady = () => ready;
    return { nudge, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); element.removeEventListener('pointermove', onMove); canvas.removeEventListener('webglcontextlost', lost);
      [card, landGeo, isleGeo, sky.geometry, lake.geometry, quad.geometry].forEach(g => g.dispose()); [skyMat, landMat, pineMat, pineDepth, landDepth, lake.material, ...mats].forEach(m => m.dispose()); [main, shadow].forEach(t => t.depthTexture.dispose()); [main, mirror, joined, bright, mistA, mistB, shadow, fog, atlas, stirTex].forEach(t => t.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
  }
}

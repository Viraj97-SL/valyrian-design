/**
 * Door knocker: a horned beast in bronze with a heavy ring in its teeth, on a weathered oak door.
 * Click it, or drag the ring up and let it fall. It strikes, the oak shudders, dust drops from the
 * gaps, a light comes on under the door, somebody walks up, and it is answered.
 *
 *   const door = mount(element, { label: 'Get in touch', onKnock: () => fetch('/api/notify') });
 *   element.addEventListener('door-knocker:answered', () => {});
 *   door.knock(); door.answer(); door.reset(); door.destroy();
 *
 * How it works, the parts that matter:
 *  1. The door is a path-traced photograph taken twice: once in daylight, once with only the lamp
 *     indoors. Both are stored as light, not as pictures, so adding them is what really happens
 *     when the lamp comes on.
 *  2. A height map puts that photograph back in space. The camera can lean, the teeth can cover
 *     the ring, and dust knows where the wood is.
 *  3. The ring is live metal lit by a panorama taken from where it hangs. Its shadow is worked out
 *     per pixel from ray to circle, and gets softer the farther the ring is from the wood.
 */
import * as THREE from '../_shared/three.module.min.js';

/* Numbers shared with the bake. Do not change one side only. */
const EYE = [0, 0, 0], AT = [0, -.52, .25], DIST = 15.2, AZ = 21 * Math.PI / 180, EL = 5.5 * Math.PI / 180, FOV = 28, PLATE_ASPECT = 1.5;
EYE[0] = AT[0] + DIST * Math.sin(AZ) * Math.cos(EL); EYE[1] = AT[1] + DIST * Math.sin(EL); EYE[2] = AT[2] + DIST * Math.cos(AZ) * Math.cos(EL);
const INNER = [.32, .10, .68, .86];                       // the sharp part of the plate, in uv
const HINGE_Y = -.36, HINGE_Z = .62, R = .76, KEY = [-6.5, 5.2, 4.6];
const DAY_MAX = 0.9, NIGHT_MAX = 1.0, DEPTH_MAX = 1.3;    // written by the packer

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const url = f => new URL(f, import.meta.url).href;

const NOISE = /* glsl */`
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ return .53*n3(p)+.27*n3(p*2.03+7.1)+.13*n3(p*4.1+3.7)+.07*n3(p*8.3+1.9); }`;

/* The ring as the light sees it: a circle in space. */
const SHADOW = /* glsl */`
uniform vec3 uC, uAxis; uniform vec3 uKey;
float ringShadow(vec3 P){
  vec3 L=uKey-P; float d=length(L); L/=d;
  float dn=dot(L,uAxis), t=dot(uC-P,uAxis)/(abs(dn)<.05?.05*sign(dn+1e-5):dn);
  if(t<0.) return 0.;
  vec3 q=P+L*t-uC; float r=length(q), low=clamp(.5-.5*q.y/${R.toFixed(2)},0.,1.);
  float tube=(.060+.052*pow(low,3.)), pen=.012+.070*t;       // a wide window makes a soft edge
  float gap=abs(r-${R.toFixed(2)})*mix(1.,abs(dn),.75);
  return smoothstep(tube+pen,tube-pen,gap)*clamp(tube*1.6/pen,0.,1.);
}
float ringTouch(vec3 P){ vec3 v=P-uC; float h=dot(v,uAxis); vec3 q=v-uAxis*h; float r=length(vec2(length(q)-${R.toFixed(2)},h)); return exp(-max(0.,r-.09)*7.); }`;

const PLATE_VERT = /* glsl */`
uniform vec3 uEye0; uniform vec4 uCrop; uniform sampler2D tDepth; uniform mat3 uRays; uniform vec3 uShake; uniform float uTime, uRattle;
varying vec2 vUv; varying vec3 vP;
void main(){
  vUv=uv; vec2 f=mix(uCrop.xy,uCrop.zw,uv)*2.-1.;
  vec3 ray=normalize(uRays*vec3(f,1.));
  // where this pixel of the photograph lives: door, sill or step
  float t=-uEye0.z/ray.z; vec3 P=uEye0+ray*t;
  if(P.y<-2.86){ P=uEye0+ray*((-2.86-uEye0.y)/ray.y); if(P.z>1.15){ P=uEye0+ray*((1.15-uEye0.z)/ray.z); if(P.y<-3.62) P=uEye0+ray*((-3.62-uEye0.y)/ray.y); } }
  #ifdef INNER
  if(P.y>-2.8){ float z=texture2D(tDepth,uv).r*${DEPTH_MAX.toFixed(3)}; P=uEye0+ray*((z-uEye0.z)/ray.z); }
  #endif
  vP=P; float board=floor((P.x+8.1)/1.26); float on=step(-2.84,P.y);
  P+=on*uShake; P.z+=on*uRattle*sin(uTime*(61.+board*9.)+board*2.4); 
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;

const PLATE_FRAG = /* glsl */`
uniform sampler2D tDay, tNight; uniform vec4 uCrop; uniform float uLamp, uDay, uEyes, uFocus, uTime, uCrack; uniform vec4 uFeet;
varying vec2 vUv; varying vec3 vP; ${NOISE} ${SHADOW}
void main(){
  vec3 d=texture2D(tDay,vUv).rgb; d=pow(d,vec3(2.2))*${DAY_MAX.toFixed(3)};
  float lumDay=dot(d,vec3(.3,.6,.1)); float g=texture2D(tNight,vUv).g; g=pow(g,3.)*${NIGHT_MAX.toFixed(3)};           // one lamp, one colour: brightness is all we store
  // slivers between the boards, where the wood has shrunk
  float x=vP.x+.004*sin(vP.y*5.), gap=9.; gap=min(gap,abs(x+3.08)); gap=min(gap,abs(x+1.98)); gap=min(gap,abs(x+.72)); gap=min(gap,abs(x-.63)); gap=min(gap,abs(x-1.79)); gap=min(gap,abs(x-3.02)); gap=min(gap,abs(x+4.42)); gap=min(gap,abs(x-4.31));
  float open=smoothstep(.46,.70,n3(vec3(vP.y*1.7,floor(x*1.1)*7.,2.)))*smoothstep(-2.86,-2.6,vP.y)*smoothstep(.05,.0,vP.z);
  g+=open*(.055*smoothstep(.016,.004,gap)+.0045*exp(-gap*22.));
  // and a carpet of light out over the sill, broken by whoever stands there
  float out_=max(vP.z,0.), sill=smoothstep(-2.80,-2.86,vP.y); g+=sill*(.022+.085*exp(-out_*2.2))*smoothstep(1.5,.5,out_)*(.35+2.2*lumDay);
  vec3 n=g*mix(vec3(1.,.36,.075),vec3(1.,.50,.17),smoothstep(.05,.7,g));
  float s=ringShadow(vP), lum=dot(d,vec3(.3,.6,.1));
  s*=smoothstep(.004,.035,lum);                             // shade does not get darker twice
  d*=mix(vec3(1.),vec3(.20,.225,.27),s*.92)*(1.-.45*ringTouch(vP)*(1.-s));
  // two feet stop behind the door and stand in the light
  float low=smoothstep(-1.2,-2.7,vP.y)*uFeet.w*mix(1.,smoothstep(1.4,.2,vP.z),step(.02,vP.z));
  float spread=.16+.42*max(0.,vP.z), fx=vP.x*(1.-.10*vP.z);
  float feet=max(smoothstep(spread,.02,abs(fx-uFeet.x)),smoothstep(spread,.02,abs(fx-uFeet.y)));
  n*=1.-.86*feet*low;
  n*=1.+uCrack*(1.2*smoothstep(-2.4,-2.9,vP.y)+.5);
  vec3 c=d*uDay+n*uLamp*7.;
  #ifdef INNER
  // the eyes: a coal behind each
  vec2 e=vec2(abs(vP.x)-.222,vP.y-.297); float z=smoothstep(.62,.76,vP.z);
  float iris=smoothstep(.088,.060,length(e*vec2(1.,1.12))), pupil=smoothstep(.016,.034,length(e*vec2(1.7,.8)));
  c+=uEyes*z*(iris*(.25+.75*pupil)*vec3(2.6,.80,.10)+vec3(.55,.15,.02)*exp(-dot(e,e)*42.)*lum*9.);
  #endif
  // keyboard focus: a line of light drawn on the oak round the plate
  float rr=length(vP.xy-vec2(0.,.02)); float onWood=smoothstep(.10,.03,vP.z);
  c+=uFocus*vec3(1.6,.92,.36)*(smoothstep(.030,.012,abs(rr-1.30))*1.3+.10*exp(-abs(rr-1.30)*7.))*onWood;
  float a=1.;
  #ifdef INNER
  vec2 b=smoothstep(vec2(0.),vec2(.10,.07),vUv)*smoothstep(vec2(0.),vec2(.10,.07),1.-vUv); a=b.x*b.y;
  #endif
  gl_FragColor=vec4(c,a);
}`;

const GRADE = /* glsl */`
uniform sampler2D tScene, tBloom; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
#include <tonemapping_pars_fragment>
void main(){
  vec3 c=texture2D(tScene,vUv).rgb, b=textureLod(tBloom,vUv,1.5).rgb*.4+textureLod(tBloom,vUv,3.).rgb*.35+textureLod(tBloom,vUv,4.5).rgb*.25;
  c+=b*vec3(1.06,.74,.50)*.36; vec2 q=(vUv-vec2(.48,.54))*vec2(min(1.35,uRes.x/uRes.y),1.); c*=1.-.62*smoothstep(.30,1.02,length(q));
  c=AgXToneMapping(c); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.16); c=c*c*(3.-2.*c)*.45+c*.55;
  c=sRGBTransferOETF(vec4(c,1.)).rgb;
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.018;
  gl_FragColor=vec4(c,1.);
}`;

/* The ring: a tapering bar, fluted and twisted low down, with collars and a flat for striking. */
function ringGeometry() {
  const N = 640, M = 40, pos = [], ao = [], ix = [], g = (x, s) => Math.exp(-x * x / (s * s));
  const rad = (a, q) => {
    const low = (1 - Math.cos(a)) / 2, off = Math.abs(a - Math.PI); let r = .060 + .036 * low ** 2.2, c = 0;
    const bead = (at, h, s) => { const k = g(off - at, s); r += h * k; };
    const twist = smooth(1.62, 1.50, off) * smooth(.60, .72, off); const fl = Math.abs(Math.sin((q + a * 9) * 2.5)) ** .6; r *= 1 + twist * (.13 * fl - .10); c += twist * (1 - fl);
    bead(1.60, .018, .030); bead(1.68, .009, .018); bead(.52, .030, .032); bead(.43, .012, .018); bead(.61, .012, .018);
    r += .030 * smooth(.42, .06, off); c += .8 * (g(off - .475, .018) + g(off - .565, .018) + g(off - 1.64, .014) + g(off - 1.55, .014));
    return [r, c];
  };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const a = i / N * TAU, q = j / M * TAU, [r, c] = rad(a, q), cq = Math.cos(q); let sq = Math.sin(q);
    if (Math.abs(a - Math.PI) < .3) sq = Math.max(sq, -.90);                        // worn flat where it hits
    pos.push((R + r * cq) * Math.sin(a), -R + (R + r * cq) * Math.cos(a), r * sq); ao.push(clamp(c + .35 * smooth(.3, -1, cq) , 0, 1));
    if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aCav', new THREE.Float32BufferAttribute(ao, 1)); geo.setIndex(ix); geo.computeVertexNormals();
  const n = geo.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(), join = (a, b) => { v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); };
  for (let i = 0; i <= N; i++) join(i * (M + 1), i * (M + 1) + M); for (let j = 0; j <= M; j++) join(j, N * (M + 1) + j);
  return geo;
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const CSS = `
.dk{position:relative;overflow:hidden;background:#6e655a center/cover no-repeat;-webkit-user-select:none;user-select:none}
.dk canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.dk-hit{position:absolute;padding:0;margin:0;border:0;background:none;color:inherit;cursor:grab;touch-action:none;outline:0;-webkit-tap-highlight-color:transparent;border-radius:46% 46% 40% 40%}
.dk-hit:active{cursor:grabbing}.dk-hit[aria-disabled=true]{cursor:default}
.dk.flat .dk-hit{left:32%;top:18%;width:36%;height:64%}.dk.flat .dk-hit:focus-visible{outline:3px solid #ffcf7a}
.dk-glow{position:absolute;inset:0;opacity:0;transition:opacity .6s;background:radial-gradient(60% 22% at 50% 92%,#ffab4a,#ffab4a00);mix-blend-mode:screen;pointer-events:none}
.dk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { label='Knock', onKnock (may return a promise: the door waits for it), waitSeconds=2.6 (without a promise),
 *            staySeconds=4.5 (0 keeps it answered), sound=false, words={struck,waiting,answered,failed}, fallback }
 * events:  door-knocker:knock {strength}, door-knocker:state {state}, door-knocker:answered
 */
export function mount(element, options = {}) {
  const o = { label: 'Knock', waitSeconds: 2.6, staySeconds: 4.5, sound: false, fallback: url('rest.webp'), fallbackAnswered: url('still.webp'), ...options };
  const words = { struck: 'You knocked', waiting: 'Someone is coming', answered: 'Answered', failed: 'No answer. You can knock again.', ...o.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  element.classList.add('dk');
  const css = document.createElement('style'); css.textContent = CSS;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dk-hit'; btn.setAttribute('aria-label', o.label);
  const live = document.createElement('div'); live.className = 'dk-sr'; live.setAttribute('role', 'status');
  element.append(css, btn, live);

  /* ---- what the control knows; it works the same with or without a picture ---- */
  let state = 'idle', dead = false, ticket = 0, timers = [];
  const later = (f, s) => timers.push(setTimeout(f, s * 1000)), emit = (n, detail) => element.dispatchEvent(new CustomEvent(`door-knocker:${n}`, { detail, bubbles: true }));
  let picture = () => {};
  function go(next, say = words[next]) { if (state === next) return; state = next; element.dataset.state = next; btn.setAttribute('aria-disabled', next === 'waiting' || next === 'answered'); live.textContent = say || ''; picture(next); emit('state', { state }); }
  function struck(strength) { // called by the physics at the moment of contact
    emit('knock', { strength }); if (state !== 'idle') return; go('struck'); const me = ++ticket;
    let reply; try { reply = o.onKnock?.({ strength }); } catch (e) { reply = Promise.reject(e); }
    later(() => { if (me === ticket && state === 'struck') go('waiting'); }, .55);
    const soonest = new Promise(r => later(r, 1.7));
    if (reply?.then) Promise.all([reply, soonest]).then(() => me === ticket && answer(), () => { if (me === ticket && !dead) { reset(); live.textContent = words.failed; } }); else later(() => me === ticket && answer(), o.waitSeconds);
  }
  function answer() { if (dead || state === 'answered') return; ticket++; go('answered'); emit('answered'); if (o.staySeconds) { const me = ticket; later(() => me === ticket && reset(), o.staySeconds); } }
  function reset() { if (dead) return; ticket++; go('idle', ''); }
  let knock = () => struck(.7);
  const api = { knock: () => { if (state === 'idle') knock(); }, answer, reset, get state() { return state; }, destroy() { dead = true; ticket++; timers.forEach(clearTimeout); ac.abort(); stage?.destroy(); [css, btn, live].forEach(n => n.remove()); element.classList.remove('dk', 'flat'); element.style.backgroundImage = ''; delete element.dataset.state; } };

  let stage = null;
  try { stage = build(); } catch (e) {
    console.warn('door-knocker: no WebGL, showing the still', e); element.classList.add('flat'); element.style.backgroundImage = `url("${o.fallback}")`;
    const glow = document.createElement('div'); glow.className = 'dk-glow'; element.insertBefore(glow, btn); picture = s => { element.style.backgroundImage = `url("${s === 'answered' ? o.fallbackAnswered : o.fallback}")`; glow.style.opacity = s === 'waiting' ? .55 : 0; }; on(btn, 'click', () => api.knock());
    stage = { destroy() { glow.remove(); } };
  }
  element.dataset.state = state;
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; canvas.style.opacity = 0; canvas.style.transition = 'opacity .5s'; element.insertBefore(canvas, btn);
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 60), eye0 = new THREE.Vector3(...EYE), at = new THREE.Vector3(...AT);
    const loader = new THREE.TextureLoader(); let waiting = 0;
    const tex = (f, mip = true) => { waiting++; const t = keep(loader.load(url(f), () => { waiting--; ready(); }, undefined, () => { waiting--; })); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = 4; return t; };

    /* ---- the photograph, put back in space ---- */
    const bc = new THREE.PerspectiveCamera(FOV, PLATE_ASPECT, 1, 60); bc.position.copy(eye0); bc.lookAt(at); bc.updateMatrixWorld();
    const h = Math.tan(FOV * Math.PI / 360), e = bc.matrixWorld.elements, rays = new THREE.Matrix3().set(e[0] * h * PLATE_ASPECT, e[4] * h, -e[8], e[1] * h * PLATE_ASPECT, e[5] * h, -e[9], e[2] * h * PLATE_ASPECT, e[6] * h, -e[10]);
    const U = { uEye0: { value: eye0 }, uRays: { value: rays }, uShake: { value: new THREE.Vector3() }, uRattle: { value: 0 }, uTime: { value: 0 }, uLamp: { value: 0 }, uDay: { value: 1 }, uEyes: { value: 0 }, uFocus: { value: 0 }, uCrack: { value: 0 }, uFeet: { value: new THREE.Vector4(-9, -9, 0, 0) },
      uC: { value: new THREE.Vector3() }, uAxis: { value: new THREE.Vector3(0, 0, 1) }, uKey: { value: new THREE.Vector3(...KEY) }, tDepth: { value: tex('depth.webp', false) } };
    const plate = (inner, sx, sy, day, night) => { const m = keep(new THREE.ShaderMaterial({ defines: inner ? { INNER: 1 } : {}, vertexShader: PLATE_VERT, fragmentShader: PLATE_FRAG, transparent: inner, depthTest: false, depthWrite: false,
      uniforms: { ...U, tDay: { value: tex(day) }, tNight: { value: tex(night) }, uCrop: { value: new THREE.Vector4(...(inner ? INNER : [0, 0, 1, 1])) } } })); const q = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2, sx, sy)), m); q.frustumCulled = false; q.renderOrder = inner ? 1 : 0; scene.add(q); };
    plate(false, 60, 60, 'day-wide.webp', 'lamp-wide.webp'); plate(true, 150, 210, 'day.webp', 'lamp.webp');

    /* ---- the ring ---- */
    const metal = keep(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .3, transparent: true })); let envRT = null;
    metal.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tDepth: U.tDepth, uBake: { value: new THREE.Matrix4().multiplyMatrices(bc.projectionMatrix, bc.matrixWorldInverse) }, uEye0: U.uEye0, uGrip: U.uFocus });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCav; varying float vCav; varying vec3 vO, vW; varying mat3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vCav=aCav; vW=(modelMatrix*vec4(position,1.)).xyz; vNm=normalMatrix;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vCav; varying vec3 vO, vW; varying mat3 vNm; uniform sampler2D tDepth; uniform mat4 uBake; uniform vec3 uEye0; uniform float uGrip; float gD,gV; ${NOISE}`)
        .replace('#include <color_fragment>', `
        // teeth and lips in front of the ring: compare with the height map along the camera's own ray
        vec4 q=uBake*vec4(vW,1.); vec2 u=((q.xy/q.w*.5+.5)-vec2(${INNER[0]},${INNER[1].toFixed(2)}))/vec2(${(INNER[2] - INNER[0]).toFixed(2)},${(INNER[3] - INNER[1]).toFixed(2)});
        float dz=texture2D(tDepth,u).r*${DEPTH_MAX.toFixed(3)}; float near=smoothstep(${(HINGE_Y - .42).toFixed(2)},${(HINGE_Y - .30).toFixed(2)},vW.y); 
        diffuseColor.a*=1.-near*smoothstep(-.012,.012,dz-vW.z);
        float a=f3(vO*5.5+3.), b=f3(vO*30.), wear=smoothstep(.45,1.,-vO.y/1.6)*(1.-vCav);
        gD=clamp(vCav*(.55+.9*a)+smoothstep(.55,.75,a)*.30-.35*wear,0.,1.); gV=smoothstep(.32,.75,gD)*smoothstep(.45,.58,a*.55+b*.45);
        vec3 c=mix(vec3(.30,.150,.062),vec3(.52,.285,.12),smoothstep(.36,.66,a)); c=mix(c,vec3(.72,.43,.19),wear*.5); c=mix(c,vec3(.040,.026,.017),smoothstep(.12,.75,gD)); diffuseColor.rgb=mix(c,vec3(.15,.23,.19),gV*.55);
        float mouth=smoothstep(.34,.05,length(vec2(vO.x*.75,vO.y))); diffuseColor.rgb*=1.-.75*mouth;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.27+.24*b+.40*gD+.4*gV-.05*wear+.06*(n3(vO*vec3(90.,14.,90.))-.5),.1,.95);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=1.-.35*gD-.6*gV;')
        .replace('#include <normal_fragment_maps>', `{ vec3 k=vec3(.006,0.,0.), p=vO*16.; vec3 g=vec3(n3(p+k.xyy*16.)-n3(p-k.xyy*16.),n3(p+k.yxy*16.)-n3(p-k.yxy*16.),n3(p+k.yyx*16.)-n3(p-k.yyx*16.)); vec3 p2=vO*70.; g+=.35*vec3(n3(p2+k.xyy*70.)-n3(p2-k.xyy*70.),n3(p2+k.yxy*70.)-n3(p2-k.yxy*70.),n3(p2+k.yyx*70.)-n3(p2-k.yyx*70.)); normal=normalize(normal-vNm*g*.42); }`)
        .replace('#include <opaque_fragment>', 'outgoingLight*=1.-.6*mouth; outgoingLight+=uGrip*vec3(.20,.10,.03)*(1.-gD); outgoingLight=min(outgoingLight*.86,vec3(3.2));\n#include <opaque_fragment>');
    };
    const hinge = new THREE.Group(); hinge.position.set(0, HINGE_Y, HINGE_Z); const ring = new THREE.Mesh(keep(ringGeometry()), metal); ring.renderOrder = 2; hinge.add(ring); scene.add(hinge);
    const key = new THREE.DirectionalLight(new THREE.Color(1, .955, .89), 5.2); key.position.set(...KEY); key.target.position.set(0, -1, .5); scene.add(key, key.target);
    const lamp = new THREE.PointLight(new THREE.Color(1, .48, .15), 0, 9, 1.6); lamp.position.set(.2, -3.0, 1.0); scene.add(lamp);

    /* The panorama from where the ring hangs, plus the panels the camera could not see. */
    const pano = tex('around.webp', false); pano.mapping = THREE.EquirectangularReflectionMapping; pano.wrapS = THREE.RepeatWrapping;
    function surround() {
      const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: pano } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vD; uniform sampler2D t; void main(){ vec3 d=normalize(vD); vec2 u=vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5); gl_FragColor=vec4(pow(textureLod(t,u,0.).rgb,vec3(2.2))*${DAY_MAX.toFixed(3)},1.); }` });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), m); s.add(ball); const junk = [m, ball.geometry];
      for (const [p, w, hh, c, k] of [[[-6.5, 6.3, 3.6], 2.6, 2.6, [1, .955, .89], 26], [[7, 2.6, 3.5], 4, 5, [.62, .78, 1], 2.0], [[3.2, -3.9, 4], 3, 3, [1, .86, .7], 1.6], [[-3.4, .6, 6.5], .5, 5, [1, .97, .92], 3.2]]) { const mm = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide }), q = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mm); q.position.set(...p); q.lookAt(0, 0, 0); s.add(q); junk.push(mm, q.geometry); }
      const g = new THREE.PMREMGenerator(renderer); envRT = g.fromScene(s, .01, .1, 60); g.dispose(); junk.forEach(j => j.dispose()); scene.environment = envRT.texture; scene.environmentIntensity = 1;
    }

    /* ---- dust: falls out of the gaps, catches the window light, drifts ---- */
    const ND = 240, dust = Array.from({ length: ND }, () => ({ life: 0 })), dp = new Float32Array(ND * 3), da = new Float32Array(ND * 2), dg = keep(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('a', new THREE.BufferAttribute(da, 2)); let nextDust = 0;
    const dm = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uPx: { value: 1 }, uLamp: U.uLamp }, vertexShader: 'attribute vec2 a; varying float vA,vY; uniform float uPx; void main(){ vA=a.x; vY=position.y; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.2,a.y*uPx/-m.z); }',
      fragmentShader: 'varying float vA,vY; uniform float uLamp; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.78,.70,.58)*.62+vec3(1.,.42,.10)*uLamp*.6*smoothstep(0.,-2.8,vY),vA*smoothstep(1.,.1,d)); }' }));
    const cloud = new THREE.Points(dg, dm); cloud.frustumCulled = false; cloud.renderOrder = 3; scene.add(cloud);
    const GAPS = [-3.08, -1.98, -.72, .63, 1.79, 3.02];
    function puff(power) { const n = Math.round((calm.matches ? 10 : 90) * power); for (let i = 0; i < n; i++) { const d = dust[nextDust = (nextDust + 1) % ND], k = Math.random(), a = Math.random() * TAU;
      if (k < .45) Object.assign(d, { x: GAPS[Math.random() * 6 | 0] + (Math.random() - .5) * .05, y: 1.6 - Math.random() * 3.6, z: .03 }); else if (k < .8) Object.assign(d, { x: Math.cos(a) * 1.12, y: .02 + Math.sin(a) * 1.12, z: .10 }); else Object.assign(d, { x: (Math.random() - .5) * .4, y: -1.9 - Math.random() * .2, z: .3 });
      const big = Math.random() < .22; Object.assign(d, { vx: (Math.random() - .5) * .5, vy: Math.random() * .3 - .1, vz: .15 + Math.random() * .8 * power, life: 1, age: 0, span: big ? 1.6 + Math.random() : .7 + Math.random() * .9, big, s: big ? .10 + Math.random() * .16 : .010 + Math.random() * .020, o: big ? .055 : .55 + Math.random() * .4, w: Math.random() * TAU }); } }

    /* ---- post ---- */
    const RT = { type: THREE.HalfFloatType, samples: 4, depthBuffer: false }, full = keep(new THREE.WebGLRenderTarget(4, 4, RT)), glow = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
    const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))), qc = new THREE.Camera(); quad.frustumCulled = false;
    const bright = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(5.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.1,2.6,l),1.); }', uniforms: { t: { value: full.texture } }, depthTest: false }));
    const grade = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GRADE, uniforms: { tScene: { value: full.texture }, tBloom: { value: glow.texture }, uTime: U.uTime, uRes: { value: new THREE.Vector2() }, toneMappingExposure: { value: 1.22 } }, depthTest: false }));
    const blit = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(quad, qc); };

    /* ---- size and framing ---- */
    const pace = pacer(); let vw = 1, vh = 1; const v = new THREE.Vector3();
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
      const W = Math.max(1, vw * dpr | 0), H = Math.max(1, vh * dpr | 0); full.setSize(W, H); glow.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)); grade.uniforms.uRes.value.set(W, H); dm.uniforms.uPx.value = H / (2 * Math.tan(cam.fov * Math.PI / 360));
      cam.aspect = vw / vh; const tall = Math.max(5.35, 3.15 / cam.aspect), wide = tall * cam.aspect, fit = Math.min(1, 11.0 / wide); cam.fov = 2 * Math.atan(Math.min(tall * fit, 7.3) / 2 / DIST) * 180 / Math.PI; cam.updateProjectionMatrix(); dm.uniforms.uPx.value = H / (2 * Math.tan(cam.fov * Math.PI / 360));
      cam.position.copy(eye0); cam.lookAt(at); cam.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of [[-1.2, .2, .1], [1.2, .2, .1], [0, 1.4, .3], [0, -2.15, .4], [-.9, -1.1, .6], [.9, -1.1, .6]]) { v.set(...p).project(cam); const x = (v.x * .5 + .5) * vw, y = (.5 - v.y * .5) * vh; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    }

    /* ---- weight. lift is the ring's angle off the door, in radians ---- */
    let lift = 0, vel = 0, sway = 0, sv = 0, hold = null, raise = 0, shake = 0, sh = 0, shv = 0, rattle = 0, lampNow = 0, day = 1, eyes = 0, crack = 0, focus = 0, px = 0, py = 0, cx = 0, cy = 0, still = 0, feetT = 0, moteT = 0, loud = 0;
    const HANG = 1.32;                                        // as high as the beast's lip allows
    function hit(speed) { const p = clamp(speed / 7.5, 0, 1); if (p < .03) return; shv -= p * (calm.matches ? .25 : 1.6); rattle = Math.max(rattle, p * (calm.matches ? 0 : .011)); sv += (Math.random() - .5) * p * .9; puff(p); thud(p); if (speed > 1.4 && loud <= 0) { loud = .5; struck(p); } }
    function step(dt) {
      U.uTime.value += dt; const t = U.uTime.value; loud -= dt;
      const n = 4, d = dt / n; for (let i = 0; i < n; i++) {
        let a = -46 * Math.sin(lift + .05) - .55 * vel;                         // gravity on a ring this long, and a dry hinge
        if (hold) a = 340 * (hold.want - lift) - 26 * vel; else if (raise > 0) { raise -= d; a = 300 * (.98 - lift) - 21 * vel; }
        vel += a * d; lift += vel * d; if (lift > HANG) { lift = HANG; vel *= -.2; }
        if (lift < 0) { const s = -vel; lift = 0; vel = s > .5 ? s * .24 : 0; if (s > .25) hit(s); }   // iron on iron gives back a quarter
        const sa = -70 * (sway - (hold ? hold.side : 0)) - (hold ? 12 : 3.2) * sv; sv += sa * d; sway += sv * d;
        shv += (-2600 * sh - 34 * shv) * d; sh += shv * d;
      }
      rattle *= Math.exp(-dt * 9); U.uRattle.value = rattle; U.uShake.value.set(sh * .25, sh * .10, sh);
      const idle = calm.matches || hold ? 0 : .006 * Math.sin(t * 1.3); hinge.rotation.set(-lift, 0, sway + idle * .8); hinge.position.set(U.uShake.value.x, HINGE_Y + U.uShake.value.y, HINGE_Z + sh * 1.4); hinge.updateMatrixWorld(true);
      U.uC.value.set(0, -R, 0).applyMatrix4(hinge.matrixWorld); U.uAxis.value.set(0, 0, 1).transformDirection(hinge.matrixWorld);
      // the lamp: carried to the door, so it grows, wavers and settles
      const flick = calm.matches ? 1 : 1 + .07 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + .04 * Math.sin(t * 23), goal = state === 'waiting' ? .55 : state === 'answered' ? 1.15 : 0;
      lampNow += (goal - lampNow) * Math.min(1, dt * (state === 'idle' ? 2.2 : 3.2)); U.uLamp.value = lampNow * flick; lamp.intensity = lampNow * flick * 5.5; day += ((state === 'answered' ? .74 : state === 'waiting' ? .86 : 1) - day) * Math.min(1, dt * 2.5); U.uDay.value = day; key.intensity = 5.2 * day; scene.environmentIntensity = day;
      eyes += ((state === 'answered' ? 1 : 0) - eyes) * Math.min(1, dt * 4); U.uEyes.value = eyes * flick; crack += ((state === 'answered' ? 1 : 0) - crack) * Math.min(1, dt * 7); U.uCrack.value = crack;
      feetT = state === 'waiting' || state === 'answered' ? feetT + dt : 0; { const w = clamp(feetT / 1.5, 0, 1), k = 4, s = w * k, a = Math.floor(s / 1) , f = s - a, stepx = j => 3.6 - 3.6 * Math.min(1, j / k); // left foot, right foot
        const L = stepx(a % 2 ? a : a + smooth(.1, .9, f)), Rr = stepx(a % 2 ? a + smooth(.1, .9, f) : a); U.uFeet.value.set(L - .30, Rr + .30, 0, smooth(0, .3, feetT)); }
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 9); U.uFocus.value = focus * (.85 + .15 * Math.sin(t * 2.2));
      // dust
      moteT -= dt; if (moteT < 0 && !calm.matches) { moteT = .5; const m = dust[nextDust = (nextDust + 1) % ND]; if (m.life <= 0) Object.assign(m, { x: -2.6 + Math.random() * 4.6, y: 1.8 - Math.random() * 3, z: 1 + Math.random() * 1.5, vx: .05, vy: -.02, vz: 0, life: 1, age: 0, span: 5, big: true, s: .012, o: .5, w: Math.random() * TAU }); }
      let busy = false; dust.forEach((p, i) => { if (p.life > 0) { busy = true; p.age += dt; p.life = 1 - p.age / p.span; const dr = p.big ? 2.4 : .9; p.vx += (-p.vx * dr + Math.sin(t * 1.7 + p.w) * .12) * dt; p.vz += -p.vz * dr * dt; p.vy += ((p.big ? -.28 : -3.4) - p.vy * dr) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < -2.84 && p.z < 1.1) { p.y = -2.84; p.vy = 0; p.vx *= .8; p.vz *= .8; }
        const q = Math.min(1, p.age * 9) * Math.min(1, p.life * 2.2); da[i * 2] = q * p.o; da[i * 2 + 1] = p.s * (p.big ? 1 + p.age * 1.6 : 1); dp.set([p.x, p.y, p.z], i * 3); } else da[i * 2] = 0; }); dg.attributes.position.needsUpdate = dg.attributes.a.needsUpdate = true;
      cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3); const k = calm.matches ? 0 : 1; cam.position.set(eye0.x + (cx * .55 + Math.sin(t * .23) * .06) * k, eye0.y + (-cy * .32 + Math.sin(t * .31) * .03) * k, eye0.z); cam.lookAt(at);
    }
    function render() { renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, cam); blit(bright, glow); blit(grade, null); }

    /* ---- hands ---- */
    knock = () => { raise = .30; };
    let moved = false;
    on(btn, 'pointerdown', ev => { if (ev.button) return; hold = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, base: lift, want: lift + .10, side: 0 }; moved = false; try { btn.setPointerCapture(ev.pointerId); } catch {} });
    on(btn, 'pointermove', ev => { if (!hold || ev.pointerId !== hold.id) return; const s = vh * .30, dy = ev.clientY - hold.y, dx = ev.clientX - hold.x; if (Math.hypot(dx, dy) > 6) moved = true; hold.want = clamp(hold.base + .10 + Math.abs(dy) / s * 1.25, 0, HANG); hold.side = clamp(dx / s, -1, 1) * .32; });
    const drop = () => { if (!hold) return; hold = null; setTimeout(() => { moved = false; }, 60); };
    on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    on(btn, 'click', () => { if (moved) { moved = false; return; } raise = .26; });    // a tap, Enter and Space all swing the same ring
    on(element, 'pointermove', ev => { const r = element.getBoundingClientRect(); px = (ev.clientX - r.left) / r.width * 2 - 1; py = (ev.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });

    /* ---- a thud made of air: a low body, a short bronze ring, a scrape of noise ---- */
    let audio = null; function thud(p) { if (!o.sound) return; try { audio ||= new AudioContext(); const t = audio.currentTime, out = audio.createGain(); out.gain.value = .5 * p; out.connect(audio.destination);
      for (const [f0, f1, g, len] of [[150, 62, 1, .28], [410, 385, .16, .5], [1130, 1118, .06, .7], [1870, 1866, .03, .5]]) { const s = audio.createOscillator(), a = audio.createGain(); s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + .06); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(a).connect(out); s.start(t); s.stop(t + len); }
      const b = audio.createBuffer(1, 2400, audio.sampleRate), c = b.getChannelData(0); for (let i = 0; i < 2400; i++) c[i] = (Math.random() * 2 - 1) * Math.exp(-i / 320); const s = audio.createBufferSource(); s.buffer = b; const g = audio.createGain(); g.gain.value = .35; s.connect(g).connect(out); s.start(t); } catch {} }

    /* ---- clock: only while seen; trades resolution for speed until it rests ---- */
    let raf = 0, last = 0, seen = true, manual = false, up = false; // the lamp's flicker, the motes and the slow lean of the camera go on at rest
    const moving = () => hold || raise > 0 || state === 'waiting' && feetT < 1.8 || Math.abs(vel) + Math.abs(sv) + Math.abs(shv) > .02 || Math.abs(px - cx) + Math.abs(py - cy) > .02 || dust.some(p => p.life > 0 && !p.big) || Math.abs((state === 'answered' ? 1 : 0) - eyes) > .02;
    function frame(now) { raf = requestAnimationFrame(frame); const go = moving(); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { if (waiting || dead || up) return; up = true; surround(); resize(); step(1 / 60); render(); canvas.style.opacity = 1; wake(); element.dataset.ready = ''; }
    const ro = new ResizeObserver(() => { resize(); if (up && !raf) render(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', ev => { ev.preventDefault(); canvas.style.opacity = 0; element.style.backgroundImage = `url("${o.fallback}")`; cancelAnimationFrame(raf); raf = 0; up = false; }); on(canvas, 'webglcontextrestored', () => ready());
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); bin.forEach(b => b.dispose()); envRT?.dispose(); audio?.close(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); delete element.dataset.ready; } };
  }
}

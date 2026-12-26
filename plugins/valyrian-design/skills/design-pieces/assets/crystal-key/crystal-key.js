/**
 * Crystal key: a cut crystal press-button in a brass collar on sunlit plaster.
 * Press and it sinks, turns one notch and meets a hard stop. The sun goes through it and the
 * colours it throws on the wall sweep round with every notch.
 *
 *   const key = mount(element, { label: 'Send' });                    // a push button
 *   const key = mount(element, { label: 'Light', toggle: true });     // stays down, aria-pressed
 *   element.addEventListener('crystal-key:press', () => {});
 *   key.press(); key.pressed; key.destroy();
 *
 * How it works, the parts that matter:
 *  1. The crystal is a list of planes, the way a cutter would write it. A ray inside meets the
 *     nearest plane, and either leaves (refraction) or turns back (total reflection), up to six times.
 *  2. The colours on the wall are not a picture. A sheet of sunlight, six wavelengths of it, is sent
 *     through the same planes in the vertex shader and lands on the plaster as triangles. How much
 *     each triangle shrank on the way is how bright it is.
 *  3. The brass, the shadow and the wall share one sun, so everything agrees about where it is.
 */
import * as THREE from '../_shared/three.module.min.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const url = f => new URL(f, import.meta.url).href;
const SUN = new THREE.Vector3(-.78, .52, .42).normalize(), NOTCH = TAU / 16, DOWN = .21, WELL = .13, REACH = [.95, -.62, 2.6];   // wall area the light can land on: centre x, y, half size

/* The cut. Each plane: outward normal and distance. Angles are measured from the axis, as cutters do. */
const CUT = (() => {
  const p = [], ring = (n, deg, off, z, r) => { const a = deg * Math.PI / 180; for (let i = 0; i < n; i++) { const t = (i + off) / n * TAU, N = [Math.cos(t) * Math.sin(a), Math.sin(t) * Math.sin(a), Math.cos(a)]; p.push([...N, r * Math.sin(a) + z * Math.cos(a)]); } };
  p.push([0, 0, 1, 1.31]);                 // table
  ring(8, 18.7, .5, 1.31, .55);            // stars
  ring(8, 41, 0, 1.12, .67);               // kites
  ring(8, 61.8, 0, .64, .86); ring(8, 69.8, .5, .62, .87);   // crown
  ring(8, 98, 0, .64, .86); ring(8, 98, .5, .64, .86);       // girdle, leaning in a little towards the wall
  ring(8, 137.2, 0, .50, .86);             // pavilion
  p.push([0, 0, -1, 0]);                   // foot, resting on brass
  return p; })();
const N = CUT.length, FIRST_BACK = N - 1;

const TRACE = /* glsl */`
uniform vec4 uCut[${N}]; uniform float uTurn, uSink;
vec3 toGem(vec3 v){ float c=cos(uTurn), s=sin(uTurn); return vec3(c*v.x+s*v.y,-s*v.x+c*v.y,v.z); }
vec3 toWall(vec3 v){ float c=cos(uTurn), s=sin(uTurn); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
/* into the convex solid: distance to the front, which face, distance to the back */
bool enter(vec3 o,vec3 d,out float t0,out int f,out float t1){ t0=-1e4; t1=1e4; f=-1; bool ok=true;
  for(int i=0;i<${N};i++){ float dn=dot(uCut[i].xyz,d), h=uCut[i].w-dot(uCut[i].xyz,o); float t=h/dn;
    if(dn<-1e-5){ if(t>t0){ t0=t; f=i; } } else if(dn>1e-5) t1=min(t1,t); else if(h<0.) ok=false; }
  return ok&&t0<t1; }
float leave(vec3 o,vec3 d,out int f){ float t=1e4; f=0; for(int i=0;i<${N};i++){ float dn=dot(uCut[i].xyz,d); if(dn>1e-5){ float k=(uCut[i].w-dot(uCut[i].xyz,o))/dn; if(k<t){ t=k; f=i; } } } return max(t,0.); }
float fresnel(float c,float n){ float r=(1.-n)/(1.+n); r*=r; return r+(1.-r)*pow(1.-clamp(c,0.,1.),5.); }`;

const NOISE = /* glsl */`
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float f2(vec2 p){ return .53*n2(p)+.27*n2(p*2.03+7.1)+.13*n2(p*4.1+3.7)+.07*n2(p*8.3+1.9); }`;

/* The room in front of the wall: a tall window at the left with the sun in it, a pale ceiling, a dark far side. */
const ROOM = /* glsl */`
uniform vec3 uSun;
vec3 room(vec3 d){
  float a=atan(d.x,d.z), up=d.y;                                            // 0 looks straight out of the wall
  vec3 c=mix(vec3(.30,.26,.235),vec3(1.05,1.02,1.0),smoothstep(-.35,.75,up)); c*=mix(1.,.16,smoothstep(.1,1.2,a));
  c=mix(c,vec3(.34,.235,.16),smoothstep(-.35,-.8,up));
  c*=mix(1.,.07,smoothstep(.985,.993,dot(d,normalize(vec3(.19,.35,.92)))));                      // whoever is looking
  c*=1.-.75*smoothstep(.03,.0,abs(abs(a-.18)-.52))*smoothstep(.9,.7,up);      // door posts across the room: crystal needs something dark to break up
  float w=smoothstep(-1.72,-1.66,a)*smoothstep(-.60,-.66,a)*smoothstep(-.30,-.24,up)*smoothstep(.86,.80,up);
  float bars=smoothstep(.012,.026,abs(a+1.18))*smoothstep(.012,.024,abs(up-.24))*smoothstep(.012,.024,abs(up-.58)); w*=mix(.04,1.,bars);
  c=mix(c,mix(vec3(3.6,3.5,3.3),vec3(2.4,3.0,3.9),smoothstep(-.1,.8,up)),w);
  float strip=smoothstep(.10,.06,abs(a-1.30))*smoothstep(-.5,-.3,up)*smoothstep(.75,.6,up); c+=vec3(2.4,1.95,1.5)*strip;
  c+=vec3(1.,.90,.74)*(60.*smoothstep(.9975,.9990,dot(d,uSun))+2.6*smoothstep(.94,1.,dot(d,uSun)));
  return c;
}`;

/* Where the sun comes through the window it draws the window on the wall, softly. */
const PATCH = /* glsl */`
float pane(vec2 p,float slow){ vec2 q=vec2(p.x+p.y*.34,p.y-p.x*.10)+vec2(slow*.02,0.); q-=vec2(.35,-.10);
  float e=.13; float m=smoothstep(-2.35-e,-2.35+e,q.x)*smoothstep(2.75+e,2.75-e,q.x)*smoothstep(-2.45-e,-2.45+e,q.y)*smoothstep(1.95+e,1.95-e,q.y);
  float b=smoothstep(.02,.17,abs(q.x-2.02))*smoothstep(.02,.17,abs(q.y-1.42)); return m*mix(.25,1.,b); }`;

const GEM_FRAG = /* glsl */`
uniform sampler2D tWall, tCast; uniform float uDown, uFocus, uTime; varying vec3 vW; ${NOISE} ${TRACE} ${ROOM} ${PATCH}
vec3 wallAt(vec2 q){ vec3 a=pow(textureLod(tWall,q/7.+.5,2.).rgb,vec3(2.2))*1.5; vec2 k=(q-vec2(${REACH[0]},${REACH[1]}))/${REACH[2]};
  float shade=smoothstep(1.2,.75,abs(dot(q,vec2(.555,.832))))*step(0.,dot(q,vec2(.832,-.555))); 
  vec3 c=max(abs(k.x),abs(k.y))<1.?textureLod(tCast,k*.5+.5,1.5).rgb:vec3(0.); return a*(vec3(1.28,1.12,.89)*pane(q,0.)*(1.-shade*smoothstep(3.9,3.1,length(q)))+vec3(.24,.25,.29)+c*1.6); }
/* what a ray that has left the crystal sees */
vec3 seen(vec3 p,vec3 d){
  float zs=p.z-uSink; 
  if(d.z<-.02){ float t=-p.z/d.z; vec2 q=p.xy+d.xy*t; float r=length(q);
    // the polished inside and lip of the collar
    float tl=(${WELL.toFixed(2)}-p.z)/d.z; float rl=length(p.xy+d.xy*tl); if(rl<1.08||r<.98){ vec3 n=vec3(-normalize(p.xy+d.xy*tl+1e-4)*.55,.83); vec3 e=room(reflect(d,n)); return mix(vec3(1.,.70,.33),vec3(.95,.86,.70),.45)*(e*.8+.12); }
    if(r<1.27) return vec3(.86,.56,.24)*(.20+.75*room(reflect(d,vec3(0.,0.,1.))));
    return wallAt(q); }
  return room(d);
}
void main(){
  vec3 eye=cameraPosition, d=normalize(vW-eye), o=toGem(eye-vec3(0.,0.,uSink)), g=toGem(d); float t0,t1; int f; 
  if(!enter(o,g,t0,f,t1)) discard; vec3 p=o+g*t0;
  float edge=1e3, second=1e3; vec3 en=vec3(0.); vec3 n1=uCut[f].xyz;       // how close is the next facet: edges are polished round
  for(int i=0;i<${N};i++){ if(i==f) continue; float c=dot(uCut[i].xyz,n1); float h=(uCut[i].w-dot(uCut[i].xyz,p))/sqrt(max(1e-4,1.-c*c)); if(h<edge){ edge=h; en=uCut[i].xyz; } }
  float bev=smoothstep(.016,.002,edge); vec3 n=normalize(n1+en*bev*.62);
  // a few honest marks of use on the table and the high edges
  vec2 m=p.xy*9.; float sc=smoothstep(.985,1.,1.-abs(n2(m*vec2(1.,.12)+3.)-.5)*2.)*smoothstep(.5,.8,n2(m*.35+5.)); n=normalize(n+vec3(sc*.05,-sc*.04,0.));
  float cosi=-dot(g,n), F=fresnel(cosi,1.52); vec3 r=toWall(reflect(g,n)), P=toWall(p)+vec3(0.,0.,uSink); vec3 col=F*seen(P,r)*(1.+bev*1.5);
  vec3 q=p, k=refract(g,n,1./1.52); vec3 thru=vec3(1.-F); float len=0.;
  for(int b=0;b<6;b++){ int e; float t=leave(q,k,e); q+=k*t; len+=t; vec3 nn=uCut[e].xyz; 
    if(e>=${FIRST_BACK}){ k=reflect(k,nn); thru*=vec3(.94,.90,.83); q-=nn*1e-3; continue; }       // the foot is silvered
    float c=dot(k,nn); vec3 x=refract(k,-nn,1.52);
    if(dot(x,x)>.5){ float fr=fresnel(dot(x,nn),1.52); vec3 at=toWall(q)+vec3(0.,0.,uSink);
      vec3 s; if(b<3){ vec3 xr=refract(k,-nn,1.49), xb=refract(k,-nn,1.56); if(dot(xr,xr)<.5) xr=x; if(dot(xb,xb)<.5) xb=x; s=vec3(seen(at,toWall(xr)).r,seen(at,toWall(x)).g,seen(at,toWall(xb)).b); } else s=seen(at,toWall(x));
      col+=thru*(1.-fr)*min(s,vec3(9.))*exp(-len*vec3(.060,.022,.030)); thru*=fr; if(thru.g<.02) break; }
    k=reflect(k,nn); q-=nn*1e-3; }
  col+=thru*vec3(.16,.13,.10)*exp(-len*.05);
  float held=uDown; col*=1.+.22*held; col+=uFocus*vec3(.55,.30,.08)*(bev*1.6+.12);
  float rim=t1-t0; float a=smoothstep(0.,max(fwidth(rim)*1.2,.004),rim); 
  float well=smoothstep(-.12,.10,p.z+uSink-${WELL.toFixed(2)}+.06); col*=mix(.45,1.,well);
  gl_FragColor=vec4(min(col,vec3(14.)),a);
}`;

/* A sheet of sunlight through the same planes. One instance per wavelength. */
const LIGHT_VERT = /* glsl */`
attribute float aHue; varying vec2 vSrc; flat varying float vPath; varying float vPathS; varying vec3 vC; uniform vec3 uSunNow; ${TRACE}
void main(){
  vec3 S=uSunNow, U=normalize(cross(vec3(0.,0.,1.),S)), V=cross(S,U); vSrc=position.xy*1.3; vPath=-1.; vPathS=-1.;
  float w=aHue; vC=max(vec3(1.-abs(w-.10)*2.6,1.-abs(w-.47)*2.9,1.-abs(w-.88)*2.4),0.)+vec3(.35,0.,0.)*smoothstep(.86,1.,w); vC*=vec3(1.06,1.02,1.10);
  float n=mix(1.480,1.595,w); vec3 o=vec3(0.,0.,uSink+.62)+U*vSrc.x+V*vSrc.y+S*4.; vec3 g=toGem(o-vec3(0.,0.,uSink)), d=toGem(-S); gl_Position=vec4(9.,9.,0.,1.);
  float t0,t1; int f; if(!enter(g,d,t0,f,t1)) return; vec3 p=g+d*t0; if(p.z+uSink<${WELL.toFixed(2)}) return;
  float path=float(f+1)*.137, power=1.-fresnel(-dot(d,uCut[f].xyz),n); d=refract(d,uCut[f].xyz,1./n); bool out_=false;
  for(int b=0;b<5;b++){ int e; float t=leave(p,d,e); p+=d*t; path=path*1.618+float(e+1)*.0731; vec3 nn=uCut[e].xyz;
    if(e<${FIRST_BACK}){ vec3 x=refract(d,-nn,n); if(dot(x,x)>.5&&p.z+uSink>${WELL.toFixed(2)}){ power*=1.-fresnel(dot(x,nn),n); d=x; out_=true; break; } }
    d=reflect(d,nn); p-=nn*1e-3; }
  if(!out_) return; vec3 P=toWall(p)+vec3(0.,0.,uSink), D=toWall(d); if(D.z>-.03) return;
  float tl=(P.z-${WELL.toFixed(2)})/-D.z; if(P.z>${WELL.toFixed(2)}&&length(P.xy+D.xy*tl)<1.10) return;                 // caught by the collar
  vec2 q=P.xy+D.xy*(P.z/-D.z); vPath=path; vPathS=path; vC*=power; gl_Position=vec4((q-vec2(${REACH[0]},${REACH[1]}))/${REACH[2]},0.,1.);
}`;
const LIGHT_FRAG = /* glsl */`
varying vec2 vSrc; flat varying float vPath; varying float vPathS; varying vec3 vC; uniform float uTexel;
void main(){ if(vPath<0.||abs(vPathS-vPath)>1e-4) discard;
  vec2 a=dFdx(vSrc), b=dFdy(vSrc); float squeeze=abs(a.x*b.y-a.y*b.x)/(uTexel*uTexel); gl_FragColor=vec4(vC*min(squeeze,9.)*.46,1.); }`;

const GRADE = /* glsl */`
uniform sampler2D tScene, tBloom; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
#include <tonemapping_pars_fragment>
void main(){
  vec3 c=texture2D(tScene,vUv).rgb, b=textureLod(tBloom,vUv,1.).rgb*.45+textureLod(tBloom,vUv,2.6).rgb*.33+textureLod(tBloom,vUv,4.).rgb*.22;
  c+=b*.40; vec2 q=(vUv-vec2(.47,.55))*vec2(min(1.4,uRes.x/uRes.y),1.); c*=1.-.42*smoothstep(.36,1.05,length(q));
  c=ACESFilmicToneMapping(c); c=sRGBTransferOETF(vec4(c,1.)).rgb;
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.016; gl_FragColor=vec4(c,1.);
}`;

/* Brass collar, turned on a lathe. [radius, height, corner rounding] */
function turned(prof, seg = 160) { const out = [];
  prof.forEach(([x, y, r = 0], i) => { if (!r || !i || i === prof.length - 1) return out.push([x, y]); const A = prof[i - 1], B = prof[i + 1], a = Math.hypot(A[0] - x, A[1] - y), b = Math.hypot(B[0] - x, B[1] - y), ra = Math.min(r, a * .49), rb = Math.min(r, b * .49), P = [x + (A[0] - x) / a * ra, y + (A[1] - y) / a * ra], Q = [x + (B[0] - x) / b * rb, y + (B[1] - y) / b * rb]; for (let k = 0; k <= 6; k++) { const t = k / 6; out.push([(1 - t) ** 2 * P[0] + 2 * t * (1 - t) * x + t * t * Q[0], (1 - t) ** 2 * P[1] + 2 * t * (1 - t) * y + t * t * Q[1]]); } });
  return new THREE.LatheGeometry(out.map(p => new THREE.Vector2(...p)), seg).rotateX(Math.PI / 2); }

const CSS = `
.ck{position:relative;overflow:hidden;background:#cfa58c center/cover no-repeat;-webkit-user-select:none;user-select:none}
.ck canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ck-hit{position:absolute;padding:0;margin:0;border:0;background:none;cursor:pointer;touch-action:manipulation;outline:0;border-radius:50%;-webkit-tap-highlight-color:transparent}
.ck.flat .ck-hit{left:50%;top:50%;width:min(52vw,52vh);aspect-ratio:1;transform:translate(-50%,-50%)}.ck.flat .ck-hit:focus-visible{outline:3px solid #6b3412}.ck.flat .ck-hit:active{backdrop-filter:brightness(.9)}
.ck-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { label='Press', toggle=false, pressed=false, disabled=false, sound=false, words={on:'On',off:'Off'}, fallback }
 * events:  crystal-key:press (it met the stop), crystal-key:release, crystal-key:change {pressed} (toggle only)
 */
export function mount(element, options = {}) {
  const o = { label: 'Press', toggle: false, pressed: false, disabled: false, sound: false, fallback: url('still.webp'), ...options }, words = { on: 'On', off: 'Off', ...o.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), emit = (n, detail = {}) => element.dispatchEvent(new CustomEvent(`crystal-key:${n}`, { detail, bubbles: true }));
  element.classList.add('ck'); const css = document.createElement('style'); css.textContent = CSS; const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ck-hit'; btn.setAttribute('aria-label', o.label); btn.disabled = o.disabled; const live = document.createElement('div'); live.className = 'ck-sr'; live.setAttribute('role', 'status'); element.append(css, btn, live);
  let latched = o.toggle && o.pressed, held = false, dead = false, tap = 0; const mark = () => { if (o.toggle) btn.setAttribute('aria-pressed', latched); }; mark();
  let bottom = () => {};
  function fire() { if (o.toggle) { latched = !latched; mark(); live.textContent = latched ? words.on : words.off; emit('change', { pressed: latched }); } emit('press', { pressed: latched }); }
  const api = { press() { if (btn.disabled) return; tap = .16; fire(); }, get pressed() { return latched; }, set pressed(v) { if (o.toggle && !!v !== latched) { latched = !!v; mark(); } }, set disabled(v) { btn.disabled = !!v; }, get disabled() { return btn.disabled; }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, btn, live].forEach(n => n.remove()); element.classList.remove('ck', 'flat'); element.style.backgroundImage = ''; } };
  on(btn, 'pointerdown', e => { if (!e.button) held = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) on(btn, n, () => { held = false; }); on(btn, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) held = true; }); on(btn, 'keyup', () => { held = false; }); on(btn, 'click', () => { tap = .12; fire(); });
  let stage = null; try { stage = build(); } catch (e) { console.warn('crystal-key: no WebGL, showing the still', e); element.classList.add('flat'); element.style.backgroundImage = `url("${o.fallback}")`; }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, btn);
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 40); let up = false;
    const wallT = keep(new THREE.TextureLoader().load(url('plaster.webp'), () => ready())); wallT.colorSpace = THREE.NoColorSpace; wallT.anisotropy = 8; wallT.wrapS = wallT.wrapT = THREE.MirroredRepeatWrapping;
    const G = { uCut: { value: CUT.map(p => new THREE.Vector4(...p)) }, uTurn: { value: 0 }, uSink: { value: 0 }, uSun: { value: SUN }, uSunNow: { value: SUN.clone() }, uTime: { value: 0 }, uDown: { value: 0 }, uFocus: { value: 0 }, tWall: { value: wallT }, tCast: { value: null }, uTexel: { value: 0 } };

    /* ---- light through the crystal ---- */
    const CAST = 640, cast = keep(new THREE.WebGLRenderTarget(CAST, CAST, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); G.tCast.value = cast.texture; G.uTexel.value = REACH[2] * 2 / CAST;
    const beams = keep(new THREE.InstancedBufferGeometry()), sheet = new THREE.PlaneGeometry(2, 2, 150, 150); beams.index = sheet.index; beams.setAttribute('position', sheet.attributes.position); const HUES = 7; beams.instanceCount = HUES; beams.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(HUES).map((_, i) => i / (HUES - 1)), 1));
    const lightM = keep(new THREE.ShaderMaterial({ uniforms: G, vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })), light = new THREE.Mesh(beams, lightM); light.frustumCulled = false; const lightS = new THREE.Scene(); lightS.add(light); const flat = new THREE.Camera();

    /* ---- the wall ---- */
    const wallM = keep(new THREE.MeshLambertMaterial({ color: 0xffffff })); wallM.onBeforeCompile = s => { Object.assign(s.uniforms, { tWall: G.tWall, tCast: G.tCast, uTime: G.uTime });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tWall,tCast; uniform float uTime; ${PATCH}`)
        .replace('#include <opaque_fragment>', `
        vec3 a=pow(texture2D(tWall,vW.xy/7.+.5).rgb,vec3(2.2))*1.5; float r=length(vW.xy); if(r<.99) discard;                         // the hole the collar sits in
        float lit=getShadowMask()*pane(vW.xy,sin(uTime*.21));
        vec2 k=(vW.xy-vec2(${REACH[0]},${REACH[1]}))/${REACH[2]}; vec3 c=vec3(0.); vec2 u=k*.5+.5; float far=smoothstep(1.2,3.6,r); float lod=.3+2.1*far, st=(.0014+.0065*far);
        if(max(abs(k.x),abs(k.y))<1.){ c=textureLod(tCast,u,lod).rgb*.36; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==3)?-1.:1.)*st; c+=textureLod(tCast,u+o,lod).rgb*.16; } c*=smoothstep(1.,.86,max(abs(k.x),abs(k.y))); }
        float touch=exp(-max(0.,r-1.25)*7.5); float sky=.80+.20*smoothstep(2.5,-2.,vW.x);
        outgoingLight=a*(vec3(1.28,1.12,.89)*lit+vec3(.235,.250,.295)*sky*(1.-.62*touch)+c*vec3(1.55,1.45,1.35)*1.5+vec3(.55,.30,.10)*.35*touch*getShadowMask());
        #include <opaque_fragment>`).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>'); };
    const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(60, 60)), wallM); wall.receiveShadow = true; scene.add(wall);

    /* ---- the brass ---- */
    const relight = () => { const es = new THREE.Scene(), em = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uSun: { value: SUN } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; ${ROOM} void main(){ vec3 d=normalize(vD), c=room(d); c=mix(c*c*.55,c,smoothstep(1.,2.4,c.g)); c=mix(c,vec3(1.05,.70,.50)*(.55+.5*smoothstep(.4,-.6,d.x)),smoothstep(.02,-.10,d.z)); gl_FragColor=vec4(min(c,vec3(12.)),1.); }` }), eb = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), em); es.add(eb); const pg = new THREE.PMREMGenerator(renderer), env = keep(pg.fromScene(es, 0, .1, 40)); pg.dispose(); em.dispose(); eb.geometry.dispose(); scene.environment = env.texture; }; relight();
    const brass = keep(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .25 })); brass.onBeforeCompile = s => { s.uniforms.uFocus = G.uFocus;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vN0; varying mat3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vN0=mat3(modelMatrix)*normal; vNm=mat3(viewMatrix);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vN0; varying mat3 vNm; uniform float uFocus; ${NOISE}`)
        .replace('#include <color_fragment>', `float r=length(vW.xy), an=atan(vW.y,vW.x), a=f2(vW.xy*4.+3.), b=f2(vW.xy*19.+vW.z*20.); float seam=smoothstep(.030,.0,abs(r-1.198))+smoothstep(.05,0.,vW.z)*.8+smoothstep(.028,0.,abs(r-1.13))*.6; float wear=smoothstep(.05,.45,length(fwidth(normalize(vN0)))/max(length(fwidth(vW))*24.,1e-4)); float grime=clamp(seam*(.5+.8*a)+smoothstep(.62,.85,a*.6+b*.4)*.35,0.,1.)*(1.-.7*wear);
          diffuseColor.rgb=mix(mix(vec3(.90,.62,.29),vec3(.78,.50,.21),smoothstep(.4,.7,a)),vec3(.13,.066,.026),grime*.85); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.78,.44),wear*.5);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.13+.14*b+.34*grime+.05*n2(vec2(r*170.,an*3.)),.1,.9);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=1.-.35*grime;')
        .replace('#include <normal_fragment_maps>', `{ vec3 R=vec3(cos(an),sin(an),0.), w=normalize(vN0); float k=smoothstep(1.192,1.199,r)*smoothstep(.050,.062,vW.z)*smoothstep(.100,.086,vW.z)*smoothstep(.5,.9,dot(w,R)); w+=vec3(-R.y,R.x,0.)*sin(an*132.)*.75*k;      // knurled edge
          w+=R*(n2(vec2(r*210.,1.))-.5)*.05*smoothstep(.6,.95,w.z)+(vec3(n2(vW.xy*26.),n2(vW.xy*26.+9.),.5)-.5)*.045; normal=normalize(vNm*w); }`)
        .replace('#include <opaque_fragment>', `outgoingLight*=mix(1.,.30,smoothstep(.95,.92,r)*smoothstep(.12,-.05,vW.z)*1.2); outgoingLight+=uFocus*vec3(1.1,.50,.10)*smoothstep(.05,.0,abs(r-1.03))*1.4; outgoingLight=min(outgoingLight,vec3(10.));\n#include <opaque_fragment>`); };
    const put = (g, x = 0, y = 0, z = 0, m = brass) => { const q = new THREE.Mesh(keep(g), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
    put(turned([[1.27, -.03], [1.27, .0, .01], [1.25, .042, .03], [1.205, .046, .012], [1.20, .044, .01], [1.20, .105, .03], [1.155, .105, .015], [1.125, .125, .02], [1.07, .135, .04], [.965, .135, .03], [.93, .10, .02], [.93, -.30, .01], [.0, -.30]]));
    /* the crystal's own shadow comes from a plain drum of the same size */
    const drum = new THREE.Mesh(keep(turned([[0, 1.31], [.52, 1.31], [.62, 1.22], [.88, .72], [.89, .62], [.84, .45], [.44, .02], [0, .0]], 48)), keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); drum.castShadow = true; scene.add(drum);
    const sun = new THREE.DirectionalLight(new THREE.Color(1, .90, .74), 4.2); sun.position.copy(SUN).multiplyScalar(12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 6, far: 18 }); sun.shadow.radius = 3.2; sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; scene.add(sun);

    /* ---- the crystal: rays are found per pixel, the mesh only says where to look ---- */
    const gem = new THREE.Mesh(keep(new THREE.CylinderGeometry(.97, .97, 1.75, 32).rotateX(Math.PI / 2).translate(0, 0, .46)), keep(new THREE.ShaderMaterial({ uniforms: G, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: GEM_FRAG, transparent: true, depthWrite: false }))); gem.renderOrder = 5; scene.add(gem);

    /* ---- post ---- */
    const full = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), glow = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))); quad.frustumCulled = false;
    const bright = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(9.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(2.4,5.,l),1.); }', uniforms: { t: { value: full.texture } }, depthTest: false })), grade = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GRADE, uniforms: { tScene: { value: full.texture }, tBloom: { value: glow.texture }, uTime: G.uTime, uRes: { value: new THREE.Vector2() }, toneMappingExposure: { value: .78 } }, depthTest: false })), blit = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(quad, flat); };
    const pace = pacer(); let vw = 1, vh = 1, px = 0, py = 0, cx = 0, cy = 0; const v = new THREE.Vector3(), LOOK = new THREE.Vector3(.26, -.06, .30), DIST = 12.5;
    const place = (a, b) => { cam.position.set(LOOK.x + Math.sin(.20 + a) * Math.cos(.36 + b) * DIST, LOOK.y + Math.sin(.36 + b) * DIST, LOOK.z + Math.cos(.20 + a) * Math.cos(.36 + b) * DIST); cam.lookAt(LOOK); };
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); const W = Math.max(1, vw * dpr | 0), H = Math.max(1, vh * dpr | 0); full.setSize(W, H); glow.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)); grade.uniforms.uRes.value.set(W, H);
      cam.aspect = vw / vh; cam.fov = 2 * Math.atan(Math.max(4.4, 4.15 / cam.aspect) / 2 / DIST) * 180 / Math.PI; cam.updateProjectionMatrix(); place(0, 0); cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 16; i++) { v.set(Math.cos(i / 16 * TAU) * 1.27, Math.sin(i / 16 * TAU) * 1.27, .2).project(cam); const x = (v.x * .5 + .5) * vw, y = (.5 - v.y * .5) * vh; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }); }

    /* ---- the mechanism: a stiff return spring, a cam that turns the crystal, a stop that does not give ---- */
    let sink = 0, sv = 0, turn = 0, tv = 0, notch = 0, wasDown = false, wakeLight = 1, jolt = 0, jv = 0; const REST = () => latched ? .12 : 0; if (latched) sink = .12;
    function step(dt) {
      G.uTime.value += dt; const t = G.uTime.value; tap -= dt; const down = (held && !btn.disabled) || tap > 0, n = 4, d = dt / n;
      if (down && !wasDown) notch++; if (!down && wasDown) { emit('release'); click(.45, 1.35); } wasDown = down;
      for (let i = 0; i < n; i++) { const goal = down ? DOWN + .08 : REST(), k = down ? 1500 : 620, c = down ? 34 : 21; sv += (k * (goal - sink) - c * sv) * d; sink += sv * d;
        if (sink > DOWN) { if (sv > .8) { click(clamp(sv / 7, .2, 1), 1); jv += (calm.matches ? 0 : .35) * clamp(sv / 6, 0, 1); } sink = DOWN; sv *= -.18; } if (sink < -.012) { sink = -.012; sv *= -.25; }
        const want = notch * NOTCH, lead = down ? smooth(0, DOWN, sink) : 1, aim = want - NOTCH * (1 - lead) ; const kt = calm.matches ? 60 : 210; tv += (kt * (aim - turn) - (calm.matches ? 16 : 15) * tv) * d; turn += tv * d; jv += (-1900 * jolt - 42 * jv) * d; jolt += jv * d; }
      G.uSink.value = -sink; G.uTurn.value = turn; G.uDown.value += ((down || latched ? 1 : 0) - G.uDown.value) * Math.min(1, dt * 14); drum.position.z = -sink;
      const b = calm.matches ? 0 : 1; G.uSunNow.value.set(SUN.x + .012 * Math.sin(t * .43) * b, SUN.y + .012 * Math.sin(t * .31 + 1) * b, SUN.z).normalize();       // air above the garden moves the light a little
      G.uFocus.value += ((btn.matches(':focus-visible') ? 1 : 0) - G.uFocus.value) * Math.min(1, dt * 12); cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3); place(cx * .10 * b, -cy * .07 * b); cam.position.z += jolt * .5;
    }
    function render() { renderer.setClearColor(0, 0); renderer.setRenderTarget(cast); renderer.clear(); renderer.render(lightS, flat); renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, cam); blit(bright, glow); blit(grade, null); }
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });

    let audio = null; function click(g, f) { if (!o.sound) return; try { audio ||= new AudioContext(); const c = audio, t = c.currentTime; for (const [hz, a, l] of [[210, .5, .05], [1900, .14, .03], [3300, .05, .22], [5150, .03, .30]]) { const s = c.createOscillator(), e = c.createGain(); s.frequency.value = hz * f; e.gain.setValueAtTime(a * g, t); e.gain.exponentialRampToValueAtTime(.0003, t + l); s.connect(e).connect(c.destination); s.start(t); s.stop(t + l); } } catch {} }

    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); const quiet = !held && tap <= 0 && Math.abs(sv) + Math.abs(tv) < .01 && Math.abs(px - cx) + Math.abs(py - cy) < .01 && G.uFocus.value % 1 < .01; if (quiet && !pace.due(now)) return;      // at rest 30 pictures a second will do
      const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, !quiet)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; held = false; } }
    function ready() { if (dead || up) return; up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { resize(); if (up && !raf) render(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); canvas.style.opacity = 0; element.style.backgroundImage = `url("${o.fallback}")`; cancelAnimationFrame(raf); raf = 0; up = false; }); on(canvas, 'webglcontextrestored', () => { relight(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); }; api.hold = b => { held = b; };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); bin.forEach(b => b.dispose()); sheet.dispose(); audio?.close(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); delete element.dataset.ready; } };
  }
}

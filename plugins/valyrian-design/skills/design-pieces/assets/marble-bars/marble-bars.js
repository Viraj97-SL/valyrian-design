/**
 * Marble bars: a small bar chart turned from marble, one block for every step of the scale, with a
 * brass ring at each step. The bars push up out of a stone plinth; point at one and it lifts and turns.
 *
 *   const chart = mount(element, { data: [{ label: 'Jan', value: 18 }], title: 'Visitors, thousand', format: v => `${v}k` });
 *   element.addEventListener('marble-bars:focus', e => e.detail);            // { index, label, value } or null
 *   element.addEventListener('marble-bars:select', e => e.detail);
 *   chart.setData([...]); chart.replay(); chart.destroy();
 *
 *   stage: any CSS colour for the wall and floor (lettering follows it). edge: 'fade' melts it into the page.
 *
 * How it works, the parts that matter:
 *  1. Honest lengths. Every bar starts at the plinth's face, which is zero, and all stand on one line
 *     square to a long lens, so equal values look equal. When a bar lifts, a thin brass pin shows below
 *     it: the marble itself never gets longer.
 *  2. Brass rings sit at the steps of the scale, so the gridlines are part of the object.
 *  3. A bar is a cylinder, and a ray against a cylinder is one square root. So soft shadows, contact
 *     shade and the reflection of each bar in its neighbours are worked out exactly, with no maps.
 *  4. One tile holds veins, cloud and grain apart; white and dark marble are two dyes of the same stone.
 */
import * as THREE from '../_shared/three.module.min.js';

import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 10, R = .305, GAP = .86, BASE = -.52, DEEP = .74;
const COMMON = /* glsl */`
#define BARS ${MAX}
uniform vec4 uBar[BARS]; uniform vec3 uL,uWall,uAccent,uFlat; uniform float uOwn; uniform vec2 uRes; uniform float uDark[BARS],uTime,uHalf,uStep; uniform sampler2D tStone;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float box(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k)-s; return smoothstep(e,-e,max(q.x,q.y)); }
// the studio: a big window-shaped softbox front left, a tall strip on the right, a dark flag beside it to draw the edge
vec3 studio(vec3 r,float e){ vec3 c=uWall*mix(.36,.95,smoothstep(-.6,.8,r.y)); c*=1.-.55*box(r,normalize(vec3(.55,.05,.83)),vec2(.34,1.6),.12+e); c+=vec3(1.,.965,.91)*box(r,uL,vec2(.50,.62),.05+e)*5.2; c+=vec3(1.,.95,.88)*box(r,normalize(vec3(.96,.16,.05)),vec2(.15,1.1),.05+e)*3.6; return c; }
// a bar: x, lift, top, radius
vec2 shade(vec3 p,int me){ float s=1.,a=1.; vec2 l=normalize(uL.xz); float cl=length(uL.xz);
  for(int i=0;i<BARS;i++){ vec4 b=uBar[i]; if(b.w<=0.||i==me) continue; vec2 c=vec2(b.x,0.)-p.xz; float along=dot(c,l), d=abs(c.x*l.y-c.y*l.x), t=max(along,0.)/cl, y=p.y+uL.y*t, w=.012+.13*t; if(along>-b.w*.5) s*=1.-smoothstep(b.w+w,b.w-w,d)*smoothstep(b.z+w,b.z-w,y)*smoothstep(b.y-w-.01,b.y+w-.01,y+.02);
    float g=max(length(c)-b.w,0.), h=clamp((b.z-p.y)/.5,0.,1.)*smoothstep(.9,.0,b.y-p.y); a*=1.-.46*h*exp(-g*4.2); }
  return vec2(s,a); }
vec3 stone(vec2 u,out float k){ vec3 m=texture2D(tStone,u).rgb, f=texture2D(tStone,u*3.7+.3).rgb; k=m.b; float pit=smoothstep(.60,.70,texture2D(tStone,u*vec2(5.,9.)).g)*smoothstep(.55,.8,f.b+.1); vec3 c=mix(vec3(.43,.365,.285),vec3(.55,.48,.39),m.g); c*=.90+.20*f.b; c*=1.-.12*f.r; return c*(1.-.35*pit); }
vec3 dye(vec3 m,float dark){ vec3 w=vec3(.86,.835,.795)*(1.-.16*(1.-m.g)); w*=1.-m.r*vec3(.60,.585,.54); w=mix(w,vec3(.66,.52,.34),.20*smoothstep(.12,.5,m.r)*(1.-m.r)); vec3 d=uAccent*(.8+.5*m.g)+pow(m.r,1.5)*vec3(.62,.56,.48); return mix(w,d,dark)*(.97+.06*m.b); }
vec3 KEY=vec3(1.,.955,.885)*2.15;
vec3 fill(vec3 n){ return mix(uWall*.34,vec3(.80,.83,.86)*.46,.5+.5*n.y)*(1.-.45*max(n.x,0.)); }
// what a polished surface sees: the neighbours, the plinth, or the studio
vec3 mirror(vec3 o,vec3 d,int me,float e){ float best=1e5; int hit=-1; vec3 hn=vec3(0.),hp=vec3(0.);
  for(int i=0;i<BARS;i++){ vec4 b=uBar[i]; if(b.w<=0.||i==me) continue; vec2 c=o.xz-vec2(b.x,0.); float A=dot(d.xz,d.xz),B=dot(c,d.xz),C=dot(c,c)-b.w*b.w,q=B*B-A*C; if(q<0.||A<1e-5) continue; float t=(-B-sqrt(q))/A; if(t<.001||t>best) continue; vec3 p=o+d*t; if(p.y<b.y||p.y>b.z) continue; best=t; hit=i; hp=p; hn=vec3((p.xz-vec2(b.x,0.))/b.w,0.).xzy; }
  if(hit>=0){ float ring=smoothstep(.030,.024,abs(mod(hp.y-uBar[hit].y+uStep*.5,uStep)-uStep*.5))*step(uStep*.5,hp.y-uBar[hit].y); vec3 c=mix(dye(vec3(.12,.5,.5),uDark[hit]),vec3(.75,.50,.24),ring); return c*(KEY*clamp((dot(hn,uL)+.1)/1.1,0.,1.)+fill(hn))*.85+studio(reflect(d,hn),.2)*.05; }
  if(d.y<0.&&o.y>0.){ float t=-o.y/d.y; vec3 p=o+d*t; if(abs(p.x)<uHalf&&abs(p.z)<${DEEP}){ float g=length(p.xz-o.xz); return vec3(.50,.43,.34)*(KEY*uL.y*.75+vec3(.4))*mix(.45,1.,smoothstep(0.,.5,g)); } }
  return studio(d,e); }
vec3 film(vec3 c){ c*=.61; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.16); vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.40*dot(v,v)*(1.-uOwn); return pow(clamp(c,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.013; }
float plate(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
`;
const VERT = 'attribute float mat; varying vec3 vP,vN,vO; varying float vM; void main(){ vM=mat; vO=position; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*p; }';
// KIND 0 room, 1 plinth, 2 bar, 3 loose brass
const FRAG = /* glsl */`varying vec3 vP,vN,vO; varying float vM; uniform int uMe; uniform float uTurn,uSeed,uMine; ${COMMON}
vec3 brass(vec3 N,vec3 V,vec2 s,float rough){ vec3 R=reflect(-V,N); vec3 F=vec3(.90,.62,.30); F+=(1.-F)*pow(1.-max(dot(N,V),0.),5.); return F*mirror(vP+N*.002,R,uMe,.10+rough)*mix(.45,1.,s.y)*.82+vec3(.90,.62,.30)*KEY*.16*max(dot(N,uL),0.)*s.x; }
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),o; float k;
#if KIND==0
  vec2 s=shade(vP,-1); vec3 q=vP+uL*(.30/uL.y); float d=plate(q.xz,vec2(uHalf,${DEEP})), n=plate(vP.xz,vec2(uHalf,${DEEP})); s.x*=mix(.16,1.,smoothstep(-.10,.20,d)); float ao=1.-.66*exp(-max(n,0.)*4.6); vec3 c=uWall*(.98+.03*h2(floor(vP.xz*150.)));
  o=c*(KEY*.74*uL.y*s.x*ao+vec3(.58)*ao); o*=mix(1.,.84,smoothstep(2.,9.,length(vP.xz-vec2(-1.,1.)))); o=mix(o,uWall*1.20*mix(1.06,.80,smoothstep(-6.,7.,vP.x)),smoothstep(3.,12.,length(vP.xz-vec2(0.,1.5))));
  if(uOwn>.5){ vec2 v=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.40,v.x)*smoothstep(.50,.38,v.y); o=uFlat*(.985+.03*h2(floor(vP.xz*150.)))*mix(vec3(1.),(KEY*.74*uL.y*s.x*ao+vec3(.58)*ao)/(KEY*.74*uL.y+vec3(.58)),inside); }    // the caller's colour, exactly, with the shadows on it, none cut off by the edge
#elif KIND==1
  vec3 a=abs(N); vec2 u=a.y>a.z&&a.y>a.x?vP.xz:a.x>a.z?vP.zy:vP.xy; vec3 c=stone(u*.31+vec2(.2,.6),k); N=normalize(N+(k-.5)*.10*vec3(1.,.4,.6)); vec2 s=shade(vP+N*.004,-1); float lam=clamp((dot(N,uL)+.06)/1.06,0.,1.); float low=smoothstep(${BASE},${BASE + .16},vP.y);
  o=c*(KEY*lam*s.x+fill(N)*s.y*mix(.45,1.,low)); vec3 R=reflect(-V,N); float F=.04+.96*pow(1.-max(dot(N,V),0.),5.); if(vN.y>.7) o+=mirror(vP+vec3(0.,.002,0.),R,-1,.25)*F*.75;                                     // honed, so only a soft sheen
#elif KIND==2
  if(vP.y<-.002) discard; vec2 s=shade(vP,uMe); float base=1.-.42*exp(-max(vP.y,0.)*7.);
  if(vM>.5){ o=brass(normalize(N+vec3(0.,.02*sin(vO.y*900.),0.)),V,s,.05)*mix(.6,1.,base); }
  else { float an=atan(vO.x,vO.z)+uTurn; vec2 u=vN.y>.6?vec2(vO.x*cos(uTurn)-vO.z*sin(uTurn),vO.x*sin(uTurn)+vO.z*cos(uTurn))*.42+uSeed:vec2(an/6.28318+uSeed,vO.y*.42+uSeed*3.); vec3 m=textureGrad(tStone,u,vN.y>.6?dFdx(vO.xz)*.42:vec2(dFdx(vO.x)*.5,dFdx(vO.y)*.42),vN.y>.6?dFdy(vO.xz)*.42:vec2(dFdy(vO.x)*.5,dFdy(vO.y)*.42)).rgb; vec3 c=dye(m,uMine);
    float lam=dot(N,uL); s.x=mix(1.,s.x,smoothstep(-.05,.40,lam)); vec3 soft=clamp((vec3(lam)+vec3(.24,.19,.15))/vec3(1.24,1.19,1.15),0.,1.); soft=mix(vec3(clamp(lam,0.,1.)),soft,1.-.8*uMine);                  // light goes a little way in and comes back warmer
    float seam=min(mod(vO.y,uStep),uStep-mod(vO.y,uStep)); float g=mix(.72,1.,smoothstep(.0,.05,seam));
    o=c*(KEY*soft*s.x+fill(N)*s.y)*base*g; vec3 R=reflect(-V,N); float F=.045+.955*pow(1.-max(dot(N,V),0.),5.); o+=mirror(vP+N*.002,R,uMe,.015)*F*mix(1.,.8,m.r)*mix(.5,1.,s.y); }
#else
  vec2 s=shade(vP,-1); o=brass(N,V,s,.06);
#endif
  gl_FragColor=vec4(film(o),1.); }`;

/** Lathe work: each part is a list of [radius, height, normal radius, normal height]. */
function turn(parts, seg = 112) { const P = [], Nn = [], M = [], I = []; for (const { p, m } of parts) { const b = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (const [r, y, nr, ny] of p) { P.push(r * s, y, r * c); Nn.push(nr * s, ny, nr * c); M.push(m); } } const n = p.length; for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = b + i * n + j, d = a + n; I.push(a, d, a + 1, a + 1, d, d + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('mat', new THREE.Float32BufferAttribute(M, 1)); g.setIndex(I); return g; }
const drum = (r, y0, y1, b, cap) => { const p = [], k = Math.min(b, (y1 - y0) / 2.2); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI / 2; p.push([r - k + Math.cos(a) * k, y0 + k + Math.sin(a) * k, Math.cos(a), Math.sin(a)]); } for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push([r - k + Math.cos(a) * k, y1 - k + Math.sin(a) * k, Math.cos(a), Math.sin(a)]); } if (cap) p.push([0, y1, 0, 1]); return p; };
function barGeometry(len, step) { const parts = []; if (len <= .0005) return turn([{ p: [[0, 0, 0, 1], [.001, 0, 0, 1]], m: 1 }], 8); const T = .044; let y = 0; for (let k = 1; ; k++) { const at = k * step; if (at > len - .05) { parts.push({ p: drum(R, y, len, .016, true), m: 0 }); break; } parts.push({ p: drum(R, y, at - T / 2, .014), m: 0 }, { p: drum(R + .010, at - T / 2, at + T / 2, .007), m: 1 }); y = at + T / 2; } parts.push({ p: [[.115, -.5, 1, 0], [.115, .004, 1, 0]], m: 1 }); return turn(parts); }

const nice = max => { const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
const CSS = `.mb{position:relative;overflow:hidden;background:#b7beb1;isolation:isolate;color:#1d221b;font-family:var(--mb-font,"Marble Sans",ui-sans-serif,sans-serif)}.mb>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mb-bars,.mb-bars li{list-style:none;margin:0;padding:0}.mb-bars button{font:inherit;position:absolute;left:0;top:0;padding:0;border:0;background:none;color:inherit;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;border-radius:6px;touch-action:manipulation}.mb-bars button:focus-visible{outline:2px solid var(--mb-ink,#1d221b);outline-offset:4px}
.mb i{position:absolute;left:0;top:0;font-style:normal;white-space:nowrap;pointer-events:none;will-change:transform}.mb-l{font-weight:600;font-size:clamp(13px,2.1vmin,18px);line-height:1;color:#2b2318}.mb-t{font-weight:500;font-size:clamp(12px,1.7vmin,14px);line-height:1;font-variant-numeric:tabular-nums;color:var(--mb-ink,#2f362c)}.mb-v{font-weight:600;font-size:clamp(20px,3.6vmin,32px);line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;opacity:0;transition:opacity .18s}
.mb-c{position:absolute;left:0;right:0;bottom:max(14px,2.6vh);margin:0;text-align:center;font-weight:500;font-size:clamp(14px,2vmin,17px);line-height:1.2;color:var(--mb-ink,#262c23);padding:0 16px}.mb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mb.flat .mb-l{color:var(--mb-ink,#2b2318)}
.mb.flat{display:grid;grid-template-rows:1fr auto}.mb.flat .mb-bars{display:flex;align-items:flex-end;justify-content:center;gap:4%;padding:60px 6% 0;height:auto;border-bottom:14px solid #a4967f}.mb.flat li{flex:0 1 74px;height:100%;display:flex;align-items:flex-end}.mb.flat .mb-bars button{position:relative;width:100%;height:calc(var(--h)*100%);min-height:2px;border-radius:3px 3px 0 0;background:linear-gradient(90deg,#d9d5cb,#fbf9f4 32%,#cdc8bc 78%,#b1ab9d),repeating-linear-gradient(#0000 0 20%,#b9853f 20% 21%)}.mb.flat li[data-a] button{background:linear-gradient(90deg,#33302e,#5a5551 32%,#24211f 78%,#171514)}.mb.flat .mb-v{position:absolute;top:auto;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);opacity:1;font-size:16px}.mb.flat .mb-l{top:auto;bottom:-34px;left:50%;transform:translateX(-50%)}.mb.flat .mb-c{position:static;padding:40px 16px 18px}`;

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
  const o = { data: [{ label: 'Jan', value: 18 }, { label: 'Feb', value: 26 }, { label: 'Mar', value: 41 }, { label: 'Apr', value: 64 }, { label: 'May', value: 52 }, { label: 'Jun', value: 37 }], title: 'Visitors a month, in thousands', format: v => String(v), step: 0, highlight: 'max', accent: '#2b2826', stage: '#b9c0b3', labels: {}, ...options };
  // a stage colour of the caller's own is met exactly on screen, and the lettering on it follows
  const own = colour(options.stage), lettering = own && ink(own, '#1d221b'); if (own) o.stage = hex(own); else o.stage = o.stage || '#b9c0b3'; let unfade = () => {};
  const T = { label: 'Item', value: 'Value', ...o.labels }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const fmt = v => typeof o.format === 'function' ? o.format(v) : String(o.format).replace('{}', v), face = new FontFace('Marble Sans', `url(${url('hostgrotesk.woff2')})`, { weight: '300 800' }); document.fonts.add(face); face.load().catch(() => {});
  const css = make('style'), list = make('ul', 'mb-bars'), over = make('div'), cap = make('p', 'mb-c', o.title), wrap = make('div', 'mb-sr'); css.textContent = CSS; over.setAttribute('aria-hidden', 'true'); cap.setAttribute('aria-hidden', 'true'); list.setAttribute('aria-label', o.title); element.classList.add('mb'); const before = [element.style.background, element.style.color]; if (own) { element.style.background = o.stage; element.style.color = lettering; element.style.setProperty('--mb-ink', lettering); } if (o.edge === 'fade') element.style.background = 'transparent'; element.append(css, list, over, cap, wrap);
  let data = [], step = 1, top = 1, items = [], active = -1, star = -1, dead = false, stage = null; const send = (n, d) => element.dispatchEvent(new CustomEvent(`marble-bars:${n}`, { bubbles: true, detail: d })), info = i => i < 0 ? null : { index: i, label: data[i].label, value: data[i].value };
  const point = i => { if (i === active) return; active = i; stage?.point(i); send('focus', info(i)); };
  function read(d) {                                                                            // everything that comes from the numbers, and the real table
    data = d.slice(0, MAX).map(x => ({ label: String(x.label), value: Math.max(0, Number(x.value) || 0) })); if (d.some(x => x.value < 0)) console.warn('marble-bars: a length cannot be negative, shown as 0'); const max = Math.max(...data.map(x => x.value), 1e-9); step = o.step || nice(max); top = Math.ceil(max / step - 1e-9) * step; star = o.highlight === 'max' ? data.findIndex(x => x.value === max) : typeof o.highlight === 'number' ? o.highlight : data.findIndex(x => x.label === o.highlight); active = -1;
    list.replaceChildren(); over.replaceChildren(); items = data.map((x, i) => { const li = make('li'), b = make('button'), l = make('i', 'mb-l', x.label), v = make('i', 'mb-v', fmt(x.value)); b.type = 'button'; b.setAttribute('aria-label', `${x.label}: ${fmt(x.value)}`); if (i === star) li.dataset.a = ''; li.style.setProperty('--h', x.value / top); li.append(b); list.append(li); over.append(l, v); on(b, 'pointerenter', e => { if (e.pointerType !== 'touch') point(i); }); on(b, 'pointerleave', e => { if (e.pointerType !== 'touch' && !b.matches(':focus-visible')) point(-1); }); on(b, 'focus', () => point(i)); on(b, 'blur', () => point(-1)); on(b, 'click', () => { point(i); stage?.spin(i); send('select', info(i)); });
      on(b, 'keydown', e => { const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: data.length - 1 }[e.key]; if (n == null) return; e.preventDefault(); items[clamp(n, 0, data.length - 1)].b.focus(); }); return { b, l, v }; });
    const t = make('table'), c = make('caption', '', o.title), h = make('tr'); [T.label, T.value].forEach(x => { const th = make('th', '', x); th.scope = 'col'; h.append(th); }); const th = make('thead'), tb = make('tbody'); th.append(h); data.forEach(x => { const r = make('tr'), a = make('th', '', x.label); a.scope = 'row'; r.append(a, make('td', '', fmt(x.value))); tb.append(r); }); t.append(c, th, tb); wrap.replaceChildren(t);
  }
  const api = { get data() { return data.map(x => ({ ...x })); }, get step() { return step; }, setData(d) { read(d); stage ? stage.swap() : flat(); }, replay: () => stage?.replay(), destroy() { dead = true; ac.abort(); stage?.destroy(); document.fonts.delete(face); [css, list, over, cap, wrap].forEach(e => e.remove()); element.classList.remove('mb', 'flat'); delete element.dataset.ready; unfade(); [element.style.background, element.style.color] = before; element.style.removeProperty('--mb-ink'); } };
  const flat = () => { element.classList.add('flat'); if (o.edge === 'fade') element.style.background = own ? o.stage : ''; items.forEach(x => { x.b.append(x.l, x.v); x.b.style.cssText = ''; x.l.style.cssText = x.v.style.cssText = ''; }); element.dataset.ready = ''; };
  read(o.data); try { stage = build(); } catch (e) { console.warn('marble-bars: no WebGL, drawing plain bars', e); flat(); } return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, list); if (o.edge === 'fade') unfade = fade(canvas, { wide: true, x: .07, y: .16 });
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(6, 1, 20, 110), vec = c => { const k = new THREE.Color(c); return { value: new THREE.Vector3(k.r, k.g, k.b) }; }; let up = false, raf = 0, fixed = null, rod = null, bars = [], tall = 2.45, ticks = [];
    const S = { uBar: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, 0)) }, uDark: { value: new Array(MAX).fill(0) }, uL: { value: new THREE.Vector3(-.74, .50, .45).normalize() }, uWall: vec(o.stage), uAccent: vec(o.accent), uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uOwn: { value: own ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(own ? unfilm(own, .61, .16) : [0, 0, 0])) }, uHalf: { value: 3 }, uStep: { value: .5 }, tStone: { value: null } };
    const mat = (kind, x = {}) => new THREE.ShaderMaterial({ defines: { KIND: kind }, uniforms: { ...S, uMe: { value: -1 }, uTurn: { value: 0 }, uSeed: { value: 0 }, uMine: { value: 0 }, ...x }, vertexShader: VERT, fragmentShader: FRAG }), mRoom = keep(mat(0)), mPlinth = keep(mat(1)), mBrass = keep(mat(3));
    const mesh = (g, m) => { if (g.attributes.position && !g.attributes.mat) g.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const x = new THREE.Mesh(g, m); x.frustumCulled = false; scene.add(x); return x; };
    mesh(keep(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2).translate(0, BASE, 12)), mRoom); mesh(keep(new THREE.PlaneGeometry(120, 60).translate(0, BASE + 30, -18)), mRoom);
    const tex = keep(new THREE.TextureLoader().load(url('marble.webp'), () => { if (dead) return; up = true; layout(); if (calm.matches) bars.forEach(b => { b.y = 0; }); step_(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }, undefined, () => { if (!dead) { stage.destroy(); stage = null; flat(); } })); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; tex.colorSpace = THREE.NoColorSpace; S.tStone.value = tex;

    const n = () => data.length, xOf = i => (i - (n() - 1) / 2) * GAP + .16; let old = null;
    const wear = b => { const len = data[b.i].value / top * tall; b.len = len; b.mesh.geometry.dispose(); b.mesh.geometry = barGeometry(len, step / top * tall); b.m.uniforms.uMine.value = S.uDark.value[b.i] = b.i === star ? 1 : 0; };
    function furnish() { // plinth, collars and the brass scale. depends on how many bars there are and how tall the stage is
      fixed?.forEach(m => { scene.remove(m); m.geometry.dispose(); }); const half = n() * GAP / 2 + .34; S.uHalf.value = half; S.uStep.value = step / top * tall; fixed = []; const r = .05, s = new THREE.Shape(), a = half - .035, b = DEEP - .035; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
      fixed.push(mesh(new THREE.ExtrudeGeometry(s, { depth: -BASE - .07, bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelSegments: 5, curveSegments: 6 }).translate(0, 0, .035).rotateX(-Math.PI / 2).translate(0, BASE, 0), mPlinth));
      data.forEach((_, i) => { fixed.push(mesh(turn([{ p: [[R + .058, 0, 1, 0], [R + .052, .010, .7, .7], [R + .040, .013, 0, 1], [R + .012, .013, 0, 1], [R + .008, .004, -.7, .7]], m: 1 }]).translate(xOf(i), 0, 0), mBrass)); });
      const x = -half + .17, H = tall + .10; fixed.push(mesh(turn([{ p: [[.075, 0, 1, 0], [.072, .02, .7, .7], [.03, .03, .2, 1], [.017, .05, 1, .2], [.017, H, 1, 0], [.012, H + .012, .7, .7], [0, H + .016, 0, 1]], m: 1 }], 32).translate(x, 0, 0), mBrass)); ticks = []; over.querySelectorAll('.mb-t').forEach(e => e.remove());
      for (let k = 0; k <= Math.round(top / step); k++) { const y = k * step / top * tall, v = +(k * step).toPrecision(12); if (k) fixed.push(mesh(turn([{ p: [[.0105, -.085, 1, 0], [.0105, .085, 1, 0]], m: 1 }], 16).rotateZ(Math.PI / 2).translate(x, y, 0), mBrass)); const e = make('i', 'mb-t', fmt(v)); over.append(e); if (own && !k) { e.style.color = '#2b2318'; e.style.textShadow = '0 0 2px #e6dccb,0 0 3px #e6dccb,0 0 5px #e6dccb'; } ticks.push({ e, p: new THREE.Vector3(x - (own && !k ? .09 : .13), y, 0) }); } }   // zero sits on the plinth's edge: dark, on its own patch of stone colour
    function people() { S.uBar.value.forEach(v => v.set(0, 0, 0, 0)); bars = data.map((x, i) => { const m = mat(2, { uMe: { value: i }, uTurn: { value: i * 1.7 }, uSeed: { value: (i * .381966 + .11) % 1 }, uMine: { value: 0 } }), b = { i, m, mesh: mesh(new THREE.BufferGeometry(), m), y: 0, vy: 0, lift: 0, vl: 0, turn: i * 1.7, vt: 0, wait: i * .10 }; wear(b); b.mesh.position.x = xOf(i); b.y = -b.len - .05; return b; }); }

    let vw = 1, vh = 1, px = 0, py = 0, cx = 0, cy = 0; const pace = pacer(20, false); const LOOK = new THREE.Vector3(), v = new THREE.Vector3(), DIST = 46, PITCH = .20;
    const place = (a, b) => { const e = PITCH + b; cam.position.set(LOOK.x + Math.sin(a) * Math.cos(e) * DIST, LOOK.y + Math.sin(e) * DIST, Math.cos(a) * Math.cos(e) * DIST); cam.lookAt(LOOK); cam.updateMatrixWorld(); };
    const at = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x * .5 + .5) * vw, (.5 - v.y * .5) * vh]; };
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); renderer.setPixelRatio(pace.ratio(vw, vh, 1.25)); renderer.setSize(vw, vh, false); renderer.getDrawingBufferSize(S.uRes.value); cam.aspect = vw / vh; const wide = (n() * GAP + .95) / (1 - Math.min(.4, 70 / vw)), foot = Math.min(.25, 52 / vh), t = clamp((wide / cam.aspect) * (1 - foot) - 3.6, 2.45, 5.6); if (Math.abs(t - tall) > .04) { tall = t; if (bars.length && !old) { bars.forEach(wear); furnish(); } }
      const need = Math.max((tall + .98 + BASE * -1 + .28) / (1 - foot), wide / cam.aspect); LOOK.set(-20 * need / vh, (tall + .62 + BASE - .22) / 2 - need * foot / 2, 0); cam.fov = 2 * Math.atan(need / 2 / DIST) * 180 / Math.PI; cam.updateProjectionMatrix(); place(0, 0); label(true); }
    const clear = () => { bars.forEach(b => { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.m.dispose(); }); bars = []; };
    function layout() { clear(); resize(); furnish(); people(); over.style.opacity = 1; label(true); }
    function label(all) { if (old || !bars.length) return; const move = (e, x, y, a, b) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${a}%,${b}%)`; };
      ticks.forEach(t => { const [x, y] = at(t.p.x, t.p.y, t.p.z); move(t.e, x, y, -100, -50); }); bars.forEach((b, i) => { const x = b.mesh.position.x, it = items[i]; let q = at(x, BASE * .52, DEEP); move(it.l, q[0], q[1], -50, -50); q = at(x, it.b.matches(':focus-visible') ? Math.max(b.len, .3) + .37 : Math.max(0, b.len + b.y + b.lift) + .07, -R); move(it.v, q[0], q[1], -50, -115); it.v.style.opacity = active === i || (active < 0 && i === star && b.y > -.05) ? 1 : 0;
        if (all) { const [l, t] = at(x - R - .05, Math.max(b.len, .3) + .30, 0), [r, u] = at(x + R + .05, BASE + .06, DEEP); it.b.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${u - t}px`; } }); }

    function step_(dt) {
      S.uTime.value += dt; const quiet = calm.matches; let live = false;
      bars.forEach(b => { if (old) { b.vy += (-9 - b.vy * 1.2) * dt; b.y += b.vy * dt; if (b.y < -b.len - .05) { b.y = -b.len - .05; b.vy = 0; } live = true; } else if (b.wait > 0) { b.wait -= dt; live = true; } else { b.vy += (46 * -b.y - 9.6 * b.vy) * dt; b.vy = Math.min(b.vy, 3.4); b.y += b.vy * dt; if (b.y > .0 && b.vy > 0) b.vy *= Math.exp(-dt * 30); }   // stone on a jack: it cannot be hurried, and it stops almost dead
        const want = active === b.i && !old ? .17 : 0; b.vl += (230 * (want - b.lift) - 15 * b.vl) * dt; b.lift += b.vl * dt; if (b.lift < 0) { b.lift = 0; b.vl *= -.22; } b.vt *= Math.exp(-dt * 1.5); b.turn += b.vt * dt; if (quiet) { b.y = 0; b.vy = b.vt = 0; b.lift = want * .5; b.vl = 0; b.wait = 0; }
        const y = b.y + b.lift; b.mesh.position.y = y; b.m.uniforms.uTurn.value = b.turn; const t = b.len + y; S.uBar.value[b.i].set(b.mesh.position.x, Math.max(0, b.lift + Math.max(b.y, 0)), Math.max(0, t), t > .002 ? R : 0); if (Math.abs(b.y) + Math.abs(b.vy) + Math.abs(b.vl) + Math.abs(b.vt) + Math.abs(want - b.lift) > .004) live = true; });
      if (old && bars.every(b => b.y <= -b.len - .049)) { old = null; layout(); }
      const m = quiet ? 0 : 1; cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3); place((cx * .05 + Math.sin(S.uTime.value * .33) * .004) * m, cy * .02 * m); label(false); return live;
    }
    const render = () => renderer.render(scene, cam), still = () => { if (up && !raf && !dead && !manual) { step_(1 / 60); render(); } };
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });
    let last = 0, seen = true, manual = false, live = true;
    function frame(now) { raf = requestAnimationFrame(frame); if (!live && Math.abs(px - cx) + Math.abs(py - cy) < .01 && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, live)) resize(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live = step_(d); left -= d; } render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); still(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 120)); k--;) step_(1 / 120); render(); }; api.resume = () => { manual = false; wake(); };
    return { point(i) { live = true; if (i >= 0 && bars[i] && !calm.matches) bars[i].vt = 1.5; still(); }, spin(i) { if (bars[i] && !calm.matches) bars[i].vt = 4; live = true; }, replay() { live = true; bars.forEach(b => { b.y = -b.len - .05; b.vy = 0; b.wait = b.i * .10; }); }, swap() { if (!up) return; live = true; if (calm.matches || !bars.length) { layout(); bars.forEach(b => { b.y = 0; }); still(); } else { old = true; over.style.opacity = 0; } },
      destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); fixed?.forEach(m => m.geometry.dispose()); bars.forEach(b => { b.mesh.geometry.dispose(); b.m.dispose(); }); bin.forEach(b => b.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
  }
}

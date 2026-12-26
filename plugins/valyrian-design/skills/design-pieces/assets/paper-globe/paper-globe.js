/**
 * Paper globe: continents cut from stacked paper on a plaster foot. Drag it round, or choose a place:
 * the globe turns there and a red thread runs across from the last one.
 *
 *   const globe = mount(element, { places: [{ name: 'Lisbon', lat: 38.7, lon: -9.1 }], value: 'Lisbon' });
 *   element.addEventListener('paper-globe:change', e => e.detail.place);     // at once, when a place is chosen
 *   element.addEventListener('paper-globe:arrive', e => e.detail.place);     // when it faces you
 *   globe.go('Lisbon'); globe.destroy();
 *
 * How it works, the parts that matter:
 *  1. No land geometry. land.webp stores the distance to the coast for every point on Earth, in degrees.
 *     Each sheet of paper is a shell cut where that distance passes a threshold, so one picture gives the
 *     coast, the shallows and the inland steps, with edges that stay sharp at any size.
 *  2. The shader walks the ray inwards sheet by sheet. Missing a sheet's top but entering its side is how
 *     you see the cut edge, white like the core of real card.
 *  3. Shadow is one more look at the same picture, shifted towards the light by the height of the sheet above.
 *  4. A heavy ball: drag gives it speed, friction takes seconds to stop it.
 *
 *   stage: any CSS colour for the backdrop (the words on it follow). edge: 'fade' melts the picture into the page.
 */
import * as THREE from '../_shared/three.module.min.js';

import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;
const CUT = [99, 1.7, 0, -2.5, -5.4, -9.2], RISE = [1, 1.013, 1.029, 1.044, 1.059, 1.074], PIN = .080, ROLL = -.16, SEG = 10, FLOOR = -1.56;
const dir = (lat, lon) => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

const COMMON = /* glsl */`
uniform vec2 uRes; uniform vec3 uL,uWall,uFlat; uniform float uOwn; uniform float uTime;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// the studio: one large softbox up left, a tall strip behind on the right, coloured paper everywhere else
float box(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k)-s; return smoothstep(e,-e,max(q.x,q.y)); }
vec3 studio(vec3 r){ vec3 c=uWall*mix(.40,1.05,smoothstep(-.7,.9,r.y)); c+=vec3(1.,.96,.90)*box(r,uL,vec2(.62,.46),.05)*6.5; c+=vec3(1.,.93,.85)*box(r,normalize(vec3(.92,.28,-.42)),vec2(.13,.9),.05)*4.; return c; }
// light the globe takes away from a point in the room: x from the softbox, y from everywhere
vec2 under(vec3 p){ float t=max(dot(-p,uL),0.); float d=length(p+uL*t), w=.05+.30*t; vec3 n=-p; float r=length(p); return vec2(mix(1.,smoothstep(1.05-w,1.05+w*1.15,d),step(.001,t)), 1.-.80*pow(1.05/max(r,1.05),3.)*clamp(.5+.5*(-p.y/r),0.,1.)); }
vec3 film(vec3 c){ c*=.70; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.18); vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.42*dot(v,v)*(1.-uOwn); return pow(clamp(c,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014; }
`;
const GLOBE = /* glsl */`
varying vec3 vP; uniform sampler2D tLand,tFib; uniform mat3 uRot; uniform mat4 projectionMatrix; uniform float uPx; uniform vec3 uSea,uShoal,uLand,uHill,uPeak,uTop; uniform vec4 uPins[12]; uniform vec4 uCord[${SEG * 2 + 2}]; ${COMMON}
const float PI=3.14159265;
vec3 local(vec3 n){ return n*uRot; }
float land(vec3 n){ vec3 d=local(n); return textureLod(tLand,vec2(atan(d.x,d.z)/(2.*PI)+.5,.5+asin(clamp(d.y,-1.,1.))/PI),0.).r*20.-16.; }
vec4 fib(vec3 n){ vec3 d=local(n),a=abs(d); vec2 u=a.x>a.y&&a.x>a.z?d.yz:a.y>a.z?d.zx+.37:d.xy+.71; return texture2D(tFib,u*1.9); }
float cut(int k){ return ${CUT.slice(1).map((c, i) => (i < 4 ? `k==${i + 1}?` : '') + c.toFixed(2)).join(':')}; }
float rise(int k){ return ${RISE.map((c, i) => (i < 5 ? `k==${i}?` : '') + c.toFixed(3)).join(':')}; }
vec3 dye(int k){ return k==0?uSea:k==1?uShoal:k==2?uLand:k==3?uHill:k==4?uPeak:uTop; }
float hit(vec3 o,vec3 d,float r,out float far){ float b=dot(o,d),c=b*b-dot(o,o)+r*r; if(c<0.){ far=-1.; return -1.; } c=sqrt(c); far=-b+c; return -b-c; }
vec3 slope(vec3 n,float s){ vec3 a=normalize(cross(n,vec3(.31,.95,.07))),b=cross(n,a); const float e=.0095; return normalize(a*(land(normalize(n+a*e))-s)+b*(land(normalize(n+b*e))-s)+1e-6); }   // points out to sea
vec3 shade(vec3 p,vec3 n,vec3 V,int k,float s,bool wall){
  vec4 f=fib(n); vec3 N=n, c=dye(k); float edge=k>0?cut(k)-s:9.; 
  if(wall){ N=normalize(slope(n,s)+n*.12); c=mix(c,vec3(.80,.77,.72),.45)*.92; }
  else { vec3 a=normalize(cross(n,vec3(0.,1.,.01))),b=cross(n,a); N=normalize(n+(a*(f.r-.5)+b*(f.g-.5))*.62); if(edge<.9) N=normalize(N+slope(n,s)*.26*(1.-smoothstep(0.,.9,edge)));      // the blade turns the edge down a little
    c*=.86+.26*f.b; c=mix(c,vec3(.93,.90,.85),.30*smoothstep(.72,.90,f.a)); if(k>0) c=mix(c,vec3(.92,.90,.86),.45*smoothstep(.09,.0,edge)); 
    if(k==0){ vec3 d=local(n); float lo=atan(d.x,d.z)*180./PI, la=asin(d.y)*180./PI, cl=sqrt(max(1.-d.y*d.y,.0)); float g=abs(mod(lo+15.,30.)-15.)*cl, h=abs(mod(la+15.,30.)-15.); float w=.16; float m=max(smoothstep(w+.10,w-.06,g)*step(.17,cl),smoothstep(w+.10,w-.06,h)); c*=1.-.16*m; } }
  float lam=clamp((dot(N,uL)+.18)/1.18,0.,1.), sh=1., ao=1., nl=max(dot(n,uL),.16);
  for(int j=1;j<=5;j++){ if(j<=k) continue; float h=rise(j)-length(p); vec3 q=normalize(p+uL*min(h/nl,.16)); float w=.22+h*24.; sh*=1.-.92*smoothstep(w,-w,land(q)-cut(j)); if(j==k+1||j==k+2) ao*=1.-.34*exp(-max(s-cut(j),0.)/(h*70.)); }
  for(int i=0;i<12;i++){ if(uPins[i].w<=0.) break; vec3 e=uPins[i].xyz-p; float t=dot(e,uL); if(t>0.){ float d=length(e-uL*t); sh*=1.-.75*smoothstep(uPins[i].w+.012+t*.12,uPins[i].w-.012-t*.05,d); } }
  float th=1.; if(dot(n,uL)>.05) for(int i=0;i<${SEG * 2 + 1};i++){ if(uCord[i].w<=0.||uCord[i+1].w<=0.) continue; vec3 a=uCord[i].xyz-p,b=uCord[i+1].xyz-p; float ha=dot(a,n),hb=dot(b,n); if(ha<0.&&hb<0.) continue; a-=uL*ha/nl; b-=uL*hb/nl; vec3 e=b-a; float t=clamp(-dot(a,e)/max(dot(e,e),1e-6),0.,1.); float d=length(a+e*t),w=.010+max(mix(ha,hb,t),0.)*.10; th=min(th,1.-.78*(.012/w)*smoothstep(w*1.6,0.,d)); } sh*=th;
  vec3 key=vec3(1.,.955,.885)*2.55, fill=mix(uWall*.42,vec3(.80,.84,.90)*.62,.5+.5*n.y);
  vec3 o=c*(key*lam*sh+fill*ao*(wall?.8:1.)); o+=c*uWall*.20*max(-n.y,0.); 
  float r=pow(1.-max(dot(n,V),0.),4.); o+=vec3(1.,.93,.85)*c*r*.55*max(dot(N,normalize(vec3(.92,.28,-.42)))+.25,0.);                          // the strip catches the paper's nap at the rim
  return o; }
void main(){ vec3 d=normalize(vP-cameraPosition),o=cameraPosition,V=-d; vec4 acc=vec4(0.); float zt=-1.,far; float aa=uPx*57.3*.75;
  for(int k=5;k>=1;k--){ float R=rise(k), ta=hit(o,d,R,far); if(ta<0.) continue; float f2,tb=hit(o,d,rise(k-1),f2); if(tb<0.) tb=far;
    vec3 pa=o+d*ta,na=pa/R; float s=land(na)-cut(k), g=aa/max(dot(na,V),.12), cov=smoothstep(g,-g,s); if(cov>.004){ acc+=vec4(shade(pa,na,V,k,s+cut(k),false),1.)*cov*(1.-acc.a); if(zt<0.&&acc.a>.4) zt=ta; } if(acc.a>.985) break;
    vec3 nb=normalize(o+d*tb); if(s<length(nb-na)*60.){ float t0=ta; float gap=max(s,.02); for(int i=0;i<18;i++){ t0+=max(gap/57.3,uPx*.6); if(t0>tb) break; vec3 p=o+d*t0; float l=length(p); p/=l; gap=land(p)-cut(k); if(gap<=0.){ if(l<R+.001){ acc+=vec4(shade(p*l,p,V,k,gap+cut(k),true),1.)*(1.-acc.a); if(zt<0.) zt=t0; } break; } }   // the map is a distance, so it says how far it is safe to step
    }
    if(acc.a>.985) break; }
  if(acc.a<.985){ float b=dot(o,d); vec3 cl=o-d*b; float rim=smoothstep(1.+uPx*3.6,1.-uPx*1.2,length(cl)); if(rim>0.){ float ta=hit(o,d,1.,far); if(ta<0.) ta=-b; vec3 p=o+d*ta,n=normalize(p); acc+=vec4(shade(p,n,V,0,land(n),false),1.)*rim*(1.-acc.a); if(zt<0.&&rim>.5) zt=ta; } }
  if(acc.a<.01) discard; vec4 q=projectionMatrix*viewMatrix*vec4(o+d*(zt<0.?dot(-o,d):zt),1.); gl_FragDepth=zt<0.?1.:q.z/q.w*.5+.5; gl_FragColor=vec4(film(acc.rgb/acc.a),acc.a); }`;
const VERT = 'varying vec3 vP,vN,vC; varying vec2 vUv; void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);\n#ifdef USE_INSTANCING\n p=instanceMatrix*p; n=mat3(instanceMatrix)*n;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vC=instanceColor;\n#endif\n p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*n; vUv=uv; gl_Position=projectionMatrix*viewMatrix*p; }';
const ROOM = /* glsl */`varying vec3 vP,vN,vC; varying vec2 vUv; ${COMMON}
// everything that is not the globe. KIND 0 floor and wall, 1 plaster foot, 2 brass, 3 lacquered pin heads, 4 thread
uniform vec4 uReveal; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP),o; vec3 key=vec3(1.,.955,.885)*2.55; vec2 u=under(vP);
#if KIND==0
  float r=length(vP.xz-vec2(-.4,.6)); vec3 c=uWall*(.97+.03*h2(floor(vP.xz*170.))); float foot=length(vP.xz)-.60; vec3 e=vP-vec3(0.,${(FLOOR + .22).toFixed(2)},0.); float t=max(dot(-e,uL),0.); float ds=length(e+uL*t); float fs=mix(.32,1.,smoothstep(.36,.36+.16+.5*t,ds+.1*step(t,.0)*9.)); float ao=1.-.62*exp(-max(foot,0.)*5.5);
  vec3 lit=c*(key*.70*uL.y*u.x*fs*ao+vec3(.62,.62,.64)*u.y*ao); lit*=mix(1.,.80,smoothstep(1.,7.,r)); o=mix(lit,uWall*1.36*mix(1.,.86,smoothstep(-6.,7.,vP.x)),smoothstep(2.5,11.,length(vP.xz-vec2(0.,1.))));
  if(uOwn>.5){ vec3 amb=vec3(.62,.62,.64); vec2 w=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.38,w.x)*smoothstep(.50,.38,w.y); o=uFlat*(.985+.03*h2(floor(vP.xz*170.)))*mix(vec3(1.),(key*.70*uL.y*u.x*fs*ao+amb*u.y*ao)/(key*.70*uL.y+amb),inside); }   // the caller's colour, exactly, with the shadows on it
#elif KIND==1
  float g=h2(floor(vec2(atan(vP.x,vP.z)*190.,vP.y*260.))); vec3 c=vec3(.84,.80,.745)*(.97+.04*g); float lam=clamp((dot(N,uL)+.15)/1.15,0.,1.); float low=smoothstep(${FLOOR.toFixed(2)},${(FLOOR + .30).toFixed(2)},vP.y); o=c*(key*lam*u.x+mix(uWall*.62,vec3(.78,.80,.84)*.6,.5+.5*N.y)*u.y*mix(.55,1.,low));
#elif KIND==2
  vec3 R=reflect(-V,N); float b=dot(vP,R),k=b*b-dot(vP,vP)+1.03; vec3 e=studio(normalize(R+N*.05)); if(k>0.&&-b-sqrt(k)>0.) e=mix(uWall*.35,e,.12); vec3 F=vec3(.92,.64,.31); F+=(1.-F)*pow(1.-max(dot(N,V),0.),5.); o=F*e*mix(.55,1.,u.y)*.9; o+=vec3(.92,.64,.31)*key*.10*max(dot(N,uL),0.)*u.x;
#elif KIND==3
  vec3 R=reflect(-V,N); float F=.045+.955*pow(1.-max(dot(N,V),0.),5.); float lam=clamp((dot(N,uL)+.2)/1.2,0.,1.); o=vC*(key*lam+uWall*.5*(.6+.4*N.y))+studio(R)*F*1.25;
#else
  if(vUv.x>uReveal.x||vUv.x<uReveal.y) discard; float tw=fract(vUv.x*uReveal.z+vUv.y*1.); N=normalize(N+.55*sin(tw*6.283)*normalize(cross(N,V))); float lam=clamp((dot(N,uL)+.3)/1.3,0.,1.); vec3 c=vec3(.66,.045,.035)*(.70+.45*smoothstep(0.,.5,abs(tw-.5)*2.)); float sun=smoothstep(-.25,.15,dot(normalize(vP),uL)); o=c*(key*lam*mix(.25,1.,sun)+vec3(.75)*.7); o+=vec3(.9,.5,.4)*.10*pow(1.-max(dot(N,V),0.),2.);
#endif
  gl_FragColor=vec4(film(o),1.); }`;

const CSS = `.pg{position:relative;overflow:hidden;background:#dcae93;isolation:isolate;font-family:var(--pg-font,"Globe Sans",ui-sans-serif,sans-serif);color:#3b1d12}.pg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.pg-ball{position:absolute;border-radius:50%;cursor:grab;touch-action:pan-y;outline:0;-webkit-tap-highlight-color:transparent}.pg-ball:active{cursor:grabbing}.pg-ball:focus-visible{outline:2px solid var(--pg-ink,#3b1d12);outline-offset:10px}
.pg-tag{position:absolute;left:0;top:0;font-weight:600;font-size:15px;line-height:1;padding:7px 10px 8px;background:#fffaf2;color:#3b1d12;border-radius:2px;box-shadow:0 1px 1px #3b1d1233,0 6px 14px -4px #3b1d1266;pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .35s;will-change:transform}
.pg-places{position:absolute;left:0;right:0;bottom:max(14px,2.4vh);display:flex;flex-wrap:wrap;justify-content:center;gap:0 clamp(2px,1.2vw,14px);padding:0 12px;margin:0;list-style:none}
.pg-places button{font:500 15px/1 var(--pg-font,"Globe Sans",ui-sans-serif,sans-serif);color:var(--pg-ink,#3b1d12);background:none;border:0;min-height:44px;padding:0 12px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.pg-places span{display:block;padding:7px 1px;background:linear-gradient(var(--pg-ink,#a81b12),var(--pg-ink,#a81b12)) 0 100%/0 2px no-repeat;transition:background-size .5s cubic-bezier(.3,.9,.3,1)}.pg-places button:hover span{background-size:28% 2px}.pg-places [aria-pressed=true] span{background-size:100% 2px}.pg-places button:focus-visible{outline:2px solid var(--pg-ink,#3b1d12);outline-offset:-3px;border-radius:6px}
.pg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.pg.flat{background:#dcae93 var(--pg-still) center/cover}@media (prefers-reduced-motion:reduce){.pg *{transition:none!important}}`;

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
  const o = { places: [{ name: 'Lisbon', lat: 38.72, lon: -9.14 }, { name: 'Nairobi', lat: -1.29, lon: 36.82 }, { name: 'Kyoto', lat: 35.01, lon: 135.77 }, { name: 'Hobart', lat: -42.88, lon: 147.33 }, { name: 'Lima', lat: -12.05, lon: -77.04 }], value: null, spin: true, label: 'Globe', hint: 'Arrow keys turn it', colors: {}, ...options };
  const places = o.places.slice(0, 12), calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const face = new FontFace('Globe Sans', `url(${url('figtree.woff2')})`, { weight: '300 900' }); document.fonts.add(face); face.load().catch(() => {});
  const css = make('style'), ball = make('div', 'pg-ball'), tag = make('div', 'pg-tag'), list = make('ul', 'pg-places'), live = make('div', 'pg-sr'); css.textContent = CSS; ball.tabIndex = 0; ball.setAttribute('role', 'group'); ball.setAttribute('aria-label', `${o.label}. ${o.hint}`); tag.setAttribute('aria-hidden', 'true'); live.setAttribute('role', 'status');
  const buttons = places.map((p, i) => { const li = make('li'), b = make('button'); b.type = 'button'; b.append(make('span', '', p.name)); b.setAttribute('aria-pressed', 'false'); on(b, 'click', () => go(i)); li.append(b); list.append(li); return b; });
  // a stage colour of the caller's own is met exactly on screen, and the words on it follow
  const own = colour(options.stage), before = [element.style.background, element.style.color]; let unfade = () => {};
  if (own) { o.colors = { ...o.colors, stage: hex(own) }; const words = ink(own, '#3b1d12'); element.style.background = hex(own); element.style.color = words; element.style.setProperty('--pg-ink', words); }
  if (o.edge === 'fade') element.style.background = 'transparent';
  element.classList.add('pg'); element.style.setProperty('--pg-still', `url(${url('rest.webp')})`); element.append(css, ball, tag, list, live);
  let at = -1, dead = false, stage = null; const send = (n, i) => element.dispatchEvent(new CustomEvent(`paper-globe:${n}`, { bubbles: true, detail: { index: i, place: places[i] } }));
  const mark = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === at)));
  function go(i) { if (!places[i]) return; const from = at; at = i; mark(); stage?.turn(i, from); live.textContent = places[i].name; send('change', i); if (!stage) send('arrive', i); }
  const find = v => typeof v === 'number' ? v : places.findIndex(p => p.name === v);
  const api = { get value() { return places[at]?.name ?? null; }, go: v => go(find(v)), destroy() { dead = true; ac.abort(); stage?.destroy(); document.fonts.delete(face); [css, ball, tag, list, live].forEach(e => e.remove()); element.classList.remove('pg', 'flat'); element.style.removeProperty('--pg-still'); delete element.dataset.ready; unfade(); [element.style.background, element.style.color] = before; element.style.removeProperty('--pg-ink'); } };
  const first = o.value == null ? 0 : Math.max(0, find(o.value));
  try { stage = build(); } catch (e) { console.warn('paper-globe: no WebGL, showing a picture', e); fallback(); } return api;
  function fallback() { stage?.destroy(); stage = null; [element.style.background, element.style.color] = before; element.style.removeProperty('--pg-ink');    // the photograph keeps its own colours
    element.classList.add('flat'); ball.remove(); tag.remove(); at = first; mark(); element.dataset.ready = ''; }

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, ball); if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .08 } : { solid: .66 });
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 2, 60), group = new THREE.Group(); let up = false, raf = 0; scene.add(group);
    const col = (n, d) => { const c = new THREE.Color(o.colors[n] || d); return { value: new THREE.Vector3(c.r, c.g, c.b) }; };
    const S = { uRes: { value: new THREE.Vector2(1, 1) }, uL: { value: new THREE.Vector3(-.56, .60, .57).normalize() }, uWall: col('stage', '#e2b197'), uTime: { value: 0 }, uOwn: { value: own ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(own ? unfilm(own, .70, .18) : [0, 0, 0])) } };
    const pins = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)), cord = Array.from({ length: SEG * 2 + 2 }, () => new THREE.Vector4(0, 0, 0, 0));
    const G = { ...S, tLand: { value: null }, tFib: { value: keep(fibre()) }, uRot: { value: new THREE.Matrix3() }, uPx: { value: .001 }, uPins: { value: pins }, uCord: { value: cord }, uSea: col('sea', '#647f86'), uShoal: col('shoal', '#93aaa8'), uLand: col('land', '#ebdcbf'), uHill: col('hill', '#dcc19a'), uPeak: col('peak', '#c79a70'), uTop: col('top', '#a56c50') };
    const room = (kind, extra = {}) => keep(new THREE.ShaderMaterial({ defines: { KIND: kind }, uniforms: { ...S, uReveal: { value: new THREE.Vector4(1, 0, 60, 0) }, ...extra }, vertexShader: VERT, fragmentShader: ROOM }));
    const add = (g, m, parent = scene, order = 0) => { const x = new THREE.Mesh(keep(g), m); x.renderOrder = order; x.frustumCulled = false; parent.add(x); return x; };
    const wall = room(0); add(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2).translate(0, FLOOR, 14), wall); add(new THREE.PlaneGeometry(90, 40).translate(0, FLOOR + 20, -14), wall);
    const prof = [[0, 0], [.575, 0], [.60, .012], [.606, .035], [.597, .060], [.56, .078], [.47, .10], [.37, .15], [.315, .23], [.31, .32], [.345, .41], [.42, .485], [.49, .525], [.505, .545], [.495, .56], [.44, .555], [0, .5]], curve = new THREE.CatmullRomCurve3(prof.map(([a, b]) => new THREE.Vector3(a, b + FLOOR, 0)), false, 'centripetal'); add(new THREE.LatheGeometry(curve.getPoints(90).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 96), room(1), scene, 1);
    add(new THREE.TorusGeometry(.485, .026, 24, 128).rotateX(Math.PI / 2).translate(0, FLOOR + .565, 0), room(2), scene, 1);
    const globe = add(new THREE.SphereGeometry(1.085, 64, 40), keep(new THREE.ShaderMaterial({ uniforms: G, transparent: true, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: GLOBE })), scene, 2);

    /* pins and their heights, once the map can be read */
    const heads = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(.024, 28, 20)), room(3), Math.max(1, places.length)), stems = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(.0045, .0035, PIN + .03, 8).translate(0, -(PIN + .03) / 2, 0)), room(2), Math.max(1, places.length)); [heads, stems].forEach(m => { m.renderOrder = 3; m.frustumCulled = false; m.count = places.length; group.add(m); bin.push(m); });
    const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), spots = places.map(p => ({ n: dir(p.lat, p.lon), r: 1.034, s: 0, v: 0 }));
    const setPins = () => { spots.forEach((s, i) => { q4.setFromUnitVectors(UP, s.n); s.top = s.n.clone().multiplyScalar(s.r + PIN); m4.compose(s.top, q4, v.setScalar(1 + .42 * s.s)); heads.setMatrixAt(i, m4); m4.compose(s.top, q4, v.set(1, 1, 1)); stems.setMatrixAt(i, m4); heads.setColorAt(i, places[i].c ||= new THREE.Color().setRGB(...(places[i].color ? new THREE.Color(places[i].color).toArray() : [.62, .035, .025]))); }); heads.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true; };
    const map = keep(new THREE.TextureLoader().load(url('land.webp'), t => { if (dead) return; const c = make('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 1; places.forEach((p, i) => { g.drawImage(t.image, ((p.lon + 540) % 360) / 360 * t.image.width, (90 - p.lat) / 180 * t.image.height, 1, 1, 0, 0, 1, 1); const s = g.getImageData(0, 0, 1, 1).data[0] / 255 * 20 - 16; let k = 0; for (let j = 1; j < 6; j++) if (s < CUT[j]) k = j; spots[i].r = RISE[k]; }); setPins(); up = true; at = first; mark(); [yaw, pitch] = aim(first); if (o.spin && !calm.matches) yaw += .55; goal = aim(first); spots[first] && (spots[first].s = 1); resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }, undefined, () => { if (!dead) fallback(); }));
    map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; map.wrapS = THREE.RepeatWrapping; G.tLand.value = map;

    /* two threads: the new one runs out while the old one reels in */
    const threads = [0, 1].map(() => { const m = room(4), x = new THREE.Mesh(new THREE.BufferGeometry(), m); x.visible = false; x.renderOrder = 3; x.frustumCulled = false; group.add(x); return { x, m, head: 0, tail: 0, pts: null, on: false }; }); let turnNo = 0;
    const lay = (a, b) => { const A = spots[a], B = spots[b], ang = A.n.angleTo(B.n), mid = (.05 + .30 * Math.pow(ang / Math.PI, 1.1)), sin = Math.sin(ang), at = t => { if (sin < 1e-3) v.copy(A.n); else v.copy(A.n).multiplyScalar(Math.sin((1 - t) * ang) / sin).addScaledVector(B.n, Math.sin(t * ang) / sin); return v.clone().normalize().multiplyScalar(A.r + (B.r - A.r) * t + PIN - .026 + mid * Math.pow(Math.sin(t * Math.PI), .85)); }; const pts = Array.from({ length: 33 }, (_, i) => at(i / 32)); threads[1 - turnNo % 2].out = true; const T = threads[turnNo++ % 2]; T.x.geometry.dispose(); T.x.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .0082, 8); T.m.uniforms.uReveal.value.z = Math.max(8, ang * 34); T.pts = Array.from({ length: SEG + 1 }, (_, i) => at(i / SEG)); Object.assign(T, { head: 0, tail: 0, out: false, on: true, len: .55 + ang * .42 }); T.x.visible = true; };

    const pace = pacer(20, false); let yaw = 0, pitch = .3, vy = 0, vp = 0, goal = null, grab = null, px = 0, py = 0, cx = 0, cy = 0, vw = 1, vh = 1, travel = 0, idle = 0; const E = new THREE.Euler(0, 0, 0, 'XYZ'), roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ROLL), LOOK = new THREE.Vector3(0, -.24, 0), DIST = 10;
    const aim = i => { const p = places[i]; return p ? [-p.lon * RAD - .10, clamp(p.lat * RAD - .20, -1.1, 1.1)] : [0, .3]; }, near = (a, b) => a + Math.round((b - a) / (2 * Math.PI)) * 2 * Math.PI;
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); renderer.setPixelRatio(pace.ratio(vw, vh, 1.5)); renderer.setSize(vw, vh, false); renderer.getDrawingBufferSize(S.uRes.value); cam.aspect = vw / vh; const free = Math.max(.6, 1 - 66 / vh), tall = Math.max(3.12 / free, 2.55 / cam.aspect); LOOK.y = -.20 - tall * (1 - free) / 2; cam.fov = 2 * Math.atan(tall / 2 / DIST) / RAD; cam.updateProjectionMatrix(); G.uPx.value = tall / S.uRes.value.y; place(0, 0); v.set(0, 0, 0).project(cam); const r = 1.075 / tall * vh * 1.005; Object.assign(ball.style, { left: `${(v.x * .5 + .5) * vw - r}px`, top: `${(.5 - v.y * .5) * vh - r}px`, width: `${2 * r}px`, height: `${2 * r}px` }); }
    const place = (a, b) => { const e = .13 + b; cam.position.set(Math.sin(a) * Math.cos(e) * DIST, LOOK.y + Math.sin(e) * DIST, Math.cos(a) * Math.cos(e) * DIST); cam.lookAt(LOOK); cam.updateMatrixWorld(); };
    function step(dt) {
      S.uTime.value += dt; if (grab?.live) { vy = grab.vy; vp = grab.vp; }
      else if (goal) { const gy = near(goal[0], yaw), k = 9.5, c = 4.7; vy += clamp(k * (gy - yaw) - c * vy, -26, 26) * dt; vp += clamp(k * (goal[1] - pitch) - c * vp, -26, 26) * dt; if (calm.matches) { yaw = gy; pitch = goal[1]; vy = vp = 0; } if (travel && Math.abs(gy - yaw) + Math.abs(goal[1] - pitch) < .02 && Math.abs(vy) < .06) { travel = 0; send('arrive', at); } }
      else { const d = Math.exp(-dt * .85); vy *= d; vp *= d; vp += (clamp(pitch, -.95, .95) - pitch) * 12 * dt; idle += dt; if (o.spin && !calm.matches && idle > 4) vy += (.05 - vy) * Math.min(1, dt * .5); }
      if (!grab?.live) { yaw += vy * dt; pitch += vp * dt; } pitch = clamp(pitch, -1.35, 1.35);
      const sway = goal && !calm.matches ? Math.sin(S.uTime.value * .5) * .012 : 0; group.quaternion.setFromEuler(E.set(pitch, yaw + sway, 0)).premultiply(roll); group.updateMatrixWorld(); G.uRot.value.setFromMatrix4(group.matrixWorld);
      let dirty = false; spots.forEach((s, i) => { const g = i === at ? 1 : 0; s.v += (260 * (g - s.s) - 15 * s.v) * dt; s.s += s.v * dt; if (Math.abs(s.v) > .001) dirty = true; if (calm.matches) { s.s = g; s.v = 0; dirty = true; } pins[i].copy(v.copy(s.top).applyMatrix4(group.matrixWorld)); pins[i].w = .024 * (1 + .42 * s.s); }); if (dirty) setPins();
      threads.forEach((T, j) => { if (T.on) { T.head = Math.min(1, T.head + dt / T.len); if (T.out) T.tail = Math.min(1, T.tail + dt / (T.len * .6)); if (calm.matches) { T.head = 1; if (T.out) T.tail = 1; } if (T.tail >= 1) { T.on = false; T.x.visible = false; } } const h = smooth(0, 1, T.head), l = smooth(0, 1, T.tail); T.m.uniforms.uReveal.value.x = h * 1.001; T.m.uniforms.uReveal.value.y = l; for (let i = 0; i <= SEG; i++) { const c = cord[j * (SEG + 1) + i]; c.w = 0; if (T.on) { const t = clamp(i / SEG, l, h) * SEG, a = Math.min(SEG - 1, Math.floor(t)); v.copy(T.pts[a]).lerp(T.pts[a + 1], t - a).applyMatrix4(group.matrixWorld); c.set(v.x, v.y, v.z, h - l > .01 ? 1 : 0); } } });
      const m = calm.matches ? 0 : 1; cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3); place(cx * .05 * m, cy * .025 * m);
      const s = spots[at]; if (s) { v.copy(s.top).applyMatrix4(group.matrixWorld); const front = w.copy(cam.position).sub(v).normalize().dot(v) / v.length(); v.project(cam); if (tag.textContent !== places[at].name) tag.textContent = places[at].name; tag.style.transform = `translate(${((v.x * .5 + .5) * vw + 13).toFixed(1)}px,${((.5 - v.y * .5) * vh - 40).toFixed(1)}px)`; tag.style.opacity = smooth(.15, .4, front) * (Math.abs(vy) < 1.2 ? 1 : 0); }
    }
    const render = () => renderer.render(scene, cam);

    on(ball, 'pointerdown', e => { if (e.button) return; grab = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, live: false, vy: 0, vp: 0 }; try { ball.setPointerCapture(e.pointerId); } catch {} if (Math.abs(vy) > .2) { goal = null; vy *= .2; vp *= .2; } });
    on(ball, 'pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const now = e.timeStamp, dx = e.clientX - grab.x, dy = e.clientY - grab.y, dt = Math.max(.006, (now - grab.t) / 1000), k = 1 / (ball.clientWidth / 2) * .95; if (!grab.live) { if (Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 4) return; grab.live = true; goal = null; travel = 0; } yaw += dx * k; pitch = clamp(pitch + dy * k * (Math.abs(pitch) > 1 ? .4 : 1), -1.35, 1.35); grab.vy += (clamp(dx * k / dt, -9, 9) - grab.vy) * .45; grab.vp += (clamp(dy * k / dt, -6, 6) - grab.vp) * .45; grab.x = e.clientX; grab.y = e.clientY; grab.t = now; idle = 0; if (!raf && up) { step(1 / 120); render(); } });
    const drop = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; idle = 0; if (g.live) { const k = calm.matches ? 0 : Math.exp(-Math.max(0, e.timeStamp - g.t - 30) * .012); vy = g.vy * k; vp = g.vp * k; } else if (e.type === 'pointerup') { const r = element.getBoundingClientRect(); let best = -1, bd = 26; spots.forEach((s, i) => { v.copy(s.top).applyMatrix4(group.matrixWorld); if (v.z < .1) return; v.project(cam); const d = Math.hypot((v.x * .5 + .5) * vw + r.left - e.clientX, (.5 - v.y * .5) * vh + r.top - e.clientY); if (d < bd) { bd = d; best = i; } }); if (best >= 0) go(best); } }; on(ball, 'pointerup', drop); on(ball, 'pointercancel', drop);
    on(ball, 'keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); goal = [(goal ? near(goal[0], yaw) : yaw) + k[0] * .35, clamp((goal ? goal[1] : pitch) + k[1] * .25, -1.1, 1.1)]; travel = 0; still(); });
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });

    let last = 0, seen = true, manual = false; const still = () => { if (up && !raf && !dead && !manual) { step(1 / 60); render(); } };
    function frame(now) { raf = requestAnimationFrame(frame); const raw = last ? (now - last) / 1000 : 1 / 60, quiet = !grab && !travel && Math.abs(vy) + Math.abs(vp) < (goal ? .01 : .12) && Math.abs(px - cx) + Math.abs(py - cy) < .01 && threads.every(t => !t.on || (t.head === 1 && !t.out)); if (quiet && !(goal ? pace.due(now) : pace.due(now, 1000 / 30))) return; /* turning slowly by itself needs a few more pictures than standing still */ last = now; if (pace.tick(raw, !quiet)) resize(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 90); step(d); left -= d; } render(); }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { resize(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead) fallback(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 90)); n--;) step(1 / 90); render(); }; api.resume = () => { manual = false; wake(); };
    return { turn(i, from) { goal = aim(i); goal[0] = near(goal[0], yaw); travel = 1; idle = 0; if (from >= 0 && from !== i) lay(from, i); if (calm.matches) { step(1 / 60); still(); } }, destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); bin.forEach(b => b.dispose()); threads.forEach(t => t.x.geometry.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
  }
}

/** Paper, as a tile: slope in red and green, tone in blue, stray long fibres in alpha. */
function fibre() {
  const N = 256, h = new Float32Array(N * N), a = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, id = (x, y) => (y & N - 1) * N + (x & N - 1);
  for (let i = 0; i < 5200; i++) { let x = r() * N, y = r() * N, t = r() * 6.283, l = 6 + r() * 22, k = (r() - .35) * .5; const bend = (r() - .5) * .16, stray = i % 60 === 0; for (let j = 0; j < l; j++) { x += Math.cos(t); y += Math.sin(t); t += bend; h[id(x | 0, y | 0)] += k; if (stray) a[id(x | 0, y | 0)] = 1; } }
  const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let q = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) q += h[id(x + i, y + j)]; b[id(x, y)] = q / 9; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = id(x, y) * 4, c = v => clamp(v, 0, 255); d[i] = c(128 + (b[id(x - 1, y)] - b[id(x + 1, y)]) * 300); d[i + 1] = c(128 + (b[id(x, y - 1)] - b[id(x, y + 1)]) * 300); d[i + 2] = c(110 + b[id(x, y)] * 190); d[i + 3] = a[id(x, y)] * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/**
 * Instant photo: a small pile of instant film prints on a pale ash table. The top one develops from
 * milky grey to a full picture. Shake it to hurry it along, flick it away to see the next.
 *
 *   const pile = mount(element, { photos: [{ src, caption, alt }], duration: 16 });
 *   element.addEventListener('instant-photo:change', e => e.detail.index);
 *   element.addEventListener('instant-photo:developed', e => e.detail.index);
 *   pile.shake(); pile.next(); pile.prev(); pile.add({ src, caption, alt }); pile.destroy();
 *
 * How it works, the parts that matter:
 *  1. There are no shadow maps. A print is a rounded rectangle, so every surface sends one ray to the
 *     window and measures how far it passes from each print's edge. The higher the print, the wider the blur.
 *  2. Film has a skin. The picture reflects a real window shape through Fresnel, and the print is bowed,
 *     so the reflection slides and stretches as it moves. The white frame is matte card and does not.
 *  3. Development follows the chemistry: grey opacifier clears in patches, shadows come first and cold,
 *     colour and warmth last.
 *  4. The card bends from its own acceleration: it is held at the bottom and the free end lags behind.
 *
 *   stage: any CSS colour in place of the wooden table (the buttons follow it). edge: 'fade' melts the picture into the page.
 */
import * as THREE from '../_shared/three.module.min.js';

import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const W = 2, H = 2.43, PIC = 1.79, TOP = .118, CORNER = .035, THICK = .022, SLOTS = 5, STEP = .040, SUN = new THREE.Vector3(-.60, .70, -.40).normalize();

const LIGHT = /* glsl */`
#define N ${SLOTS}
uniform mat4 uInv[N]; uniform vec3 uBend[N]; uniform float uOn[N], uTime, uFocus; uniform int uTop; uniform vec3 uSun;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float card(vec2 p){ vec2 q=abs(p)-vec2(${W / 2},${H / 2})+${CORNER}; return length(max(q,0.))+min(max(q.x,q.y),0.)-${CORNER}; }
float bow(vec2 p,vec3 b){ return b.x*p.x*p.x+b.y*p.y*p.y+b.z*p.x*p.y; }
// how much of the window, and how much of the open room, a point can see past the other prints
vec2 lit(vec3 p,int me){ float s=1.,a=1.;
  for(int i=0;i<N;i++){ if(i==me||uOn[i]<.5) continue; vec3 q=(uInv[i]*vec4(p,1.)).xyz, d=mat3(uInv[i])*uSun; if(abs(d.z)<.05) continue;
    float t=-q.z/d.z; t=(bow(q.xy+d.xy*t,uBend[i])-q.z)/d.z; if(t>.004){ vec2 e=q.xy+d.xy*t; float w=.012+.17*t; s*=smoothstep(-w,w,card(e)); }
    vec3 u=mat3(uInv[i])*vec3(0.,1.,0.); if(abs(u.z)>.1){ t=(bow(q.xy,uBend[i])-q.z)/u.z; if(t>.002){ float w=.05+.9*t, k=.62/(1.+1.6*t); a*=1.-k*(1.-smoothstep(-w,w*1.15,card(q.xy+u.xy*t))); } } }
  return vec2(s,a); }
// the window: tall, four panes, upper left. everything else is a warm dim room
float pane(vec3 r){ if(r.y<.02) return 0.; vec2 q=r.xz/r.y; q=mat2(.829,-.559,.559,.829)*(q-vec2(-.96,-.80)); vec2 a=abs(q); float w=smoothstep(.62,.56,a.x)*smoothstep(.44,.39,a.y); w*=smoothstep(.012,.035,abs(a.x-.0))*smoothstep(.012,.03,abs(q.y)); return w; }
vec3 room(vec3 r){ return mix(vec3(.30,.25,.20),vec3(.62,.60,.58),smoothstep(-.1,1.,r.y))*.55+vec3(1.,.97,.92)*pane(r)*7.; }
float drift(vec3 p){ return 1.+.035*sin(uTime*.23+p.x*.5)+.025*sin(uTime*.37+2.); }
vec3 sunCol(vec3 p){ float f=smoothstep(6.4,.3,length((p.xz-vec2(-1.7,-1.35))*vec2(.92,1.12))); return vec3(1.,.93,.82)*(.30+1.78*f)*drift(p); }
vec3 sky(vec3 p){ return vec3(.66,.71,.78)*(.40+.22*smoothstep(4.,-3.,p.x)); }
float ring(vec3 p){ vec2 q=(uInv[uTop]*vec4(p,1.)).xy; return uFocus*(1.-smoothstep(.012,.022,abs(card(q)-.075))); }
vec3 film(vec3 c,vec2 px){ c*=.70; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.22); c=pow(clamp(c,0.,1.),vec3(1./2.2)); return c+(h2(px+fract(uTime)*61.)-.5)*.016; }
`;
const TABLE = /* glsl */`varying vec3 vP; uniform sampler2D tWood; uniform vec2 uRes; uniform float uOwn; uniform vec3 uFlat,uRing; ${LIGHT}
void main(){ vec2 u=vP.xz/vec2(9.6,-6.7875)+.5+vec2(.012,.03); vec3 c=texture2D(tWood,u).rgb; c*=mix(vec3(.90,.80,.68),vec3(1.),smoothstep(.2,.75,c.g)); float l=dot(c,vec3(.33)); vec2 s=lit(vP,-1);
  vec3 V=normalize(cameraPosition-vP), n=normalize(vec3(0.,1.,0.)+vec3(dFdx(l),0.,0.)*.0), R=reflect(-V,n); float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);
  vec3 o=c*(sunCol(vP)*s.x*uSun.y*1.25+sky(vP)*s.y);
  vec2 q=R.xz/R.y-vec2(-.96,-.80); o+=vec3(1.,.96,.9)*f*1.5*exp(-dot(q,q)*1.1)*s.y*(.5+.9*l);                       // satin oil: the window as a wide soft smear
  o=mix(o,vec3(.10,.055,.03),ring(vP)*.92); vec2 v=gl_FragCoord.xy/uRes-.5; o*=1.-.62*dot(v,v);
  // the caller's colour in place of the wood: exact where the light is open, and the prints' shadows fall on it
  if(uOwn>.5){ vec3 sun=sunCol(vP)*uSun.y*1.25, open_=sky(vP); float inside=smoothstep(.50,.38,abs(v.x))*smoothstep(.50,.38,abs(v.y)); o=mix(uFlat*mix(vec3(1.),(sun*s.x+open_*s.y)/(sun+open_),inside),uRing,ring(vP)*.92); }
  gl_FragColor=vec4(film(o,gl_FragCoord.xy),1.); }`;
const CARD_V = /* glsl */`uniform vec3 uB; attribute vec3 kind; varying vec2 vQ; varying vec3 vP,vN,vK;
void main(){ vec2 p=position.xy; float z=uB.x*p.x*p.x+uB.y*p.y*p.y+uB.z*p.x*p.y; vec3 n=normalize(vec3(-(2.*uB.x*p.x+uB.z*p.y),-(2.*uB.y*p.y+uB.z*p.x),1.)); vec3 q=vec3(p,z)+n*position.z; vec3 m=kind.z>.5?normalize(vec3(kind.xy,0.)):n*(position.z<-.01?-1.:1.);
  vec4 w=modelMatrix*vec4(q,1.); vP=w.xyz; vN=mat3(modelMatrix)*m; vQ=p; vK=kind; gl_Position=projectionMatrix*viewMatrix*w; }`;
const CARD_F = /* glsl */`varying vec2 vQ; varying vec3 vP,vN,vK; uniform sampler2D tPic,tInk; uniform vec2 uFit,uRes; uniform float uDev,uHas,uSeed; uniform int uMe; uniform mat4 modelMatrix; ${LIGHT}
vec3 develop(vec3 c,vec2 u){ float l=dot(c,vec3(.25,.62,.13)), m=.62*n2(u*3.1+uSeed)+.28*n2(u*8.+uSeed)+.10*n2(u*23.), e=min(min(u.x,1.-u.x),min(u.y,1.-u.y));
  float d=uDev*1.36-.24*m-.12*smoothstep(.12,0.,e)*(1.-uDev);
  vec3 milk=mix(vec3(.335,.375,.365),vec3(.43,.46,.44),m)*(1.+.05*(n2(u*vec2(60.,3.))-.5));                          // opacifier, streaked by the rollers
  float a=smoothstep(.06+.22*l,.44+.22*l,d), b=smoothstep(.36,.98,d);                                             // dark places come up first
  vec3 cold=mix(vec3(.105,.165,.175),vec3(.52,.585,.545),pow(l,.72)); vec3 g=mix(milk,cold,a); vec3 warm=mix(cold,c,smoothstep(.0,.85,b)); warm.b=mix(warm.b,mix(cold.b,c.b,b*b),.8);
  g=mix(g,warm,b); return g+vec3(.05,.055,.05)*(1.-b)*a; }
void main(){ vec3 V=normalize(cameraPosition-vP), n=normalize(vN); vec2 s=lit(vP+n*.004,uMe);
  float back=step(vK.z,.5)*step(.5,-vK.x); vec2 pc=vec2(0.,${(H / 2 - TOP - PIC / 2).toFixed(4)}), q=vQ-pc, h=abs(q)-${PIC / 2}; float d=max(h.x,h.y), aa=fwidth(d)+1e-4, pic=(1.-smoothstep(-aa,aa,d))*step(vK.z,.5)*(1.-back);
  float fib=n2(vQ*vec2(150.,120.))*.6+n2(vQ*46.)*.4; vec3 paper=vec3(.83,.815,.775)*(.965+.05*fib), c=paper;
  vec2 u=q/${PIC}+.5; if(pic>0.){ vec3 im=uHas>.5?texture2D(tPic,(u-.5)*uFit+.5).rgb:vec3(.34); vec3 g=develop(im,u); c=mix(paper,g,pic); }
  // the window in the card: a pressed lip, and the ghost of the chemical pods under the wide edge
  float lip=smoothstep(.030,.0,abs(d-.012))*step(vK.z,.5)*(1.-back); vec3 T=mat3(modelMatrix)*vec3(h.x>h.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y)),0.); n=normalize(n-T*lip*.20*step(0.,d));
  vec2 b=vQ-vec2(0.,-.99); float pod=smoothstep(.012,0.,abs(max(abs(b.x)-.80,abs(b.y)-.085)))*(1.-back)*step(vK.z,.5); c*=1.-.025*pod; c*=1.-.16*smoothstep(.014,0.,abs(d-.003))*step(vK.z,.5)*(1.-back);
  vec2 iu=(vQ-vec2(-.93,-1.165))/vec2(1.86,.42); if(iu.x>0.&&iu.x<1.&&iu.y>0.&&iu.y<1.&&back<.5&&vK.z<.5){ float k=texture2D(tInk,iu).r; c=mix(c,vec3(.012,.018,.050),k*(.88+.12*n2(vQ*30.))); }
  if(back>.5) c=vec3(.045,.045,.048); if(vK.z>.5) c=paper*.86;
  float nl=dot(n,uSun), wrap=clamp((nl+.12)/1.12,0.,1.); vec3 o=c*(sunCol(vP)*s.x*wrap*1.25+sky(vP)*s.y*(.72+.28*n.y));
  vec3 R=reflect(-V,n); R.xz+=(vec2(n2(vQ*5.),n2(vQ*5.+7.))-.5)*.022; float nv=max(dot(n,V),0.), F=.042+.958*pow(1.-nv,5.);
  if(back<.5&&vK.z<.5) o+=room(R)*F*mix(.0,1.,pic)*mix(.35,1.,s.y); vec2 rq=R.xz/max(R.y,.05)-vec2(-.96,-.80); o+=vec3(1.,.96,.9)*.03*exp(-dot(rq,rq)*2.)*(1.-pic)*s.y;
  if(uMe!=uTop) o=mix(o,vec3(.10,.055,.03),ring(vP)*.92); vec2 v=gl_FragCoord.xy/uRes-.5; o*=1.-.62*dot(v,v); gl_FragColor=vec4(film(o,gl_FragCoord.xy),1.); }`;

/** A thin card with rounded corners: rings of points so it can bend, a cut edge, a black back. */
function cardGeometry() {
  const out = [], P = [], K = [], I = [], x = W / 2, y = H / 2, r = CORNER; const corner = (cx, cy, a) => { for (let i = 0; i <= 5; i++) out.push([cx + Math.cos(a + i / 5 * Math.PI / 2) * r, cy + Math.sin(a + i / 5 * Math.PI / 2) * r]); }, side = (a, b, n) => { for (let i = 1; i < n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  corner(x - r, y - r, 0); side([x - r, y], [-x + r, y], 14); corner(-x + r, y - r, Math.PI / 2); side([-x, y - r], [-x, -y + r], 16); corner(-x + r, -y + r, Math.PI); side([-x + r, -y], [x - r, -y], 14); corner(x - r, -y + r, Math.PI * 1.5); side([x, -y + r], [x, y - r], 16);
  const n = out.length, R = 12;
  for (const top of [1, 0]) { const base = P.length / 3; for (let k = 0; k <= R; k++) for (const [a, b] of out) { P.push(a * k / R, b * k / R, top ? 0 : -THICK); K.push(top ? 0 : -1, 0, 0); } for (let k = 0; k < R; k++) for (let i = 0; i < n; i++) { const a = base + k * n + i, b = base + k * n + (i + 1) % n; top ? I.push(a, a + n, b, b, a + n, b + n) : I.push(a, b, a + n, b, b + n, a + n); } }
  const base = P.length / 3; out.forEach(([a, b], i) => { const p = out[(i + n - 1) % n], q = out[(i + 1) % n], nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny); for (const z of [0, -THICK]) { P.push(a, b, z); K.push(nx / l, ny / l, 1); } }); for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + (i + 1) % n * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}

const CSS = `.ip{position:relative;overflow:hidden;background:#d9c3a3;isolation:isolate}.ip canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ip-print{position:absolute;padding:0;border:0;background:none;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;outline:0}.ip-print:active{cursor:grabbing}
.ip-bar{position:absolute;left:50%;bottom:max(18px,2.6vh);transform:translateX(-50%);display:flex;gap:clamp(8px,2vw,22px)}
.ip-bar button{font:500 15px/1 var(--ip-font,"Instant Sans",ui-sans-serif,sans-serif);color:var(--ip-ink,#3a2413);background:none;border:0;min-height:44px;padding:0 14px;cursor:pointer;border-radius:22px;transition:background .25s;touch-action:manipulation}.ip-bar button:hover{background:#3a241318}.ip-bar button:focus-visible{outline:2px solid var(--ip-ink,#3a2413);outline-offset:-2px}
.ip-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ip.flat{background:#d9c3a3 var(--ip-table) center/cover}.ip.flat .ip-print{left:50%;top:46%;width:min(66%,300px);aspect-ratio:2/2.43;transform:translate(-50%,-50%) rotate(-4deg);background:#f3f0e8;border-radius:4px;box-shadow:0 14px 26px -10px #3a241399,0 2px 4px #3a241355;cursor:pointer}
.ip-print img{position:absolute;left:5.25%;top:4.9%;width:89.5%;height:73.6%;object-fit:cover;background:#a8aea9;filter:grayscale(1) contrast(.12) brightness(1.15);transition:filter var(--ip-dev,12s) ease-in-out}.ip-print.done img{filter:none}.ip-print i{position:absolute;inset:80% 4% 3%;display:grid;place-items:center;font:normal 500 clamp(20px,9cqw,30px)/1 var(--ip-hand);color:#20283f}`;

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
  const o = { photos: [{ src: url('oranges.webp'), caption: 'oranges, Sunday', alt: 'Oranges in a blue bowl in morning sun' }, { src: url('sea.webp'), caption: 'last light, day four', alt: 'A small sailing boat on the sea at sunset' }, { src: url('pool.webp'), caption: 'first swim!', alt: 'A red and white float in a tiled pool' }], index: 0, duration: 16, developed: false, font: '"Instant Hand", "Segoe Script", cursive', labels: {}, ...options };
  const T = { shake: 'Shake', next: 'Next', prev: 'Back', group: 'Instant photos', developing: 'developing', ...o.labels }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const faces = [new FontFace('Instant Hand', `url(${url('caveat.woff2')})`, { weight: '400 700' }), new FontFace('Instant Sans', `url(${url('hankengrotesk.woff2')})`, { weight: '400 700' })]; faces.forEach(f => { document.fonts.add(f); f.load().catch(() => {}); });
  const css = make('style'); css.textContent = CSS; element.append(css); element.classList.add('ip');
  // a stage colour of the caller's own takes the table's place, and the buttons' lettering follows
  const own = colour(options.stage), lettering = own && ink(own, '#3a2413'), before = element.style.background; let unfade = () => {};
  if (own) { element.style.background = hex(own); element.style.setProperty('--ip-ink', lettering); }
  if (o.edge === 'fade') element.style.background = 'transparent'; element.style.setProperty('--ip-hand', o.font); element.style.setProperty('--ip-table', `url(${url('table.webp')})`); element.setAttribute('role', 'group'); element.setAttribute('aria-label', T.group);
  const btn = make('button', 'ip-print'), bar = make('div', 'ip-bar'), live = make('div', 'ip-sr'), bPrev = make('button', '', T.prev), bShake = make('button', '', T.shake), bNext = make('button', '', T.next); live.setAttribute('role', 'status'); [btn, bPrev, bShake, bNext].forEach(b => { b.type = 'button'; }); bar.append(bPrev, bShake, bNext); element.append(btn, bar, live);
  const photos = o.photos.map(p => ({ ...p, dev: o.developed ? 1 : 0 })); let dead = false, index = clamp(o.index, 0, Math.max(0, photos.length - 1)), stage = null;
  const send = (n, d) => element.dispatchEvent(new CustomEvent(`instant-photo:${n}`, { bubbles: true, detail: d })), text = p => [p.caption, p.alt].filter(Boolean).join('. ') || 'Photo';
  const name = () => { const p = photos[index]; if (!p) return; btn.setAttribute('aria-label', `${T.shake}: ${text(p)}${p.dev < 1 ? `, ${T.developing}` : ''}`); bar.hidden = false; bPrev.hidden = bNext.hidden = photos.length < 2; }, say = s => { live.textContent = s; };
  const finish = i => { photos[i].dev = 1; if (i === index) { name(); say(text(photos[i])); } send('developed', { index: i }); };
  const go = (d, how) => { if (photos.length < 2) return; const from = index; index = (index + d + photos.length) % photos.length; stage.turn(from, index, d, how); name(); say(`${index + 1} / ${photos.length}. ${text(photos[index])}${photos[index].dev < 1 ? `, ${T.developing}` : ''}`); send('change', { index }); };
  const api = { get index() { return index; }, get progress() { return photos[index]?.dev ?? 0; }, shake: () => stage.shake(), next: how => go(1, how), prev: how => go(-1, how), add(p) { photos.splice(index, 0, { ...p, dev: 0 }); stage.added(index); name(); say(text(photos[index])); send('change', { index }); }, destroy() { dead = true; ac.abort(); stage?.destroy(); unfade(); element.style.background = before; element.style.removeProperty('--ip-ink'); faces.forEach(f => document.fonts.delete(f)); [css, btn, bar, live].forEach(e => e.remove()); element.classList.remove('ip', 'flat'); ['--ip-hand', '--ip-table'].forEach(k => element.style.removeProperty(k)); element.removeAttribute('role'); element.removeAttribute('aria-label'); delete element.dataset.ready; } };
  on(bPrev, 'click', () => api.prev()); on(bNext, 'click', () => api.next()); on(bShake, 'click', () => api.shake()); on(btn, 'keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(d); } });
  try { stage = build(); } catch (e) { console.warn('instant-photo: no WebGL, showing plain prints', e); stage = flat(); } name(); return api;

  /* a quiet version from ordinary elements: also used when a picture may not be read by WebGL */
  function flat() { unfade(); element.style.background = before; element.style.removeProperty('--ip-ink'); element.classList.add('flat');    // the photograph of the table keeps its own colours
    let t = 0; const show = () => { const p = photos[index], img = make('img'), i = make('i', '', p.caption); img.alt = ''; img.src = p.src; btn.replaceChildren(img, i); btn.classList.toggle('done', p.dev >= 1); btn.style.cssText = `--ip-dev:${o.duration}s;container-type:inline-size`; clearTimeout(t); if (p.dev < 1) { requestAnimationFrame(() => requestAnimationFrame(() => btn.classList.add('done'))); const k = index; t = setTimeout(() => finish(k), o.duration * 1000); } }; show(); element.dataset.ready = '';
    on(btn, 'click', () => api.shake()); return { shake() { if (photos[index].dev < 1) { btn.style.setProperty('--ip-dev', '1.5s'); btn.classList.remove('done'); void btn.offsetWidth; btn.classList.add('done'); clearTimeout(t); const k = index; t = setTimeout(() => finish(k), 1500); } }, turn: show, added: show, destroy() { clearTimeout(t); btn.replaceChildren(); } }; }

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, btn); if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .08, bottom: .035 } : { wide: true, x: .14, y: .14, bottom: .08 });
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 40), loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous'); let up = false, raf = 0;
    const S = { uInv: { value: Array.from({ length: SLOTS }, () => new THREE.Matrix4()) }, uBend: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) }, uOn: { value: new Array(SLOTS).fill(0) }, uTime: { value: 0 }, uFocus: { value: 0 }, uTop: { value: 0 }, uOwn: { value: own ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(own ? unfilm(own, .70, .22) : [0, 0, 0])) }, uRing: { value: new THREE.Vector3(...(own ? unfilm(colour(lettering), .70, .22) : [0, 0, 0])) }, uSun: { value: SUN }, uRes: { value: new THREE.Vector2(1, 1) } };
    const wood = keep(loader.load(url('table.webp'), () => { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); })); wood.colorSpace = THREE.SRGBColorSpace; wood.anisotropy = 8; wood.wrapS = wood.wrapT = THREE.MirroredRepeatWrapping;
    scene.add(new THREE.Mesh(keep(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ uniforms: { ...S, tWood: { value: wood } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: TABLE }))));
    const geo = keep(cardGeometry()), blank = keep(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); blank.needsUpdate = true;

    /* writing: pen on card. drawn once, kept as ink coverage */
    const write = p => { const c = make('canvas'), w = c.width = 1024, h = c.height = 231, g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); if (!p.caption) return c; let s = 150; const f = () => { g.font = `600 ${s}px ${o.font}`; }; f(); s = Math.min(s, s * w * .92 / g.measureText(p.caption).width); f(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(w / 2, h * .53); g.rotate(-.018); g.fillText(p.caption, 0, 0); return c; };
    const prints = []; let seed = 0;
    const makePrint = p => { const i = seed++, r = k => { const v = Math.sin(i * 91.7 + k * 47.3 + 5.1) * 43758.5; return v - Math.floor(v); }; const ink = keep(new THREE.CanvasTexture(write(p))); ink.anisotropy = 8; ink.generateMipmaps = true; ink.minFilter = THREE.LinearMipmapLinearFilter; document.fonts.load(`600 40px ${o.font}`, p.caption || 'a').then(() => { if (!dead) { ink.image = write(p); ink.needsUpdate = true; still(); } }, () => {});
      const u = { ...S, tPic: { value: blank }, tInk: { value: ink }, uFit: { value: new THREE.Vector2(1, 1) }, uDev: { value: p.dev }, uHas: { value: 0 }, uSeed: { value: i * 13.7 + 3 }, uMe: { value: 0 }, uB: { value: new THREE.Vector3() } }, mesh = new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({ uniforms: u, vertexShader: CARD_V, fragmentShader: CARD_F, depthTest: false, depthWrite: false }))); mesh.frustumCulled = false; scene.add(mesh);
      const q = { p, mesh, u, jx: (r(1) - .5) * .34, jz: (r(2) - .5) * .20, ja: (r(3) - .5) * .42, x: 0, y: 0, z: 0, a: 0, tx: 0, tz: 0, b: new THREE.Vector3(.03, .022, 0), vx: 0, vy: 0, vz: 0, va: 0, vtx: 0, vtz: 0, vb: new THREE.Vector3(), out: 0, dir: 1 };
      const t = keep(loader.load(p.src, t => { const k = t.image.width / t.image.height; u.uFit.value.set(k > 1 ? 1 / k : 1, k > 1 ? 1 : k); u.uHas.value = 1; still(); }, undefined, () => { if (dead) return; send('error', { index: photos.indexOf(p), src: p.src }); queueMicrotask(() => { if (dead || element.classList.contains('flat')) return; const old = stage; stage = flat(); old.destroy(); }); })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; u.tPic.value = t; return q; };
    photos.forEach(p => prints.push(makePrint(p)));
    let order = photos.map((_, i) => (index + i) % photos.length);                                  // top of the pile first
    const pose = rank => { const n = Math.min(order.length, SLOTS - 1); return Math.max(0, n - 1 - rank) * STEP; };
    const settle = (q, rank) => { q.x = q.jx * (rank ? 1.5 : .2); q.z = q.jz * (rank ? 1.4 : .2); q.a = rank ? q.ja * 1.3 : -.085; q.y = pose(rank); };
    order.forEach((k, r) => settle(prints[k], r)); const drop = q => { q.y = 2.9; q.x = .55; q.z = -.5; q.a = .55; q.tx = .35; q.tz = -.3; q.vy = -1; q.fall = 1; }; if (prints[index] && !calm.matches && !o.developed) drop(prints[index]);

    const pace = pacer(20, false); let grab = null, energy = 0, flap = 0, px = 0, py = 0, cx = 0, cy = 0, vw = 1, vh = 1; const E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), LOOK = new THREE.Vector3(.02, 0, .15), v = new THREE.Vector3(), PITCH = 62 * Math.PI / 180, DIST = 13;
    const place = (a, b) => { cam.position.set(LOOK.x + Math.sin(a) * Math.cos(PITCH + b) * DIST, Math.sin(PITCH + b) * DIST, LOOK.z + Math.cos(a) * Math.cos(PITCH + b) * DIST); cam.lookAt(LOOK); cam.updateMatrixWorld(); };
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); renderer.setPixelRatio(pace.ratio(vw, vh)); renderer.setSize(vw, vh, false); renderer.getDrawingBufferSize(S.uRes.value); cam.aspect = vw / vh; cam.fov = 2 * Math.atan(Math.max(3.22, 2.9 / cam.aspect) / 2 / DIST) * 180 / Math.PI; cam.updateProjectionMatrix(); place(0, 0);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * W / 2, .08, b * H / 2).applyAxisAngle(v.clone().set(0, 1, 0), -.085).project(cam); const x = (v.x * .5 + .5) * vw, y = (.5 - v.y * .5) * vh; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }); }
    const ground = (x, y) => { v.set(x / vw * 2 - 1, 1 - y / vh * 2, .5).unproject(cam).sub(cam.position); const k = (.5 - cam.position.y) / v.y; return [cam.position.x + v.x * k, cam.position.z + v.z * k]; };

    function step(dt) {
      S.uTime.value += dt; const t = S.uTime.value, quiet = calm.matches; if (flap > 0) flap = Math.max(0, flap - dt); energy *= Math.exp(-dt * 1.5);
      const top = prints[index]; if (top && top.p.dev < 1 && !top.fall) { top.p.dev = Math.min(1, top.p.dev + dt / o.duration * (1 + 9 * Math.min(1, energy))); if (top.p.dev >= 1) finish(index); }
      const f = flap > 0 ? 1.35 - flap : 0, amp = flap > 0 ? Math.sin(Math.min(1, f / .22) * Math.PI / 2) * smooth(1.35, .95, f) : 0, wag = amp * Math.sin(f * 30), up2 = flap > 0 ? smooth(0, .16, f) * smooth(1.35, 1.0, f) : 0; if (flap > 0) energy = Math.min(1, energy + dt * 2.4 * amp);
      order.forEach((k, rank) => { const q = prints[k], isTop = k === index; let gx = q.jx * (rank ? 1.5 : .2), gz = q.jz * (rank ? 1.4 : .2), ga = rank ? q.ja * 1.3 : -.085, gy = pose(rank), bx = rank ? .004 : .030, by = rank ? .003 : .020, bz = rank ? 0 : .010, kS = 150, cS = 17, tx = 0, tz = 0;
        if (q.out > 0) { q.out -= dt; gx = q.dir * 3.1; gz = -.35; ga = -.085 - q.dir * .5; gy = q.under ? .02 : q.out > .12 ? .55 : .02; tz = -q.dir * .22; kS = 120; if (q.out <= 0) q.out = 0; }
        else if (isTop && grab?.live) { gx = grab.x - grab.ox; gz = grab.z - grab.oz; gy = .52; ga = -.085 + clamp(q.vx * .035 * (grab.oz > 0 ? -1 : 1), -.45, .45); tx = clamp(q.vz * .035, -.35, .35); tz = clamp(-q.vx * .035, -.35, .35); kS = 420; cS = 30; }
        else if (isTop && flap > 0) { gx += wag * .22; gz += .16 * up2; gy += .50 * up2; ga += wag * .20; tx = .16 * up2 + .05 * Math.cos(f * 30) * amp; tz = -wag * .22; kS = 900; cS = 46; }
        if (q.fall) { q.vy += -5.5 * dt - q.vy * 1.9 * dt; q.y += q.vy * dt; const s = smooth(0, 2.6, q.y); gx = Math.sin(q.y * 2.6) * .30 * s; gz += -.3 * s; ga += Math.sin(q.y * 1.7) * .4 * s; tz = Math.cos(q.y * 2.6) * .34 * s; tx = Math.sin(q.y * 3.1 + 1) * .24 * s; by = .05 + .05 * s; if (q.y < gy + .01) { q.y = gy; q.vb.set(-.9, -1.1, .5); q.vy = .55; q.fall = 0; } }
        else { const ay = kS * (gy - q.y) - cS * .95 * q.vy; q.vy += Math.max(ay, q.y > gy + .02 ? -26 : -400) * dt; q.y += q.vy * dt; }
        const ax = kS * (gx - q.x) - cS * q.vx, az = kS * (gz - q.z) - cS * q.vz; q.vx += ax * dt; q.vz += az * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.va += (kS * .8 * (ga - q.a) - cS * .9 * q.va) * dt; q.a += q.va * dt;
        q.vtx += (240 * (tx - q.tx) - 19 * q.vtx) * dt; q.tx += q.vtx * dt; q.vtz += (240 * (tz - q.tz) - 19 * q.vtz) * dt; q.tz += q.vtz * dt;
        // the free end lags: bend follows acceleration, then rings
        const free = smooth(gy * .5, .4, q.y), lag = clamp(ax * .0011, -.16, .16) * free; for (const [c, g] of [['x', bx + Math.abs(lag) * .3], ['y', by + clamp(-az * .0009, -.12, .12) * free + .05 * free], ['z', bz + lag * 1.3]]) { q.vb[c] += (900 * (g - q.b[c]) - 21 * q.vb[c]) * dt; q.b[c] += q.vb[c] * dt; }
        if (isTop && grab?.live && !quiet) energy = Math.min(1, energy + Math.max(0, Math.abs(ax) - 25) * dt * .011);
        E.set(q.tx, q.a, q.tz); q.mesh.quaternion.setFromEuler(E).multiply(FLAT); // nothing may sink through the pile: find the lowest corner and stand on it
        let low = 1e9; for (const [a, b] of PROBE) { v.set(a, b, q.b.x * a * a + q.b.y * b * b + q.b.z * a * b).applyQuaternion(q.mesh.quaternion); low = Math.min(low, v.y); } const floor = (q.out > 0 || q.fall || isTop ? gy < .3 ? gy : pose(rank) : pose(rank)); if (q.y + low < floor) { const lift = floor - q.y - low; q.mesh.position.set(q.x, q.y + lift, q.z); if (q.vy < 0 && q.y + low < floor - .02) q.vy *= .5; } else q.mesh.position.set(q.x, q.y, q.z);
        q.mesh.position.y += THICK; q.u.uB.value.copy(q.b); q.u.uDev.value = q.p.dev; q.mesh.visible = rank < SLOTS - 1 || q.out > 0; q.mesh.renderOrder = q.out > 0 ? (q.under || q.out < .12 ? 1 : 90) : 50 - rank;   // painter's order: thin cards this close would fight over depth
        q.mesh.updateMatrixWorld(); });
      let s = 0; prints.forEach(q => { if (q.mesh.visible && s < SLOTS) { q.u.uMe.value = s; S.uOn.value[s] = 1; S.uInv.value[s].copy(M.copy(q.mesh.matrixWorld).invert()); S.uBend.value[s].copy(q.b); if (q === top) S.uTop.value = s; s++; } }); for (; s < SLOTS; s++) S.uOn.value[s] = 0;
      S.uFocus.value += ((btn.matches(':focus-visible') ? 1 : 0) - S.uFocus.value) * Math.min(1, dt * 14); const m = quiet ? 0 : 1; cx += (px - cx) * Math.min(1, dt * 3.5); cy += (py - cy) * Math.min(1, dt * 3.5); place(-cx * .045 * m, cy * .03 * m);
    }
    const render = () => renderer.render(scene, cam), still = () => { if (up && !raf && !dead) { step(1 / 1000); render(); } };

    /* hands: tap to shake, drag to shake by hand, throw it aside to see the next */
    on(btn, 'pointerdown', e => { if (e.button || !prints[index]) return; const [x, z] = ground(e.offsetX + btn.offsetLeft, e.offsetY + btn.offsetTop), q = prints[index]; grab = { id: e.pointerId, x, z, ox: x - q.x, oz: z - q.z, sx: e.clientX, sy: e.clientY, live: false, tr: [] }; try { btn.setPointerCapture(e.pointerId); } catch {} });
    on(btn, 'pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const r = element.getBoundingClientRect(); [grab.x, grab.z] = ground(e.clientX - r.left, e.clientY - r.top); if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 7) grab.live = true; grab.tr.push([e.timeStamp, grab.x, grab.z]); if (grab.tr.length > 8) grab.tr.shift(); });
    let eat = false; const release = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab, q = prints[index]; grab = null; if (!g.live) return; eat = true; setTimeout(() => { eat = false; }, 60); const a = g.tr[0], b = g.tr[g.tr.length - 1], dt = Math.max(.016, (b[0] - a[0]) / 1000), vx = (b[1] - a[1]) / dt, off = g.x - g.ox; if (e.type === 'pointerup' && photos.length > 1 && (Math.abs(off) > 1.5 || (Math.abs(vx) > 5 && Math.abs(off) > .55 && Math.sign(vx) === Math.sign(off)))) { q.vx = clamp(vx, -14, 14); go(1, { dir: Math.sign(off) }); } };
    on(btn, 'pointerup', release); on(btn, 'pointercancel', release); on(btn, 'click', () => { if (!eat) api.shake(); });
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });

    let last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); const raw = last ? (now - last) / 1000 : 1 / 60, q = prints[index], idle = !grab && !flap && Math.abs(px - cx) + Math.abs(py - cy) < .01 && prints.every(p => !p.out && !p.fall && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.va) + p.vb.length() < .02); if (idle && !pace.due(now)) return;   // only chemistry and daylight are moving
      last = now; if (pace.tick(raw, !idle)) resize(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 120); step(d); left -= d; } render(); }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { resize(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; if (!dead) { const old = stage; stage = flat(); old.destroy(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; wake(); };
    return { shake() { const q = prints[index]; if (!q || q.fall) return; if (calm.matches) { energy = 1; if (q.p.dev < 1) q.p.dev = Math.min(.999, q.p.dev + .35); still(); return; } if (!flap) flap = 1.35; },
      turn(from, to, d, how = {}) { const q = prints[from]; flap = 0; if (d > 0) { order = [...order.slice(1), from]; if (!calm.matches) { q.out = .40; q.under = false; q.dir = how.dir || 1; } } else { const n = prints[to]; order = [to, ...order.filter(k => k !== to)]; if (!calm.matches) { n.out = .30; n.under = true; n.dir = how.dir || -1; } } still(); },
      added(i) { prints.splice(i, 0, makePrint(photos[i])); order = [i, ...order.map(k => k >= i ? k + 1 : k)]; settle(prints[i], 0); if (!calm.matches) drop(prints[i]); still(); },
      destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); bin.forEach(b => b.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
  }
}
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), PROBE = [[0, 0], [1, 1.215], [-1, 1.215], [1, -1.215], [-1, -1.215], [1, 0], [-1, 0], [0, 1.215], [0, -1.215]];

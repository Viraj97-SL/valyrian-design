/**
 * The bento core, the same file in every bento piece. It owns the list, the words, the links, the layout, the
 * pictures, the springs and the two WebGL2 passes. A piece gives it a material:
 *
 *   height pass: float HT(vec2 p, int k)                  the relief, in CSS pixels, k is the nearest cell
 *   colour pass: Surf surf(vec2 p, vec3 n, float h, int k, float d)
 *
 * The relief is written to a texture once. The colour pass walks it for parallax, sun shadow and occlusion.
 * Nothing is drawn unless something moved, and then only the cells that moved.
 */
import { fit, weightOf } from './layout.js';
import { colour, unfilm, hex, soft } from './stage-option.js';

export const MAX = 12;
const HMAX = 64, GAIN = .86, SHADOW = 46;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- textures made in the page, so there is nothing to download ---------- */
export function valueNoise(size, fx, fy, seed) {
  let s = seed * 9973 + 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g = Float32Array.from({ length: fx * fy }, rnd), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y * fy / size, yi = v | 0; let ty = v - yi; ty = ty * ty * (3 - 2 * ty);
    const a = (yi % fy) * fx, b = ((yi + 1) % fy) * fx;
    for (let x = 0; x < size; x++) {
      const u = x * fx / size, xi = u | 0; let tx = u - xi; tx = tx * tx * (3 - 2 * tx);
      const c = xi % fx, d = (xi + 1) % fx, top = g[a + c] + (g[a + d] - g[a + c]) * tx, low = g[b + c] + (g[b + d] - g[b + c]) * tx;
      out[y * size + x] = top + (low - top) * ty;
    }
  }
  return out;
}
export function paint(size, rgb) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d'), d = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const p = rgb(i); d.data[i * 4] = p[0]; d.data[i * 4 + 1] = p[1]; d.data[i * 4 + 2] = p[2]; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
/** R fine tooth, G broad mottle, B long streaks along x. */
function grainMap() {
  const n = (fx, fy, s) => valueNoise(512, fx, fy, s), a = n(256, 256, 1), b = n(512, 512, 2), c = n(5, 5, 3), d = n(17, 17, 4), e = n(53, 53, 5), f = n(4, 256, 6), g = n(12, 512, 7);
  return paint(512, i => [(a[i] * .6 + b[i] * .4) * 255, (c[i] * .5 + d[i] * .3 + e[i] * .2) * 255, (f[i] * .5 + g[i] * .5) * 255]);
}

const COMMON = `#version 300 es
precision highp float; precision highp int;
#define MAX ${MAX}
uniform vec4 uR[MAX],uK[MAX],uS[MAX],uI[MAX],uV[MAX],uW[MAX],uBox; uniform int uN; uniform vec2 uRes; uniform float uScale,uFinish,uFrame,uSun;
uniform sampler2D tGrain,tMat,tEng,tAtlas,tH;
float rr(vec2 p,vec4 r,float rad){ vec2 b=r.zw*.5; rad=min(rad,min(b.x,b.y)); vec2 q=abs(p-r.xy-b)-b+rad; return length(max(q,0.))+min(max(q.x,q.y),0.)-rad; }
float bev(float d,float r){ float t=clamp(d/r,0.,1.); return sqrt(max(0.,1.-(1.-t)*(1.-t))); }
vec4 nz(vec2 p){ return texture(tGrain,p); }
vec4 eng(vec2 p){ return texture(tEng,p/uRes); }
int nearest(vec2 p,out float d){ int k=0; d=1e5; for(int i=0;i<MAX;i++){ if(i>=uN) break; float e=rr(p,uR[i],0.); if(e<d){d=e;k=i;} } return k; }
`;
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const heightPass = m => `${COMMON}
out vec4 o;
${m.height}
void main(){ vec2 p=vec2(gl_FragCoord.x,uRes.y*uScale-gl_FragCoord.y)/uScale; float d; int k=nearest(p,d); o=vec4(clamp(HT(p,k),0.,${HMAX}.),0,0,1); }`;
const colourPass = m => `${COMMON}
#define TOP ${(m.top ?? 56).toFixed(1)}
out vec4 o;
uniform vec3 uStage; uniform float uOwn,uTime;
const vec3 L=normalize(vec3(-.52,-.60,.60));
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
struct Surf { vec3 a; float rough; float metal; vec3 emit; vec3 tang; float aniso; float ground; };
float H(vec2 p){ return textureLod(tH,vec2(p.x/uRes.x,1.-p.y/uRes.y),0.).r; }
float box_(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0,1,0),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
vec3 env(vec3 r,float rough){ float e=.02+rough*rough*1.4;
  vec3 c=mix(vec3(.13,.12,.115),vec3(.50,.51,.55),smoothstep(-.6,.5,-r.y));
  c+=vec3(1.,.94,.84)*box_(r,L,vec2(.34,.44),e)*3.6/(1.+rough*2.);
  c+=vec3(.86,.91,1.)*box_(r,normalize(vec3(.78,.1,.55)),vec2(.12,.9),e)*1.5;
  c+=vec3(1.,.97,.93)*box_(r,normalize(vec3(.05,-.62,.78)),vec2(.9,.14),e)*1.1;
  return c; }
${m.surface}
float shade(vec3 p){ float s=1.,t=1.2; for(int i=0;i<34;i++){ vec3 q=p+L*t; if(q.z>TOP) break; float d=q.z-H(q.xy); s=min(s,clamp(.5+d/(.085*t+.5),0.,1.)); if(s<.02) break; t+=1.1+t*.1; } return s; }
float occ(vec2 p,float h){ float a=0.; for(int j=0;j<3;j++){ float r=j==0?4.:j==1?11.:26.; for(int i=0;i<6;i++){ float g=float(i)*1.047+float(j)*.5; a+=clamp((H(p+r*vec2(cos(g),sin(g)))-h)/r,0.,1.); } } return clamp(1.-a/18.*1.35,.15,1.); }
void main(){
  vec2 sp=vec2(gl_FragCoord.x,uRes.y*uScale-gl_FragCoord.y)/uScale;
  vec2 persp=clamp((sp-uRes*.5)/1900.,-.22,.22);          // a long lens: walls show a sliver of their sides
  float z=TOP,zp=TOP;                                     // walk down from the material's highest point
  for(int i=0;i<44;i++){ z=TOP-float(i)*1.45; if(H(sp+persp*z)>=z||z<=0.) break; zp=z; }
  float lo=z,hi=zp; for(int i=0;i<6;i++){ float c=(lo+hi)*.5; if(H(sp+persp*c)>=c) lo=c; else hi=c; }
  vec2 p=sp+persp*lo; float h=H(p); float e=max(.75,1./uScale);
  vec3 n=normalize(vec3(H(p-vec2(e,0))-H(p+vec2(e,0)),H(p-vec2(0,e))-H(p+vec2(0,e)),2.*e));
  float d; int k=nearest(p,d);
  Surf s=surf(p,n,h,k,d);
  // the thing in the cell: a baked object, its shadow drawn here so it can lift off the floor
  vec4 sq=uS[k];
  if(sq.w>=0.){ float lift=uV[k].x, ang=uV[k].w; vec2 c=sq.xy+sq.z*.5; mat2 R=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));
    vec2 q=R*(p-c)/(1.+.07*lift); vec2 cell=vec2(mod(sq.w,4.),floor(sq.w/4.));
    float inside=step(d,-2.);
    for(int i=0;i<2;i++){ float far=i==0?3.+lift*7.:10.+lift*20.; vec2 u=(q+normalize(L.xy)*far+sq.z*.5)/sq.z;
      if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))) s.a*=1.-(i==0?.50:.34)*(1.-.35*lift)*inside*textureLod(tAtlas,(cell+u)/vec2(4.,3.),i==0?2.:3.6).a; }
    vec2 u=(q+sq.z*.5)/sq.z;
    if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))&&d<0.){ vec4 t=texture(tAtlas,(cell+u)/vec2(4.,3.)); if(t.a>.002){ s.a=mix(s.a,lin(t.rgb/t.a)*1.18,t.a); s.metal*=1.-t.a; s.rough=mix(s.rough,.72,t.a); s.emit*=1.-t.a; s.aniso*=1.-t.a; } } }
  vec3 V=normalize(vec3(-persp,1.));
  bool glows=dot(s.emit,vec3(1.))>.3;                        // lit from behind: no shadow to march
  float sh=glows?1.:shade(vec3(p,max(h,lo))), a=glows?1.:occ(p,h);
  float pool=smoothstep(length(uRes)*.85,0.,length(sp-uRes*vec2(.28,.2)));      // one window, one light over the whole set
  float light=mix(.70,1.10,pool);
  vec3 kc=vec3(1.,.90,.76)*2.6*light, amb=mix(vec3(.30,.31,.36),vec3(.55,.52,.50),.5+.5*n.z)*(.72+.3*pool);
  float tooth=(1.-s.metal*.6)*(1.-s.aniso); n=normalize(n+vec3(nz(sp/410.+.2).r-.5,nz(sp/410.+.6).r-.5,0.)*.06*tooth);
  vec3 F0=mix(vec3(.04),s.a,s.metal);
  vec3 col=s.a*(1.-s.metal)*(kc*max(dot(n,L),0.)*sh+amb*a);
  vec3 nr=n; if(s.aniso>0.){ vec3 bt=normalize(cross(n,s.tang)); vec3 an=normalize(cross(cross(bt,V),bt)); nr=normalize(mix(n,an,s.aniso*.9)); }
  vec3 R=reflect(-V,nr); vec3 F=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-max(dot(n,V),0.),5.);
  vec3 refl=env(R,s.rough);
  if(s.metal>.5) refl=metalEnv(sp,n,R,s.rough,refl);
  col+=refl*F*mix(.45,1.,a)*(s.metal>.5?mix(.62,1.,sh)*(.80+.28*pool):pow(1.-s.rough,2.)*.8);
  vec3 Hh=normalize(L+V); float al=max(s.rough*s.rough,.02), nh=max(dot(n,Hh),0.);
  if(s.aniso>0.){ float th=dot(s.tang,Hh); col+=kc*F*pow(sqrt(max(1.-th*th,0.)),90.)*.16*sh*s.aniso; }
  else { float D=al*al/pow(nh*nh*(al*al-1.)+1.,2.)/3.14159; col+=kc*F*min(D,14.)*.22*max(dot(n,L),0.)*sh; }
  col+=s.emit;
  // the ground: the caller's colour, exactly, with only the shadows on it
  float ownG=uOwn*s.ground;
  if(ownG>.5){ vec3 am=vec3(.45,.45,.47); float ky=2.6*L.z; col=uStage*(ky*sh+am*a)/(ky+am)*(1.+(nz(sp/190.).r-.5)*.05+(nz(sp/760.).g-.5)*.07); }
  col=after(col,sp,p,s,h);                                 // light the material throws, on top of that
  col*=${GAIN}; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,0.,1.),vec3(1./2.2));
  if(ownG<.5){ vec2 v=sp/uRes-.5; col*=1.-.22*dot(v,v); col+=(fract(sin(dot(sp,vec2(12.9898,78.233)))*43758.5453)-.5)*.016; }
  o=vec4(col,1);
}`;

const BASE_CSS = `
.vb{position:relative;width:100%;min-width:0;isolation:isolate;line-height:1.4;text-align:left}
.vb>canvas{position:absolute;left:0;top:0;display:block;pointer-events:none}
.vb ul{list-style:none;margin:0;padding:0}
.vb-list>li{position:absolute;box-sizing:border-box;margin:0;outline:0}
.vb-card{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;overflow-wrap:anywhere;hyphens:auto;margin:0}
.vb-card>*{margin:0;flex:none}.vb-card h3{font-size:19px;line-height:1.12;font-weight:600;margin:0 0 .28em}.vb-card p{font-size:15px;line-height:1.38}
.vb-big .vb-card h3{font-size:clamp(21px,3cqi,31px)}.vb-num{display:block;font-size:clamp(38px,5cqi,62px);line-height:1;margin:0 0 .12em;font-weight:500;overflow-wrap:anywhere}
.vb-card a,.vb-card button{all:unset;cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.2em}
.vb-card a::after,.vb-card button::after{content:"";position:absolute;inset:var(--hit,0)}
.vb-card a:hover,.vb-card button:hover{text-decoration-thickness:2px}
.vb-list>li:has(.vb-card a:focus-visible,.vb-card button:focus-visible){outline:3px solid var(--vb-focus);outline-offset:-1px;border-radius:var(--vb-r)}
.vb-child{margin-top:.5em!important;position:relative;z-index:2;min-width:0}
.vb-still{position:absolute;object-fit:contain;pointer-events:none}
.vb-pic{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.vb.vb-flat .vb-list>li{box-shadow:0 2px 3px rgb(0 0 0/.25),0 8px 18px rgb(0 0 0/.22);border-radius:var(--vb-r)}
@media (forced-colors:active){.vb>canvas{display:none}.vb-list>li{border:1px solid CanvasText}}`;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** One 320px tile holding the picture, and where the thing really is inside it (0 to 1). */
function tileOf(img, border) {
  const S = 320, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d', { willReadFrequently: true });
  const k = Math.min(S / img.width, S / img.height), w = img.width * k, h = img.height * k;
  g.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
  let data; try { data = g.getImageData(0, 0, S, S).data; } catch { return null; }
  const alpha = (x, y) => data[(y * S + x) * 4 + 3];
  const x0 = Math.round((S - w) / 2) + 1, y0 = Math.round((S - h) / 2) + 1;
  const photo = border && [[x0, y0], [S - 1 - x0, y0], [x0, S - 1 - y0], [S - 1 - x0, S - 1 - y0]].every(([x, y]) => alpha(x, y) > 250);
  if (photo) { // an opaque photograph is tipped in as a print, with a paper border
    g.clearRect(0, 0, S, S); const pk = 270 / Math.max(img.width, img.height), pw = img.width * pk, ph = img.height * pk;
    g.fillStyle = '#e9e3d6'; g.fillRect((S - pw) / 2 - 9, (S - ph) / 2 - 9, pw + 18, ph + 18); g.drawImage(img, (S - pw) / 2, (S - ph) / 2, pw, ph);
    return { canvas: c, box: [((S - pw) / 2 - 9) / S, ((S - ph) / 2 - 9) / S, (pw + 18) / S, (ph + 18) / S] };
  }
  let l = S, r = 0, t = S, b = 0;
  for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (alpha(x, y) > 110) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  return r > l ? { canvas: c, box: [l / S, t / S, (r - l) / S, (b - t) / S] } : null;
}

export function createBento(element, material, options = {}) {
  const o = { cells: [], label: 'Features', ...material.defaults, ...options };
  const cells = o.cells.slice(0, MAX), n = cells.length, id = material.id;
  const own = colour(options.stage), stageHex = own ? hex(own) : material.stage, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ac = new AbortController(), on = (t, e, f, extra) => t.addEventListener(e, f, { signal: ac.signal, ...extra });
  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(`${id}:${name}`, { bubbles: true, detail }));
  let dead = false, gl = null, raf = 0, last = 0, seen = true, ready = false, W = 0, H = 0, scale = 1, rects = [], art = [], parts = [], fontsIn = false;

  const before = { cls: element.className, style: element.getAttribute('style') };
  element.classList.add('vb', id); element.style.containerType = 'inline-size'; element.style.background = stageHex;
  element.style.setProperty('--vb-focus', material.focus); element.style.setProperty('--vb-r', material.radius + 'px');
  const css = el('style'); css.textContent = BASE_CSS + material.css;
  const canvas = el('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const list = el('ul', 'vb-list'); list.setAttribute('aria-label', o.label);
  element.append(css, canvas, list);
  const fade = soft(element, o.edge === 'fade', { wide: true, x: .02, y: .03 });

  const state = cells.map(c => ({ lift: 0, press: 0, rattle: 0, value: clamp(+c.instrument?.value || 0, 0, 1), tx: 0, ty: 0, vl: 0, vp: 0, vr: 0, vv: 0, vtx: 0, vty: 0, hover: false, focus: false, down: false, px: 0, py: 0 }));
  const acts = c => !!(c.href || c.action);
  const items = cells.map((c, i) => {
    const li = el('li'), card = el('div', 'vb-card');
    if (weightOf(c) >= 3) li.classList.add('vb-big');
    if (c.number != null) card.append(el('b', 'vb-num', String(c.number)));
    const h3 = el('h3');
    if (acts(c)) {
      const a = el(c.href ? 'a' : 'button', '', c.heading ?? ''); if (c.href) a.href = c.href; else a.type = 'button';
      on(a, 'click', () => { state[i].vp += 7; if (!calm.matches) state[i].vr += (i % 2 ? -1 : 1) * .9; emit('select', { index: i, id: c.id }); wake(); });
      h3.append(a);
    } else h3.textContent = c.heading ?? '';
    card.append(h3);
    if (c.text) card.append(el('p', '', c.text));
    if (c.child) { const slot = el('div', 'vb-child'); slot.append(c.child); card.append(slot); }
    li.append(card);
    if (c.metal) li.dataset.metal = c.metal;
    if (c.picture && c.alt) li.append(el('span', 'vb-pic', c.alt));
    const s = state[i], set = (k, v) => { s[k] = v; wake(); };
    if (acts(c) || c.instrument) {
      on(li, 'pointerenter', e => { if (e.pointerType !== 'touch') set('hover', true); });
      on(li, 'pointerleave', () => { s.hover = s.down = false; s.px = s.py = 0; wake(); });
      on(li, 'pointermove', e => { if (e.pointerType === 'touch' || !material.tilt) return; const r = li.getBoundingClientRect(); s.px = (e.clientX - r.left) / r.width * 2 - 1; s.py = (e.clientY - r.top) / r.height * 2 - 1; wake(); });
      on(li, 'pointerdown', () => set('down', true)); on(li, 'pointerup', () => set('down', false)); on(li, 'pointercancel', () => set('down', false));
      on(li, 'focusin', () => set('focus', true)); on(li, 'focusout', () => set('focus', false));
    }
    list.append(li);
    return { li, card, controls: null };
  });
  const sun = { at: .3, v: 0, to: .3 };
  if (material.sun) {
    on(element, 'pointermove', e => { if (calm.matches) return; const r = element.getBoundingClientRect(); sun.to = clamp((e.clientX - r.left) / r.width, 0, 1); wake(); });
    on(element, 'focusin', e => { const i = items.findIndex(it => it.li.contains(e.target)); if (i >= 0 && rects[i]) { sun.to = (rects[i].x + rects[i].w / 2) / W; wake(); } });
  }
  const setValue = (i, v, tell) => { const c = cells[i]; if (!c?.instrument) return; c.instrument.value = v; if (tell) { c.instrument.onChange?.(v); emit('change', { index: i, id: c.id, value: v }); } wake(); };
  items.forEach((it, i) => { const c = cells[i]; if (c.instrument && material.control) it.controls = material.control(c, it.li, v => setValue(i, v, true), ac.signal); });

  /** Without WebGL the things in the cells are shown as plain pictures, where they would have lain. */
  function stills(i, a, r) {
    const it = items[i], name = cells[i].picture;
    if (!element.classList.contains('vb-flat') || !name || !a) return;
    if (!it.still) { it.still = el('img', 'vb-still'); it.still.alt = ''; it.still.src = material.objects?.[name]?.url ?? name; it.li.append(it.still); }
    Object.assign(it.still.style, { left: (a.x - r.x) + 'px', top: (a.y - r.y) + 'px', width: a.w + 'px', height: a.h + 'px' });
  }

  /* ---------- layout: words are measured first, then the cells are cut to hold them ---------- */
  const measure = (i, w) => { const card = items[i].card; Object.assign(card.style, { width: w + 'px', height: 'auto' }); return card.offsetHeight; };
  function arrange() {
    W = Math.round(element.clientWidth); if (W < 40) return false;
    const m = material.metrics(W), inner = W - 2 * (m.margin + m.frame);
    const plan = (i, w) => material.plan(cells[i], w - m.gap, m, ww => measure(i, ww));
    const out = fit(cells, inner + 0, { unit: m.unit, minW: m.minW, minH: m.minH, target: m.target }, (i, w) => plan(i, w).need + m.gap);
    H = out.height + 2 * (m.margin + m.frame) + (m.foot ?? 0);
    element.style.height = H + 'px';
    rects = out.rects.map(r => ({ x: m.margin + m.frame + r.x + m.gap / 2, y: m.margin + m.frame + r.y + m.gap / 2, w: r.w - m.gap, h: r.h - m.gap }));
    const box = { x: m.margin + m.frame, y: m.margin + m.frame, w: inner, h: out.height };
    art = rects.map((r, i) => {
      const p = material.plan(cells[i], r.w, m, ww => measure(i, ww)).place(r);
      Object.assign(items[i].li.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      const card = items[i].card; card.style.cssText = '';
      Object.assign(card.style, { left: (p.text.x - r.x) + 'px', top: (p.text.y - r.y) + 'px', width: p.text.w + 'px', height: p.text.h + 'px' });
      card.style.setProperty('--hit', `${r.y - p.text.y}px ${p.text.x + p.text.w - r.x - r.w}px ${p.text.y + p.text.h - r.y - r.h}px ${r.x - p.text.x}px`);
      stills(i, p.art, r);
      if (items[i].controls && p.art) items[i].controls.place({ x: p.art.x - r.x, y: p.art.y - r.y, w: p.art.w, h: p.art.h }, r);
      return p;
    });
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    parts = { box, m };
    return true;
  }

  /* ---------- WebGL ---------- */
  let progH, progC, fbo, texH, texEng, atlasTex, tiles = [], uni = {};
  const F = () => new Float32Array(MAX * 4);
  const uR = F(), uK = F(), uS = F(), uI = F(), uV = F(), uW = F();
  function makeProgram(fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function texture(unit, source, { repeat = false, mips = false, premultiply = false } = {}) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }
  async function pictures() {
    const names = [...new Set(cells.map(c => c.picture).filter(Boolean))].slice(0, 12);
    tiles = await Promise.all(names.map(async name => {
      try { const own = !material.objects?.[name]; const img = await loadImage(own ? name : material.objects[name].url); const t = tileOf(img, own); return t && { name, ...t }; }
      catch { console.warn(`${id}: could not load "${name}"`); return null; }
    }));
  }
  function setUp() {
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no webgl2');
    progH = makeProgram(heightPass(material)); progC = makeProgram(colourPass(material));
    texture(0, grainMap(), { repeat: true, mips: true });
    if (material.map) texture(1, material.map(), { repeat: true, mips: true });
    texEng = texture(2, Object.assign(el('canvas'), { width: 1, height: 1 }));
    const atlas = Object.assign(el('canvas'), { width: 1280, height: 960 }), ag = atlas.getContext('2d');
    tiles.forEach((t, i) => t && ag.drawImage(t.canvas, (i % 4) * 320, Math.floor(i / 4) * 320));
    atlasTex = texture(3, atlas, { mips: true, premultiply: true });
    texH = gl.createTexture(); fbo = gl.createFramebuffer();
    for (const [p, key] of [[progH, 'h'], [progC, 'c']]) {
      gl.useProgram(p); const u = uni[key] = {};
      for (const name of ['uR', 'uK', 'uS', 'uI', 'uV', 'uW', 'uBox', 'uN', 'uRes', 'uScale', 'uFinish', 'uStage', 'uOwn', 'uTime', 'uFrame', 'uSun']) u[name] = gl.getUniformLocation(p, name);
      ['tGrain', 'tMat', 'tEng', 'tAtlas', 'tH'].forEach((t, i) => gl.uniform1i(gl.getUniformLocation(p, t), i));
    }
  }
  function sizeUp() {
    const budget = Math.sqrt(3.2e6 / (W * H));
    scale = clamp(Math.min(Math.max(devicePixelRatio || 1, 1.5), 2, material.sun ? budget * .75 : budget), .75, 2);
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texH);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, canvas.width, canvas.height, 0, gl.RED, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texH, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // engraving layer: whatever the material cuts or paints into the surface from the caller's data
    const e = Object.assign(el('canvas'), { width: canvas.width, height: canvas.height }), g = e.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, e.width, e.height); g.scale(scale, scale);
    material.engrave?.(g, cells, rects, art);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texEng); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e);
  }
  function fill() {
    uR.fill(-9999); uK.fill(-9999); uS.fill(0); uI.fill(0); uV.fill(0); uW.fill(0);
    const shape = i => { const t = tiles.findIndex(t => t && t.name === cells[i].picture), a = art[i].art; if (t < 0 || !a || a.w <= 24 || a.h <= 24) return null;
      const [bx, by, bw, bh] = tiles[t].box; return { t, bx, by, bw, bh, a, fit: Math.min(a.w / bw, a.h / bh) * .92, size: material.objects?.[cells[i].picture]?.size ?? 1, side: Math.max(bw, bh) }; };
    let common = material.largest ?? 280;
    if (material.trueScale) { const all = rects.map((_, i) => shape(i)).filter(Boolean); common = clamp(Math.min(...all.map(s => s.fit * s.side / s.size)), 88, common); }
    rects.forEach((r, i) => {
      uR.set([r.x, r.y, r.w, r.h], i * 4);
      const p = art[i], c = cells[i], s = state[i];
      uK.set(material.card && c.heading ? [p.text.x, p.text.y, p.text.w, p.text.h] : [-9999, -9999, 0, 0], i * 4);
      uS[i * 4 + 3] = -1;
      const t = shape(i);
      if (t) { const d = Math.min(t.fit, common * t.size / t.side); uS.set([t.a.x + t.a.w / 2 - (t.bx + t.bw / 2) * d, t.a.y + t.a.h / 2 - (t.by + t.bh / 2) * d, d, t.t], i * 4); }
      if (c.instrument && material.instrument) uI.set(material.instrument(c.instrument, p.art), i * 4);
      uV.set([s.lift, s.press, s.value, s.rattle], i * 4);
      uW.set([s.tx, s.ty, material.tint?.(c) ?? 0, c.instrument?.count ?? c.instrument?.items?.length ?? 0], i * 4);
    });
  }
  function draw(dirty, lightOnly = false) {
    fill();
    const whole = [0, 0, W, H];
    for (const [program, key, target, pad] of [[progH, 'h', fbo, 4], [progC, 'c', null, SHADOW]]) {
      if (lightOnly && key === 'h') continue;
      gl.useProgram(program); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, canvas.width, canvas.height);
      const u = uni[key], { box } = parts;
      gl.uniform4fv(u.uR, uR); gl.uniform4fv(u.uK, uK); gl.uniform4fv(u.uS, uS); gl.uniform4fv(u.uI, uI); gl.uniform4fv(u.uV, uV); gl.uniform4fv(u.uW, uW);
      const f = parts.m.frame; gl.uniform4f(u.uBox, box.x - f, box.y - f, box.w + 2 * f, box.h + 2 * f); gl.uniform1f(u.uFrame, f); gl.uniform1f(u.uSun, sun.at); gl.uniform1i(u.uN, n); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uScale, scale);
      gl.uniform1f(u.uFinish, material.finishes?.indexOf(o.finish) ?? 0); gl.uniform1f(u.uOwn, own ? 1 : 0);
      const stage = unfilm(colour(stageHex), GAIN, 0); gl.uniform3f(u.uStage, ...stage);
      if (key === 'c') { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texH); } else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); }
      gl.enable(gl.SCISSOR_TEST);
      for (const i of dirty ?? [-1]) {
        const r = i < 0 ? { x: whole[0], y: whole[1], w: W, h: H } : rects[i];
        const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad), x2 = Math.min(W, r.x + r.w + pad), y2 = Math.min(H, r.y + r.h + pad);
        gl.scissor(Math.floor(x * scale), Math.floor((H - y2) * scale), Math.ceil((x2 - x) * scale), Math.ceil((y2 - y) * scale));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
  }

  /* ---------- springs ---------- */
  function step(dt) {
    const moved = [];
    state.forEach((s, i) => {
      let busy = false;
      const spring = (k, v, to, stiff, damp) => {
        const was = s[k];
        if (calm.matches) { s[k] = to; s[v] = 0; }
        else { s[v] += (stiff * (to - s[k]) - damp * s[v]) * dt; s[k] += s[v] * dt; }
        if (Math.abs(to - s[k]) < .002 && Math.abs(s[v]) < .02) { s[k] = to; s[v] = 0; } else busy = true;
        if (was !== s[k]) busy = true;
      };
      const c = cells[i], can = acts(c);
      spring('lift', 'vl', can && (s.hover || s.focus) ? 1 : 0, 220, 17);
      spring('press', 'vp', can && s.down ? 1 : 0, 520, 26);
      spring('rattle', 'vr', 0, 260, 8);
      spring('value', 'vv', clamp(+c.instrument?.value || 0, 0, 1), 90, 13);
      spring('tx', 'vtx', s.hover && can ? s.px : 0, 120, 15);
      spring('ty', 'vty', s.hover && can ? s.py : 0, 120, 15);
      if (busy) moved.push(i);
    });
    return moved;
  }
  function frame(now) {
    raf = 0; const dt = Math.min(.12, last ? (now - last) / 1000 : 1 / 60); // real time, so a slow GPU still settles quickly last = now;
    let moved = new Set();
    let day = false;
    for (let t = dt; t > 1e-4; t -= 1 / 120) {
      const h = Math.min(t, 1 / 120); for (const i of step(h)) moved.add(i);
      if (material.sun && Math.abs(sun.to - sun.at) + Math.abs(sun.v) > .004) { sun.v += (30 * (sun.to - sun.at) - 9 * sun.v) * h; sun.at += sun.v * h; day = true; }
    }
    if (moved.size || day) {
      if (day) { if (moved.size) draw([...moved]); draw(null, true); } else draw([...moved]); if (!raf && seen) raf = requestAnimationFrame(frame); } else last = 0;
  }
  function wake() { if (!raf && ready && seen && !dead && !document.hidden) raf = requestAnimationFrame(frame); }

  function flat(err) {
    if (dead) return;
    if (err) console.warn(`${id}: drawn flat (${err.message.slice(0, 600)})`);
    cancelAnimationFrame(raf); raf = 0; ready = false; gl = null;
    canvas.remove(); element.classList.add('vb-flat'); fade.picture(element); if (fontsIn) arrange();
    element.dispatchEvent(new CustomEvent(`${id}:flat`, { bubbles: true }));
  }
  function redraw() {
    if (dead || !fontsIn || !arrange()) return;
    if (!gl) return;
    sizeUp(); draw(null); fade.picture(canvas); ready = true; element.dataset.ready = '';
  }

  const fonts = material.fonts.map(([family, file, weight]) => new FontFace(family, `url(${new URL(file, import.meta.url).href})`, { weight }));
  fonts.forEach(f => document.fonts.add(f));
  const started = Promise.all([Promise.all(fonts.map(f => f.load().catch(() => {}))), pictures()]).then(() => {
    if (dead) return;
    fontsIn = true;
    try { setUp(); } catch (e) { flat(e); }
    redraw();
    if (!gl) element.dataset.ready = '';
  });
  let width = 0, waiting = 0;
  const ro = new ResizeObserver(() => { const w = Math.round(element.clientWidth); if (w === width) return; width = w; clearTimeout(waiting); if (!ready) redraw(); else waiting = setTimeout(redraw, 90); });
  arrange(); ro.observe(element);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0; last = 0; } }); io.observe(element);
  on(document, 'visibilitychange', () => { last = 0; wake(); });
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); flat(new Error('context lost')); });
  on(calm, 'change', () => wake());

  return {
    ready: started,
    /** Cell rectangles in CSS pixels, in list order. */
    get rects() { return rects.map(r => ({ ...r })); },
    setValue: (index, value) => { const v = clamp(+value || 0, 0, 1); items[index]?.controls?.sync?.(v); setValue(index, v, false); },
    destroy() {
      dead = true; ready = false; ac.abort(); clearTimeout(waiting); cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); fade.off();
      fonts.forEach(f => document.fonts.delete(f)); gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null;
      css.remove(); canvas.remove(); list.remove(); delete element.dataset.ready;
      element.className = before.cls; if (before.style == null) element.removeAttribute('style'); else element.setAttribute('style', before.style);
    },
  };
}

/**
 * The plan for a piece whose words sit on a card or label: beside the thing when the cell is wide, under it when not.
 * `inset` is the space kept inside the cell walls.
 */
export function cardPlan(cell, w, inset, measure, { artMin = 92, cardMax = 300 } = {}) {
  const inner = Math.max(40, w - inset * 2), has = !!cell.picture, wide = has && w >= 300;
  const cw = wide ? Math.min(cardMax, Math.round(inner * .54)) : Math.min(inner, has ? inner : Math.max(cardMax + 120, inner * .7));
  const th = measure(cw);
  const need = inset * 2 + (wide ? Math.max(th, artMin + 26) : th + (has ? artMin + 6 : 8));
  return { need, place(r) {
    const x = r.x + inset, y = r.y + inset, h = r.h - inset * 2, text = { x, y: y + h - th, w: cw, h: th };
    const art = !has ? null : wide ? { x: x + cw + 6, y, w: inner - cw - 6, h } : { x, y, w: inner, h: h - th - 6 };
    return { text, art };
  } };
}

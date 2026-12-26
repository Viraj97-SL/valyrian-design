/**
 * Terrazzo tabs: a segmented control cut from terrazzo. A polished brass plate sits in the pocket of the
 * chosen tab. Choose another and it lifts out, slides over the stone, drops in and is pressed home.
 *
 *   const tabs = mount(element, { items: ['Rooms', 'Table', 'Garden'], label: 'House', selected: 0 });
 *   element.addEventListener('terrazzo-tabs:change', e => e.detail);        // { index, label, id }
 *   tabs.select(2); tabs.index; tabs.destroy();
 *
 *   stage: any CSS colour for the backdrop. edge: 'fade' melts it into the page. Neither applies to the compact bar.
 *   mount(element, { compact: true, items })                                // 48px high, clear background
 *   items may be { label, panel: 'id of a tabpanel' } or { label, href } for page navigation
 *
 * How it works, the parts that matter:
 *  1. Slab, pockets and plate are one solid, ray-marched, so the plate really fills its pocket and the
 *     shadow closes as it goes down.
 *  2. The pockets are honed, not polished, which turns terrazzo paler. That is also why words read there.
 *  3. Brass is only its reflections: a pale ceiling panel keeps its middle calm and bright for the word,
 *     and the stone shows in its edges when it lifts.
 *  4. Words are live text. A word under the moving plate is covered by it, and appears on the brass
 *     only once the plate is pressed home.
 */
import { colour, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 6, TH = .30, DIST = 19;
const FRAG = /* glsl */`#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes,uMid,uSlab,uTab[${MAX}]; uniform vec3 uEye,uX,uY,uZ,uStage,uFlat; uniform float uOwn; uniform vec4 uPlate; uniform float uFoc,uTime,uFocus,uSink,uClear,uTop,uScale; uniform int uCount; uniform sampler2D tStone;   // uPlate: x, half width, height of its foot over the pocket, tilt
uniform float uPH; const float TH=${TH}, DEEP=.060, THICK=.112, R=.155; const vec3 L=normalize(vec3(.50,.44,.72)), KEY=vec3(1.,.94,.84)*2.55, BRASS=vec3(1.,.600,.215);
float gEdge=9.;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float pockets(vec2 p){ float d=1e3; for(int i=0;i<${MAX};i++){ if(i>=uCount) break; d=min(d,rr(p-vec2(uTab[i].x,0.),vec2(uTab[i].y,uPH),R)); } return d; }
float slabD(vec2 p){ return rr(p,uSlab,.27); }
float stone(vec3 p){ float d=slabD(p.xy); vec2 q=vec2(d+.035,abs(p.z+TH*.5)-TH*.5+.035); float b=length(max(q,0.))+min(max(q.x,q.y),0.)-.035; if(p.z>-.12&&d<.05) b=smax(b,-max(pockets(p.xy),-DEEP-p.z),.022); return b; }
vec3 inPlate(vec3 p){ p-=vec3(uPlate.x,0.,-DEEP+uPlate.z+THICK*.5); float s=sin(uPlate.w),c=cos(uPlate.w); p.xz=mat2(c,s,-s,c)*p.xz; return p; }
float plate(vec3 p){ p=inPlate(p); float d=rr(p.xy,vec2(uPlate.y-.016,uPH-.016),R-.014); vec2 q=vec2(d+.030,abs(p.z)-THICK*.5+.030); return length(max(q,0.))+min(max(q.x,q.y),0.)-.030; }
float map(vec3 p){ return min(stone(p),plate(p)); }
float softbox(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
// a wide pale ceiling behind the camera's shoulder, the sun's window on the right, a dark doorway on the left to draw the edges
vec3 room(vec3 r,float e){ vec3 c=mix(uStage*.42,vec3(.20,.18,.17),smoothstep(-.1,.35,r.z)); c+=vec3(1.,.97,.93)*softbox(r,normalize(vec3(.02,.44,.89)),vec2(.62,.42),.16+e)*(.34+.92*smoothstep(-.20,.24,r.x*.75-(r.y-.56)*.9)+.75*smoothstep(.050,.0,abs(r.x*.75-(r.y-.56)*.9+.075))); c+=vec3(1.,.95,.86)*softbox(r,L,vec2(.13,.17),.02+e)*7.; c+=vec3(1.,.96,.9)*softbox(r,normalize(vec3(-.86,.10,.50)),vec2(.10,.7),.04+e)*2.4; return c; }
float sun(vec3 p){ float s=1.,t=.012; for(int i=0;i<20;i++){ vec3 q=p+L*t; if(q.z>uTop) break; float d=map(q); s=min(s,clamp(.5+.5*d/(.045*t+.0016),0.,1.)); if(s<.01) break; t+=clamp(d,.009,.12); } return s*s*(3.-2.*s); }
float air(vec3 p,vec3 n){ float a=0.; for(int i=1;i<4;i++){ float h=float(i)*float(i)*.020; a+=max(h-map(p+n*h),0.)/h*.33; } return clamp(1.-a,.10,1.); }
vec3 chips(vec2 u,float hone){ vec3 c=pow(texture(tStone,u).rgb,vec3(2.2)); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.90); if(hone>0.){ vec3 h=mix(vec3(l),c,.80); float want=.36+.55*l; h*=want/max(l,.03); h=mix(h,vec3(want),smoothstep(.10,.0,l)*.6); c=mix(c,h,hone); } return c; }
vec3 stoneAt(vec3 p,vec3 n,vec3 V,out float gloss){ vec3 a=abs(n); float pd=pockets(p.xy), hone=smoothstep(.004,-.010,pd)*step(p.z,-DEEP*.35); vec2 u=a.z>.62?p.xy:a.y>a.x?vec2(p.x,p.y*.0+p.z+1.3):vec2(p.y+.7,p.z+2.1); vec3 c=chips(u/vec2(5.2,2.6)+vec2(.31,.27),hone); gloss=1.-hone*.85; float pit=smoothstep(.83,.88,n2(p.xy*46.+p.z*30.))*(1.-hone); return c*(1.-.30*pit); }
// what the window frame and a plant outside leave of the sun
float gobo(vec3 p){ if(uClear>.5) return 1.; vec2 q=p.xy-L.xy/L.z*(p.z+TH); q=mat2(.90,.43,-.43,.90)*q; float a=smoothstep(2.35,1.75,abs(q.y+.05))*smoothstep(.02,.12,abs(q.y-1.02)); vec2 v=mat2(.55,.83,-.83,.55)*q; float l=n2(v*vec2(.75,2.6)+vec2(sin(uTime*.21)*.10,cos(uTime*.17)*.16)+4.)*.62+n2(mat2(.8,-.6,.6,.8)*v*vec2(1.1,3.9)+vec2(sin(uTime*.26)*.12,2.))*.38; return mix(.30,1.,a)*mix(.52,1.,smoothstep(.28,.56,l+.22*smoothstep(3.2,1.,length(p.xy*vec2(.8,1.5))))); }
vec3 floorAt(vec3 p,out float sh){ float d=slabD(p.xy-vec2(0.,0.)); float g=n2(p.xy*55.)*.5+n2(p.xy*130.)*.3+n2(p.xy*8.)*.2; float s=sun(p+vec3(0.,0.,.004)), a=1.-.58*exp(-max(d,0.)*9.); float pool=smoothstep(7.5,.4,length(p.xy-vec2(1.4,.6))); vec2 v=abs(gl_FragCoord.xy/uRes-.5); float inside=uOwn>.5?smoothstep(.50,.22,v.x)*smoothstep(.50,.22,v.y):1.; s*=mix(1.,gobo(p),inside); sh=clamp((s*.72+.28)*a,0.,1.);
  if(uOwn>.5){ vec3 amb=vec3(.47,.47,.50); return uFlat*(.985+.03*g)*(KEY*L.z*s*(.50+.02*pool)+amb*a)/(KEY*L.z*.50+amb); }      // the caller's colour, exactly, with the shadows on it
  return uStage*(.965+.07*g)*(KEY*L.z*s*(.50+.22*pool)+vec3(.47,.47,.50)*a); }
vec3 film(vec3 c){ c*=.60; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.16); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 lit(vec3 p,vec3 n,vec3 V,vec3 c,float gloss){ float s=sun(p+n*.004)*gobo(p),a=air(p,n); vec3 o=c*(KEY*max(dot(n,L),0.)*s+mix(uStage*.35,vec3(.60,.61,.64),.5+.5*n.z)*a*.86); vec3 r=reflect(-V,n); float F=(.045+.955*pow(1.-max(dot(n,V),0.),5.))*gloss; return o+room(r,.05)*F*mix(.4,1.,a); }
vec4 shade(vec2 px){ vec3 rd=normalize(uX*px.x+uY*px.y+uZ*uFoc),V=-rd,ro=uEye; ro.z-=uSink; float pxs=1./uFoc; float t=(uTop-ro.z)/rd.z,te=(-TH-ro.z)/rd.z; vec3 m=ro+rd*te; bool hit=false; float near=9.;
  if(slabD(m.xy)<.75) for(int i=0;i<56;i++){ float d=map(ro+rd*t); if(d<.0004){ hit=true; break; } near=min(near,d/(t*pxs)); t+=d*.96; if(t>te) break; }
  if(!hit){ gEdge=min(gEdge,near); float sh; vec3 c=film(floorAt(m,sh)); return uClear>.5?vec4(0.,0.,0.,(1.-sh)*.62*smoothstep(.42,.05,slabD(m.xy))):vec4(c,1.); }
  vec3 p=ro+rd*t; vec2 h=vec2(.0007,0.); vec3 n=normalize(vec3(map(p+h.xyy)-map(p-h.xyy),map(p+h.yxy)-map(p-h.yxy),map(p+h.yyx)-map(p-h.yyx))); float curv=abs(map(p+n*.012)-.012)+abs(map(p-n*.012)+.012); gEdge=min(gEdge,min(dot(n,V)*6.,curv>.0035?1.:9.)); vec3 c;
  if(plate(p)<stone(p)){ vec3 q=inPlate(p); float top=smoothstep(.75,.98,n.z); vec3 k=n; k.xy+=vec2(q.x/uPlate.y*.085,q.y/uPH*.060)*top; k.xy+=(vec2(n2(q.xy*vec2(9.,13.)),n2(q.xy*vec2(11.,8.)+7.))-.5)*.010*top; float hair=(n2(vec2(q.x*2.+q.y*3.,q.y*420.-q.x*60.))-.5)*.010*top; k.y+=hair; k=normalize(k);
    vec3 r=reflect(-V,k); vec3 F=BRASS+(1.-BRASS)*pow(1.-max(dot(k,V),0.),5.); float a=air(p,n),s=sun(p+n*.004); vec3 e=room(r,.03);
    { float tt=(r.z<-.04)?(-DEEP*.5-p.z)/r.z:-1.; if(tt>0.&&tt<3.){ vec3 g=p+r*tt; if(slabD(g.xy)<0.){ float gl; e=stoneAt(vec3(g.xy,0.),vec3(0.,0.,1.),V,gl)*(KEY*L.z*mix(.35,.95,smoothstep(0.,.12,tt))+vec3(.4))*.78; } } }
    c=F*e*mix(.40,1.,a)+BRASS*KEY*max(dot(k,L),0.)*.150*s; float line=abs(rr(q.xy,vec2(uPlate.y-.016,uPH-.016),R-.014)+.062); float w=smoothstep(.0085,.0040,line)*top; c*=1.-.45*w; }                                  // a fine line cut round the plate
  else { float gloss; vec3 a=stoneAt(p,n,V,gloss); c=lit(p,n,V,a,gloss); float side=smoothstep(.6,.2,n.z); c*=mix(1.,mix(.72,1.,smoothstep(-TH,-TH*.3,p.z)),side); vec3 r=reflect(-V,n); 
    if(n.z>.8){ vec3 q=p+r*.12; float g=plate(p); c+=BRASS*KEY*.10*exp(-max(g,0.)*26.)*smoothstep(-.6,.6,p.z*20.+1.); }
    float pd=rr(p.xy-vec2(uPlate.x,0.),vec2(uPlate.y,uPH),R); if(p.z>-DEEP*.4) c=mix(c,vec3(.020,.012,.010),uFocus*smoothstep(.0085+pxs*t,.0085-pxs*t,abs(pd-.030)-.004)); }
  return vec4(film(c),1.); }
void main(){ vec2 px=gl_FragCoord.xy-.5*uRes-uMid; vec4 c=shade(px); if(gEdge<1.6) c=(c+shade(px+vec2(.40,.15))+shade(px+vec2(-.15,.40))+shade(px+vec2(-.35,-.30)))*.25;                   // more samples only where there is an edge
  if(uClear<.5){ vec2 v=gl_FragCoord.xy/uRes-.5; c.rgb*=1.-.40*dot(v,v)*(1.-uOwn); c.rgb+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014; } else c.rgb*=c.a>.99?1.:step(.001,dot(c.rgb,vec3(1.)));
  o=c; }`;
const CSS = `.tt{position:relative;overflow:hidden;isolation:isolate;background:#c98a6b;color:#1d130d;font-family:var(--tt-font,"Stone Sans",ui-sans-serif,sans-serif)}.tt.small{height:48px;overflow:visible;background:none;max-width:100%}.tt>canvas{position:absolute;display:block;pointer-events:none}
.tt-bar{position:absolute;inset:0}.tt-bar>*{position:absolute;box-sizing:border-box;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:600;font-size:var(--tt-f);line-height:1;letter-spacing:-.008em;text-decoration:none;display:grid;place-items:center;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation;white-space:nowrap}.tt-bar span{display:block;padding:.3em 0;will-change:transform,clip-path;transition:opacity .14s}.tt-bar>:hover span{text-decoration:underline;text-decoration-thickness:.07em;text-underline-offset:.22em}.tt-bar>[data-on]:hover span{text-decoration:none}
.tt.flat .tt-bar{display:flex;gap:2px;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);padding:9px;border-radius:20px;background:#ded5c6 url(${JSON.stringify(url('terrazzo.webp'))}) 30% 20%/900px;box-shadow:-8px 12px 20px rgb(70 30 15/.35)}.tt.flat .tt-bar>*{position:static;padding:14px 22px;border-radius:12px;background:rgb(240 233 222/.86)}.tt.flat .tt-bar>[data-on]{background:linear-gradient(160deg,#f3d08c,#cf9a4a 60%,#e6b868);box-shadow:0 2px 4px rgb(60 30 0/.45)}.tt.flat.small .tt-bar{padding:4px;border-radius:14px}.tt.flat.small .tt-bar>*{padding:10px 14px}.tt.flat .tt-bar>:focus-visible{outline:3px solid #1d130d;outline-offset:2px}
@media (forced-colors:active){.tt-bar>[data-on]{outline:2px solid Highlight}.tt-bar>:focus-visible{outline:4px solid Highlight}}`;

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
  const o = { items: ['Rooms', 'Table', 'Garden', 'Baths'], label: 'Sections', selected: 0, compact: false, stage: '#cc8a72', ...options };
  // a stage colour of the caller's own is met exactly on screen (the compact bar has no backdrop to colour)
  const own = colour(options.stage), matched = own && !o.compact; o.stage = own ? hex(own) : o.stage || '#cc8a72'; let unfade = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const items = o.items.slice(0, MAX).map(x => typeof x === 'string' ? { label: x } : x), links = items.every(x => x.href), face = new FontFace('Stone Sans', `url(${url('familjengrotesk.woff2')})`, { weight: '400 700' }); document.fonts.add(face); const css = make('style'); css.textContent = CSS; element.classList.add('tt'); if (o.compact) element.classList.add('small');
  const bar = make(links ? 'nav' : 'div', 'tt-bar'); bar.setAttribute('aria-label', o.label); if (!links) bar.setAttribute('role', 'tablist'); element.append(css, bar); let pick = clamp(o.selected | 0, 0, items.length - 1), dead = false, stage = null;
  const tabs = items.map((x, i) => { const b = make(links ? 'a' : 'button'), s = make('span', '', x.label); if (links) b.href = x.href; else { b.type = 'button'; b.setAttribute('role', 'tab'); if (x.panel) b.setAttribute('aria-controls', x.panel); } b.append(s); bar.append(b);
    on(b, 'click', () => select(i, true)); on(b, 'focus', () => stage?.poke()); on(b, 'blur', () => stage?.poke()); on(b, 'pointerdown', () => stage?.press(i, true)); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) on(b, e, () => stage?.press(i, false));
    on(b, 'keydown', e => { const n = items.length, k = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]; if (k == null) return; e.preventDefault(); tabs[k].b.focus(); if (!links) select(k, true); }); return { b, s }; });
  function mark() { tabs.forEach(({ b }, i) => { const y = i === pick; if (y) b.dataset.on = ''; else delete b.dataset.on; if (links) y ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); else { b.setAttribute('aria-selected', String(y)); b.tabIndex = y ? 0 : -1; const p = items[i].panel && document.getElementById(items[i].panel); if (p) p.hidden = !y; } }); }
  function select(i, tell = false) { if (i === pick || !items[i]) return; pick = i; mark(); stage?.go(); if (tell) element.dispatchEvent(new CustomEvent('terrazzo-tabs:change', { bubbles: true, detail: { index: i, label: items[i].label, id: items[i].id } })); }
  const api = { select: i => select(i), get index() { return pick; }, destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); document.fonts.delete(face); css.remove(); bar.remove(); element.classList.remove('tt', 'small', 'flat'); for (const p of ['--tt-f', 'width']) element.style.removeProperty(p); delete element.dataset.ready; unfade(); element.style.background = before; } };
  const flat = () => { element.classList.add('flat'); if (o.edge === 'fade') element.style.background = matched ? o.stage : ''; element.style.setProperty('--tt-f', o.compact ? '15px' : clamp(element.clientWidth * .022, 15, 22) + 'px'); tabs.forEach(t => { t.b.style.cssText = ''; t.s.style.cssText = ''; }); if (o.compact) element.style.width = bar.offsetWidth + 'px'; element.dataset.ready = ''; };
  const before = element.style.background; if (matched) element.style.background = o.stage; if (o.edge === 'fade' && !o.compact) element.style.background = 'transparent';
  mark(); const ro = new ResizeObserver(() => { if (!dead) stage ? stage.resize() : flat(); }); try { stage = build(); } catch (e) { console.warn('terrazzo-tabs: no WebGL, drawing it flat', e); flat(); } ro.observe(o.compact ? element.parentElement ?? element : element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: !!o.compact, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 is missing');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); const U = {}, u = n => U[n] ??= gl.getUniformLocation(p, n), quad = gl.createBuffer(), tex = gl.createTexture(), img = new Image(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); }, TILT = o.compact ? .30 : .60, PAD = o.compact ? 18 : 0, FS = o.compact ? .30 : .285;
    const flatLight = matched ? unfilm(own, .60, .16) : null, pace = pacer(20, false); let up = false, raf = 0, W = 1, H = 1, time = 0, last = 0, live = true, seen = true, manual = false, foc = 1, mid = [0, 0], cam = null, hx = 2, PH = o.compact ? .325 : .43, hy = PH + .115, T = [], px = 0, py = 0, cx = 0, cy = 0; const B = { x: 0, vx: 0, w: .5, z: 0, vz: 0, r: 0, sink: 0, vs: 0, focus: 0, down: false }; canvas.style.cssText = `opacity:0;transition:opacity .4s;inset:${-PAD}px`; element.insertBefore(canvas, bar); if (o.edge === 'fade' && !o.compact) unfade = fade(canvas, { wide: true, x: .07, y: .26 });
    function look() { const a = TILT + cy * .04, b = cx * .036, d = [Math.sin(b) * Math.cos(a), -Math.sin(a), Math.cos(a) * Math.cos(b)], z = d.map(v => -v), l = Math.hypot(z[2], z[0]), X = [-z[2] / l, 0, z[0] / l], Y = [X[1] * z[2] - X[2] * z[1], X[2] * z[0] - X[0] * z[2], X[0] * z[1] - X[1] * z[0]]; cam = { e: d.map(v => v * DIST), X, Y, z }; }
    const to = (x, y, h = 0) => { const q = [x - cam.e[0], y - cam.e[1], h - cam.e[2]], dot = v => q[0] * v[0] + q[1] * v[1] + q[2] * v[2], k = foc / dot(cam.z); return [W / 2 + mid[0] + dot(cam.X) * k, H / 2 - mid[1] - dot(cam.Y) * k]; };
    const pen = make('canvas').getContext('2d'), widths = f => { pen.font = `600 ${f}px "Stone Sans",sans-serif`; return items.map(x => pen.measureText(x.label).width); };
    /** Tabs are laid out in stone units; every pocket is as wide as its word needs, and equal when there is room. */
    function layout(free) { const f = FS, slim = !o.compact && element.clientWidth < 600, side = o.compact ? .235 : slim ? .20 : .27, rim = .115, rib = .034, need = widths(100).map(w => w / 100 * f / 2 + side), all = need.reduce((a, b) => a + b, 0), even = Math.max(...need), hw = o.compact || slim ? need : need.map(() => Math.max(even, .56)); const sum = hw.reduce((a, b) => a + b, 0) * 2 + rib * (items.length - 1); let x = -sum / 2; T = hw.map(h => { const t = { x: x + h, w: h }; x += h * 2 + rib; return t; }); hx = sum / 2 + rim; return all && free; }
    function size() { const r = pace.ratio(W, H, o.compact ? 1.5 : 1.25); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
    function resize() { layout(1); if (o.compact) { const u = 46 / (2 * hy * Math.cos(TILT) + TH * Math.sin(TILT)), k = Math.min(1, ((element.parentElement?.clientWidth || 1e4) - 8) / (hx * 2 * u)); foc = DIST * u * k; const w = Math.round(hx * 2 * u * k); element.style.width = w + 'px'; W = w + PAD * 2; H = 48 + PAD * 2; mid = [0, 3 * k]; } else { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); foc = DIST * Math.min(W * (W < 600 ? .94 : .84) / (hx * 2), H * .5 / (hy * 2)); mid = [0, H * .01]; }
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; size(); look(); const f = FS * foc / DIST; element.style.setProperty('--tt-f', f.toFixed(2) + 'px'); if (!up || calm.matches || Math.abs(B.vx) < .01) { B.x = T[pick].x; B.w = T[pick].w; } cx = cy = 0; look(); tabs.forEach(({ b }, i) => { const t = T[i], a = to(t.x - t.w, hy), c = to(t.x + t.w, -hy); b.style.cssText = `left:${a[0] - PAD}px;top:${a[1] - PAD}px;width:${c[0] - a[0]}px;height:${c[1] - a[1]}px`; }); if (up) { live = true; step(1 / 240); render(); wake(); } }
    function words() { // each word lies on its surface; the plate covers what it passes over
      const home = Math.max(0, 1 - Math.abs(T[pick].x - B.x) * 14) * clamp(1 - B.z / .035, 0, 1), sy = Math.cos(TILT); tabs.forEach(({ b, s }, i) => { const t = T[i], mine = i === pick, h = mine && home > .02 ? -.060 + .112 + B.z : -.060, q = to(t.x, 0, h - B.sink * -1), box = b, bx = parseFloat(box.style.left) + parseFloat(box.style.width) / 2 + PAD, by = parseFloat(box.style.top) + parseFloat(box.style.height) / 2 + PAD; s.style.transform = `translate(${(q[0] - bx).toFixed(2)}px,${(q[1] - by).toFixed(2)}px) scaleY(${sy.toFixed(3)})`; const wide = s.offsetWidth, half = wide / 2 / (foc / DIST), l = (B.x - B.w - t.x + half) / (half * 2), r = (B.x + B.w - t.x + half) / (half * 2); if (mine && home > .02) { s.style.clipPath = 'none'; s.style.opacity = home; } else if (r > 0 && l < 1) { s.style.opacity = 1; const L = clamp(l, 0, 1), R = clamp(r, 0, 1); s.style.clipPath = L > 1 - R ? `inset(0 ${((1 - L) * 100).toFixed(1)}% 0 0)` : `inset(0 0 0 ${(R * 100).toFixed(1)}%)`; } else { s.style.opacity = 1; s.style.clipPath = 'none'; } }); }
    function render() { const k = canvas.width / W, P = new Float32Array(MAX * 2); T.forEach((t, i) => { P[i * 2] = t.x; P[i * 2 + 1] = t.w; }); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2fv(u('uTab'), P); gl.uniform1f(u('uOwn'), matched ? 1 : 0); if (matched) gl.uniform3fv(u('uFlat'), flatLight); gl.uniform1i(u('uCount'), T.length); gl.uniform2f(u('uSlab'), hx, hy); gl.uniform1f(u('uPH'), PH); gl.uniform2f(u('uRes'), canvas.width, canvas.height); gl.uniform2f(u('uMid'), mid[0] * k, mid[1] * k); gl.uniform3fv(u('uEye'), cam.e); gl.uniform3fv(u('uX'), cam.X); gl.uniform3fv(u('uY'), cam.Y); gl.uniform3fv(u('uZ'), cam.z); gl.uniform3fv(u('uStage'), rgb(o.stage)); gl.uniform1f(u('uFoc'), foc * k); gl.uniform1f(u('uTime'), time); gl.uniform4f(u('uPlate'), B.x, B.w, B.z, B.r); gl.uniform1f(u('uSink'), B.sink); gl.uniform1f(u('uFocus'), B.focus); gl.uniform1f(u('uClear'), +!!o.compact); gl.uniform1f(u('uTop'), .09 + Math.max(0, B.z) + Math.abs(B.r) * B.w); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); words(); }
    function step(dt) {
      time += dt; const quiet = calm.matches, g = T[pick], dx = g.x - B.x; let busy = false; if (quiet) { const e = Math.min(1, dt * 16); B.x += Math.abs(dx) < .002 ? dx : dx * e; B.w += (g.w - B.w) * e; B.z = B.vz = B.r = B.sink = B.vx = 0; if (Math.abs(dx) > .002) busy = true; }
      else { const far = clamp((Math.abs(dx) - .035) / .22, 0, 1), up = .165 * far, free = clamp((B.z - .045) / .045, 0, 1); B.vx += (150 * dx * Math.max(free, Math.abs(dx) < .05 ? 1 : 0) - 21 * B.vx) * dt; B.x += B.vx * dt; if (!free && Math.abs(dx) > .012) B.vx *= Math.exp(-dt * 40); B.w += (g.w - B.w) * Math.min(1, dt * 13);
        B.vz += ((far > .01 ? 620 : 260) * (up - B.z) - (far > .01 ? 34 : 9) * B.vz - (far > .01 ? 0 : 9)) * dt; B.z += B.vz * dt; const foot = B.down && far < .01 ? -.012 : 0; if (B.z < foot) { if (B.vz < -.25) B.vs += B.vz * .55; B.z = foot; B.vz = B.vz < -.45 ? -B.vz * .16 : 0; }                                  // it lands, and the whole slab takes the blow
        B.r += (clamp(-B.vx * .012, -.07, .07) * free - B.r) * Math.min(1, dt * 16); B.vs += (-1100 * B.sink - 34 * B.vs) * dt; B.sink += B.vs * dt; if (Math.abs(dx) + Math.abs(B.vx) * .2 > .002 || Math.abs(B.z - foot) + Math.abs(B.vz) * .1 > .002 || Math.abs(B.sink) + Math.abs(B.vs) * .02 > .0006 || Math.abs(g.w - B.w) > .001) busy = true; }
      const f = tabs.some(t => t.b.matches(':focus-visible')) ? 1 : 0; B.focus += (f - B.focus) * Math.min(1, dt * 14); if (Math.abs(f - B.focus) > .01) busy = true;
      if (!o.compact) { const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 3); cy += (py * m - cy) * Math.min(1, dt * 3); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .01) busy = true; const ox = cx, oy = cy; cx += Math.sin(time * .43) * .16 * m; cy += Math.sin(time * .31) * .12 * m; look(); cx = ox; cy = oy; } return busy; }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 240); live = step(d); left -= d; } render(); loop(); }
    const able = () => up && seen && !document.hidden && !dead && !manual; function loop() { if (!raf && able() && (live || !(calm.matches || o.compact) || !pace.calm)) raf = requestAnimationFrame(frame); } function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }                                        // the small one stops completely at rest
    const poke = () => { live = true; wake(); }; on(element, 'pointermove', e => { if (e.pointerType === 'touch' || o.compact) return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; poke(); }); on(element, 'pointerleave', () => { px = py = 0; if (!o.compact) poke(); }); on(document, 'visibilitychange', wake); on(calm, 'change', poke); const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    img.crossOrigin = 'anonymous'; img.onerror = () => { if (!dead && stage) { stage.destroy(); stage = null; flat(); } }; img.onload = async () => { await face.load().catch(() => {}); if (dead || !stage) return; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4); up = true; resize(); canvas.style.opacity = 1; element.dataset.ready = ''; }; img.src = url('terrazzo.webp'); layout(1); resize();
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 240)); k--;) step(1 / 240); render(); }; api.resume = () => { manual = false; poke(); };
    return { resize, poke, go: poke, press(i, v) { B.down = v && i === pick; poke(); }, destroy() { cancelAnimationFrame(raf); raf = 0; up = false; io.disconnect(); img.onload = img.onerror = null; gl.deleteTexture(tex); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

// moon-phases: a dock of five stone moons in a carved hollow. The chosen one is full; the others wane away
// from it on either side, and all of them are lit from its direction. Choose another and the light rolls round.
//
//   import { mount } from './moon-phases.js'
//   mount(element, { items: [{ id: 'tides', label: 'Tides', href: '#tides' }, ...] })        // links in a <nav>
//   mount(element, { items: [{ id: 'tides', label: 'Tides', panel: 'panel-tides' }, ...] })  // a real tablist
//   element.addEventListener('moon-phases:change', e => e.detail.id)
// In a box less than 120px high it becomes a bottom bar, cut for 64px (or pass compact: true / false).
//
// No library: one WebGL2 rectangle. How it is made:
//  1. Moons: craters, ejecta and seas are worked out once on the graphics card into a small atlas (slope, height,
//     tone). Each moon is then a true sphere lit by its own sun, and a short march over the heights towards that
//     sun gives every crater rim its shadow. At the terminator those shadows run long, as they do on the real one.
//  2. The slab is a path-traced photograph. A second one holds the light a moon throws back into the hollow, taken
//     from the left, the front and the right (red, green, blue), so the stone answers whatever phase each moon has.
//  3. Phase is an angle on a spring. Neighbours start a little later than the one you touched: the tide.
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), url = f => new URL(f, import.meta.url).href
const ITEMS = [
  { id: 'tonight', label: 'Tonight', href: '#tonight' }, { id: 'tides', label: 'Tides', href: '#tides' }, { id: 'atlas', label: 'Atlas', href: '#atlas' },
  { id: 'journal', label: 'Journal', href: '#journal' }, { id: 'visit', label: 'Visit', href: '#visit' }]
const REST = [0, 1.30, 2.04, 2.46, 2.72, 2.85, 2.95] // how far the light has gone round, by distance from the chosen moon
const RAD = .43

const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }`
const HEAD = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
// a hemisphere and a bit, laid flat without squashing its edge
vec3 unfold(vec2 t){ t*=1.15; float r=dot(t,t); return vec3(t*sqrt(max(2.-r,0.)),1.-r); }
vec2 fold(vec3 n){ return n.xy/sqrt(1.+max(n.z,-.9))/1.15; }
void frame(vec3 n,out vec3 T,out vec3 B){ float a=-1./(1.+max(n.z,-.95)), b=n.x*n.y*a; T=vec3(1.+n.x*n.x*a,b,-n.x); B=vec3(b,1.+n.y*n.y*a,-n.y); }`
const BAKE = HEAD + `
uniform float seed;
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); 
  #define H(a,b,c) h33(i+vec3(a,b,c)).x
  return mix(mix(mix(H(0,0,0),H(1,0,0),f.x),mix(H(0,1,0),H(1,1,0),f.x),f.y),mix(mix(H(0,0,1),H(1,0,1),f.x),mix(H(0,1,1),H(1,1,1),f.x),f.y),f.z); }
float fb(vec3 p,int k){ float a=.5,s=0.; for(int i=0;i<k;i++){ s+=a*(n3(p)-.5); p=p*2.03+vec3(7.1,3.3,5.7); a*=.52; } return s; }
// one generation of impacts: a bowl with a flat floor, a raised rim, a thrown apron; big ones get a central peak
vec2 pits(vec3 p,float f,float keep){ p=p*f+seed*13.7; vec3 c=floor(p); vec2 s=vec2(0.); for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 g=c+vec3(x,y,z), r=h33(g), q=h33(g+71.3); if(q.x>keep) continue; float R=.16+.36*q.y*q.y; float d=length(p-g-r*.8-.1)/R; if(d>2.6) continue;
    d*=1.+.10*(n3(p*5./R*.35+q*9.)-.5); float worn=.35+.65*q.z; float b=d<1.?max(1.32*d*d-1.,-.70):.32*exp(-(d-1.)*4.2); b+=q.y>.5?.28*exp(-d*d*26.):0.; s.x+=b*R*worn/f; s.y+=(d<1.?-.10:.22*exp(-(d-1.)*2.2))*worn*(q.z>.8?1.6:.6); } return s; }
float seas(vec3 p){ return smoothstep(-.02,.16,fb(p*1.15+seed*3.1,4)); }
vec2 land(vec3 p){ vec3 w=p+.05*vec3(fb(p*3.,3),fb(p*3.+9.,3),fb(p*3.+19.,3)); float m=seas(p); vec2 a=pits(w,1.7,.34)*mix(1.,.45,m); a+=pits(w,3.4,.42)*mix(1.,.6,m); a+=pits(w,7.,.46); a+=pits(w,14.,.5); a+=pits(w,29.,.5)*.9; a.x=a.x*.30+fb(p*2.6+4.,6)*.050*mix(1.,.5,m)+fb(p*22.,4)*.012-.012*m; return a; }
void main(){ vec3 n=unfold(v),T,B; frame(n,T,B); float e=.0035; vec2 c=land(n); float x=land(normalize(n+T*e)).x, y=land(normalize(n+B*e)).x; vec2 g=(vec2(x,y)-c.x)/e;
  float tone=.62+c.y*.35-.24*seas(n)+fb(n*5.+2.,5)*.22+fb(n*48.,3)*.16; o=vec4(clamp(g*.5+.5,0.,1.),clamp(.5+c.x*4.,0.,1.),clamp(tone,0.,1.)); }`
const SHOW = HEAD + `
uniform sampler2D moons,slab,glow; uniform vec2 view,cen; uniform vec4 fit; uniform vec4 gfit; uniform float N,pitch,time,cy,comp,sel; uniform vec4 m[9]; // x light angle, y roll, z lean, w brightness
const float R=${RAD};
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float grain(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec4 atg(vec3 n,float i,float l){ vec2 t=clamp(fold(n),-.98,.98)*.5+.5; return textureLod(moons,vec2((t.x+i)/9.,t.y),l); }
vec3 sunOf(int i){ float a=m[i].x; return normalize(vec3(sin(a),.16*abs(sin(a))+.05,cos(a))); }
vec3 tm(vec3 x){ x*=.82; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 p=v*view+cen; vec3 warm=vec3(1.,.93,.80);
  // stone, running on past the edge of its photograph
  vec2 s=p; float ex=fit.x; if(comp>.5){ float a=abs(s.x)+max(0.,2.*pitch-(N-1.)*.5*pitch); float lo=2.*pitch+1.5, w=ex-.75-lo; if(a>lo+w) a=lo+w-abs(mod(a-lo,w*2.)-w); s.x=sign(s.x)*a; } else { vec2 a=abs(s), lo=vec2(3.40,1.36), w=vec2(.72,1.18); a=mix(a,lo+w-abs(mod(a-lo,w*2.)-w),step(lo+w,a)); s=sign(s)*a; } // plain stone only: the hollow never repeats
  vec2 uv=abs(mod(s/fit.xy-1.,4.)-2.)-1.;
  vec3 c=texture(slab,uv*.5+.5).rgb*2.; float g0=grain(s*62.)*.6+grain(s*131.+9.)*.4; c*=.84+.32*g0; // the finest grain is added here, too fine for the photograph
  c*=comp>.5?.62:.66; c*=vec3(.90,.98,1.13); if(comp<.5) c*=exp(-max(abs(p.y)-1.5,0.)*.30-max(abs(p.x)-3.4,0.)*.22);
  vec3 lit=vec3(0.); float halo=0.;
  for(int i=0;i<9;i++){ if(float(i)>=N) break; vec2 d=p-vec2((float(i)-(N-1.)*.5)*pitch,cy); vec3 l=sunOf(i); vec2 g=d/gfit.xy; if(abs(g.x)<1.&&abs(g.y)<1.){ vec3 t=texture(glow,g*.5+.5).rgb*2.; float f=smoothstep(1.,.8,abs(g.x))*smoothstep(1.,.8,abs(g.y)); // red: lit from its left, green: from the front, blue: from its right
      vec3 w=vec3(max(-l.x,0.)*(.35+.65*max(l.z+.3,0.)),max(l.z,0.)*max(l.z,0.),max(l.x,0.)*(.35+.65*max(l.z+.3,0.))); lit+=dot(t,w)*f*m[i].w; }
    float r=length(d)/R; halo+=exp(-max(r-1.,0.)*2.6)*max(l.z,0.)*max(l.z,0.)*m[i].w; }
  c+=lit*warm*vec3(1.,.95,.86)*1.45*(.84+.32*g0); c+=halo*vec3(.80,.86,1.)*.022;
  // the moon under this pixel
  float k=clamp(floor(p.x/pitch+N*.5),0.,N-1.); int i=int(k); vec2 d=(p-vec2((k-(N-1.)*.5)*pitch,cy))/R; float r=length(d), px=fwidth(d.y);
  if(r<1.+px*1.5){ vec2 dd=d*min(1.,.9995/max(r,1e-4)); vec3 n0=vec3(dd,sqrt(max(1.-dot(dd,dd),0.))); float mu=n0.z;
    float ca=cos(m[i].y),sa=sin(m[i].y),cb=cos(m[i].z),sb=sin(m[i].z); mat3 M=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca)*mat3(1.,0.,0.,0.,cb,sb,0.,-sb,cb); vec3 n=n0*M, L=sunOf(i)*M, K=normalize(vec3(-.62,.62,.52))*M;
    float lod=max(0.,log2(px*512./2.6)); vec4 t=atg(n,k,lod); vec3 T,B; frame(n,T,B); vec2 g=(t.xy-.5)*2.; vec3 nn=normalize(n-(T*g.x+B*g.y)*mix(.30,1.35,smoothstep(.0,.42,mu))); // calmer towards the limb, where a pixel covers many hills
     float h=(t.z-.5)*.25;
    // look back towards the sun over the hills
    float up=dot(n,L), shade=1.; if(up>-.12&&up<.75){ float worst=-1.; float j=hash(gl_FragCoord.xy+time)*.6+.4; for(int a=0;a<9;a++){ float u=(float(a)+j)/9.; u*=u*.26; u+=.008; vec3 w=n*(1.+h+.002)+L*u; float l=length(w); float hh=(atg(w/l,k,lod).z-.5)*.25; worst=max(worst,(1.+hh-l)/(u*.16+.004)); } shade=1.-smoothstep(-.10,.55,worst)*mix(1.,smoothstep(.12,.5,mu),smoothstep(.55,.98,dot(sunOf(i),vec3(0.,0.,1.)))); }
    float a0=max(dot(nn,L),0.)*smoothstep(-.10,.05,up), ls=a0/(a0+mu*.75+.12)*1.45; float f=mix(a0,ls,.55)*shade; // dusty ground sends light back, so the full disc looks flat and bright
    float tone=t.w*t.w; tone=mix(.07,.98,tone*1.30); vec3 rock=tone*vec3(1.,.955,.885);
    float hollow=smoothstep(-.035,.02,h); vec3 e=rock*f*vec3(1.,.965,.90)*1.42*m[i].w;
    float kk=max(dot(nn,K),0.); e+=rock*(vec3(.95,.76,.58)*kk*.062+vec3(.36,.50,.80)*(.045+.035*nn.y)*(.4+.6*mu))*mix(.6,1.,hollow);              // the lamp in the room, and dusk
    for(int j=-1;j<2;j+=2){ int b=i+j; if(b<0||float(b)>=N) continue; vec3 l=sunOf(b); e+=rock*vec3(1.,.93,.80)*max(dot(n0,normalize(vec3(float(j),0.,.12))),0.)*max(l.z,0.)*.085*m[b].w; } // a neighbour's shine on the dark side
    e*=mix(.55,1.,smoothstep(0.,.25,mu+max(d.y,0.)*.2));
    c=mix(c,e,1.-smoothstep(1.-px,1.+px*.5,r)); }
  vec2 z=v; c*=1.-(comp>.5?.22*z.x*z.x:dot(z,z)*.24);
  c=pow(tm(c),vec3(1./2.2)); o=vec4(c+(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.020,1.); }`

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
  const o = { items: ITEMS, selected: 0, label: 'Sections', compact: null, fallback: url('./still.webp'), ...options }
  const N = Math.min(9, o.items.length), items = o.items.slice(0, N), links = items.some(i => i.href), reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let sel = Math.max(0, typeof o.selected === 'string' ? items.findIndex(i => i.id === o.selected) : o.selected), dead = false, small = false
  const root = document.createElement('div'); root.className = 'moon-phases'
  root.innerHTML = `<style>
  @font-face{font-family:"Moon Fell";src:url(${url('./imfell-sc.woff2')}) format("woff2");font-display:swap}
  .moon-phases{position:absolute;inset:0;overflow:hidden;background:#4a4844;font-family:"Moon Fell","IM Fell English SC",Palatino,Georgia,serif;user-select:none;-webkit-user-select:none}
  .moon-phases canvas,.moon-phases>img{position:absolute;inset:0;width:100%;height:100%;display:block}.moon-phases>img{object-fit:cover}
  .moon-phases .sky{position:absolute;inset:0;pointer-events:none}
  .moon-phases .moon{position:absolute;left:0;top:0;box-sizing:border-box;pointer-events:auto;display:flex;align-items:flex-end;justify-content:center;padding:0;margin:0;border:0;background:none;color:#f7f2e6;font:inherit;text-decoration:none;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  /* cut into the stone: dark above the stroke, a lit lower lip */
  .moon-phases .moon span{display:block;font-size:clamp(15px,calc(var(--u)*.17),34px);line-height:1.2;letter-spacing:.045em;white-space:nowrap;padding:0 .3em;border-radius:3px;text-shadow:0 -1px 1px #0009,0 1px 0 #fff2,0 0 9px #000a;transition:color .5s,text-shadow .7s}
  .moon-phases .moon:hover span{color:#fff}
  .moon-phases .moon[aria-selected=true] span,.moon-phases .moon[aria-current] span{color:#ffebbd;text-shadow:0 -1px 1px #0008,0 0 .6em #ffdc96b8,0 0 1.8em #ffdc9680}
  .moon-phases .moon i{position:absolute;left:50%;top:var(--t);width:var(--d);height:var(--d);border-radius:50%;transform:translate(-50%,0);pointer-events:none}
  .moon-phases .moon:focus-visible i{box-shadow:0 0 0 2px #1c1a17,0 0 0 4px #ffe9b8}
  .moon-phases .moon:focus-visible span{outline:2px solid #ffe9b8;outline-offset:0;background:#1c1a17a0}
  .moon-phases.small .moon span{font-size:clamp(12px,calc(var(--u)*.30),14px);line-height:15px;letter-spacing:.03em;padding:0 .2em;margin-bottom:2px}
  .moon-phases.small .moon:focus-visible span{outline-width:1px}
  .moon-phases.flat .sky{display:flex;align-items:flex-end;justify-content:center;gap:.4rem;padding-bottom:4vh}.moon-phases.flat .moon{position:static;min-height:44px;min-width:44px;align-items:center;background:#1c1a17cc}.moon-phases.flat.small .sky{padding:0;align-items:center}
  @media (forced-colors:active){.moon-phases .moon[aria-selected=true] span,.moon-phases .moon[aria-current] span{outline:2px solid Highlight}}
  </style>${links ? '<nav class="sky"></nav>' : '<div class="sky" role="tablist"></div>'}`
  element.append(root); const sky = root.querySelector('.sky'); sky.setAttribute('aria-label', o.label)
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x })
  const tabs = items.map(it => {
    const t = document.createElement(it.href ? 'a' : 'button'), s = document.createElement('span'); t.className = 'moon'; s.textContent = it.label; t.append(document.createElement('i'), s)
    if (it.href) t.href = it.href; else { t.type = 'button'; if (!links) { t.setAttribute('role', 'tab'); t.id ||= `moon-phases-${it.id}`; if (it.panel) t.setAttribute('aria-controls', it.panel) } } sky.append(t); return t })
  function mark() { tabs.forEach((t, i) => { const c = i === sel; if (links) c ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); else { t.setAttribute('aria-selected', c); t.tabIndex = c ? 0 : -1; const p = items[i].panel && document.getElementById(items[i].panel); if (p) { p.hidden = !c; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id) } } }) }
  mark()
  let whenChosen = () => {}
  function select(i, quiet) { if (i < 0) return; i = (i % N + N) % N; const was = sel; sel = i; mark(); whenChosen(was); if (was !== i && !quiet) element.dispatchEvent(new CustomEvent('moon-phases:change', { bubbles: true, detail: { index: i, id: items[i].id } })) }
  let hover = -1
  tabs.forEach((t, i) => { on(t, 'click', () => select(i)); on(t, 'pointerenter', e => { if (e.pointerType === 'mouse') { hover = i; wake() } }); on(t, 'pointerleave', () => { hover = -1; wake() }) })
  on(sky, 'keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], at = tabs.indexOf(document.activeElement); let to = d ? at + d : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : null; if (to == null || at < 0) return; e.preventDefault(); to = (to + N) % N; tabs[to].focus({ preventScroll: true }); if (!links) select(to) })
  const api = { select: i => select(typeof i === 'string' ? items.findIndex(x => x.id === i) : i), get selected() { return items[sel].id }, get compact() { return small } }
  const isSmall = () => o.compact ?? root.clientHeight < 120

  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) { let wake = () => {}; root.classList.add('flat'); root.classList.toggle('small', isSmall()); const img = new Image(); img.src = o.fallback; img.alt = ''; root.prepend(img); return Object.assign(api, { ready: Promise.resolve(), destroy() { ac.abort(); root.remove() } }) }
  root.prepend(canvas); canvas.style.opacity = 0; canvas.style.transition = 'opacity .5s'

  /* ---------------------------------------------------------------------- drawing */
  let G = null // everything on the graphics card, so a lost context can simply be built again
  const pics = {}, load = f => pics[f] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url(f) })
  function build() {
    const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) } }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const show = prog(SHOW), bake = prog(BAKE), S = 512, atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, S * 9, S); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x)
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, atlas, 0); gl.useProgram(bake.p); for (let i = 0; i < N; i++) { gl.viewport(i * S, 0, S, S); gl.uniform1f(bake.u('seed'), [1.3, 4.1, 2.2, 7.7, 5.4, 9.1, 3.6, 8.2, 6.3][i]); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(bake.p); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.generateMipmap(gl.TEXTURE_2D); G = { show, atlas, sets: {} } }
  async function dress() { // the photographs for the size in use
    const s = small ? 'bar' : 'slab', g = G; if (g.sets[s]) return; const imgs = await Promise.all([load(`./${s}.webp`), load(`./${s}-glow.webp`)]); if (dead || g !== G) return
    g.sets[s] = imgs.map(i => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t }) }

  /* ---------------------------------------------------------------------- physics */
  const home = (i, s) => { const d = i - s; return -Math.sign(d) * REST[Math.min(6, Math.abs(d))] } // lit from the side the chosen moon is on
  const M = items.map((_, i) => ({ a: home(i, sel), v: 0, g: home(i, sel), wait: 0, roll: 0, rv: 0, lean: 0, lv: 0 }))
  whenChosen = was => {
    if (reduce.matches) { M.forEach((m, i) => Object.assign(m, { a: home(i, sel), g: home(i, sel), v: 0, wait: 0, roll: 0, rv: 0 })); canvas.animate([{ opacity: .3 }, { opacity: 1 }], 300); wake(); return }
    M.forEach((m, i) => {
      const h = home(i, sel); m.wait = Math.abs(i - sel) * .085; m.next = h
      if (i === sel) { m.wait = 0; const dir = was === sel ? 1 : Math.sign(sel - was); m.next = was === sel ? m.g + TAU : h; m.rv += dir * 1.5; m.lv += .5 } else m.rv += Math.sign(i - sel) * .9 / Math.abs(i - sel)
    }); wake() }
  function step(dt) {
    M.forEach((m, i) => {
      if (m.next != null && (m.wait -= dt) <= 0) { m.g = m.next; m.next = null }
      const lean = hover === i && i !== sel ? -Math.sign(m.g) * .30 : 0 // a hovered moon turns a little towards full
      m.v += clamp((m.g + lean - m.a) * 34, -46, 46) * dt - m.v * 6.2 * dt; m.a += m.v * dt // light: about a tenth past full, then back
      m.rv += (-m.roll * 16 - m.rv * 2.4 + m.v * .35) * dt; m.roll += m.rv * dt; m.lv += (-m.lean * 20 - m.lv * 2.8) * dt; m.lean += m.lv * dt      // the stone itself rocks in its socket
      if (Math.abs(m.v) < .01 && Math.abs(m.g - m.a) < .005 && Math.abs(m.g) > Math.PI) { const k = TAU * Math.round(m.g / TAU); m.g -= k; m.a -= k }
    }) }
  let raf = 0, last = 0, time = 0, seen = true, W = 1, H = 1, u = 100, ready = false, cenY = 0, pitch = 1.06, cy = 0
  const arr = new Float32Array(36), pace = pacer(20, false)
  function render() {
    const set = G?.sets[small ? 'bar' : 'slab']; if (!set || gl.isContextLost()) return; const { show } = G, i1 = reduce.matches ? 0 : 1
    M.forEach((m, i) => { arr[i * 4] = m.a + i1 * .022 * Math.sin(time * .6 + i * 1.7); arr[i * 4 + 1] = clamp(m.roll, -.30, .30) + i1 * .035 * Math.sin(time * .43 + i * 2.1); arr[i * 4 + 2] = clamp(m.lean, -.26, .26) + i1 * .022 * Math.sin(time * .37 + i); arr[i * 4 + 3] = .90 + .50 * Math.max(0, Math.cos(m.a)) ** 3 })
    gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(show.p); [G.atlas, ...set].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(show.u(['moons', 'slab', 'glow'][i]), i) })
    gl.uniform2f(show.u('view'), W / 2 / u, H / 2 / u); gl.uniform2f(show.u('cen'), 0, cenY); gl.uniform4f(show.u('fit'), ...(small ? [9.5, .85] : [4.2, 2.6]), 0, 0); gl.uniform4f(show.u('gfit'), 1.6, small ? .85 : 1.3, 0, 0)
    gl.uniform1f(show.u('N'), N); gl.uniform1f(show.u('pitch'), pitch); gl.uniform1f(show.u('time'), i1 * (time * 24 | 0) / 24 % 60); gl.uniform1f(show.u('cy'), cy); gl.uniform1f(show.u('comp'), small ? 1 : 0); gl.uniform1f(show.u('sel'), sel); gl.uniform4fv(show.u('m'), arr); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const busy = () => M.some(m => m.next != null || Math.abs(m.v) + Math.abs(m.rv) + Math.abs(m.lv) > .012 || Math.abs(m.g - m.a) > .32)
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden || !ready) return; const real = last ? (now - last) / 1000 : 0, dt = Math.min(.05, real), b = busy()
    if (!b && !reduce.matches && !pace.due(now)) { raf = requestAnimationFrame(frame); return } raf = -1 /* a wake() from in here must not start a second loop */; // resting stones drift slowly: 20 pictures a second are plenty
    last = now; time += dt; if (pace.tick(real, !!b)) size(); for (let i = 0; i < 4; i++) step(dt / 4); render()
    if (!reduce.matches || b || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0 }
  function wake() { if (!raf && !dead && seen && ready && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }
  const size = () => { const r = pace.ratio(W, H); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r) }
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); size(); const s = isSmall(); root.classList.toggle('small', s); const changed = s !== small; small = s
    if (s) { pitch = 1.71; cy = .17; u = Math.min(H / 1.52, W / (N * pitch)); cenY = 0 } else { pitch = 1.06; cy = 0; u = Math.min(W / (N * pitch + (W < 600 ? .42 : 1.55)), H / 3.3); cenY = -.12 }
    root.style.setProperty('--u', u + 'px'); const dia = RAD * 2 * u, w = Math.max(s ? Math.min(44, W / N) : 44, pitch * u)
    tabs.forEach((t, i) => { const x = W / 2 + (i - (N - 1) / 2) * pitch * u, y = H / 2 - (cy - cenY) * u; t.style.width = w + 'px'; t.style.setProperty('--d', dia + 'px'); let top, h; if (s) { top = 0; h = H; t.style.setProperty('--t', y - dia / 2 + 'px') } else { top = y - dia / 2 - u * .14; h = dia / 2 + u * .14 + 1.42 * u + 10; t.style.setProperty('--t', u * .14 + 'px') } t.style.height = h + 'px'; t.style.transform = `translate(${x - w / 2}px,${top}px)` })
    if (changed && G) dress().then(() => { render(); wake() }); else if (ready) render(); wake()
  }
  on(document, 'visibilitychange', wake); on(reduce, 'change', wake); on(canvas, 'webglcontextlost', e => { e.preventDefault(); G = null; canvas.style.visibility = 'hidden'; root.classList.add('flat'); tabs.forEach(t => { t.style.transform = t.style.width = t.style.height = '' }); root.style.background = `center/cover url("${o.fallback}")` }); on(canvas, 'webglcontextrestored', async () => { build(); await dress(); canvas.style.visibility = root.style.background = ''; root.classList.remove('flat'); resize() })
  small = isSmall(); build(); resize()
  const ro = new ResizeObserver(resize); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root)
  const loaded = dress().then(() => { if (dead) return; ready = true; render(); canvas.style.opacity = 1; wake() })
  return Object.assign(api, { ready: loaded, moons: M,
    /** hold one exact moment, for stills and tests: { sel, a: [light angles], roll: [], time } */
    pose(p = {}) { cancelAnimationFrame(raf); raf = 1; if (p.sel != null) { sel = p.sel; mark() } M.forEach((m, i) => Object.assign(m, { a: p.a?.[i] ?? home(i, sel), g: home(i, sel), v: 0, roll: p.roll?.[i] ?? 0, rv: 0, lean: 0, lv: 0, next: null })); time = p.time ?? 0; render() },
    /** run the physics without drawing, for tests */
    simulate(s) { const out = []; for (let i = 0; i < s * 240; i++) { step(1 / 240); if (i % 24 === 0) out.push(M.map(m => +m.a.toFixed(2))) } return out },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); root.remove() }
  })
}

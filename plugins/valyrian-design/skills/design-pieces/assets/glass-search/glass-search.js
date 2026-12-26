/**
 * Glass search: a search field that is a bar of thick optical glass lying on a printed photograph.
 * It bends and magnifies what is under it. Focus lifts it, and suggestions slide out as thinner strips.
 *
 *   const search = mount(element, { items: [{ label: 'Anemone', note: 'March' }], label: 'Search flowers' });
 *   element.addEventListener('glass-search:input', e => e.detail.value);
 *   element.addEventListener('glass-search:select', e => e.detail);          // { label, note, index }
 *   element.addEventListener('glass-search:submit', e => e.detail.value);    // Enter with no suggestion chosen
 *   search.setItems([...]); search.value = 'pop'; search.focus(); search.destroy();
 *
 * How it works, the parts that matter:
 *  1. The glass is a height field, not a filter. Every pixel sends a ray down through the curved top and
 *     out of the flat base, three times for red, green and blue, and reads the print where it lands.
 *  2. The bright lines in the shadow are real caustics. A fine grid of sunlight is refracted through each
 *     piece of glass onto the page and added up: where the grid is squeezed, the light is brighter.
 *  3. All text is live HTML on top. The print is kept light where words sit, so dark ink always reads.
 *  4. Bar, strips and text ride on the same springs, so letters never leave the glass.
 */
// stage: any CSS colour; the print is then mounted on a sheet of that colour.
import { colour, ink, hex } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 6;
const LIB = /* glsl */`#version 300 es
precision highp float;
#define N ${MAX}
uniform vec4 uBox[N], uGeo[N];           // centre and half size; corner radius, thickness, lift, light gathered
uniform vec2 uSize; uniform float uTime; const float IOR=1.52; const vec3 SUN=vec3(-.50,-.44,.75);   // px, y down, z up to the eye
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 sdg(vec2 p,vec2 b,float r){ vec2 s=sign(p+1e-5),q=abs(p)-b+r; float m=max(q.x,q.y); if(m>0.){ vec2 k=max(q,0.); float l=length(k); return vec3(l-r,s*k/max(l,1e-4)); } return vec3(m-r,q.x>q.y?vec2(s.x,0.):vec2(0.,s.y)); }
// height of the glass over its base, and its slope: a rounded shoulder running into a slightly domed top
// the shoulder is as wide as the corner radius, so the surface never creases on the diagonals
vec3 glass(vec2 p,vec4 b,vec4 g){ vec3 s=sdg(p-b.xy,b.zw,g.x); float w=g.x, x=clamp(-s.x/w,0.,1.), q=1.-x; const float n=2.35; float k=max(1.-pow(q,n),1e-4), h=g.y*pow(k,1./n), d=min(g.y/w*pow(q,n-1.)*pow(k,1./n-1.),7.); vec2 c=(p-b.xy)/b.zw; float dome=g.y*.10; return vec3(h+dome*(1.-c.y*c.y)*x,s.yz*d+2.*dome*c.y*vec2(0.,1.)/b.w*x); }
`;
const CAUSTIC_V = LIB + /* glsl */`in vec2 aP; uniform int uI; out vec2 vO; out float vK;
void main(){ vec4 b=uBox[uI],g=uGeo[uI]; vec2 p=b.xy+aP*b.zw; vec3 h=glass(p,b,g); vec3 n=normalize(vec3(h.yz,1.)), L=normalize(SUN); float c=dot(n,L); vec3 r=refract(-L,n,1./IOR); vec2 q=p+r.xy/max(-r.z,.2)*h.x; vec2 t=r.xy*IOR; float m=length(t); t=m<.96?t/sqrt(1.-m*m):vec2(0.); q+=t*g.z;
  float inside=step(sdg(p-b.xy,b.zw,g.x).x,-.4); vK=inside*smoothstep(.0,.12,c)*(1.-pow(1.-max(c,0.),5.))*step(m,.96); vO=p; gl_Position=vec4(q/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
const CAUSTIC_F = LIB + /* glsl */`in vec2 vO; in float vK; uniform float uScale,uStore; out vec4 o;
void main(){ vec2 a=dFdx(vO),b=dFdy(vO); float k=min(abs(a.x*b.y-a.y*b.x)*uScale*uScale,4.5)*vK; o=vec4(k*uStore+(uStore<1.?(h2(gl_FragCoord.xy)-.5)/255.:0.)); }`;
const FRAG = LIB + /* glsl */`uniform sampler2D tPage,tCaustic; uniform vec3 uEye; uniform float uStore,uDpr,uCalm,uOwn; uniform vec3 uFlat,uCapInk; uniform vec4 uPrint; out vec4 o;
float leaf(vec2 p){ return n2(p)*.6+n2(p*2.3+7.)*.3+n2(p*5.1)*.1; }
// morning sun through a window with something green outside it
float window(vec2 q){ float u=max(uSize.x,uSize.y); vec2 p=q/u; p=mat2(.88,-.47,.47,.88)*(p-.5); float sway=uTime*.05; float l=leaf(p*vec2(5.,3.4)+vec2(sin(sway)*.22,cos(sway*.7)*.16)+3.); float shade=smoothstep(.40,.62,l+.30*p.x+.12); float bar=smoothstep(.010,.030,abs(p.x+.17)); return mix(.70,1.,shade)*mix(.86,1.,bar); }
float shadow(vec2 q){ float s=1.; vec2 k=-SUN.xy/SUN.z; for(int i=0;i<N;i++){ vec4 b=uBox[i],g=uGeo[i]; if(g.w<-.5) continue; float m=1e3; for(int j=0;j<4;j++){ float f=(float(j)+.35)/4., z=g.z+g.y*f; vec2 p=q-k*z; m=min(m,sdg(p-b.xy,b.zw,g.x).x+g.y*.9*f*f*f); } float w=1.2+g.z*.16; s*=smoothstep(-w,w,m); } return s; }
float contact(vec2 q){ float a=1.; for(int i=0;i<N;i++){ vec4 b=uBox[i],g=uGeo[i]; if(g.w<-.5) continue; float d=sdg(q-b.xy,b.zw,g.x).x; a*=1.-.30*exp(-max(d,0.)/(5.+g.z*1.3))/(1.+g.z*.07); } return a; }
float caustic(vec2 q,float w){ vec2 u=vec2(q.x,uSize.y-q.y)/uSize, e=w/uSize; return (texture(tCaustic,u).r*2.+texture(tCaustic,u+e*vec2(1.,.4)).r+texture(tCaustic,u+e*vec2(-.4,1.)).r+texture(tCaustic,u+e*vec2(-1.,-.4)).r+texture(tCaustic,u+e*vec2(.4,-1.)).r)/6./uStore; }
vec3 page(vec2 q,float blur){ vec3 c=pow(textureLod(tPage,clamp(q/uSize,.0,1.),blur).rgb,vec3(2.2)); return c; }
float box(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y*smoothstep(.0,.05,abs(q.x-.02)+.018); }
vec3 room(vec3 r){ vec3 c=mix(vec3(.20,.22,.24),vec3(.46,.47,.47),smoothstep(-.2,1.,r.z)); c+=vec3(1.,.97,.92)*box(r,normalize(vec3(-.42,-.72,.52)),vec2(1.25,.24),.035)*8.; c+=vec3(.9,.95,1.)*box(r,normalize(vec3(.80,.34,.42)),vec2(.10,.55),.04)*2.6; return c; }
vec3 lit(vec2 q,vec3 c,float sh,float ca,float ao){ float w=window(q); vec3 sun=vec3(1.08,.985,.87)*w; return c*(sun*(mix(.20,1.,sh)+ca*vec3(.95,.985,.97)*.80)*.98+vec3(.25,.265,.285)*ao); }
vec3 film(vec3 c){ c=c*(1.+c*.10)/(1.+c*.24); c=mix(c,c*c*(3.-2.*c),.12); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){ vec2 px=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr); vec3 c; int hit=-1; float hd=1e3;
  for(int i=0;i<N;i++){ if(uGeo[i].w<-.5) continue; float d=sdg(px-uBox[i].xy,uBox[i].zw,uGeo[i].x).x; if(d<.7){ hit=i; hd=d; break; } }
  float fib=(n2(px*vec2(1.3,.9))-.5)*.030+(n2(px*.33)-.5)*.018;
  vec3 bare=lit(px,page(px,0.)*(1.+fib),shadow(px),caustic(px,2.8),contact(px));
  // a sheet in the caller's colour round the print: exact in the open, with the print's and the glass's shade on it
  if(uOwn>.5){ vec3 Y=vec3(.2126,.7152,.0722); vec2 a=abs(px-uPrint.xy)-uPrint.zw; if(max(a.x,a.y)>0.){
      float cast_=dot(lit(px,vec3(1.),shadow(px),caustic(px,2.8),contact(px)),Y)/max(dot(lit(px,vec3(1.),1.,0.,1.),Y),.001);
      vec2 d=abs(px-uPrint.xy-vec2(3.,6.))-uPrint.zw; float drop=length(max(d,0.)); float inked=1.-dot(pow(textureLod(tPage,px/uSize,0.).rgb,vec3(2.2)),Y)/max(dot(pow(textureLod(tPage,vec2(.002),0.).rgb,vec3(2.2)),Y),.001);
      vec3 sheet=uFlat*cast_*(1.-.26*exp(-drop/7.))*(1.+fib*.35); float caption=step(uPrint.y+uPrint.w,px.y)*clamp(abs(dot(textureLod(tPage,px/uSize,0.).rgb-textureLod(tPage,vec2(.002),0.).rgb,vec3(1.)))*1.2,0.,1.);
      bare=mix(sheet,uCapInk,caption); } }
  if(hit<0||hd>-.7) c=bare;
  if(hit>=0){ vec4 b=uBox[hit],g=uGeo[hit]; vec3 h=glass(px,b,g); vec3 n=normalize(vec3(h.yz,1.)), V=normalize(vec3((uSize*.5-px)*.16/max(uSize.x,uSize.y)*2.,1.));
    float x=clamp(-hd/g.x,0.,1.); vec3 acc=vec3(0.); float mag=mix(1.,.885,smoothstep(0.,1.,x)); vec2 mid=b.xy+(px-b.xy)*vec2(mag,mix(1.,mag,.5)); float rim=0.; vec2 land;
    for(int k=0;k<3;k++){ float eta=IOR+(float(k)-1.)*.022; vec3 r=refract(-V,n,1./eta); vec2 q=mid+r.xy/max(-r.z,.25)*(h.x*1.5+2.); vec2 t=r.xy*eta; float m=length(t); rim=max(rim,smoothstep(.80,1.02,m)); q+=t/sqrt(max(1.-m*m,.12))*g.z*.8; if(k==1) land=q; vec3 pc=page(q,.35+g.z*.010); acc[k]=pc[k]; }
    // the print as lit underneath: sun that came through this same glass, plus soft room light
    float ca=caustic(land,2.6), sh=shadow(land); float want=sh+ca, even=mix(1.02,want,.36+.30*exp(-x*3.)); vec3 under=lit(land,acc,0.,max(even-.25,0.)/.80,.95);   // half of what is lost to the shoulder comes back from the room
    float path=h.x/max(dot(n,vec3(0,0,1)),.35); vec3 tint=exp(-vec3(.0030,.0010,.0014)*path); c=under*tint;
    // edges: past the critical angle the glass mirrors its own inside, so the rim goes deep green and picks up stray light
    vec3 deep=vec3(.075,.150,.140); c=mix(c,deep+under*.16,rim*.82);
    vec2 L=normalize(SUN.xy); vec2 en=length(h.yz)>.001?normalize(h.yz):vec2(0.); float edge=smoothstep(.0,.05,x)*exp(-x*4.2)*smoothstep(.15,1.2,length(h.yz)); float far=smoothstep(.15,1.,dot(en,-L));
    c+=vec3(1.,.96,.86)*edge*far*(.50+.35*window(px))*1.05;                                      // sun leaving by the far side
    float focus=max(g.w,0.), near=exp(-pow((px.x-uEye.x)/(b.z*.34+40.),2.)); float ring=exp(-pow((x-.13)/.075,2.)); 
    c+=focus*(ring*mix(vec3(1.,.42,.10)*.62,vec3(1.,.66,.26)*1.9,near)+edge*vec3(1.,.62,.24)*(.25+1.1*near)); c*=1.-focus*.45*(1.-near)*exp(-pow((x-.01)/.05,2.));      // focus: warm light gathers inside the rim, nearest to where the hand is
    vec3 R=reflect(-V,n); float F=.043+.957*pow(1.-max(dot(n,V),0.),5.); c=c*(1.-F)+room(R)*F;
    vec3 n3=normalize(vec3(-n.xy*.75,n.z)); c+=room(reflect(-V,n3))*.030*smoothstep(.02,.3,x)*step(x,.999)*(1.-F);   // the window again, off the base
    float l=dot(c,vec3(.2126,.7152,.0722)); c*=mix(1.,max(l,.325)/max(l,.02),smoothstep(.45,.85,x));   // words sit here: whatever the print, never darker than ink at 4.5 to 1 needs
    c=mix(bare,c,smoothstep(.7,-.7,hd)); }
  vec2 v=px/uSize-.5; vec2 a_=abs(px-uPrint.xy)-uPrint.zw; c*=1.-.30*dot(v,v)*(1.-uOwn*step(0.,max(a_.x,a_.y))); c=film(c); o=vec4(c+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014,1.); }`;
const CSS = `.gs{position:relative;overflow:hidden;isolation:isolate;background:#cfd9dc;color:#14170f;font-family:var(--gs-font,"Glass Sans",ui-sans-serif,sans-serif)}.gs>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.gs-bar,.gs-list li,.gs-none{position:absolute;left:0;top:0;box-sizing:border-box;will-change:transform;display:flex;align-items:center}
.gs-bar{cursor:text;gap:.62em;padding:0 .95em 0 1.05em;z-index:2}.gs-bar svg{flex:none;width:1.02em;height:1.02em;overflow:visible}.gs-bar input{flex:1;min-width:0;height:100%;margin:0;padding:0;border:0;background:none;outline:0;font:inherit;font-weight:520;letter-spacing:-.012em;color:#14170f;caret-color:#8d2f06;text-shadow:.02em .07em .09em rgb(20 23 15/.20)}.gs-bar input::placeholder{color:#14170f;opacity:1;font-weight:460}.gs-bar input::-webkit-search-cancel-button{display:none}
.gs-bar button{flex:none;width:44px;height:44px;margin-right:-.2em;border:0;padding:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer;border-radius:50%;outline:0}.gs-bar button[hidden]{display:none}.gs-bar button:focus-visible{outline:2px solid #14170f;outline-offset:-5px}.gs-bar button svg{width:18px;height:18px}
.gs-list{list-style:none;margin:0;padding:0}.gs-list li,.gs-none{padding:0 1.5em;justify-content:space-between;gap:1em;cursor:pointer;font-weight:480;letter-spacing:-.006em;text-shadow:.02em .07em .09em rgb(20 23 15/.18);-webkit-tap-highlight-color:transparent;white-space:nowrap}.gs-list li b{font-weight:720}.gs-list li span{overflow:hidden;text-overflow:ellipsis}.gs-list li i{font-style:normal;font-size:.80em;font-weight:520;flex:none}.gs-list li[aria-selected=true]{font-weight:620}.gs-none{cursor:default}
.gs [hidden]{display:none!important}.gs-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.gs.flat{background:#cfd9dc url(${JSON.stringify(url('poppies.webp'))}) center/cover}.gs.flat .gs-bar,.gs.flat li,.gs.flat .gs-none{background:rgb(246 250 250/.80);box-shadow:inset 0 0 0 1px rgb(255 255 255/.9),inset 0 -6px 10px rgb(70 110 105/.28),6px 10px 18px rgb(40 50 50/.28)}.gs.flat .gs-bar{border-radius:26px}.gs.flat li,.gs.flat .gs-none{border-radius:16px}.gs.flat .gs-bar:focus-within,.gs.flat li[aria-selected=true]{outline:3px solid #14170f;outline-offset:2px}
@media (forced-colors:active){.gs-bar:focus-within,.gs-list li[aria-selected=true]{outline:3px solid Highlight}}`;
const FLOWERS = [['Anemone', 'March to May'], ['Aster', 'August to October'], ['Camellia', 'January to April'], ['Cornflower', 'June to August'], ['Cosmos', 'July to October'], ['Iceland poppy', 'April to June'], ['Field poppy', 'May to July'], ['Himalayan poppy', 'June'], ['Welsh poppy', 'May to September'], ['Ranunculus', 'March to June'], ['Peony', 'May to June'], ['Sweet pea', 'June to August'], ['Snake lily', 'April'], ['Sea holly', 'July to September'], ['Dog rose', 'June'], ['Foxglove', 'May to July']].map(([label, note]) => ({ label, note }));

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
  const o = { items: FLOWERS, label: 'Search flowers', placeholder: '', value: '', limit: 4, image: url('poppies.webp'), caption: ['Iceland poppies', 'Plate 12'], empty: 'Nothing by that name', filter: null, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, uid = 'gs' + Math.random().toString(36).slice(2, 8);
  const face = new FontFace('Glass Sans', `url(${url('instrumentsans.woff2')})`, { weight: '400 700' }); document.fonts.add(face); const fontReady = face.load().catch(() => {});
  const css = make('style'), bar = make('div', 'gs-bar'), input = make('input'), clear = make('button'), list = make('ul', 'gs-list'), none = make('div', 'gs-none', o.empty), say = make('p', 'gs-sr'); css.textContent = CSS;
  bar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="10.2" cy="10.2" r="7.2"/><path d="m15.6 15.6 6 6"/></svg>'; clear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  Object.assign(input, { type: 'text', id: uid, placeholder: o.placeholder || o.label, value: o.value, autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }); for (const [k, v] of Object.entries({ role: 'combobox', 'aria-label': o.label, 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': uid + 'l', autocapitalize: 'off' })) input.setAttribute(k, v);
  clear.type = 'button'; clear.setAttribute('aria-label', 'Clear'); clear.hidden = !o.value; list.id = uid + 'l'; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', o.label); list.hidden = true; none.hidden = true; none.setAttribute('aria-hidden', 'true'); say.setAttribute('role', 'status'); bar.append(input, clear); // a stage colour of the caller's own becomes the sheet the print is mounted on, met exactly on screen
  const own = colour(options.stage), lettering = own && ink(own, '#23261f'), before = element.style.backgroundColor;
  const flatOf = rgb => rgb.map(v => { let lo = 0, hi = 16; for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; let a = Math.min(1, c * (1 + c * .1) / (1 + c * .24)); a += (a * a * (3 - 2 * a) - a) * .12; if (a ** (1 / 2.2) < v) lo = c; else hi = c; } return lo; });
  if (own) element.style.backgroundColor = hex(own);
  element.classList.add('gs'); element.append(css, bar, list, none, say);

  let items = o.items, found = [], open = false, active = -1, dead = false, stage = null, rows = [], room = o.limit, L = null, sayT = 0; const send = (n, d) => element.dispatchEvent(new CustomEvent(`glass-search:${n}`, { bubbles: true, detail: d }));
  const rank = (x, q) => { const s = x.label.toLowerCase(), i = s.indexOf(q); return i < 0 ? -1 : i === 0 ? 0 : /\s/.test(s[i - 1]) ? 1 : 2; };
  const search = q => { q = q.trim().toLowerCase(); if (o.filter) return o.filter(items, q); if (!q) return items; return items.map(x => [rank(x, q), x]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
  // Strips are kept and reused: one that is no longer needed slides back under the bar with its old words on it.
  for (let i = 0; i < MAX - 1; i++) { const li = make('li'), s = make('span'), n = make('i'); li.id = `${uid}o${i}`; li.setAttribute('role', 'option'); li.hidden = true; li.append(s, n); on(li, 'pointerdown', e => e.preventDefault()); on(li, 'pointermove', e => { if (e.pointerType !== 'touch' && active !== i && open) choose(i); }); on(li, 'click', () => { if (open && found[i]) pick(i); }); rows.push({ li, s, n }); list.append(li); }
  const count = () => open ? Math.min(found.length, room, MAX - 1) : 0;
  function show() {
    const n = count(), q = input.value.trim().toLowerCase(); rows.forEach((r, i) => { const x = found[i], use = i < n; r.li.hidden = !use && !stage; r.li.setAttribute('aria-selected', String(use && i === active)); if (use) { r.li.removeAttribute('aria-hidden'); const at = q ? x.label.toLowerCase().indexOf(q) : -1; if (at < 0) r.s.textContent = x.label; else r.s.replaceChildren(x.label.slice(0, at), make('b', '', x.label.slice(at, at + q.length)), x.label.slice(at + q.length)); r.n.textContent = x.note || ''; } else r.li.setAttribute('aria-hidden', 'true'); });
    const empty = open && !n && !!q; none.hidden = !empty; list.hidden = !stage && !n; input.setAttribute('aria-expanded', String(n > 0)); active >= 0 && n ? input.setAttribute('aria-activedescendant', rows[active].li.id) : input.removeAttribute('aria-activedescendant'); clear.hidden = !input.value; stage ? stage.poke() : place();
    clearTimeout(sayT); sayT = setTimeout(() => { say.textContent = !open ? '' : n ? `${n} suggestion${n > 1 ? 's' : ''}` : q ? o.empty : ''; }, 350);
  }
  const look = () => { found = search(input.value); active = -1; show(); }, setOpen = v => { if (v === open) return; open = v; active = -1; if (v) found = search(input.value); show(); };
  const choose = i => { active = i; show(); if (i >= 0) stage?.nudge(i + 1, 60); };
  function pick(i) { const x = found[i]; input.value = x.label; stage?.nudge(i + 1, -190); setOpen(false); clear.hidden = false; send('select', { ...x, index: items.indexOf(x) }); }
  on(input, 'input', () => { stage?.nudge(0, -46); if (!open) { open = true; } look(); send('input', { value: input.value }); });
  on(input, 'focus', () => { stage?.poke(); if (input.value && !items.some(x => x.label === input.value)) setOpen(true); }); on(input, 'blur', () => { setOpen(false); stage?.poke(); }); on(bar, 'pointerdown', e => { if (e.target !== input && !clear.contains(e.target)) { e.preventDefault(); input.focus(); } }); on(input, 'click', () => setOpen(true));
  on(clear, 'click', () => { input.value = ''; input.focus(); open = true; look(); send('input', { value: '' }); }); for (const e of ['keyup', 'pointerup', 'input']) on(input, e, () => stage?.caret());
  on(input, 'keydown', e => { if (e.isComposing) return; const n = count(), k = e.key; if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (!open) { setOpen(true); if (e.altKey) return; if (count()) choose(k === 'ArrowDown' ? 0 : count() - 1); return; } if (n) choose(k === 'ArrowDown' ? (active + 1) % n : active <= 0 ? n - 1 : active - 1); } else if (k === 'Enter') { if (open && active >= 0) { e.preventDefault(); pick(active); } else { setOpen(false); stage?.nudge(0, -150); send('submit', { value: input.value }); } } else if (k === 'Escape') { if (open && count()) { e.preventDefault(); setOpen(false); } else if (input.value) { e.preventDefault(); input.value = ''; look(); send('input', { value: '' }); } } });

  function measure() { const w = Math.max(1, element.clientWidth), h = Math.max(1, element.clientHeight), tight = w < 640, bw = tight ? w - 44 : Math.min(w * .66, 1000), bh = clamp(Math.min(h * .135, w * .19), 60, 116), sh = clamp(bh * .54, 46, 62), gap = clamp(bh * .10, 8, 12); room = clamp(Math.floor((h * .94 - bh - 34) / (sh + gap)), 1, Math.min(o.limit, MAX - 1)); const all = bh + room * (sh + gap); const y = clamp(h * .5 - all * .5, 26, h * .34) + bh / 2; L = { w, h, bw, bh, sh, gap, x: w / 2, y, sw: bw - (tight ? 14 : 44) }; const f = clamp(bh * .30, 18, 34); element.style.setProperty('--gs-f', f + 'px'); bar.style.cssText = `width:${bw}px;height:${bh}px;font-size:${f}px`; const c = `width:${L.sw}px;height:${sh}px;font-size:${clamp(sh * .33, 16, 20)}px`; rows.forEach(r => { r.li.style.cssText = c; }); none.style.cssText = c; }
  const rowY = i => L.y + L.bh / 2 + L.gap * 1.5 + L.sh / 2 + i * (L.sh + L.gap), put = (e, w, h, x, y, s = 1) => { e.style.transform = `translate(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px) scale(${s.toFixed(4)})`; };
  function place() { put(bar, L.bw, L.bh, L.x, L.y); rows.forEach((r, i) => put(r.li, L.sw, L.sh, L.x, rowY(i))); put(none, L.sw, L.sh, L.x, rowY(0)); }
  const api = { get value() { return input.value; }, set value(v) { input.value = v; clear.hidden = !v; if (open) look(); }, input, focus: () => input.focus(), open: () => { input.focus(); setOpen(true); }, close: () => setOpen(false), setItems(x) { items = x; if (open) look(); }, destroy() { dead = true; ac.abort(); clearTimeout(sayT); stage?.destroy(); ro.disconnect(); document.fonts.delete(face); [css, bar, list, none, say].forEach(e => e.remove()); element.classList.remove('gs', 'flat'); element.style.removeProperty('--gs-f'); element.style.backgroundColor = before; delete element.dataset.ready; } };
  const flat = () => { element.style.backgroundColor = before; element.classList.add('flat'); measure(); place(); rows.forEach(r => { r.li.style.opacity = ''; }); none.style.opacity = ''; show(); element.dataset.ready = ''; };
  const ro = new ResizeObserver(() => { if (stage) stage.resize(); else if (!dead) { measure(); place(); } }); measure();
  try { stage = build(); } catch (e) { console.warn('glass-search: no WebGL, using plain glass', e); flat(); } ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 is missing');
    const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) }; };
    const main = program('#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }', FRAG), rays = program(CAUSTIC_V, CAUSTIC_F);
    const buffer = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; }, quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
    const GX = 220, GY = 56, P = [], I = []; for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { const e = t => { const s = t * 2 - 1; return Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.9); }; P.push(e(i / GX), e(j / GY)); } for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + GX + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }   // finer towards the shoulders, where light bends most
    const grid = buffer(gl.ARRAY_BUFFER, new Float32Array(P)), index = buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I)); gl.enableVertexAttribArray(0);
    const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'), store = half ? 1 : 1 / 6, tPage = gl.createTexture(), tC = gl.createTexture(), fb = gl.createFramebuffer(), sheet = make('canvas'), ink = sheet.getContext('2d');
    let printBox = [0, 0, 1e5, 1e5]; const boxes = new Float32Array(MAX * 4), geo = new Float32Array(MAX * 4), photo = new Image(), pace = pacer(20); let up = false, raf = 0, dpr = 1, cw = 1, ch = 1, time = 0, eye = 0, eyeTo = 0, live = true, last = 0, seen = true, manual = false;
    const B = { lift: 0, v: 0, glow: 0 }, R = rows.map(() => ({ y: 0, v: 0, lift: 0, vl: 0, glow: 0, on: false, wait: 0 })); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, bar);

    function print() { // the sheet itself: white stock, the photograph inside a margin, a line of small type
      const { w, h } = L, k = Math.min(2, dpr); sheet.width = Math.round(w * k); sheet.height = Math.round(h * k); ink.setTransform(k, 0, 0, k, 0, 0); ink.fillStyle = own ? hex(own) : '#f3f1ea'; ink.fillRect(0, 0, w, h); const m = own ? clamp(Math.min(w, h) * .075, 20, 72) : clamp(Math.min(w, h) * .042, 14, 38), foot = o.caption ? clamp(m * 1.5, 38, 72) : m, pw = w - 2 * m, ph = h - m - foot; printBox = [m + pw / 2, m + ph / 2, pw / 2, ph / 2]; const s = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight), sw = pw / s, sh = ph / s; ink.imageSmoothingQuality = 'high';
      ink.drawImage(photo, clamp((photo.naturalWidth - sw) * .5, 0, 1e5), clamp((photo.naturalHeight - sh) * .42, 0, 1e5), sw, sh, m, m, pw, ph); if (o.caption) { ink.fillStyle = own ? lettering : '#23261f'; ink.font = '500 13px "Glass Sans",sans-serif'; ink.textBaseline = 'middle'; ink.fillText(o.caption[0] || '', m, h - foot / 2); ink.textAlign = 'right'; ink.fillText(o.caption[1] || '', w - m, h - foot / 2); ink.textAlign = 'left'; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tPage); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
    function size() { dpr = pace.ratio(L.w, L.h, 1.25); canvas.width = Math.round(L.w * dpr); canvas.height = Math.round(L.h * dpr); cw = Math.max(1, canvas.width >> 1); ch = Math.max(1, canvas.height >> 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tC); half ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cw, ch, 0, gl.RED, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tC, 0); }
    function render() {
      const th = L.bh * .40, st = L.sh * .30; boxes.fill(0); for (let i = 0; i < MAX; i++) geo[i * 4 + 3] = -1; const s = 1 + B.lift * .0011; boxes.set([L.x, L.y, L.bw / 2 * s, L.bh / 2 * s], 0); geo.set([L.bh * .37, th, B.lift + 1, B.glow], 0);
      R.forEach((r, i) => { if (r.y < .02) return; const y = lineY(i, r), z = 1 + r.lift * .0011; boxes.set([L.x, y, L.sw / 2 * z, L.sh / 2 * z], 4 * (i + 1)); geo.set([L.sh * .36, st, r.lift + 1, r.glow], 4 * (i + 1)); });
      const share = p => { gl.useProgram(p.p); gl.uniform4fv(p.u('uBox'), boxes); gl.uniform4fv(p.u('uGeo'), geo); gl.uniform2f(p.u('uSize'), L.w, L.h); gl.uniform1f(p.u('uTime'), time); gl.uniform1f(p.u('uStore'), store); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); share(rays); gl.uniform1f(rays.u('uScale'), cw / L.w); gl.bindBuffer(gl.ARRAY_BUFFER, grid); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); for (let i = 0; i < MAX; i++) if (geo[i * 4 + 3] > -.5) { gl.uniform1i(rays.u('uI'), i); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); share(main); gl.uniform1i(main.u('tPage'), 0); gl.uniform1i(main.u('tCaustic'), 1); gl.uniform1f(main.u('uDpr'), canvas.width / L.w); gl.uniform1f(main.u('uOwn'), own ? 1 : 0); gl.uniform4fv(main.u('uPrint'), printBox); if (own) { gl.uniform3fv(main.u('uFlat'), flatOf(own)); gl.uniform3fv(main.u('uCapInk'), flatOf(colour(lettering))); } gl.uniform3f(main.u('uEye'), eye, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      put(bar, L.bw, L.bh, L.x, L.y - B.lift * .05, s); R.forEach((r, i) => { const li = rows[i].li; li.hidden = r.y < .02; put(li, L.sw, L.sh, L.x, lineY(i, r), 1 + r.lift * .0011); li.style.opacity = i || none.hidden ? clamp((r.y - .86) / .11, 0, 1) : 0; }); put(none, L.sw, L.sh, L.x, lineY(0, R[0])); none.style.opacity = clamp((R[0].y - .86) / .11, 0, 1); }
    const lineY = (i, r) => L.y + (rowY(i) - L.y) * r.y;                                       // 0 is hidden under the bar, 1 is in place
    function step(dt) {
      time += dt; const quiet = calm.matches, f = document.activeElement === input, n = none.hidden ? count() : 1; let busy = false; const spring = (o, y, v, to, k, d) => { if (quiet) { const e = Math.min(1, dt * 14); o[y] += (to - o[y]) * e; o[v] = 0; if (Math.abs(to - o[y]) < .002) o[y] = to; } else { o[v] += (k * (to - o[y]) - d * o[v]) * dt; o[y] += o[v] * dt; } if (Math.abs(to - o[y]) + Math.abs(o[v]) * .1 > .004) busy = true; };
      spring(B, 'lift', 'v', f ? 15 : open ? 10 : 0, 210, 15); if (B.lift < 0) { B.lift = 0; B.v *= -.25; } const ease = (o, to) => { o.glow += (to - o.glow) * Math.min(1, dt * 7); if (Math.abs(to - o.glow) > .004) busy = true; }; ease(B, f ? (active < 0 ? 1 : .45) : 0);
      R.forEach((r, i) => { const use = i < n; if (use !== r.on) { r.on = use; r.wait = quiet ? 0 : use ? i * .035 : (R.length - 1 - i) * .012; } if (r.wait > 0) { r.wait -= dt; busy = true; } else spring(r, 'y', 'v', use ? 1 : 0, use ? 190 : 260, use ? 21 : 30); if (r.y < 0) { r.y = 0; r.v = 0; } const a = use && i === active && none.hidden; spring(r, 'lift', 'vl', a ? 11 : use ? 1 : 0, 260, 17); r.lift = Math.max(0, r.lift); ease(r, a ? 1 : 0); });
      const d = eyeTo - eye; eye += d * Math.min(1, dt * 9); if (Math.abs(d) > .5) busy = true; return busy; }
    const pen = make('canvas').getContext('2d'), caret = () => { if (document.activeElement !== input) return; const st = getComputedStyle(input); pen.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; const left = L.x - L.bw / 2 + input.offsetLeft; eyeTo = left + Math.min(input.clientWidth, pen.measureText(input.value.slice(0, input.selectionStart ?? 0)).width); poke(); };
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live && !pace.due(now)) { go(); return; } last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live = step(d); left -= d; } render(); go(); }
    const able = () => up && seen && !document.hidden && !dead && !manual; function go() { if (!raf && able() && (live || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; go(); } } const poke = () => { live = true; wake(); };
    const start = async () => { await fontReady; if (dead || !stage) return; up = true; resize(); canvas.style.opacity = 1; element.dataset.ready = ''; eye = eyeTo = L.x - L.bw * .3; wake(); }, resize = () => { measure(); if (!up) return; size(); print(); caret(); show(); step(1 / 120); render(); live = true; wake(); };
    photo.crossOrigin = 'anonymous'; photo.onload = () => start(); photo.onerror = () => { if (!dead && stage) { stage.destroy(); stage = null; flat(); } }; photo.src = o.image;
    on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; eyeTo = clamp(e.clientX - element.getBoundingClientRect().left, L.x - L.bw / 2, L.x + L.bw / 2); live = true; wake(); }); on(document, 'visibilitychange', wake); on(calm, 'change', poke); const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); place();
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 120)); k--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { poke, resize, caret, nudge(i, v) { if (calm.matches) return; if (i) { if (R[i - 1]) R[i - 1].vl += v; } else B.v += v; poke(); }, destroy() { cancelAnimationFrame(raf); raf = 0; up = false; io.disconnect(); photo.onload = photo.onerror = null; [tPage, tC].forEach(t => gl.deleteTexture(t)); [quad, grid, index].forEach(b => gl.deleteBuffer(b)); gl.deleteFramebuffer(fb); gl.deleteProgram(main.p); gl.deleteProgram(rays.p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

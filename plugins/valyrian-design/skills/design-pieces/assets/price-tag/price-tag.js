/**
 * Price tag: a thick cotton card on a cotton string, hanging against linen. Brush it and it swings and
 * twists; flick it, click it or press Enter and it turns over for the details.
 *
 *   const tag = mount(element, { name: 'Linen overshirt', note: 'Washed flax, undyed', price: '$180', size: 'Size M',
 *     details: [['Fabric', '100% linen'], ['Weight', '210 g/m²']], footer: 'Wash cool, dry in shade' });
 *   element.addEventListener('price-tag:flip', e => e.detail.side);      // 'front' or 'back'
 *   tag.flip(); tag.update({ price: '$150' }); tag.destroy();
 *
 * How it works, the parts that matter:
 *  1. Your words are drawn on a hidden page, then pressed: the ink is one channel, a softened copy is the
 *     depth of the dent. The shader walks a few steps through that depth towards the sun, so every letter
 *     has a lit wall and a shaded one, and they change as the card turns.
 *  2. The card is a real slab. A ray that misses the face can still hit the painted edge, or the inside of
 *     the hole.
 *  3. The linen is a path-traced photograph, once in the sun and once in the sky. The shadow of the card is
 *     worked out per pixel: it only takes the sun away, and gets softer as the card swings off the cloth.
 *  4. The two strands of string wind round each other as often as the card has turned.
 * Plain WebGL2, no library.
 */
import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* Shared with the bake, in centimetres. z points at the viewer, the cloth is z = 0. */
const FAR = 46, TAN = Math.tan(17.3 * Math.PI / 360), ASPECT = 4 / 3, MAX = 1.0, SUN = (() => { const v = [-.78, .42, .46], l = Math.hypot(...v); return v.map(x => x / l); })();
const W = 5.2, H = 8.5, TOP = .82, T = .125, PIVOT = 11.4, REST = [0, 3.35], PX = 150;            // the card hangs from a hole TOP below its upper edge

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tSun,tSky,tPage; uniform mat3 uR; uniform vec3 uHole; uniform vec2 uPivot; uniform float uTwist,uTime,uFocus,uPixel; uniform vec3 uInk,uEdge,uPaper,uFlat,uRing; uniform vec2 uRes; uniform float uOwn,uMean;
const vec3 SUN=vec3(${SUN.map(x => x.toFixed(5))}); const vec2 HALF=vec2(${(W / 2).toFixed(3)},${(H / 2).toFixed(3)}); const float T=${T.toFixed(3)}, MIDY=${(TOP - H / 2).toFixed(3)};
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 light(sampler2D t,vec2 u){ return pow(texture(t,u).rgb,vec3(2.2))*${MAX.toFixed(2)}; }
/* the outline: a rounded card with its shoulders cut, less the hole */
float outline(vec2 p){ p.y-=MIDY; vec2 q=abs(p)-HALF+.13; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.13; vec2 c=vec2(abs(p.x)-HALF.x,p.y-HALF.y); return max(d,(c.x+c.y*1.0+1.02)*.7071); }
float card(vec2 p){ return max(outline(p),.25-length(p)); }
/* a window bar and something leafy, far off */
float gobo(vec3 p){ vec3 q=p+SUN*((20.-p.z)/SUN.z); vec2 u=vec2(dot(q.xy,vec2(.88,.47)),dot(q.xy,vec2(-.47,.88))); u-=vec2(-25.6,33.8); float bar=smoothstep(.25,1.3,abs(u.y+5.4))*1.; float top=smoothstep(8.4,6.6,u.y); float leaf=n2(u*.42+vec2(uTime*.05,2.))*.6+n2(u*.95+vec2(3.,uTime*.08))*.4; return mix(.16,1.,bar*top)*mix(1.,.38,smoothstep(.55,.72,leaf)*smoothstep(-1.,5.,u.x)); }
/* the page: x ink, y depth of the dent, z paper fibre. Two sides lie next to each other */
vec4 page(vec2 p,float side){ vec2 u=vec2(p.x*side+HALF.x,p.y-MIDY+HALF.y)/(HALF*2.); return texture(tPage,vec2((clamp(u.x,.002,.998)+(side<0.?1.:0.))*.5,u.y)); }
float dent(vec2 p,float side){ vec4 t=page(p,side); return -.088*t.g+.024*(t.b-.5); }
vec3 cardFace(vec2 p,float side,out vec3 n,out float edge){
  vec4 t=page(p,side); float e=max(.010,uPixel*.75), h=dent(p,side); vec2 g=vec2(dent(p+vec2(e,0.),side)-dent(p-vec2(e,0.),side),dent(p+vec2(0.,e),side)-dent(p-vec2(0.,e),side))/(2.*e);
  float sd=card(p); edge=smoothstep(-.055,0.,sd); vec2 o=vec2(card(p+vec2(.01,0.))-sd,card(p+vec2(0.,.01))-sd)/.01; g-=o*edge*edge*.9;                           // the press rounds the rim a little
  g+=vec2(.010*sin(p.y*.8+1.),.012*sin(p.x*1.1)); n=normalize(vec3(-g,1.)); 
  vec3 s=transpose(uR)*SUN; s.z*=side; float sh=1.; if(s.z>.02){ vec2 k=s.xy/s.z; for(int i=1;i<7;i++){ float z=float(i)*.0140; sh=min(sh,1.-smoothstep(-.004,.016,dent(p+k*z,side)-h-z)); } } else sh=0.;
  float wear=t.b*.7+n2(p*34.)*.3, ink=smoothstep(.35,.65,t.r); vec3 c=uPaper*(.86+.16*t.b)*(1.-.16*t.g*(1.-ink)); c=mix(c,uInk*(.8+.5*wear)+vec3(.10)*smoothstep(.80,.95,wear),ink*(1.-.25*smoothstep(.72,.9,wear)));
  // the string's own small shadow, where it leaves the hole and crosses the top of the card
  if(side*uR[2].z>0.&&p.y>-.1){ float l=abs(p.x-.13*(p.y+.1)-.05); sh*=1.-.75*smoothstep(.13,.05,l)*smoothstep(-.1,.2,p.y); }
  n.z*=side; n=uR*n; float open=1.-.55*t.g*(1.-t.r*.3); float dl=max(0.,dot(n,SUN))*sh; float sp=pow(max(0.,dot(normalize(SUN+vec3(0.,0.,1.)),n)),40.)*ink*.10*sh; 
  return c*(open*(vec3(.40,.45,.54)*(.62+.38*n.z)+vec3(.17,.13,.085)*(1.-n.z*.5))+vec3(1.34,1.19,.98)*dl)+sp; }
/* cotton twine: two plies, soft, a few loose hairs. u runs across, s along */
vec4 twine(float u,float s,float r,float phase){ float x=u/r, k=clamp(x,-1.,1.), a=asin(k), w=sin(s*30.+a*1.55+phase), fib=n2(vec2(s*60.+a*7.,a*9.+s*20.)); float al=smoothstep(1.+uPixel/r*.8+.10*(fib-.5),1.-uPixel/r*.8,abs(x)); vec3 n=vec3(k*.95,.42*cos(s*30.+a*1.55+phase),sqrt(1.-k*k*.92)); vec3 c=vec3(.80,.735,.62)*(.72+.28*smoothstep(-.9,.3,w))*(.82+.3*fib);
  n=normalize(n); return vec4(c*(vec3(.42,.46,.53)*(.45+.55*n.z)+vec3(1.55,1.38,1.14)*max(0.,dot(n,SUN))*(.55+.45*smoothstep(-.8,.2,w))),al); }
void over(inout vec3 c,vec4 t){ c=mix(c,t.rgb,t.a); }
void main(){
  vec2 f=(vUv*2.-1.)*vec2(${(TAN * ASPECT).toFixed(6)},${TAN.toFixed(6)}); vec3 eye=vec3(0.,0.,${FAR.toFixed(1)}), d=normalize(vec3(f,-1.)), Q=eye+d*(${FAR.toFixed(1)}/-d.z);
  vec3 up=vec3(uPivot,uHole.z)-uHole; float len=length(up); up/=len; vec2 ax=up.xy, sd2=vec2(ax.y,-ax.x); mat3 inv=transpose(uR);
  // ---- the cloth, and what is taken away from it ----
  vec3 a=light(tSky,vUv)*.4, s=light(tSun,vUv), bare=a; float shade=0.; vec3 lo=inv*(Q-uHole), ls=inv*SUN;
  for(int i=-3;i<4;i++){ float t=(float(i)*T*.333-lo.z)/ls.z; if(t>0.){ vec2 p=lo.xy+ls.xy*t; float w=.02+.030*t; shade=max(shade,smoothstep(w,-w,card(p))); } }
  { vec3 p=Q+SUN*((uHole.z-Q.z)/SUN.z)-uHole; float y=dot(p.xy,ax), x=dot(p.xy,sd2); float w=.04+.012*uHole.z/SUN.z; shade=max(shade,.85*smoothstep(.13+w,.10-w*.5,abs(x))*smoothstep(-.1,.1,y)); }
  { float w=1.1+uHole.z*.55; vec2 p=(inv*(vec3(Q.xy,uHole.z)-uHole)).xy; p=(Q.xy-uHole.xy); p=vec2(dot(p,vec2(uR[1].y,-uR[1].x)),dot(p,uR[1].xy)); p.x/=max(.12,abs(uR[0].x)); float o=outline(p); a*=1.-.62*smoothstep(w,-w*.9,o)*min(1.,1.6/(.6+uHole.z)); }
  vec3 col=a+s*(1.-shade)*gobo(Q); 
  // dyed to the caller's colour: the weave and the live shadows stay, and both ease off toward the edges
  if(uOwn>.5){ vec3 Y=vec3(.2126,.7152,.0722); vec2 v=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.30,v.x)*smoothstep(.50,.34,v.y), open_=dot(bare+s,Y);
    float cast_=(dot(a,Y)+dot(s,Y)*(1.-shade)*mix(1.,gobo(Q),.6*inside))/open_; col=uFlat*mix(1.,pow(open_/uMean,.5),inside)*cast_; }
  // ---- string above the knot: two strands, wound as often as the card has turned ----
  vec3 P=eye+d*((uHole.z-${FAR.toFixed(1)})/d.z); vec2 v=P.xy-uHole.xy; float y=dot(v,ax), x=dot(v,sd2); const float KNOT=2.35; float gl=gobo(P); vec3 dim=vec3(mix(.42,1.,gl));
  if(abs(x)<.6&&y>-.3){
    if(y>KNOT){ float k=clamp((y-KNOT)/(len-KNOT),0.,1.), an=uTwist*k*.5+.5+y*.55; float c=cos(an), z=sin(an); float r=.082; for(int i=0;i<2;i++){ float side=(z>0.)==(i==0)?-1.:1.; vec4 t=twine(x-side*c*.088,y*1.05+side*3.,r,side); t.rgb*=dim*(side*z>0.?1.:.80); over(col,t); } }
    else { float k=y/KNOT; // the strand that goes behind the card
      float bx=-.02-.17*sin(k*3.1416)*uR[2].z; if(y>-.05){ vec4 t=twine(x-bx,y+7.,.082,1.); t.rgb*=dim*.86; over(col,t); } } }
  // ---- the card ----
  vec3 o=inv*(eye-uHole), r=inv*d; float px=uPixel; float faces=0., rims=0.; vec2 fp=vec2(0.); vec3 rp=vec3(0.); float side=r.z<0.?1.:-1.; vec3 dx=inv*dFdx(d)*${FAR.toFixed(1)}, dy=inv*dFdy(d)*${FAR.toFixed(1)};
  for(int i=0;i<4;i++){ vec2 j=vec2(i<2?-.25:.25,(i==0||i==3)?-.12:.38)*vec2(1.,i<2?1.:-1.); vec3 oo=o+(dx*j.x+dy*j.y); float t0=(side*T-oo.z)/r.z; vec2 p=oo.xy+r.xy*t0; float q=card(p); if(q<0.){ faces+=1.; fp+=p; continue; }
    float l=length(r.xy), t1=(-side*T-oo.z)/r.z, t=t0; if(l>1e-4&&q<l*(t1-t0)) for(int m=0;m<26;m++){ t+=max(q/l*.95,.0015); if(t>t1) break; q=card(oo.xy+r.xy*t); if(q<.004){ rims+=1.; rp+=oo+r*t; break; } } }
  if(rims>0.){ rp/=rims; vec2 p=rp.xy; float q=card(p); vec2 n=normalize(vec2(card(p+vec2(.01,0.))-q,card(p+vec2(0.,.01))-q)+1e-5); vec3 N=uR*vec3(n,0.); bool hole=length(p)<.6; float lay=n2(vec2(rp.z*90.,(p.x+p.y)*3.))*.6+n2(vec2(rp.z*30.,(p.x-p.y)*14.))*.4; vec3 c=hole?uPaper*.75:uEdge*(.75+.5*lay); float rnd=smoothstep(T,T*.55,abs(rp.z));
    c=c*(vec3(.42,.46,.53)*(.55+.45*max(N.z,0.))+vec3(.16,.12,.08)+vec3(1.55,1.38,1.14)*max(0.,dot(N,SUN))*gl*(hole?.35:1.))*(.80+.20*rnd); col=mix(col,c,(rims+faces)*.25); }
  if(faces>0.){ fp/=faces; vec3 n; float e; vec3 c=cardFace(fp,side,n,e); c=mix(c*vec3(.40,.44,.52),c,mix(.12,1.,gl)); col=mix(col,c,faces*.25); }
  // ---- the strand in front, and the knot ----
  if(abs(x)<.6&&y>-.2&&y<KNOT+.3){ float k=clamp(y/KNOT,0.,1.); float z=uR[2].z*side; float fx=(.05+.16*sin(k*3.1416)); float start=smoothstep(-.03,.05,y); if(y<KNOT){ vec4 t=twine(x-fx*(1.-k*.4),y,.082,0.); t.a*=start; t.rgb*=dim; over(col,t); }
    vec2 q=vec2(x-.01,y-KNOT); float rr=length(q*vec2(1.,.86)); if(rr<.24){ float band=q.x*.75+q.y*1.0; vec4 t=twine(mod(band+.075,.15)-.075,q.x*1.2-q.y*.6,.079,2.); vec3 n=normalize(vec3(q*4.6,1.)); t.rgb*=(.42+.85*max(0.,dot(n,SUN)))*dim; t.a=smoothstep(.215+px,.205-px,rr); vec3 base=vec3(.30,.26,.20)*dim; over(col,vec4(mix(base,t.rgb,smoothstep(.079,.06,abs(mod(band+.075,.15)-.075))),t.a)); } }
  if(uFocus>.001){ vec2 p=Q.xy-uHole.xy; p=vec2(dot(p,vec2(uR[1].y,-uR[1].x)),dot(p,uR[1].xy)); float q=abs(outline(p/vec2(1.))-.42); col=mix(col,uOwn>.5?uRing:vec3(.12,.035,.012),uFocus*smoothstep(.075,.045,q)*(1.-min(1.,(faces+rims)*.25))); }
  vec2 q=(vUv-vec2(.47,.53))*vec2(1.3,1.); col*=1.-.50*(1.-uOwn)*smoothstep(.28,.92,length(q)); col*=.96; col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.); col=pow(col,vec3(1./2.2)); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,1.06);
  col+=(h2(gl_FragCoord.xy+fract(uTime)*77.)-.5)*.018; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Price Tag";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:block}
.pt{position:relative;overflow:hidden;background:#a59475 center/cover no-repeat;-webkit-user-select:none;user-select:none}
.pt canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.pt-hit{position:absolute;padding:0;margin:0;border:0;background:none;cursor:grab;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent;color:#1b2440;font:500 15px/1.5 "Price Tag",Georgia,serif;text-align:left}.pt-hit:active{cursor:grabbing}
.pt.flat .pt-hit{left:50%;top:12%;transform:translateX(-50%);width:min(280px,80%);min-height:76%;padding:2em 1.6em;background:#f3ead9;border-radius:6px;box-shadow:3px 4px 0 #a83c22,14px 18px 30px #0006}.pt.flat .pt-hit b{font-size:2.6em;font-weight:750;display:block}.pt.flat .pt-hit:focus-visible{outline:3px solid #1b2440;outline-offset:5px}
.pt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

const LINEAR = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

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
 * options: { name, note, price, size, details: [[label, value]], footer, ink='#1b2440', edge='#c8401f', paper='#f4ecdd', side='front', hint='Turn over for details' }
 *          stage: any CSS colour to dye the linen. edge: 'fade' melts the picture into the page (the painted edge's colour is then edgeColor).
 * events:  price-tag:flip {side} as it starts to turn, price-tag:settled {side}
 */
export function mount(element, options = {}) {
  const o = { name: '', note: '', price: '', size: '', details: [], footer: '', ink: '#1b2440', edge: '#c8401f', paper: '#f4ecdd', side: 'front', hint: 'Turn over for details', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  // `edge` has always been the colour of the card's painted edge here: 'fade' asks for the soft edge instead
  const soften = o.edge === 'fade'; if (soften) o.edge = o.edgeColor || '#c8401f';
  // a stage colour of the caller's own dyes the linen: met exactly on screen. The curve here ends with a little
  // extra saturation, which is undone first
  const own = colour(options.stage), before = element.style.backgroundColor; let unfade = () => {}, mean = 1;
  const flatOf = rgb => { const l = .3 * rgb[0] + .6 * rgb[1] + .1 * rgb[2]; return unfilm(rgb.map(v => l + (v - l) / 1.06), .96, 0); };
  const flatLight = own && flatOf(own), ringLight = own && flatOf(colour(ink(own)));
  /** The average light in one of the two photographs of the cloth. */
  const brightness = img => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += .2126 * (d[i] / 255) ** 2.2 + .7152 * (d[i + 1] / 255) ** 2.2 + .0722 * (d[i + 2] / 255) ** 2.2; return sum / 4096 * MAX; };
  if (own) element.style.backgroundColor = hex(own);
  if (soften) element.style.backgroundColor = 'transparent';
  element.classList.add('pt'); const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'pt-hit'); btn.type = 'button'; const text = make('div', 'pt-sr'), live = make('div', 'pt-sr'); live.setAttribute('role', 'status'); text.id = `pt-${Math.random().toString(36).slice(2, 8)}`; btn.setAttribute('aria-describedby', text.id); element.append(css, btn, text, live);
  let side = o.side === 'back' ? 'back' : 'front', dead = false, stage = null, turn = () => {}, rewrite = () => {};
  const front = () => [o.name, o.note, o.price, o.size].filter(Boolean).join(', '), back = () => [...o.details.map(d => d.join(': ')), o.footer].filter(Boolean).join('. ');
  function words() { btn.setAttribute('aria-label', `${front()}. ${o.hint}`); btn.setAttribute('aria-pressed', side === 'back'); text.textContent = back(); }
  function sideIs(s) { if (s === side || dead) return; side = s; btn.setAttribute('aria-pressed', s === 'back'); live.textContent = s === 'back' ? back() : front(); element.dispatchEvent(new CustomEvent('price-tag:flip', { detail: { side }, bubbles: true })); }
  words();
  const api = { flip: s => { if (!s || s !== side) turn(1); }, get side() { return side; }, update(x) { Object.assign(o, x); if (o.edge === 'fade') o.edge = o.edgeColor || '#c8401f'; words(); rewrite(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, btn, text, live].forEach(n => n.remove()); element.classList.remove('pt', 'flat'); element.style.backgroundImage = ''; element.style.backgroundColor = before; unfade(); delete element.dataset.ready; } };

  function flat() { // the same tag in plain HTML, on the same cloth
    element.classList.add('flat'); element.style.backgroundImage = `url("${url('sun.webp')}")`;
    rewrite = () => { btn.replaceChildren(); const line = (t, tag = 'span') => { if (!t) return; const n = document.createElement(tag); n.textContent = t; if (tag === 'span') n.style.display = 'block'; btn.append(n); }; if (side === 'front') { line(o.name); line(o.note); line(o.price, 'b'); line(o.size); } else { o.details.forEach(d => line(d.join(': '))); line(o.footer); } };
    turn = () => { sideIs(side === 'front' ? 'back' : 'front'); rewrite(); }; rewrite(); on(btn, 'click', () => turn()); return { destroy() { btn.replaceChildren(); } };
  }
  try { stage = build(); } catch (e) { console.warn('price-tag: no WebGL, showing the plain card', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); element.insertBefore(canvas, btn); if (soften) unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .06, bottom: .035 } : { wide: true, x: .18, y: .12, bottom: .08 });
    let prog, loc = {}, up = false, waiting = 3, pageTex = null; const imgs = [], at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- setting the type. Sizes in centimetres ---- */
    const PW = Math.round(W * PX), PH = Math.round(H * PX), sheet = document.createElement('canvas'); sheet.width = PW * 2; sheet.height = PH; const g = sheet.getContext('2d', { willReadFrequently: true }); let printed = null;
    function print() {
      const cm = v => v * PX, type = (t, x, y, size, weight, align = 'left', max = 9, track = 0) => { if (!t) return 0; g.textAlign = align; let s = cm(size); do { g.font = `${weight} ${s}px "Price Tag",Georgia,serif`; if ('letterSpacing' in g) g.letterSpacing = `${track * s}px`; s *= .96; } while (g.measureText(t).width > cm(max)); g.fillText(t, x, y); return g.measureText(t).width / PX; };
      const wrap = (t, size, weight, max) => { g.font = `${weight} ${cm(size)}px "Price Tag",Georgia,serif`; const out = ['']; for (const w of t.split(/\s+/)) { const k = `${out.at(-1)} ${w}`.trim(); if (g.measureText(k).width > cm(max) && out.at(-1)) out.push(w); else out[out.length - 1] = k; } return out; };
      const M = .55, full = W - 2 * M; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; g.fillRect(0, 0, PW * 2, PH);
      const sideOf = (x0, blind, draw) => { g.save(); g.translate(x0, 0); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#f00'; draw(); g.strokeStyle = g.fillStyle = blind; g.lineWidth = cm(.045); const e = .27, c = 1.02; g.beginPath(); [[e, c + e * .42], [c + e * .42, e], [W - c - e * .42, e], [W - e, c + e * .42], [W - e, H - e], [e, H - e]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](cm(p[0]), cm(p[1]))); g.closePath(); g.stroke(); g.beginPath(); g.arc(PW / 2, cm(TOP), cm(.43), 0, 7); g.stroke(); g.restore(); };   // a frame and a ring pressed without ink
      sideOf(0, '#0f0', () => { wrap(o.name, .56, 640, full).slice(0, 2).forEach((l, i) => type(l, cm(M), cm(2.42 + i * .68), .56, 640, 'left', full)); const two = wrap(o.name, .56, 640, full).length > 1 ? .68 : 0; type(o.note, cm(M), cm(3.0 + two), .285, 480, 'left', full); g.fillRect(cm(M), cm(3.42 + two), cm(full), cm(.028)); type(o.price, cm(M - .05), cm(6.35), 2.15, 760, 'left', full + .08, -.035); type(o.size, cm(M), cm(H - .78), .33, 560, 'left', full); });
      sideOf(PW, '#0f0', () => { const n = Math.max(1, o.details.length), gap = Math.min(.98, 4.6 / n); o.details.forEach(([k, v], i) => { const y = 2.35 + i * gap; type(k, cm(M), cm(y), .27, 480, 'left', full * .42); type(v, cm(W - M), cm(y), .32, 640, 'right', full * .60); g.fillRect(cm(M), cm(y + gap * .30), cm(full), cm(.020)); }); wrap(o.footer, .27, 480, full).slice(0, 3).forEach((l, i, a) => type(l, cm(M), cm(H - .72 - (a.length - 1 - i) * .42), .27, 480, 'left', full)); });
      // press it: what was printed or drawn blind becomes a dent with soft walls
      const im = g.getImageData(0, 0, PW * 2, PH), px = im.data, N = PW * 2 * PH, w = PW * 2; let a = new Float32Array(N), b = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = Math.max(px[i * 4], px[i * 4 + 1]); const blur = r => { for (const [step, len, lines, jump] of [[1, w, PH, w], [w, PH, w, 1]]) { for (let l = 0; l < lines; l++) { const s = l * jump; let sum = 0; for (let k = -r; k <= r; k++) sum += a[s + clamp(k, 0, len - 1) * step]; for (let i = 0; i < len; i++) { b[s + i * step] = sum / (2 * r + 1); sum += a[s + Math.min(len - 1, i + r + 1) * step] - a[s + Math.max(0, i - r) * step]; } } [a, b] = [b, a]; } }; blur(1); blur(2);
      // cotton: thousands of short hairs, pressed flat
      const hair = document.createElement('canvas'); hair.width = 512; hair.height = 512; const h = hair.getContext('2d', { willReadFrequently: true }); h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 512); let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5200; i++) { const x = rnd() * 512, y = rnd() * 512, an = rnd() * 6.283, l = 5 + rnd() * 22, c = rnd() < .5 ? 255 : 0; h.strokeStyle = `rgba(${c},${c},${c},${.05 + rnd() * .13})`; h.lineWidth = .8 + rnd() * 1.6; for (const [ox, oy] of [[0, 0], [x > 256 ? -512 : 512, 0], [0, y > 256 ? -512 : 512]]) { h.beginPath(); h.moveTo(x + ox, y + oy); h.quadraticCurveTo(x + ox + Math.cos(an) * l * .5 + (rnd() - .5) * 8, y + oy + Math.sin(an) * l * .5 + (rnd() - .5) * 8, x + ox + Math.cos(an) * l, y + oy + Math.sin(an) * l); h.stroke(); } }
      const hd = h.getImageData(0, 0, 512, 512).data; for (let i = 0; i < N; i++) { px[i * 4 + 1] = a[i]; px[i * 4 + 2] = hd[((i / w | 0) % 512 * 512 + (i % w) % 512) * 4]; px[i * 4 + 3] = 255; } printed = im;
    }
    const tex = (i, src, mip = true) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i < 2 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    function setup() {
      prog = gl.createProgram(); loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog); gl.useProgram(prog); ['tSun', 'tSky', 'tPage'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); if (imgs[0] && imgs[1]) imgs.forEach((m, i) => tex(i, m)); if (printed) pageTex = tex(2, printed);
    }
    setup(); const done = () => { if (!--waiting && !dead) { imgs.forEach((m, i) => tex(i, m)); if (own) mean = brightness(imgs[0]) + .4 * brightness(imgs[1]); print(); pageTex = tex(2, printed); ready(); } };
    ['sun.webp', 'sky.webp'].forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead && stage) { stage.destroy(); stage = flat(); } }; m.src = url(f); }); Promise.all(['480', '640', '760'].map(w => document.fonts.load(`${w} 40px "Price Tag"`))).then(done, done);
    rewrite = () => { if (!up) return; print(); gl.deleteTexture(pageTex); pageTex = tex(2, printed); wake(); };

    const pace = pacer(); let vw = 1, vh = 1, view = [0, 0, 1, 1];
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); gl.viewport(0, 0, canvas.width, canvas.height); const a = vw / vh / ASPECT, h = a < 1 ? 1 : Math.max(.74, 1 / a), w = h * a, cy = clamp(.47, h / 2, 1 - h / 2); view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2]; U('uPixel', (view[3] - view[1]) * 2 * TAN * FAR / canvas.height); }

    /* ---- hanging. Angles in radians: swing of the string, lean of the card on it, twist round it, nod ---- */
    let t = 0, sw = 0, swv = 0, ln = 0, lnv = 0, tw = side === 'back' ? Math.PI : 0, twv = 0, goal = tw, nod = 0, nodv = 0, focus = 0, hold = null, away = .30, flips = 0, settled = true, quiet = 0, brush = 0;
    turn = dir => { if (calm.matches) { goal += Math.PI * dir; } else { goal = Math.round(goal / Math.PI) * Math.PI + Math.PI * dir; twv += 5.2 * dir; swv += .10 * dir; nodv += .5; } settled = false; quiet = 0; sideIs(Math.round(goal / Math.PI) % 2 ? 'back' : 'front'); wake(); };
    function step(dt) {
      t += dt; quiet += dt; const slow = calm.matches, n = 4, d = dt / n;
      for (let i = 0; i < n; i++) {
        if (hold?.turning) { const v = (hold.want - tw) * 18; twv += (clamp(v, -26, 26) - twv) * Math.min(1, d * 40); tw += twv * d; goal = Math.round(tw / Math.PI) * Math.PI; }
        else { if (Math.abs(twv) > 7.5) { goal = Math.round((tw + twv * .16) / Math.PI) * Math.PI; twv -= twv * 1.15 * d; } else twv += (-19 * Math.sin(clamp(tw - goal, -1.57, 1.57)) * (Math.abs(tw - goal) > 1.57 ? 1.0 : 1) - (slow ? 9 : 1.55) * twv) * d; tw += twv * d; }
        swv += (-11.5 * Math.sin(sw) - .62 * swv + (hold ? (hold.pull - sw) * 40 : 0)) * d; sw += swv * d; lnv += (-62 * (ln - sw * .35) - 2.6 * lnv) * d; ln += lnv * d; nodv += (-48 * nod - 3.4 * nodv) * d; nod += nodv * d;
      }
      if (slow) { sw = ln = nod = 0; swv = lnv = nodv = 0; }
      const s = Math.round(goal / Math.PI) % 2 ? 'back' : 'front'; if (!hold && Math.abs(twv) < 7.5) sideIs(s); if (!settled && !hold && Math.abs(tw - goal) < .03 && Math.abs(twv) < .15) { settled = true; element.dispatchEvent(new CustomEvent('price-tag:settled', { detail: { side }, bubbles: true })); }
      const clear = .32 + W * .5 * Math.abs(Math.sin(tw)) * .92 + Math.max(0, Math.sin(nod)) * 1.2; away += (clear - away) * Math.min(1, dt * 14); if (away < clear - .25) away = clear - .25;
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 11); brush *= Math.exp(-dt * 5);
    }
    function render() {
      const air = calm.matches ? 0 : 1, a = tw + air * (.030 * Math.sin(t * .83) + .018 * Math.sin(t * 1.37)), z = -(ln + air * .004 * Math.sin(t * .9)), x = nod * .5, L = PIVOT - REST[1], hx = REST[0] + Math.sin(sw) * L, hy = PIVOT - Math.cos(sw) * L;
      const ca = Math.cos(a), sa = Math.sin(a), cz = Math.cos(-z), sz = Math.sin(-z), cx = Math.cos(x), sx = Math.sin(x); // lean, then twist, then nod; columns
      const c0 = [ca, 0, -sa], c1 = [sa * sx, cx, ca * sx], c2 = [sa * cx, -sx, ca * cx], rot = v => [v[0] * cz - v[1] * sz, v[0] * sz + v[1] * cz, v[2]]; const m = [c0, c1, c2].map(rot); gl.uniformMatrix3fv(at('uR'), false, m.flat());
      U('uView', ...view); U('uHole', hx, hy, away); U('uPivot', REST[0], PIVOT); U('uTwist', a); U('uTime', calm.matches ? 0 : t); U('uFocus', focus); U('uRes', canvas.width, canvas.height); U('uOwn', own ? 1 : 0); if (own) { U('uFlat', ...flatLight); U('uRing', ...ringLight); U('uMean', mean); } U('uInk', ...LINEAR(o.ink)); U('uEdge', ...LINEAR(o.edge)); U('uPaper', ...LINEAR(o.paper)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // the real button follows the card
      const w = view[2] - view[0], h = view[3] - view[1], X = q => ((q / (TAN * (FAR - away)) / ASPECT * .5 + .5) - view[0]) / w * vw, Y = q => (1 - ((q / (TAN * (FAR - away)) * .5 + .5) - view[1]) / h) * vh, cyy = hy + (TOP - H / 2) * cz, cxx = hx + (H / 2 - TOP) * sz, k = [X(cxx - W / 2), Y(cyy + H / 2), X(cxx + W / 2), Y(cyy - H / 2)].map(Math.round); if (k.join() !== place) { place = k.join(); Object.assign(btn.style, { left: `${k[0]}px`, top: `${k[1]}px`, width: `${k[2] - k[0]}px`, height: `${k[3] - k[1]}px` }); }
    }
    let place = '';

    /* ---- hands ---- */
    const cmPer = () => (view[3] - view[1]) * 2 * TAN * FAR / vh; let lx = 0, ly = 0, lt = 0;
    on(element, 'pointermove', e => { const n = performance.now(), dt = Math.max(8, n - lt) / 1000, dx = (e.clientX - lx) * cmPer(), dy = (e.clientY - ly) * cmPer(); lx = e.clientX; ly = e.clientY; const fresh = n - lt < 100; lt = n; if (hold) { if (e.pointerId !== hold.id) return; const far = (e.clientX - hold.x) * cmPer(); if (Math.abs(far) > .22) { hold.turning = true; } hold.want = hold.from + far * .62; hold.pull = clamp(far * .010, -.07, .07); settled = false; return; }
      if (!fresh || calm.matches || e.pointerType === 'touch') return; const r = btn.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 2 - 1, v = (e.clientY - r.top) / r.height; if (Math.abs(u) > 1.05 || v < 0 || v > 1.05) return; // a finger drawn across it: friction swings it, and pushes on one side twist it
      const vx = clamp(dx / dt, -60, 60), vy = clamp(dy / dt, -60, 60), q = .35 + .65 * v; swv += vx * .0032 * q; lnv += vx * .0075 * (v - .2); twv += clamp(vx * .020 * (1 - Math.abs(u) * .3) - u * Math.hypot(vx, vy) * .010, -.9, .9); nodv -= Math.abs(vx) * .002 + vy * .003; settled = false; quiet = 0; wake(); });
    on(btn, 'pointerdown', e => { if (e.button) return; hold = { id: e.pointerId, x: e.clientX, from: tw, want: tw, pull: sw, turning: false, at: performance.now(), count: goal }; nodv += .55 * (calm.matches ? 0 : 1); lx = e.clientX; ly = e.clientY; try { btn.setPointerCapture(e.pointerId); } catch {} wake(); });
    let ate = false; const drop = e => { if (!hold) return; const h = hold; hold = null; if (h.turning) { ate = true; setTimeout(() => { ate = false; }, 60); const thrown = twv * .30, was = Math.round(h.from / Math.PI) * Math.PI; goal = Math.round((tw + thrown) / Math.PI) * Math.PI; if (goal === was && Math.abs(tw - was) > .55 && e.type === 'pointerup') goal = was + Math.sign(tw - was) * Math.PI; if (calm.matches) goal = clamp(goal, was - Math.PI, was + Math.PI); sideIs(Math.round(goal / Math.PI) % 2 ? 'back' : 'front'); } settled = false; }; on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    on(btn, 'click', e => { if (ate) { ate = false; return; } const r = btn.getBoundingClientRect(); turn(e.detail && e.clientX < r.left + r.width / 2 ? -1 : 1); });
    on(btn, 'keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); } });

    /* ---- clock: only while seen; half rate when it merely hangs; trades resolution for speed ---- */
    let raf = 0, last = 0, seen = true, manual = false;
    const resting = () => settled && !hold && Math.hypot(swv, sw * 3.4) + Math.hypot(twv, (tw - goal) * 4.4) + Math.abs(lnv) < .16; // speed and how far it still has to swing, so that it does not count as resting at each turn
    function frame(now) { raf = requestAnimationFrame(frame); const rest = resting(); if (rest && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, !rest)) resize(); /* print is always sharp once the tag hangs still */ step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.backgroundImage = `url("${url('still.webp')}")`; wake(); }); on(canvas, 'webglcontextrestored', () => { setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); }; api.nudge = (a = .1, b = 2) => { swv += a; twv += b; settled = false; };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); btn.removeAttribute('style'); } };
  }
}

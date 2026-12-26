/**
 * Ceramic card: a membership card thrown in clay, carved, glazed and gilded round the edge.
 * It lifts and leans to the pointer so the window slides over the glaze. Press it and it turns over.
 *
 *   const card = mount(element, { front: { title: 'Open Studio', kind: 'Member card' }, back: { title: 'Kiln pass' } });
 *   element.addEventListener('ceramic-card:flip', e => e.detail.side);      // 'front' or 'back', when it lands
 *   card.flip(); card.update({ front: { ... } }); card.destroy();
 *
 *   stage: any CSS colour for the table and plinth. edge: 'fade' melts the picture into the page.
 *
 * How it works, the parts that matter:
 *  1. Crackle is not cell noise. crackle.webp was grown the way glaze really cracks: each piece splits in two
 *     across its long side, again and again, so late cracks always end square on earlier ones.
 *  2. Glaze is coloured glass with depth. Light is absorbed by thickness, so the carved petals show only
 *     because glaze pools beside them. The lettering is dark slip laid under that same glass.
 *  3. Cracks run down through the glass, so they are read at two depths along the bent view ray.
 *  4. The card is a true thin block: one ray, a few steps, and its shadow is the same block seen from the light.
 */
import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), HALF = [1.6, 1.0], THICK = .062, DIST = 13, TILT = .56, STEP = .34;
const BASE = /* glsl */`#version 300 es
precision highp float;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n2(p)*.5+n2(p*2.03+7.)*.25+n2(p*4.1+3.)*.125+n2(p*8.3+9.)*.0625; }
const vec2 HALF=vec2(${HALF.map(v => v.toFixed(2))}); out vec4 o;`;
// A chrysanthemum cut into the clay, rings of petals, inner ones on top. rg = slope, b = height, a = where glaze pools
const CARVE = BASE + /* glsl */`uniform vec2 uPx;
const vec2 C=vec2(1.02,-.52);
vec2 flower(vec2 p){ vec2 q=p-C; float r=length(q),a=atan(q.y,q.x); r+=.012*(n2(p*3.)-.5);
  float R=0.,h=0.,pool=0.; for(int k=0;k<9;k++){ float f=float(k), n=k==0?1.:7.+f*4., Rn=.115+.168*f+.010*f*f, u=fract(a*n/6.28318+f*.5+.13)-.5, tip=k==0?1.:1.-.115*pow(abs(u)*2.,2.4)*(3.2/(1.+f*.42)); float E=Rn*tip;
    if(r<E){ float t=clamp((r-R)/max(E-R,.05),0.,1.), cup=1.-pow(abs(u)*2.,3.); h=k==0?.55+.45*sqrt(max(1.-r*r/(Rn*Rn),0.)):t*.72*(.55+.45*cup)+.08*exp(-u*u*160.)*t; h*=smoothstep(0.,.045,E-r); break; } R=E; pool=exp(-(r-E)*20.)*smoothstep(0.,.010,r-E); }
  return vec2(h,pool); }
void main(){ vec2 p=(gl_FragCoord.xy/uPx*2.-1.)*HALF; vec2 e=vec2(.009,0.); vec2 m=flower(p); float fade=smoothstep(1.75,.95,length(p-C));
  float a=flower(p+e).x-flower(p-e).x,b=flower(p+e.yx).x-flower(p-e.yx).x; vec2 s=vec2(a,b)/(2.*e.x); o=vec4(s/(1.+length(s)*.22)*fade,m.x*fade,m.y*fade); }`;
const FRAG = BASE + /* glsl */`uniform sampler2D tCrack,tCarve,tFace; uniform vec2 uRes; uniform vec3 uEye,uX,uY,uZ,uPos,uWall,uGlass,uFlat,uRing; uniform float uOwn; uniform mat3 uRot; uniform float uFoc,uTime,uFocus,uSide;
const float T=${THICK.toFixed(3)}, CR=.150, DROP=${STEP.toFixed(2)}, DR=1.58; const vec3 L=normalize(vec3(-.60,.46,.62)), KEY=vec3(1.,.945,.86)*2.7, GOLD=vec3(1.,.645,.27);
float rr(vec2 p){ vec2 q=abs(p)-HALF+CR; return length(max(q,0.))+min(max(q.x,q.y),0.)-CR; }
float map(vec3 q){ const float r=.045; float d=rr(q.xy)+r; vec2 b=vec2(d,abs(q.z)-T+r); return length(max(b,0.))+min(max(b.x,b.y),0.)-r; }
// the studio: one tall window split by a bar, up and left, a long strip low on the right, warm plaster everywhere else
float pane(vec3 r,vec3 d,vec2 s,float turn,float e){ float k=dot(r,d); if(k<=0.) return 0.; vec3 x=normalize(cross(vec3(0.,0.,1.),d)),y=cross(d,x); vec2 q=vec2(dot(r,x),dot(r,y))/k; q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q; vec2 m=smoothstep(s+e,s-e,abs(q)); return m.x*m.y*min(1.,s.x/e*.7)*min(1.,s.y/e*.7)*smoothstep(e*.4+.008,e*.4+.014,abs(q.x-s.x*.22)); }
vec3 studio(vec3 r,float e){ vec3 c=mix(uWall*.30,vec3(.30,.29,.27),smoothstep(-.1,.8,r.z)); c+=vec3(1.,.97,.93)*pane(r,normalize(vec3(.120,.600,.80)),vec2(.046,.24),.62,.004+e)*8.; c+=vec3(1.,.96,.90)*pane(r,L,vec2(.34,.44),0.,.05+e)*5.; c+=vec3(1.,.92,.80)*pane(r,normalize(vec3(.88,-.18,.42)),vec2(.60,.12),0.,.05+e)*3.2; return c; }
// how much of the lamp the card hides from p: the same block, looked at from the lamp
vec2 hidden(vec3 p){ vec3 q=(p-uPos)*uRot,l=L*uRot; float t=-q.z/(abs(l.z)<.02?.02:l.z); float s=1.; if(t>-.02){ float w=.014+.20*max(t,0.); s=smoothstep(-w,w,rr(q.xy+l.xy*t)); } vec3 b=abs(q)-vec3(HALF-.03,T); float d=length(max(b,0.)); vec3 up=vec3(0.,0.,1.)*uRot; return vec2(s,1.-.78*exp(-d*4.6)); }
vec3 plaster(vec3 p,vec3 n,bool top){
  vec2 u=abs(n.z)>.5?p.xy:vec2(atan(p.y,p.x)*1.5,p.z*2.); vec2 w=u+vec2(fbm(u*.9),fbm(u*.9+5.))*1.1; float a=fbm(w*1.3), e=.012; vec2 k=vec2(1.5,3.1); float g=fbm(w*k),gx=fbm((w+vec2(e,0.))*k)-g,gy=fbm((w+vec2(0.,e))*k)-g; float pit=smoothstep(.86,.95,n2(u*31.+a*3.))*smoothstep(.55,.75,n2(u*2.3+8.));
  vec3 N=normalize(n-vec3(gx,gy,0.)*3.0*(top?.8:.6)+vec3(n2(u*70.)-.5,n2(u*70.+4.)-.5,0.)*.10); vec3 c=uWall*(.90+.16*a+.05*(n2(u*150.)-.5)); c*=1.-.28*pit; if(uOwn>.5) c=max(c,vec3(.040,.042,.048)*(.90+.16*a));    // a plinth on a near black stage still has to be seen
  vec2 s=hidden(p); float sh=s.x,ao=s.y; if(p.z<.01-DROP){ float t=clamp(dot(-p.xy,L.xy)/dot(L.xy,L.xy),0.,-p.z/L.z*1.); t=clamp(t*L.z,0.,-p.z)/L.z; float d=length(p.xy+L.xy*t)-DR; sh*=smoothstep(-.02-t*.10,.02+t*.16,d); ao*=1.-.62*exp(-max(length(p.xy)-DR,0.)*3.6); }
  if(uOwn>.5&&p.z<.01-DROP){ vec3 amb=vec3(.36,.37,.40); vec2 v=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.36,v.x)*smoothstep(.50,.36,v.y); return uFlat*(.975+.04*a)*(1.-.10*pit)*mix(vec3(1.),(KEY*max(dot(N,L),0.)*sh+amb*ao)/(KEY*L.z+amb),inside); }   // the table in the caller's colour, exactly
  float lam=max(dot(N,L),0.), pool=mix(.62,1.10,smoothstep(5.2,.4,length(p.xy-vec2(-1.3,1.)))); return c*(KEY*lam*sh*pool+(vec3(.36,.37,.40)+uWall*.16)*ao*(top?1.:.9)); }
vec3 card(vec3 q,vec3 n,vec3 rd){ // everything in the card's own space
  float back=q.z<0.?1.:0.; vec2 p=back>.5?vec2(q.x,-q.y):q.xy; vec2 uv=p/HALF*.5+.5; vec3 V=-rd; vec3 wp=uRot*q+uPos; float d=rr(p), flat_=smoothstep(.75,.97,abs(n.z));
  vec3 F0; vec4 cv=back>.5?vec4(0.):texture(tCarve,uv,1.6); vec2 fuv=vec2(uv.x*.5+back*.5,uv.y); vec4 ink=texture(tFace,fuv);
  float hand=.012*(n2(p*5.)-.5)+.006*(n2(p*23.)-.5), gold=smoothstep(-.052,-.046,d+hand); gold=max(gold,1.-flat_);
  float bisc=ink.b*flat_; float glaze=(1.-gold)*(1.-bisc);
  vec3 N=n; vec2 wave=vec2(n2(p*2.6),n2(p*2.6+9.))-.5; wave+=(vec2(n2(p*9.),n2(p*9.+5.))-.5)*.30; vec2 g=cv.xy*.024+wave*.013; float lip=exp(-max(-d-.03,0.)*26.); vec2 e=vec2(.004,0.); vec2 rg=vec2(rr(p+e)-rr(p-e),rr(p+e.yx)-rr(p-e.yx))/.008; g-=rg*lip*.10; float turn=back>.5?-1.:1.; 
  // bend the eye into the glass and look for cracks near the top and near the clay
  vec2 in_=vec2(rd.x,rd.y*turn)/max(abs(rd.z),.3)*.62; float deep=.016; vec2 cu=back>.5?vec2(1.-uv.x,uv.y):uv; vec2 s1=(p+in_*deep*.15)/HALF*.5+.5,s2=(p+in_*deep)/HALF*.5+.5; if(back>.5){ s1.x=1.-s1.x; s2.x=1.-s2.x; } float c1=texture(tCrack,s1).r,c2=texture(tCrack,s2).r; float crack=max(c1,c2*.72);
  g+=vec2(dFdx(c1),dFdy(c1))*.02; N=normalize(vec3(n.xy-g*flat_*vec2(1.,turn),n.z)); vec3 Nw=uRot*N,Vw=uRot*V; vec3 r=reflect(-Vw,Nw); vec2 s=hidden(wp+Nw*.02); float nl=dot(Nw,L), lam=clamp((nl+.15)/1.15,0.,1.); vec3 lit=KEY*lam+vec3(.44,.45,.47)*(.75+.25*Nw.z);
  vec3 col;
  // glaze: white clay seen through coloured glass, thick where it pooled
  float thick=.85+.34*(fbm(p*1.7+3.)-.4)*2.+1.55*cv.a+.42*(1.-cv.b)*smoothstep(.02,.25,cv.b+cv.a)-.40*cv.b+.85*lip; vec3 clay=vec3(.80,.785,.74)*(1.-.05*n2(p*60.)); clay=mix(clay,vec3(.055,.034,.028),ink.r*.97); vec3 body=clay*exp(-uGlass*max(thick,.12)*1.15);
  float speck=smoothstep(.965,.985,h2(floor(p*34.)+back*7.))*smoothstep(.30,.12,length(fract(p*34.)-.5+.4*(vec2(h2(floor(p*34.)+3.),h2(floor(p*34.)+5.))-.5))); body=mix(body,vec3(.10,.055,.03),speck*.55); body=mix(body,body*vec3(.30,.19,.12)+vec3(.012,.006,.002),clamp(crack*1.25,0.,1.)*(1.-ink.r)); body+=uGlass.zyx*0.;
  float F=.05+.95*pow(1.-max(dot(Nw,Vw),0.),5.); col=body*lit*(1.-F)+studio(r,.007+.08*smoothstep(1.1,3.,length(cv.xy)))*F*(1.-.5*crack)*(1.-.6*ink.r);
  // bare clay, where the glaze was wiped away
  vec3 raw=vec3(.70,.50,.37)*(.90+.16*n2(p*70.)+.10*n2(p*vec2(6.,120.))); raw=mix(raw,vec3(.022,.013,.009),ink.r*.97); vec3 rawc=raw*(KEY*lam+vec3(.44,.45,.47)); float edge=smoothstep(.02,.5,ink.b)*smoothstep(.98,.5,ink.b); rawc*=1.-.35*edge; col=mix(col,rawc,bisc);
  // burnished gold, brushed on by hand
  vec3 gn=normalize(Nw+uRot*vec3((n2(p*vec2(26.,30.))-.5)*.10,(n2(p*31.+4.)-.5)*.10,0.)); vec3 gr=reflect(-Vw,gn); vec3 gc=GOLD*(studio(gr,.05)*.95+.10)+GOLD*KEY*max(dot(gn,L),0.)*.24; if(gr.z<0.) gc=mix(gc,GOLD*uWall*.95,.7); gc*=.86+.2*n2(p*11.); col=mix(col,gc,max(gold,ink.g*flat_*(1.-bisc)));
  col*=mix(.55,1.,smoothstep(0.,.30,wp.z+.05+.4*max(Nw.z,0.))); return col; }
vec3 film(vec3 c){ c*=.72; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.16); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 shade(vec2 px,out float edge){ vec3 rd=normalize(uX*px.x+uY*px.y+uZ*uFoc),col; edge=1.;
  vec3 ro=(uEye-uPos)*uRot,d=rd*uRot; // card space
  vec3 iv=1./d, a=(-vec3(HALF,T)-ro)*iv,b=(vec3(HALF,T)-ro)*iv; vec3 mn=min(a,b),mx=max(a,b); float t0=max(max(mn.x,mn.y),mn.z),t1=min(min(mx.x,mx.y),mx.z); bool hit=false; vec3 q;
  if(t0<t1&&t1>0.){ q=ro+d*t0; if(abs(abs(q.z)-T)<1e-3&&rr(q.xy)<-.05){ hit=true; } else { float t=t0; for(int i=0;i<22;i++){ q=ro+d*t; float m=map(q); if(m<.0008){ hit=true; break; } t+=m; if(t>t1) break; } } edge=abs(rr(q.xy)+.02); }
  if(hit){ vec3 n; if(rr(q.xy)<-.05) n=vec3(0.,0.,sign(q.z)); else { vec2 h=vec2(.0015,0.); n=normalize(vec3(map(q+h.xyy)-map(q-h.xyy),map(q+h.yxy)-map(q-h.yxy),map(q+h.yyx)-map(q-h.yyx))); } return card(q,n,d); }
  // plinth and table
  float tz=-uEye.z/rd.z; vec3 p=uEye+rd*tz; float r=length(p.xy); const float BV=.035;
  if(r<DR){ float k=smoothstep(DR-BV,DR,r); vec3 n=normalize(vec3(p.xy/r*k*k*1.3,1.)); edge=min(edge,DR-r); col=plaster(p,n,true); }
  else { float A=dot(rd.xy,rd.xy),B=dot(uEye.xy,rd.xy),C=dot(uEye.xy,uEye.xy)-DR*DR,D=B*B-A*C; float t=D>0.?(-B-sqrt(D))/A:-1.; vec3 w=uEye+rd*t; if(D>0.&&w.z<.03&&w.z>-DROP){ vec3 n=vec3(w.xy/DR,0.); n=normalize(n+vec3(0.,0.,smoothstep(-BV,0.,w.z)*.9)); edge=min(edge,.0+abs(w.z)); col=plaster(w,n,false)*mix(.72,1.,smoothstep(-DROP,-.05,w.z)); }
    else { p=uEye+rd*(-(uEye.z+DROP)/rd.z); edge=min(edge,abs(length(p.xy)-DR)); col=plaster(p,vec3(0.,0.,1.),false); } }
  if(uFocus>.01){ float f=abs(rr((uEye+rd*tz).xy)-.10); vec3 g=uEye+rd*tz; col=mix(col,uOwn>.5?uRing:vec3(.05,.025,.01),uFocus*smoothstep(.017,.011,f)); }
  return col; }
void main(){ vec2 px=gl_FragCoord.xy-.5*uRes; float e,z; vec3 c=film(shade(px,e)); float w=2.2/uFoc*${DIST.toFixed(1)}; if(e<w+.012) c=(c+film(shade(px+vec2(.40,.15),z))+film(shade(px+vec2(-.15,.40),z))+film(shade(px-vec2(.40,.15),z)))*.25;
  vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.36*dot(v,v)*(1.-uOwn); o=vec4(c+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014,1.); }`;

const CSS = `.cc{position:relative;overflow:hidden;isolation:isolate;background:#a996b3}.cc>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cc-hit{position:absolute;margin:0;padding:0;border:0;background:none;border-radius:5% / 8%;cursor:pointer;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent;font:inherit;color:inherit}
.cc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (forced-colors:active){.cc-hit:focus-visible{outline:3px solid Highlight}}
.cc.flat{background:#a996b3 var(--cc-blank) center/cover}.cc.flat .cc-hit:focus-visible{outline:3px solid #2b1a0e;outline-offset:6px}.cc-face{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}`;

export function mount(element, options = {}) {
  const o = { side: 'front', glaze: '#a3bda6', stage: '#b7a3bf', label: 'Member card', turn: 'Turn the card over', ...options }, words = { front: { title: 'Open Studio', kind: 'Member card', name: 'Sample Name', number: 'No. 0000', until: 'To 12/30' }, back: { title: 'Kiln pass', lines: ['Two firings a month', 'Clay by the bag', 'Late key on request'], sign: 'Sample Name', note: 'Sample card' } };
  const take = x => { if (x.front) words.front = { ...x.front }; if (x.back) words.back = { ...x.back }; }; take(o);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const fonts = [new FontFace('Ceramic Serif', `url(${url('youngserif.woff2')})`), new FontFace('Ceramic Sans', `url(${url('hankengrotesk.woff2')})`, { weight: '100 900' })]; fonts.forEach(f => document.fonts.add(f)); const ready = Promise.allSettled(fonts.map(f => f.load()));
  const css = make('style'), hit = make('button', 'cc-hit'), said = make('div', 'cc-sr'), role = element.getAttribute('role'); css.textContent = CSS; hit.type = 'button'; hit.setAttribute('aria-label', o.turn); said.setAttribute('role', 'status'); element.setAttribute('role', 'group'); element.setAttribute('aria-label', o.label);
  // a stage colour of the caller's own is met exactly on screen
  const own = colour(options.stage), flatLight = own && unfilm(own, .72, .16), ringLight = own && unfilm(colour(ink(own)), .72, .16), before = element.style.background; let unfade = () => {}; if (own) { o.stage = hex(own); element.style.background = o.stage; } o.stage = o.stage || '#b7a3bf'; if (o.edge === 'fade') element.style.background = 'transparent';
  element.classList.add('cc'); element.style.setProperty('--cc-blank', `url(${url('blank.webp')})`); element.append(css, said, hit);
  let side = o.side === 'back' ? 'back' : 'front', dead = false, stage = null, flatFace = null; const list = s => { const w = words[s]; return s === 'front' ? [w.title, w.kind, w.name, w.number, w.until] : [w.title, ...(w.lines || []), w.sign, w.note]; };
  const speak = () => { said.textContent = list(side).filter(Boolean).join('. '); hit.setAttribute('aria-pressed', String(side === 'back')); }, landed = () => element.dispatchEvent(new CustomEvent('ceramic-card:flip', { bubbles: true, detail: { side } }));
  function flip(to) { const next = to === 'front' || to === 'back' ? to : side === 'front' ? 'back' : 'front'; if (next === side) return; side = next; speak(); if (stage) stage.flip(); else { flat(); landed(); } }
  speak(); on(hit, 'click', () => flip());
  const api = { get side() { return side; }, flip, update(x) { take(x); speak(); stage ? stage.letter() : flatFace && flat(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); ro?.disconnect(); fonts.forEach(f => document.fonts.delete(f)); [css, said, hit, flatFace].forEach(e => e?.remove()); element.classList.remove('cc', 'flat'); element.style.removeProperty('--cc-blank'); unfade(); element.style.background = before; role ? element.setAttribute('role', role) : element.removeAttribute('role'); element.removeAttribute('aria-label'); delete element.dataset.ready; } };

  /** Lettering for one face. Red is dark slip under the glaze, green is gold, blue is bare clay. */
  function letter(g, s, x0, w, h, ink, grow = 1) {
    const k = w / 1600, w_ = words[s], T = (t, x, y, font, align = 'left', max = 1360) => { if (!t) return; g.font = font.replace(/([\d.]+)px/, (_, n) => `${n * k * (font.includes('Ceramic Sans') ? grow : 1)}px`); g.textAlign = align; g.fillText(t, x0 + x * k, y * k, max * k); };
    g.textBaseline = 'alphabetic'; if ('letterSpacing' in g) g.letterSpacing = `${-1 * k}px`; const serif = '"Ceramic Serif",Georgia,serif', sans = '"Ceramic Sans",ui-sans-serif,sans-serif';
    if (s === 'front') { g.fillStyle = ink[0]; T(w_.title, 118, 232, `400 148px ${serif}`, 'left', 1360); T(w_.kind, 124, 310, `560 50px ${sans}`, 'left', 900); T(w_.name, 122, 868, `600 62px ${sans}`, 'left', 900); T([w_.number, w_.until].filter(Boolean).join('    '), 122, 788 - (grow - 1) * 40, `520 46px ${sans}`, 'left', 900); }
    else { g.fillStyle = ink[0]; T(w_.title, 118, 212, `400 112px ${serif}`, 'left', 1360); (w_.lines || []).slice(0, 4).forEach((t, i) => T(t, 122, 330 + i * 78, `520 52px ${sans}`)); const top = 700, tall = 170; g.fillStyle = ink[2]; g.beginPath(); g.roundRect(x0 + 118 * k, top * k, 1364 * k, tall * k, 34 * k); g.fill(); g.globalCompositeOperation = ink[3]; g.fillStyle = ink[0]; T(w_.sign, 172, top + 106, `400 64px ${serif}`, 'left', 760); T(w_.note, 1428, top + 104, `560 46px ${sans}`, 'right', 420); g.globalCompositeOperation = 'source-over'; }
  }
  function flat() { // no WebGL: a photograph of the blank card with live lettering on top
    if (dead) return; element.style.background = before; element.classList.add('flat'); flatFace ??= element.insertBefore(make('canvas', 'cc-face'), hit); const W = element.clientWidth || 600, H = element.clientHeight || 400, d = Math.min(2, devicePixelRatio || 1), c = flatFace; c.width = W * d; c.height = H * d; const g = c.getContext('2d'), s = Math.max(W / 1200, H / 900), P = QUAD.map(([x, y]) => [W / 2 + (x - 600) * s, H / 2 + (y - 450) * s]); g.setTransform((P[1][0] - P[0][0]) / 1600 * d, 0, 0, (P[3][1] - P[0][1]) / 1000 * d, P[0][0] * d, P[0][1] * d); letter(g, side, 0, 1600, 1000, ['#1d120d', '', '#e6d5c3', 'source-over'], W < 560 ? 1.32 : 1); Object.assign(hit.style, { left: `${P[0][0]}px`, top: `${P[0][1]}px`, width: `${P[1][0] - P[0][0]}px`, height: `${P[3][1] - P[0][1]}px` }); element.dataset.ready = ''; }
  let ro = null; const fallback = e => { if (dead) return; console.warn('ceramic-card: no WebGL, showing a picture', e?.message || e); ready.then(flat); ro = new ResizeObserver(() => flatFace && flat()); ro.observe(element); };
  try { build(); } catch (e) { stage = null; fallback(e); } return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; let P; try { P = painter(canvas); } catch (e) { canvas.remove(); throw e; } const { gl } = P; element.insertBefore(canvas, hit); if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .08 } : { solid: .76 });
    const main = P.program(FRAG), carve = P.program(CARVE), tCrack = P.texture(0, { mips: true }), tCarve = P.texture(1, { mips: true }), tFace = P.texture(2, { mips: true }), sheet = make('canvas'), rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); };
    P.bake(tCarve, 1600, 1000, () => { carve.use(); carve.f('uPx', 1600, 1000); }); const glass = rgb(o.glaze).map(c => -Math.log(clamp(c, .02, .98)));
    let grow = 1, W = 1, H = 1, foc = 1, time = 0, cam, ticker = null, up = false, over = false, px = 0, py = 0, ring = 0; const spring = (x = 0) => ({ x, v: 0 }), A = spring(side === 'back' ? Math.PI : 0), Z = spring(0), RX = spring(), RY = spring(); let goal = A.x, air = false, R = [1, 0, 0, 0, 1, 0, 0, 0, 1], pos = [0, 0, THICK];
    { const a = TILT, e = [0, -Math.sin(a) * DIST, Math.cos(a) * DIST]; cam = { e, X: [1, 0, 0], Y: [0, Math.cos(a), Math.sin(a)], Z: [0, Math.sin(a), -Math.cos(a)] }; }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], project = p => { const q = [p[0] - cam.e[0], p[1] - cam.e[1], p[2] - cam.e[2]], k = foc / dot(q, cam.Z); return [W / 2 + dot(q, cam.X) * k, H / 2 - dot(q, cam.Y) * k]; };
    function resize(r) { W = Math.max(1, element.clientWidth); if (up && grow !== (W < 560 ? 1.32 : 1)) letters(); H = Math.max(1, element.clientHeight); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); foc = DIST * Math.min(W * (W < 600 ? .90 : .70) / (HALF[0] * 2), H * .62 / (HALF[1] * 2 * Math.cos(TILT))); const a = project([-HALF[0], HALF[1], .1]), b = project([HALF[0], -HALF[1], .1]); Object.assign(hit.style, { left: `${a[0]}px`, top: `${a[1]}px`, width: `${b[0] - a[0]}px`, height: `${b[1] - a[1]}px` }); }
    function letters() { grow = W < 560 ? 1.32 : 1; /* larger lettering on a small screen */ sheet.width = 3200; sheet.height = 1000; const g = sheet.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 3200, 1000); g.globalCompositeOperation = 'lighter'; const ink = ['#f00', '#0f0', '#00f', 'lighter']; g.save(); letter(g, 'front', 0, 1600, 1000, ink, grow); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; letter(g, 'back', 1600, 1600, 1000, ink, grow); g.restore(); tFace.picture(sheet); }
    const pull = (s, to, k, c, dt) => { s.v += (k * (to - s.x) - c * s.v) * dt; s.x += s.v * dt; return Math.abs(to - s.x) + Math.abs(s.v) * .1; };
    function step(dt) {
      time += dt; const quiet = calm.matches; let move = 0; const see = hit.matches(':focus-visible') ? 1 : 0; ring += (see - ring) * Math.min(1, dt * 14); move += Math.abs(see - ring);
      if (quiet) { A.x = goal; A.v = Z.x = Z.v = RX.x = RY.x = 0; if (air) { air = false; landed(); } }
      else {
        const lean = over && !air ? 1 : 0; move += pull(RX, -py * .15 * lean, 95, 9.5, dt) + pull(RY, px * .17 * lean, 95, 9.5, dt);
        if (air) { // thrown: gravity on the height, a stiff spring on the turn
          move = 1; const left = goal - A.x; A.v += (62 * left - 13.2 * A.v) * dt; A.x += A.v * dt; Z.v -= 15.5 * dt; Z.x += Z.v * dt; const floor = 0; if (Z.x < floor && Math.abs(left) < .5) { Z.x = floor; if (Z.v < -.55) { Z.v *= -.27; RX.v += (Math.random() - .5) * .9; } else { Z.v = 0; if (Math.abs(left) + Math.abs(A.v) < .01) { A.x = goal; A.v = 0; air = false; landed(); } } } else if (Z.x < floor) { Z.x = floor; Z.v = 0; } }
        else move += pull(Z, over ? .16 : 0, 120, 11, dt); }
      const idle = quiet ? 0 : Math.sin(time * .7) * .006, a = A.x, ca = Math.cos(a), sa = Math.sin(a), ax = RX.x + idle, ay = RY.x + (quiet ? 0 : Math.sin(time * .53) * .008), cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
      const M = (m, n) => { const r = []; for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r.push(m[i] * n[c * 3] + m[3 + i] * n[c * 3 + 1] + m[6 + i] * n[c * 3 + 2]); return r; };
      R = M(M([cy, 0, -sy, 0, 1, 0, sy, 0, cy], [1, 0, 0, 0, cx, sx, 0, -sx, cx]), [1, 0, 0, 0, ca, sa, 0, -sa, ca]); const low = Math.abs(R[2]) * HALF[0] + Math.abs(R[5]) * HALF[1] + THICK * Math.abs(R[8]);   // the lowest corner decides how high it must float
      const rest = Math.abs(sa) * HALF[1] + THICK; pos = [0, 0, Math.max(rest + Math.max(0, Z.x), low * .98)]; return move > .004; }
    function render() { if (!up) return; const k = canvas.width / W; main.use(); main.i('tCrack', 0); main.i('tCarve', 1); main.i('tFace', 2); main.f('uRes', canvas.width, canvas.height); main.f('uEye', ...cam.e); main.f('uX', ...cam.X); main.f('uY', ...cam.Y); main.f('uZ', ...cam.Z); main.f('uFoc', foc * k); main.f('uTime', time); main.f('uFocus', ring); main.f('uPos', ...pos); main.m('uRot', R); main.f('uWall', ...rgb(o.stage)); main.f('uGlass', ...glass); main.f('uOwn', own ? 1 : 0); if (own) { main.f('uFlat', ...flatLight); main.f('uRing', ...ringLight); } P.draw(); }
    const aim = e => { const r = hit.getBoundingClientRect(); px = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); py = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1); over = true; ticker?.poke(); }, leave = () => { over = false; ticker?.poke(); };
    on(hit, 'pointermove', aim); on(hit, 'pointerdown', e => { aim(e); if (!calm.matches && !air) { Z.v -= 1.2; RX.v -= py * 2.2; RY.v += px * 2.2; } }); on(hit, 'pointerleave', leave); on(hit, 'pointercancel', leave); on(hit, 'pointerup', e => { if (e.pointerType !== 'mouse') leave(); }); on(hit, 'focus', () => ticker?.poke()); on(hit, 'blur', () => ticker?.poke());
    stage = { letter() { letters(); ticker?.poke(); if (calm.matches) render(); }, flip() { goal += side === 'back' ? Math.PI : -Math.PI; if (!air) Z.v = 4.1; else Z.v = Math.max(Z.v, 3); air = true; if (!ticker) { A.x = goal; air = false; } ticker?.poke(); }, destroy() { ticker?.destroy(); P.destroy(); canvas.remove(); } };
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (dead || !stage) return; const s = stage; stage = null; s.destroy(); fallback('context lost'); });
    Promise.all([picture(o.crackle || url('crackle.webp')), ready]).then(([img]) => { if (dead || !stage) return; tCrack.picture(img, gl.RED); up = true; W = element.clientWidth; letters(); ticker = clock(element, on, calm, { step, render, resize, hz: 180 }); canvas.style.opacity = 1; element.dataset.ready = ''; api.advance = ticker.advance; api.resume = ticker.resume; api.quad = () => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => project([x * HALF[0], y * HALF[1], THICK])); }).catch(e => { if (dead || !stage) return; const s = stage; stage = null; s.destroy(); fallback(e); });
  }
}
// where the card sits in blank.webp, 1200 by 900
const QUAD = [[182, 227], [1018, 227], [1018, 674], [182, 674]];

/** The chores of a full-screen shader: compile, link, look up uniforms, load pictures. */
function painter(canvas, attrs = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', ...attrs }); if (!gl) throw new Error('WebGL2 is missing');
  const quad = gl.createBuffer(), bin = []; gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const VS = '#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }';
  return { gl,
    program(src, vert = VS) {
      const p = gl.createProgram(), made = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, src]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
      gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(made.map(h => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p)); made.forEach(h => gl.deleteShader(h)); bin.push(() => gl.deleteProgram(p));
      const seen = {}, at = n => seen[n] ??= gl.getUniformLocation(p, n); return { use: () => gl.useProgram(p), f: (n, ...v) => gl[`uniform${v.length}f`](at(n), ...v), v: (n, a) => gl[`uniform${a[0].length || 1}fv`](at(n), a.flat()), i: (n, k) => gl.uniform1i(at(n), k), m: (n, a) => gl.uniformMatrix3fv(at(n), false, a) };
    },
    texture(unit, { wrap = gl.CLAMP_TO_EDGE, mips = false } = {}) {
      const t = gl.createTexture(); bin.push(() => gl.deleteTexture(t)); const bind = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
      const set = () => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) { gl.generateMipmap(gl.TEXTURE_2D); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } };
      return { t, bind, picture(img, format = gl.RGBA) { bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, format === gl.RED ? gl.R8 : gl.RGBA8, format, gl.UNSIGNED_BYTE, img); set(); }, blank(w, h) { bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); set(); }, finish() { bind(); set(); } };
    },
    /** Draw once into a half-float texture: everything that never changes is worked out here, not in every frame. */
    bake(tex, w, h, paint) { if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float targets are missing'); tex.blank(w, h); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.t, 0); gl.viewport(0, 0, w, h); paint(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); tex.finish(); },
    draw() { gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    destroy() { bin.forEach(f => f()); gl.deleteBuffer(quad); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
const picture = src => new Promise((yes, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => yes(i); i.onerror = () => no(new Error(`missing ${src}`)); i.src = src; });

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

/** One animation loop. step(dt) says whether anything still moves; at rest 20 pictures a second are drawn, and none with reduced motion. */
function clock(element, on, calm, { step, render, resize, hz = 120, sleep = false }) {
  let raf = 0, last = 0, seen = true, live = true, manual = false, dead = false; const pace = pacer(20);
  const able = () => seen && !document.hidden && !manual && !dead, loop = () => { if (!raf && able() && (live || !(sleep || calm.matches) || !pace.calm)) raf = requestAnimationFrame(frame); };
  const run = s => { let any = false; for (let k = Math.max(1, Math.ceil(s * hz - 1e-6)), h = s / k; k--;) any = step(h) || any; return any; };
  const size = () => { const r = pace.ratio(element.clientWidth || 1, element.clientHeight || 1, 1); resize(r, r / pace.scale); };
  function frame(now) {
    raf = 0; if (!live && !pace.due(now)) return loop(); const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
    if (pace.tick(raw, live)) size();
    live = run(Math.min(raw, .1)); render(); loop(); }
  const wake = () => { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }, poke = () => { live = true; wake(); };
  const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }), ro = new ResizeObserver(() => { size(); if (!manual) { live = run(1 / 240); render(); } wake(); });
  size(); run(1 / 240); render(); io.observe(element); ro.observe(element); on(document, 'visibilitychange', wake); on(calm, 'change', poke); wake();
  return { poke, redraw(relay) { if (relay) size(); if (!manual) { live = run(1 / 240); render(); } wake(); }, advance(s) { manual = true; wake(); run(s); render(); }, resume() { manual = false; poke(); }, destroy() { dead = true; cancelAnimationFrame(raf); raf = 0; io.disconnect(); ro.disconnect(); } };
}

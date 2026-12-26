/**
 * Clay loader: progress as a pot being thrown. A lump is centred, opened, drawn up and shaped; at 100% the
 * wheel stops and glaze runs down it. With no known end the clay is coned up and down, as potters do to wedge it.
 *
 *   const loader = mount(element, { value: 0, label: 'Loading your order' });   // value 0 to 100, or null
 *   loader.set(64); loader.set(null);
 *   element.addEventListener('clay-loader:done', () => {});                       // when the glaze has set
 *
 * How it works, the parts that matter:
 *  1. The pot is one outline spun round. Six outlines are kept, foot to lip and down inside to the floor,
 *     with matching points, so blending two of them is always a pot that could exist.
 *  2. Shadow and the reflection in the wheel use the same outline: how close does this ray pass to the
 *     axis, compared with the pot's radius at that height?
 *  3. Finger grooves are one spiral height field. Wet slip, the bead at the foot of the glaze and the rust
 *     where glaze runs thin on each ridge are all read from it.
 *  4. The shown value chases the real one at a potter's pace, so a jump from 10 to 80 still looks thrown.
 *
 *   stage: any CSS colour for the backdrop (the words follow it). edge: 'fade' melts the picture into the page.
 */
import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, DIST = 14, RINGS = 96, TURN = 144, LIP = 56, UP = .27;
// [value, foot ... lip ... floor inside], each point radius then height
const POT = [
  [0, .50, 0, .66, .10, .72, .28, .64, .48, .48, .60, .30, .665, .17, .69, .10, .70, .07, .70, .05, .70, .03, .70, .015, .70, 0, .70],
  [.13, .55, 0, .61, .08, .61, .24, .58, .40, .48, .52, .32, .565, .18, .575, .11, .575, .08, .57, .06, .565, .04, .56, .02, .555, 0, .55],
  [.30, .56, 0, .60, .10, .61, .25, .60, .40, .575, .52, .53, .60, .47, .63, .41, .625, .36, .57, .32, .42, .26, .26, .14, .19, 0, .18],
  [.52, .50, 0, .475, .12, .455, .40, .445, .75, .43, 1.08, .42, 1.32, .39, 1.42, .35, 1.42, .32, 1.34, .31, 1.0, .31, .50, .25, .14, 0, .11],
  [.76, .42, 0, .42, .12, .53, .45, .60, .85, .51, 1.25, .36, 1.55, .33, 1.72, .295, 1.74, .265, 1.68, .30, 1.45, .50, .95, .36, .20, 0, .10],
  [.97, .36, 0, .38, .09, .56, .45, .69, .90, .575, 1.36, .262, 1.66, .325, 1.95, .305, 1.975, .272, 1.93, .21, 1.67, .47, 1.36, .57, .86, 0, .10],
], CONE = [0, .47, 0, .43, .15, .36, .42, .29, .72, .225, .97, .165, 1.13, .105, 1.20, .07, 1.215, .055, 1.215, .04, 1.215, .025, 1.215, .012, 1.215, 0, 1.215];

const COMMON = /* glsl */`
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
uniform vec3 uEye,uWall,uFlat; uniform float uOwn; uniform vec2 uRes; uniform float uTime,uSpin,uTop,uRad[32],uWet,uSlip;
const vec3 L=normalize(vec3(-.64,.58,.50)), KEY=vec3(1.,.95,.87)*2.6;
float box(vec3 r,vec3 d,vec2 s,float e){ float k=dot(r,d); if(k<=0.) return 0.; vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y*min(1.,s.x/e)*min(1.,s.y/e); }
// daylight studio: a big window in four panes on the left, a tall white card behind right, straw paper all round
vec3 studio(vec3 r,float e){ vec3 c=uWall*mix(.42,.92,smoothstep(-.5,.9,r.y)); vec3 d=normalize(vec3(-.74,.42,.52)); float w=box(r,d,vec2(.40,.52),.02+e); vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); vec2 q=vec2(dot(r,x),dot(r,y))/max(dot(r,d),.05); float bars=1.-.92*max(smoothstep(.030+e,.022-e*.5,abs(q.x)),smoothstep(.030+e,.022-e*.5,abs(q.y-.08))); c+=vec3(1.,.985,.96)*w*mix(bars,1.,smoothstep(.02,.2,e))*6.; c+=vec3(1.,.95,.86)*box(r,normalize(vec3(.90,.20,-.12)),vec2(.13,.85),.03+e)*3.4; return c; }
float radius(float y){ float t=clamp(y/uTop,0.,1.)*31.; int i=int(min(t,30.)); return y<0.||y>uTop?0.:mix(uRad[i],uRad[i+1],t-float(i)); }
// how much of a ray from p gets past the pot; soft grows with the distance
float past(vec3 p,vec3 d,float soft){ float s=1.; float far=d.y>.02?min((uTop-p.y)/d.y,3.2):3.2; if(far<=0.) return 1.; for(int i=0;i<14;i++){ float t=far*(float(i)+.5)/14.; vec3 q=p+d*t; float m=length(q.xz)-radius(q.y); s=min(s,.5+.5*m/(.02+soft*t)); } return smoothstep(0.,1.,max(s,0.)); }
vec3 film(vec3 c){ c*=.74; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.16); vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.42*dot(v,v)*(1.-uOwn); return pow(clamp(c,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014; }`;
const ROOM = '#version 300 es\nprecision highp float;' + COMMON + /* glsl */`uniform vec3 uX,uY,uZ; uniform float uFoc; uniform vec4 uMid; out vec4 o; const float WR=1.06, RIM=-.085, FLOOR=-.36, HUB=.42;
vec3 metal(vec3 p,vec3 rd){ // the wheel head: turned aluminium, wet, smeared with slip
  float r=length(p.xz); float a=atan(p.z,p.x)+uSpin; vec2 c=vec2(cos(a),sin(a))*r; float cut=n2(vec2(r*260.,1.))*.5+n2(vec2(r*90.,4.))*.5; float ring=smoothstep(.012,.004,abs(fract(r*4.)-.5)*.25); vec3 N=normalize(vec3(p.x/r*(cut-.5)*.10,1.,p.z/r*(cut-.5)*.10)); 
  float smear=n2(vec2(r*22.+cos(a)*.9,sin(a)*.9+3.))*.6+n2(vec2(r*60.+cos(a)*1.8,sin(a)*1.8))*.4; float near=smoothstep(.34,.0,r-uRad[0]); float slip=clamp(smoothstep(.62-.42*near,.80-.3*near,smear)*(.25+near),0.,1.)*uSlip; vec2 cell=floor(c*13.); float drop=step(.90,h2(cell+5.))*smoothstep(.26,.20,length(fract(c*13.)-.5+(vec2(h2(cell),h2(cell+9.))-.5)*.4)+.10*(1.-h2(cell+2.))); slip=max(slip,drop*uSlip*.9);
  vec3 rr=reflect(rd,normalize(mix(N,normalize(vec3((n2(c*30.)-.5)*.16,1.,(n2(c*30.+7.)-.5)*.16)),slip*.8))); float see=past(p+vec3(0.,.002,0.),normalize(rr),.10); float sh=past(p+vec3(0.,.002,0.),L,.10); float ao=1.-.62*exp(-max(r-uRad[0],0.)*7.);
  vec3 env=mix(vec3(.16,.085,.055)*1.1,studio(rr,.16)*.62,see); vec3 m=vec3(.62,.62,.615)*env*(.80+.3*cut)*(1.-.35*ring); m+=vec3(.62)*KEY*.10*sh*max(dot(N,L),0.); vec3 tg=vec3(-p.z,0.,p.x)/max(r,.01); float k1=dot(tg,normalize(L-rd)),k2=dot(tg,normalize(normalize(vec3(.80,.34,-.50))-rd)); m+=(vec3(1.,.97,.92)*pow(max(1.-k1*k1,0.),70.)*1.15*sh+vec3(1.,.95,.88)*pow(max(1.-k2*k2,0.),110.)*.55)*(.45+1.1*cut)*(1.-.5*ring)*smoothstep(.0,.3,r);   // turned metal gathers light into two fans
  vec3 mud=vec3(.40,.215,.135)*(KEY*max(dot(N,L),0.)*sh+vec3(.42,.40,.38)*ao)+studio(rr,.05)*see*.05; return mix(m*mix(.6,1.,ao),mud,slip*.92); }
vec3 paper(vec3 p){ float r=length(p.xz); vec3 e=vec3(0.,RIM*.5,0.)-p; float t=(RIM-p.y)/L.y; vec2 q=p.xz+L.xz*t; float w=.05+.14*t; float s=smoothstep(-w,w,length(q)-WR); s*=mix(1.,past(p,L,.13),.95); float ao=1.-.55*smoothstep(1.9,.5,r); ao*=1.-.4*exp(-max(r-HUB,0.)*6.); float g=.975+.05*n2(p.xz*120.); float pool=mix(1.06,.74,smoothstep(1.,8.,length(p.xz-vec2(-1.6,.8)))); if(uOwn>.5){ vec3 amb=vec3(.46,.47,.50); vec2 v=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.36,v.x)*smoothstep(.50,.36,v.y); return uFlat*g*mix(vec3(1.),(KEY*L.y*s*.92+amb*ao)/(KEY*L.y*.92+amb),inside); }   // the caller's colour, exactly, with the shadows on it
  vec3 c=uWall*g*(KEY*L.y*s*.92*pool+vec3(.46,.47,.50)*ao); return mix(c,uWall*1.62*mix(1.,.80,smoothstep(-6.,8.,p.x)),smoothstep(3.,14.,length(p.xz-vec2(0.,1.)))); }
vec3 shade(vec2 s,out float e){ vec3 rd=normalize(uX*s.x+uY*s.y+uZ*uFoc); e=1.; float t=-uEye.y/rd.y; vec3 p=uEye+rd*t; float r=length(p.xz); if(rd.y<0.&&r<WR){ e=WR-r; vec3 c=metal(p,rd); float b=smoothstep(WR-.035,WR,r); if(b>0.) c=mix(c,studio(reflect(rd,normalize(vec3(p.x/r*b,1.2,p.z/r*b))),.12)*.62,b); return c; }
  float A=dot(rd.xz,rd.xz),B=dot(uEye.xz,rd.xz),C=dot(uEye.xz,uEye.xz); float D=B*B-A*(C-WR*WR); if(D>0.){ t=(-B-sqrt(D))/A; p=uEye+rd*t; if(p.y<0.&&p.y>RIM){ vec3 n=normalize(vec3(p.x,0.,p.z)/WR+vec3(0.,.5*smoothstep(-.03,0.,p.y)-.5*smoothstep(-.055,-.085,p.y),0.)); e=min(-p.y,p.y-RIM); vec3 rr=reflect(rd,n); return vec3(.60,.60,.595)*mix(uWall*.55,studio(rr,.10),smoothstep(-.35,.1,rr.y))*.85+vec3(.6)*KEY*.10*max(dot(n,L),0.); } }
  D=B*B-A*(C-HUB*HUB); if(D>0.){ t=(-B-sqrt(D))/A; p=uEye+rd*t; if(p.y<RIM&&p.y>FLOOR){ vec3 n=vec3(p.x,0.,p.z)/HUB; return vec3(.13,.115,.10)*(vec3(.5)*smoothstep(RIM-.02,FLOOR,p.y)+.15+KEY*.2*max(dot(n,L),0.)*smoothstep(RIM-.1,FLOOR,p.y)); } }
  t=(FLOOR-uEye.y)/rd.y; if(rd.y>=-.001||t>60.) return uOwn>.5?uFlat:uWall*1.62*mix(1.,.80,smoothstep(-6.,8.,uEye.x+rd.x*14.)); return paper(uEye+rd*t); }
void main(){ vec2 s=gl_FragCoord.xy-uMid.xy; float e,z; vec3 c=film(shade(s,e)); if(e<.02) c=(c+film(shade(s+vec2(.4,.15),z))+film(shade(s+vec2(-.15,.4),z))+film(shade(s-vec2(.4,.15),z)))*.25; o=vec4(c,1.); }`;
const POT_V = /* glsl */`#version 300 es
precision highp float; layout(location=1) in vec2 aGrid; uniform vec4 uProf[${RINGS / 2}]; uniform mat3 uCam; uniform vec3 uEyeV; uniform vec4 uLens; uniform float uSpinV,uLump; uniform vec2 uOff; out vec3 vP,vN,vT; out vec2 vAt;
vec2 ring(float k){ int i=int(clamp(k,0.,${RINGS - 1}.)); vec4 v=uProf[i>>1]; return (i&1)==0?v.xy:v.zw; }
vec3 pos(float k,float a){ vec2 q=ring(k); float o=a-uSpinV; float l=sin(o*2.+.7+q.y*3.)*.45+sin(o*3.+2.1-q.y*5.)*.35+sin(o*5.+4.+q.y*9.)*.20; float R=q.x*(1.+uLump*l); return vec3(cos(a)*R+uOff.x*q.y,q.y*(1.+uLump*.30*sin(o+1.)*q.x),sin(a)*R+uOff.y*q.y); }
void main(){ float k=aGrid.x,a=aGrid.y*6.2831853; vP=pos(k,a); float k0=max(k-1.,0.),k1=min(k+1.,${RINGS - 1}.); vec3 dk=pos(k1,a)-pos(k0,a),da=pos(k,a+.05)-pos(k,a-.05); vec3 n=cross(dk,da); vN=length(n)>1e-7?normalize(n):vec3(0.,1.,0.); if(k>=${RINGS - 2}.) vN=vec3(0.,1.,0.); vT=normalize(dk+vec3(0.,1e-6,0.)); vAt=vec2(k,a-uSpinV); vec3 q=(vP-uEyeV)*uCam; gl_Position=vec4(q.x*uLens.x+uLens.z*q.z,q.y*uLens.y+uLens.w*q.z,(q.z-${(DIST - 5).toFixed(1)})/10.*2.*q.z-q.z,q.z); }`;
const POT_F = '#version 300 es\nprecision highp float;' + COMMON + /* glsl */`in vec3 vP,vN,vT; in vec2 vAt; uniform float uGroove,uPour,uFired; uniform vec3 uClay,uGlaze; out vec4 o;
float spiral(float a,float y){ float f=y*5.2+a/6.2831853; float w=n2(vec2(y*7.,2.)); return (sin(f*6.2831853)*.62+sin(f*6.2831853*2.3+w*5.)*.38)*(.45+.75*w); }
float front(float a){ float d=n2(vec2(cos(a)*1.7+4.,sin(a)*1.7+4.)); float drips=0.; for(int i=0;i<9;i++){ float c=6.2831853*(float(i)+.6*h2(vec2(float(i),3.)))/9.; float x=abs(mod(a-c+3.14159,6.2831853)-3.14159); drips=max(drips,(.35+.65*h2(vec2(float(i),8.)))*exp(-x*x*95.)); } return mix(uTop+.05,.30,uPour)-(.16*d+.17*drips)*smoothstep(0.,.35,uPour); }
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP),T=normalize(vT); if(!gl_FrontFacing) N=-N; float y=vP.y,a=vAt.y; bool in_=vAt.x>${LIP}.5; vec3 S=normalize(cross(T,N)); float rr=max(length(vP.xz),.02);
  // height field: grooves, slip dragged round by the fingers, and the edge of the glaze
  float e=.006; float g0=spiral(a,y),g1=spiral(a,y+e); float amp=uGroove*(in_?.7:1.)*smoothstep(0.,.10,y)*smoothstep(uTop+.01,uTop-.16,y); float slope=(g1-g0)/e*.0052*amp;
  float drag=n2(vec2(a*1.6,y*64.))*.6+n2(vec2(a*4.,y*150.))*.4,dr1=n2(vec2(a*1.6,(y+.004)*64.))*.6+n2(vec2(a*4.,(y+.004)*150.))*.4; float raw=1.; float gl=0.,bead=0.,thick=0.;
  if(uPour>0.){ float f=front(a),d=in_?1.:y-f; float da=(front(a+.02)-front(a-.02))/.04/rr; gl=in_?smoothstep(.02,.12,uPour):smoothstep(0.,.006,d); bead=exp(-max(d,0.)*26.)*gl; if(!in_&&d>-.002){ float k=exp(-max(d,0.)*42.)*.75; N=normalize(N-T*k*gl+S*da*k*gl); } thick=.82-.43*amp*max(g0-.05,0.)*(.35+1.1*n2(vec2(cos(a)*1.6+3.,y*4.+sin(a)*1.6)))+1.0*bead+.34*(n2(vec2(cos(a)*1.4+7.,y*2.4+sin(a)*1.4))-.5)-.22*smoothstep(.9,1.7,y); thick-=.85*smoothstep(uTop-.045,uTop-.005,y); }
  N=normalize(N-T*slope*mix(1.,.55,gl)-T*(dr1-drag)/.004*.0011*uWet*(1.-gl)); 
  float nv=max(dot(N,V),0.); vec3 r=reflect(-V,N); float sh=1.; if(in_){ float dep=uTop-y; sh=mix(1.,smoothstep(.55,.0,dep-.10)*.85,smoothstep(.01,.12,dep)); } else sh=smoothstep(-.02,.10,dot(normalize(vN),L)+.02); float lam=clamp((dot(N,L)+.10)/1.10,0.,1.); float ao=in_?mix(.10,1.,smoothstep(.75,-.05,uTop-y)):mix(.45,1.,smoothstep(0.,.35,y)); vec3 amb=mix(uWall*.55,vec3(.58,.60,.64),.5+.5*N.y)*.78;
  vec3 low=vec3(.45)*smoothstep(.2,-.8,N.y)*smoothstep(.9,.0,y)*uWall;
  // clay: dark and shining while wet, pale and dull when dry
  float mott=n2(vec2(a*3.,y*9.))*.5+n2(vec2(a*9.,y*30.))*.5; vec3 clay=uClay*(.80+.30*mott); vec3 slipc=uClay*vec3(1.22,1.28,1.30); clay=mix(clay,slipc,smoothstep(.45,.85,drag)*.34*uWet); clay*=mix(1.55,1.,uWet)*(1.-.16*amp*max(-g0,0.)); clay*=.95+.10*h2(floor(vec2(a*160.,y*170.)));
  vec3 light=KEY*lam*sh+amb*ao+low; vec3 col=clay*light; float pat=.55+.45*smoothstep(.25,.65,n2(vec2(a*2.,y*6.+3.))); float F=.035+.965*pow(1.-nv,5.); vec3 rn=reflect(-V,normalize(N+(vec3(h2(floor(vP.xy*300.)),0.,h2(floor(vP.yz*300.)))-.5)*.03)); vec3 wet=studio(rn,.045)*.75+studio(r,.22)*.5; col+=wet*F*uWet*pat*ao*1.15*(in_?.35:1.)+studio(r,.5)*.012;
  if(gl>0.){ // glaze: rust where it is thin, deep where it lies thick, pale and milky in the bead
    vec3 thin=vec3(.17,.075,.035),deep=uGlaze*(.62+.75*n2(vec2(cos(a)*2.2+y*1.3,sin(a)*2.2+y*2.))),milk=mix(uGlaze,vec3(.62,.80,.76),.38); float t=thick+.10*(n2(vec2(a*14.,y*26.))-.5); vec3 c=mix(thin,deep,smoothstep(.05,.66,t)); c=mix(c,milk,smoothstep(1.05,1.7,t)*.75); float run=n2(vec2(a*22.,y*2.2))*.6+n2(vec2(a*55.,y*4.))*.4; c*=.86+.28*run; c=mix(c,milk,.16*smoothstep(.45,.9,n2(vec2(a*18.,y*2.4+9.)))*smoothstep(.45,.9,t)); vec2 sc=floor(vec2(a*30.,y*32.)); c=mix(c,vec3(.10,.05,.03),step(.955,h2(sc))*smoothstep(.36,.12,length(fract(vec2(a*30.,y*32.))-.5))*.7);
    vec3 n3=normalize(N+(n2(vec2(a*7.,y*8.))-.5)*.05*S+(n2(vec2(a*6.,y*9.)+4.)-.5)*.05*T); vec3 q=reflect(-V,n3); float see=q.y<0.?smoothstep(.0,-.5,q.y)*smoothstep(1.4,0.,y):0.; vec3 env=mix(studio(q,.004),vec3(.45)*uWall+.06,see); float f=.05+.95*pow(1.-max(dot(n3,V),0.),5.); vec3 gc=c*light*(1.-f)+env*f*1.05*(in_?.45:1.); col=mix(col,gc,gl); }
  o=vec4(film(col),1.); }`;

const CSS = `.cy{position:relative;overflow:hidden;isolation:isolate;background:#d3bd8c;color:#33240f;font-family:var(--cy-font,"Clay Sans",ui-sans-serif,sans-serif)}.cy>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cy-text{position:absolute;left:0;right:0;bottom:max(18px,4.2vh);margin:0;padding:0 16px;display:flex;justify-content:center;align-items:baseline;gap:.6em;font-weight:550;font-size:clamp(15px,2.1vmin,18px);line-height:1.3;text-align:center}.cy-text b{font-weight:700;font-variant-numeric:tabular-nums;min-width:2.6em;text-align:left}.cy-text b:empty{display:none}
.cy-bar{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.cy.flat{background:#d3bd8c var(--cy-pic) center/cover}`;

export function mount(element, options = {}) {
  const o = { value: 0, label: 'Loading', done: 'Ready', clay: '#8f5a47', glaze: '#0a5a66', stage: '#ecd0a4', ...options }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const face = new FontFace('Clay Sans', `url(${url('rethinksans.woff2')})`, { weight: '400 800' }); document.fonts.add(face); face.load().catch(() => {});
  const css = make('style'), text = make('p', 'cy-text'), word = make('span'), num = make('b'), bar = make('div', 'cy-bar'); css.textContent = CSS; text.setAttribute('aria-hidden', 'true'); text.append(word, num); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); element.classList.add('cy');
  // a stage colour of the caller's own is met exactly on screen, and the words on it follow
  const own = colour(options.stage), flatLight = own && unfilm(own, .74, .16), before = [element.style.background, element.style.color]; let unfade = () => {}; if (own) { o.stage = hex(own); element.style.background = o.stage; element.style.color = ink(own, '#33240f'); } o.stage = o.stage || '#ecd0a4'; if (o.edge === 'fade') element.style.background = 'transparent';
  element.append(css, text, bar);
  let value = null, label = o.label, ended = false, dead = false, stage = null; const norm = v => v == null || !Number.isFinite(+v) ? null : clamp(+v, 0, 100);
  const finish = () => { if (ended) return; ended = true; element.dispatchEvent(new CustomEvent('clay-loader:done', { bubbles: true })); };
  function set(v, words) { value = norm(v); if (words != null) label = String(words); if (value !== 100) ended = false; const full = value === 100; word.textContent = full ? o.done : label; num.textContent = value == null || full ? '' : `${Math.floor(value)}%`; bar.setAttribute('aria-label', label); value == null ? (bar.removeAttribute('aria-valuenow'), bar.removeAttribute('aria-valuetext')) : (bar.setAttribute('aria-valuenow', String(Math.floor(value))), bar.setAttribute('aria-valuetext', full ? o.done : `${Math.floor(value)}%`)); if (stage) stage.go(); else if (element.classList.contains('flat')) flat(); }
  const flat = () => { [element.style.background, element.style.color] = before; element.classList.add('flat');    // the photograph keeps its own colours
    element.style.setProperty('--cy-pic', `url(${url(value === 100 ? 'done.webp' : 'clay.webp')})`); element.dataset.ready = ''; if (value === 100) finish(); };
  const api = { get value() { return value; }, set, destroy() { dead = true; ac.abort(); stage?.destroy(); document.fonts.delete(face); [css, text, bar].forEach(e => e.remove()); element.classList.remove('cy', 'flat'); element.style.removeProperty('--cy-pic'); delete element.dataset.ready; unfade(); [element.style.background, element.style.color] = before; } };
  set(o.value); try { build(); } catch (e) { stage = null; element.querySelector(':scope>canvas')?.remove(); console.warn('clay-loader: no WebGL, showing pictures', e?.message || e); flat(); } return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, text); if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .08 } : {}); const P = painter(canvas, { antialias: true }), { gl } = P, room = P.program(ROOM), pot = P.program(POT_F, POT_V), rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); };
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), grid = [], idx = []; for (let i = 0; i < RINGS; i++) for (let j = 0; j <= TURN; j++) { grid.push(i, j / TURN); if (i && j) { const a = i * (TURN + 1) + j, b = a - TURN - 1; idx.push(b - 1, a - 1, b, b, a - 1, a); } } gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null);
    let W = 1, H = 1, foc = 1, time = 0, s = calm.matches && value != null ? value / 100 : 0, spin = 0, speed = value === 100 ? 0 : 8, pour = 0, cone = 0, lift = 0, hand = 0, cam, px = 0, py = 0, cx = 0, cy = 0, mid = [0, 0], prof = new Float32Array(RINGS * 2), rad = new Float32Array(32), top = 1; const press = { y: .4, x: 0, v: 0, on: false };
    if (value === 100) { s = 1; pour = 1; ended = true; }
    function look() { const a = cx * .10, b = UP + cy * .04, z = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], X = [Math.cos(a), 0, -Math.sin(a)], Y = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]; cam = { e: [z[0] * DIST, z[1] * DIST + .80, z[2] * DIST], X, Y, Z: z.map(v => -v) }; }
    /** Blend two outlines, press the clay where a finger is, then smooth the points into 96 rings. */
    function shape() {
      let i = 0; while (i < POT.length - 2 && s > POT[i + 1][0]) i++; const A = POT[i], B = POT[i + 1], t = smooth(0, 1, (s - A[0]) / (B[0] - A[0])) * .6 + clamp((s - A[0]) / (B[0] - A[0]), 0, 1) * .4, pt = []; const c = cone * lift, base = POT[1];
      for (let k = 0; k < 13; k++) { let r = A[k * 2 + 1] + (B[k * 2 + 1] - A[k * 2 + 1]) * t, y = A[k * 2 + 2] + (B[k * 2 + 2] - A[k * 2 + 2]) * t; if (cone > 0) { const r2 = base[k * 2 + 1] + (CONE[k * 2 + 1] - base[k * 2 + 1]) * lift, y2 = base[k * 2 + 2] + (CONE[k * 2 + 2] - base[k * 2 + 2]) * lift; r += (r2 - r) * cone; y += (y2 - y) * cone; } pt.push([r, y]); }
      const hgt = pt[7][1], pull = Math.max(0, Math.sin(hand * Math.PI)) * Math.min(1, Math.max(Math.abs(rate) * 9, cone * .8)) * (1 - pour), yh = hand * hgt;
      for (let n = 0; n < RINGS; n++) { const u = n / (RINGS - 1) * 12, k = Math.min(11, Math.floor(u)), f = u - k, p0 = pt[Math.max(0, k - 1)], p1 = pt[k], p2 = pt[k + 1], p3 = pt[Math.min(12, k + 2)], h = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f * f * f); let r = Math.max(0, h(0)), y = Math.max(0, h(1)); if (n === RINGS - 1) r = 0;
        const d = (y - yh) / .07, side = n > LIP ? .5 : 1; r += pull * side * (.030 * Math.exp(-((d - 1.3) ** 2)) - .034 * Math.exp(-d * d)) * smooth(0, .12, r); const q = (y - press.y) / .13; r -= press.x * side * Math.exp(-q * q) * smooth(0, .2, r); r += press.x * .35 * side * Math.exp(-((Math.abs(q) - 1.9) ** 2) * 1.4) * smooth(0, .2, r); prof[n * 2] = Math.max(0, r); prof[n * 2 + 1] = y; }
      top = 0; for (let n = 0; n < RINGS; n++) top = Math.max(top, prof[n * 2 + 1]); rad.fill(0); for (let n = 1; n <= LIP + 2; n++) { const y0 = prof[n * 2 - 1], y1 = prof[n * 2 + 1], a = Math.ceil(Math.min(y0, y1) / top * 31 - 1e-6), b = Math.floor(Math.max(y0, y1) / top * 31 + 1e-6); for (let j = a; j <= b; j++) { const f = y1 === y0 ? 0 : (j / 31 * top - y0) / (y1 - y0); rad[j] = Math.max(rad[j], prof[n * 2 - 2] + (prof[n * 2] - prof[n * 2 - 2]) * clamp(f, 0, 1)); } } rad[31] = Math.max(rad[31], prof[LIP * 2]); }
    let rate = 0;
    function resize(r) { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); const free = H - Math.min(64, H * .11); foc = DIST * Math.min(free * .90 / 2.62, W * .86 / 2.12); mid = [0, (H - free) / 2]; }
    function step(dt) {
      time += dt; const quiet = calm.matches, end = value === 100, blind = value == null; let live = true;
      if (quiet) { s = blind ? .13 : value / 100; cone = 0; pour = end ? 1 : 0; speed = 0; rate = 0; press.x = 0; if (end) finish(); live = false; }
      else {
        const want = blind ? .13 : value / 100, gap = want - s, was = s; if (pour > 0 && !end) pour = Math.max(0, pour - dt * 2.5); else s += clamp(gap * 3.2, -.75, .34) * dt; if (Math.abs(want - s) < .0006) s = want; rate += ((s - was) / dt - rate) * Math.min(1, dt * 6);
        cone += ((blind ? 1 : 0) - cone) * Math.min(1, dt * 3); if (cone < .002) cone = 0; const q = time * .42 % 1; lift = blind || cone ? .5 - .5 * Math.cos(q * 2 * Math.PI) : 0; hand = (hand + dt * (blind ? .84 : .62)) % 1;
        const go = end && s > .985 ? 0 : blind ? 9 : 8.2; speed += (go - speed) * Math.min(1, dt * (go ? 2.2 : 1.7)); if (!go && speed < .02) speed = 0; spin = (spin + speed * dt) % (64 * Math.PI); if (end && s > .985 && speed < 1.4) { s = Math.min(1, s + dt * .02); pour = Math.min(1, pour + dt / 1.9 * (1.15 - pour * .75)); if (pour >= .999) { pour = 1; s = 1; finish(); } }
        const k = press.on && !end ? .115 : 0; press.v += (170 * (k - press.x) - 15 * press.v) * dt; press.x += press.v * dt; if (end && pour === 1 && !speed && Math.abs(press.x) < .001) live = false; }
      const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 3); cy += (py * m - cy) * Math.min(1, dt * 3); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .004) live = true; look(); return live; }
    function render() {
      if (gl.isContextLost()) return; shape(); const k = canvas.width / W, wet = 1 - smooth(.0, .5, pour), wob = 1 - smooth(.02, .17, Math.max(s, cone * .16)), wall = rgb(o.stage), a = -spin, off = .075 * wob; const common = p => { p.use(); p.f('uEye', ...cam.e); p.f('uWall', ...wall); p.f('uOwn', own ? 1 : 0); if (own) p.f('uFlat', ...flatLight); p.f('uRes', canvas.width, canvas.height); p.f('uTime', time); p.f('uSpin', a); p.f('uTop', top); gl.uniform1fv(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uRad'), rad); p.f('uWet', wet); p.f('uSlip', 1); };
      gl.disable(gl.DEPTH_TEST); common(room); room.f('uX', ...cam.X); room.f('uY', ...cam.Y); room.f('uZ', ...cam.Z); room.f('uFoc', foc * k); room.f('uMid', canvas.width / 2, canvas.height / 2 + mid[1] * k, 0, 0); P.draw();
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); common(pot); gl.uniform4fv(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uProf'), prof); pot.m('uCam', [...cam.X, ...cam.Y, ...cam.Z]); pot.f('uEyeV', ...cam.e); pot.f('uLens', 2 * foc / W, 2 * foc / H, 0, 2 * mid[1] / H); pot.f('uSpinV', spin); pot.f('uLump', .085 * wob); pot.f('uOff', Math.cos(spin) * off, Math.sin(spin) * off); pot.f('uGroove', smooth(.16, .45, s) * (1 - cone * .4) + cone * .5); pot.f('uPour', pour); pot.f('uClay', ...rgb(o.clay)); pot.f('uGlaze', ...rgb(o.glaze)); gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); }
    const local = e => { const r = element.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, heightAt = y => .80 + (H / 2 - mid[1] - y) / (foc / DIST) / Math.cos(UP);
    let ticker = null; on(element, 'pointermove', e => { const [x, y] = local(e); if (e.pointerType !== 'touch') { px = x / W * 2 - 1; py = 1 - y / H * 2; } if (press.on) press.y = clamp(heightAt(y), .08, top - .08); ticker?.poke(); }); on(element, 'pointerleave', () => { px = py = 0; press.on = false; ticker?.poke(); });
    on(element, 'pointerdown', e => { const [x, y] = local(e), h = heightAt(y); if (Math.abs(x - W / 2) / (foc / DIST) < .8 && h > -.05 && h < top + .1) { press.on = true; press.y = clamp(h, .08, Math.max(.1, top - .08)); ticker?.poke(); } }); for (const n of ['pointerup', 'pointercancel']) on(window, n, () => { press.on = false; });
    stage = { go: () => ticker?.poke(), destroy() { ticker?.destroy(); gl.deleteBuffer(vb); gl.deleteBuffer(ib); gl.deleteVertexArray(vao); P.destroy(); canvas.remove(); } };
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (dead || !stage) return; const q = stage; stage = null; q.destroy(); flat(); });
    ticker = clock(element, on, calm, { step, render, resize, hz: 120, sleep: true }); canvas.style.opacity = 1; element.dataset.ready = ''; api.advance = ticker.advance; api.resume = ticker.resume;
  }
}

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

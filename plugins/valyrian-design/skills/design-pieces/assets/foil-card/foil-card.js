// foil-card: a thick letterpress card with gilded edges, real grating foil and a
// diorama behind its window. Drag, tilt, flick or press to turn it over.
//
//   import { mount } from './foil-card.js'
//   const card = mount(element, { label: 'The Slack Tide' })
//   element.addEventListener('foil-card:turn', e => e.detail.side)
//
// Three tricks carry it:
//  1. All artwork is a set of GLSL height fields. At start-up they are "pressed" once
//     into normal/foil/colour textures, so every line is a real dent that takes light.
//  2. The window is a stencil portal: seven paper layers sit deeper than the card is
//     thick, cast shadows on each other and slide apart as the card tilts.
//  3. The foil is a diffraction grating, not a rainbow gradient. For each light we solve
//     d(sin i + sin o) = m * wavelength, so colour moves only when an angle changes.
import * as THREE from '../_shared/three.module.min.js'
import { colour, unfilmAces, hex, ink, fade } from './stage-option.js'

const TEXT_SDF = 'data:image/webp;base64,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'

/* ------------------------------------------------------------------ artwork */
const ART = /* glsl */`
precision highp float;
uniform sampler2D uText; uniform vec4 uRect; uniform vec2 uPx; varying vec2 vUv;
struct S { float h; float foil; vec3 col; float a; float ao; };
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float arch(vec2 p, float w, float y0, float y1){ return p.y>y1 ? length(p-vec2(0,y1))-w : max(abs(p.x)-w, y0-p.y); }
float star(vec2 p, float r, float n, float m){ float an=3.14159/n, en=3.14159/m; vec2 acs=vec2(cos(an),sin(an)), ecs=vec2(cos(en),sin(en)); float bn=mod(atan(p.x,p.y),2.*an)-an; p=length(p)*vec2(cos(bn),abs(sin(bn))); p-=r*acs; p+=ecs*clamp(-dot(p,ecs),0.,r*acs.y/ecs.y); return length(p)*sign(p.x); }
float fill(float d){ return smoothstep(.0011,-.0011,d); }          // crisp edge for ink and foil
float dent(float d){ return smoothstep(.0045,-.0045,d); }           // soft shoulder where the die pushed the pulp
float cotton(vec2 p){ return fbm(p*34.)*.0022+fbm(p*120.+7.)*.0014+vn(p*vec2(310.,190.))*.00035; }
void press(inout S s, float d, float depth){ float k=dent(d); s.h-=depth*k; s.ao*=1.-.38*smoothstep(-.012,.0,d)*k; }
void stampFoil(inout S s, float d){ press(s,d,.0055); float f=fill(d); s.foil=max(s.foil,f); s.h=mix(s.h,-.0055+(s.h+.0055)*.35,f); }
float ring(float d, float w){ return abs(d)-w; }
const vec2 MOON=vec2(.075,.40);

#if LAYER==0 // front plate
S art(vec2 p){
  S s=S(cotton(p),0.,vec3(.80,.735,.62)*(1.-.10*fbm(p*5.)),1.,1.);
  float edge=box(p,vec2(.6,1.),.05), win=arch(p,.45,-.60,.38);
  s.h-=.010*smoothstep(-.03,.0,edge);
  stampFoil(s,ring(box(p,vec2(.545,.945),.022),.0042));
  stampFoil(s,ring(box(p,vec2(.527,.927),.014),.0013));
  stampFoil(s,ring(win-.024,.0036));
  // beads that follow the arch
  { float d2=win-.046, t = p.y>.38 ? 100.+atan(p.y-.38,p.x)*.496 : (abs(p.x)>.45 ? p.y : p.x); float c=(fract(t/.026)-.5)*.026; stampFoil(s,length(vec2(c,d2))-.0052); }
  // sunburst in the spandrels, one long ray for every two short
  { vec2 q=p-vec2(0,.38); float a=atan(q.y,q.x), n=.0436; float id=floor(a/n); float c=(fract(a/n)-.5)*n*length(q); float r=length(q);
    float inner=.515+(mod(id,3.)==0.?.0:.028); float d=max(abs(c)-.0030*smoothstep(.80,.5,r)-.0006, max(inner-r, box(p,vec2(.503,.903),.0)));
    d=max(d,.42-p.y); d=max(d,.085-length(vec2(abs(p.x)-.425,p.y-.835))); stampFoil(s,d);
    vec2 k=vec2(abs(p.x)-.425,p.y-.835); stampFoil(s,star(k,.052,8.,3.2)); stampFoil(s,ring(length(k)-.066,.0018)); }
  // name plate
  { vec2 u=vec2(p.x+.5,(p.y+.97)/1.); vec2 t=vec2(u.x, 1.-.3125+u.y); if(u.y>0.&&u.y<.3125&&u.x>0.&&u.x<1.){ float d=(.5-texture2D(uText,t).r)*2.*.0195; stampFoil(s,d-.0006); }
    vec2 k=vec2(abs(p.x)-.135,p.y+.875); stampFoil(s,abs(k.x)+abs(k.y)*1.-.012); vec2 l=vec2(abs(p.x)-.29,p.y+.875); stampFoil(s,box(l,vec2(.125,.0014),0.)); }
  return s; }
#elif LAYER==1 // back plate
S art(vec2 p){
  S s=S(cotton(p),0.,vec3(.80,.735,.62)*(1.-.10*fbm(p*5.)),1.,1.);
  float edge=box(p,vec2(.6,1.),.05); s.h-=.010*smoothstep(-.03,.0,edge);
  float flood=box(p,vec2(.545,.945),.022), cart=length(p*vec2(1.,.93))-.395;
  float ink=fill(max(flood,-cart));
  press(s,max(flood,-cart),.0035);
  float mott=.75+.5*fbm(p*18.)*fbm(p*90.);
  s.col=mix(s.col,vec3(.020,.036,.085)*mott,ink*.985);
  // overlapping tide scales
  float R=.092; vec2 g=vec2(R*2.,R); float best=1e3;
  if(max(flood+.020,-(cart-.035))<0.){
    float d=1e3; float row=floor(p.y/R);
    for(int j=-2;j<=1;j++){ float r0=row-float(j); // nearer rows cover the ones above
      float ox=mod(r0,2.)*R; vec2 c=vec2((floor((p.x-ox)/g.x)+.5)*g.x+ox, r0*R-R*.0); float l=length(p-c); if(p.y>=c.y-R && l<R){ d=l; } }
    if(d<1e2){ float q=d/R; float k=1e3; k=min(k,ring(d-R*.95,.0026)); k=min(k,ring(d-R*.74,.0013)); k=min(k,ring(d-R*.53,.0013)); k=min(k,ring(d-R*.32,.0013)); k=min(k,d-R*.12); best=k; } }
  stampFoil(s,max(max(best,flood+.022),-(cart-.036)));
  stampFoil(s,ring(flood+.014,.0015)); stampFoil(s,ring(cart-.022,.0045)); stampFoil(s,ring(cart-.006,.0012));
  { float a=atan(p.y*.93,p.x); float n=6.28318/96.; float c=(fract(a/n)-.5)*n*.372; stampFoil(s,length(vec2(c,cart+.022))-.0042); }
  // the verse, in ink only: letterpress at its plainest
  { vec2 u=vec2(p.x+.5,p.y+.34375); if(u.y>0.&&u.y<.6875&&u.x>0.&&u.x<1.){ float d=(.5-texture2D(uText,u).r)*2.*.0195; d+=.0009*(vn(p*160.)-.5); press(s,d,.0085); s.col=mix(s.col,vec3(.022,.034,.075),fill(d)); } }
  // moon phases above and below
  for(int i=-2;i<=2;i++){ vec2 q=vec2(p.x-float(i)*.062,abs(p.y)-.302+.0*float(i)); float r=.017+(i==0?.006:0.); float c=length(q)-r; float cut=length(q-vec2(float(i)*.0085,0.))-r; float d= i==0? c : max(c,-cut); if(abs(p.x)<.2&&cart<-.02) stampFoil(s,d); }
  return s; }
#elif LAYER==2 // night sky, engraved rings around the moon
S art(vec2 p){
  float g=clamp((p.y+.5)/1.5,0.,1.);
  S s=S(cotton(p),0.,mix(vec3(.10,.22,.30),vec3(.012,.022,.075),smoothstep(.0,.62,g)),1.,1.);
  float r=length(p-MOON), a=atan(p.y-MOON.y,p.x-MOON.x);
  s.col+=vec3(.10,.17,.22)*exp(-r*r*7.);
  float w=.0010+.0012*smoothstep(.9,.35,r); float k=(fract(r/.034)-.5)*.034; float wob=.003*sin(a*12.);
  k=(fract((r+wob)/.034)-.5)*.034; float gap=smoothstep(.1,.2,vn(vec2(floor((r+wob)/.034)*7.3,a*2.4+9.)));
  s.foil=.60; s.col*=.62; if(r>.33&&gap>.5) stampFoil(s,abs(k)-w);
  vec2 c=floor(p/.13), f=(fract(p/.13)-.5)*.13; float h=hash(c+3.7); if(h>.45&&r>.36){ vec2 o=(vec2(hash(c+1.1),hash(c+8.2))-.5)*.07; float R=mix(.010,.027,pow(hash(c+5.5),2.)); stampFoil(s,star(f-o,R,4.,2.5)); }
  return s; }
#elif LAYER==3 // moon
S art(vec2 p){
  vec2 q=p-MOON; float r=length(q), R=.262; S s; float z=sqrt(max(0.,1.-r*r/(R*R)));
  float m=fbm(q*7.+2.), m2=fbm(q*26.); float h=.060*z+.0035*m2*z; float ao=1.;
  for(int i=0;i<16;i++){ float fi=float(i); vec2 c=(vec2(hash(vec2(fi,2.3)),hash(vec2(fi,9.1)))-.5)*.46; float cr=mix(.010,.042,pow(hash(vec2(fi,5.7)),2.2)); float d=length(q-c)/cr; h+=cr*.030*(smoothstep(1.7,1.,d)*smoothstep(.5,1.,d)) - cr*.10*smoothstep(1.05,.2,d); ao*=1.-.18*smoothstep(1.,.2,d); }
  float maria=smoothstep(.46,.62,m); s.h=h; s.foil=.80-.42*maria; s.col=mix(vec3(.80,.76,.66),vec3(.30,.34,.40),maria); s.a=fill(r-R); s.ao=ao;
  float halo=ring(r-.300,.0065); float rays; { float a=atan(q.y,q.x), n=6.28318/48.; float id=floor(a/n); float c=(fract(a/n)-.5)*n*r; float o=.345+(mod(id,2.)==0.?.034:0.); rays=max(abs(c)-.0052*smoothstep(o,.30,r),max(.302-r,r-o)); }
  float hd=min(halo,rays); if(r>.272){ s.a=fill(hd); s.h=.006*smoothstep(.0,-.006,hd); s.foil=1.; s.col=vec3(.8); s.ao=1.; }
  return s; }
#elif LAYER==4 // cloud banks, scroll-cut
float cl(vec2 p, out float id){ float d=1e3; id=0.; for(int i=0;i<13;i++){ float f=float(i); float sd=mod(f,2.)*2.-1.; float x=sd*(.80-.075*floor(f*.5)*.92); float y=-.20+.20*hash(vec2(f,4.))+.16*(abs(x)-.35); float r=.085+.065*hash(vec2(f,1.)); float k=length((p-vec2(x,y))*vec2(1.,1.12))-r; if(k<d){ d=k; id=f; } } return d; }
S art(vec2 p){ float id; float d=cl(p,id); d=min(d, max(abs(p.y+.33)-.16, .10-abs(p.x))); S s; s.a=fill(d); s.h=cotton(p)+.022*smoothstep(0.,-.045,d); s.foil=0.; s.ao=1.; s.col=mix(vec3(.16,.27,.34),vec3(.06,.12,.19),smoothstep(.05,-.25,p.y));
  float k=(fract(-d/.024)-.5)*.024; if(d<-.012&&d>-.10) press(s,abs(k)-.0011,.004); stampFoil(s,ring(d+.0075,.0019)); return s; }
#elif LAYER==5 // the tower on its rock
S art(vec2 p){
  vec2 q=p-vec2(-.085,0.); S s; s.foil=0.; s.ao=1.; s.h=0.; s.col=vec3(0.); s.a=0.;
  float y=q.y; float w=mix(.094,.066,smoothstep(-.32,.20,y)); float top=.225;
  float sh=max(abs(q.x)-w,max(y-top,-.5-y));
  float g=max(abs(q.x)-mix(.068,.094,smoothstep(.195,.225,y)),max(y-.262,.195-y));                        // corbelled gallery
  float cren=max(max(abs(q.x)-.094,max(y-.292,.255-y)), .5*.0268-abs((fract(q.x/.0268+.5)-.5)*.0268)-.0062);
  float dr=max(abs(q.x)-.052,max(y-.385,.25-y));                                                             // upper drum
  float ra=.070*(.60-y)/.225*(1.+.18*sin((.60-y)*14.)); float rf=max(abs(q.x)-ra,max(.375-y,y-.60));         // roof
  float fin=min(length(q-vec2(0,.606))-.0085, max(abs(q.x)-.0016,abs(y-.63)-.03));
  vec2 t=q-vec2(.118,0.); float tw=.040; float ts=max(abs(t.x)-tw,max(y-.005,-.5-y)); float tr=max(abs(t.x)-.052*(.13-y)/.13,max(-.004-y,y-.13)); float tf=length(t-vec2(0,.133))-.006;
  float rockl=-.17+.09*fbm(vec2(p.x*7.,3.))-1.35*pow(abs(p.x+.055),1.55)+.035*(vn(vec2(p.x*26.,1.))-.5); float rock=p.y-rockl;
  float all=min(min(min(sh,g),min(cren,dr)),min(min(rf,fin),min(ts,min(tr,tf)))); float d=min(all,rock); s.a=fill(d);
  vec3 stone=vec3(.40,.345,.28);
  float R=1e3, cx=0.; float bump=.0; vec2 bs=vec2(.030,.0165);
  if(rf<0.){ R=ra; cx=q.x; bump=.0; } else if(tr<0.){ R=.052*(.13-y)/.13; cx=t.x; } else if(cren<0.||g<0.){ R=.096; cx=q.x; } else if(dr<0.){ R=.053; cx=q.x; } else if(sh<0.){ R=w; cx=q.x; } else if(ts<0.){ R=tw; cx=t.x; }
  if(rock<0. && (all>0. || rock<-.02)){ // rock: ridged, strata, darker
    float rr=1.-abs(2.*fbm(p*vec2(9.,6.)+4.)-1.); float r2=1.-abs(2.*fbm(p*vec2(24.,15.))-1.); s.h=.050*rr+.020*r2+.016*smoothstep(0.,-.03,rock); s.col=mix(vec3(.052,.070,.088),vec3(.20,.20,.19),rr*rr*r2); s.ao=.35+.65*rr; }
  else if(R<1e2){ float u=clamp(cx/max(R,.001),-1.,1.); float z=sqrt(max(0.,1.-u*u)); float ang=asin(u); s.h=min(R,.075)*z*.85; s.ao=.55+.45*z;
    if(rf<0.||tr<0.){ float ry=y/.0135; float rx=ang*7.+floor(ry)*.5; vec2 f=vec2(fract(rx)-.5,fract(ry)); float sc=length(vec2(f.x*1.2,f.y-.75))-.62; s.h+=.004*smoothstep(.1,-.4,sc)+.003*f.y; s.col=vec3(.62,.50,.34); s.foil=.92; s.ao*=.6+.4*f.y; }
    else { vec2 b=vec2(ang*R/bs.x+floor(y/bs.y)*.5, y/bs.y); vec2 f=abs(fract(b)-.5); float m=smoothstep(.5,.40,f.x)*smoothstep(.5,.36,f.y); float hh=hash(floor(b)); s.h+=.0042*m+.003*hh+.004*fbm(p*70.); s.col=stone*(.62+.5*hh)*(.55+.45*m); s.ao*=.6+.4*m; }
    if(cren<0.||g<0.) s.h+=.012; }
  // lit windows: alpha of the colour map is spent on glow in this layer
  float win=1e3; vec2 v=q-vec2(-.012,.315); win=min(win,arch(v,.0125,-.024,.012)); v=q-vec2(.020,.095); win=min(win,arch(v,.0095,-.020,.008)); v=q-vec2(-.030,-.035); win=min(win,arch(v,.0095,-.020,.008)); v=t-vec2(.004,-.055); win=min(win,arch(v,.0075,-.015,.006));
  s.h-=.012*smoothstep(.004,-.002,win); s.h+=.004*smoothstep(.003,.0,abs(win-.004)); if(win<0.){ s.col=vec3(1.,.42,.10); s.ao=-1.; }
  float ry=.225; if(abs(y-.262)<.003&&abs(q.x)<.096) s.foil=1.; if(fin<0.||tf<0.) { s.foil=1.; s.h=.006; }
  return s; }
#else // the tide: three plates of running scrolls
S art(vec2 p){
  float n=float(LAYER-6); float P=.44-.035*n, r=.082-.004*n, A=.165-.01*n, base=-.335-.115*n; float x=p.x+.13+.19*n+P*8.; float i=floor(x/P); float t=x-i*P; float cv=hash(vec2(i,n+3.)); float up=.022*(cv-.5);
  vec2 c=vec2(P*.68,base+A-r+up); float prof=base+(A+up)*pow(clamp(t/c.x,0.,1.),2.1); if(t>c.x) prof=base+(A-r*1.9)*pow(clamp((P-t)/(P-c.x),0.,1.),2.6);
  float dw=(p.y-prof)*.80; vec2 q=vec2(t,p.y)-c; float dc=length(q)-r; 
  vec2 q2=vec2(t,p.y)-c-vec2(r*.62,-r*.42); float d=min(dw,dc);
  // open the mouth of the scroll
  float an=atan(q.y,q.x), l=length(q); float pit=r*.46; float sp=l+pit*(an/6.28318); float mouth=max(length(q-vec2(r*.98,-r*.50))-r*.40, 0.-1.); d=max(d,-mouth);
  S s; s.a=fill(d); s.foil=0.; s.ao=1.; s.h=cotton(p)+.020*smoothstep(0.,-.03,d);
  vec3 deep=mix(vec3(.040,.150,.180),vec3(.018,.060,.095),n*.5); s.col=mix(deep*1.9,deep*.75,smoothstep(0.,-.32,p.y-base-A*.3));
  if(l<r*1.0){ float k=(fract(sp/pit+.12)-.5)*pit; if(l>r*.14) stampFoil(s,abs(k)-.0042*(.4+l/r)); else stampFoil(s,l-r*.12); s.h+=.018*(1.-l/r); }
  else { float w=-dw; float k=(fract((w-.020)/.030)-.5)*.030; float th=.0034*smoothstep(.17,.03,w)*(.35+.65*smoothstep(0.,.8,t/c.x)); if(w>.018&&w<.17&&dc>.004) { if(k>-1.&&mod(floor((w-.020)/.030),2.)==0.) stampFoil(s,abs(k)-th); else press(s,abs(k)-.0016,.005); } }
  if(dc>-.002) stampFoil(s,ring(d+.0065,.0026));
  return s; }
#endif

void main(){
  vec2 p=uRect.xy+vUv*uRect.zw; S s=art(p);
  #if PASS==0
    float e=.0011; float hx=art(p+vec2(e,0)).h-art(p-vec2(e,0)).h, hy=art(p+vec2(0,e)).h-art(p-vec2(0,e)).h;
    vec2 n=-vec2(hx,hy)/(2.*e); n=n/sqrt(1.+dot(n,n)); gl_FragColor=vec4(n*.5+.5,s.foil,s.a);
  #else
    gl_FragColor=vec4(sqrt(max(s.col,0.)), s.ao<0.?1.:s.ao*.8);  // alpha above .9 means "this glows"
  #endif
}`

/* ------------------------------------------------------- surface shader patch */
// Lights the foil answers to. Same places as the softboxes in the studio below.
const FOIL = /* glsl */`
uniform sampler2D uN; uniform sampler2D uC; uniform vec3 uL[4]; uniform vec3 uLc[4]; uniform vec2 uAxis; uniform float uFlood; uniform vec3 uGold; uniform float uGlow; uniform float uFade;
varying vec2 vArt; varying vec3 vWp; varying vec3 vT; varying vec3 vB2;
float gFoil; vec4 gC;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 spectrum(float w){ // wavelength in nm -> linear rgb, smooth lobes
  vec3 x=(vec3(w)-vec3(612.,545.,455.))/vec3(46.,42.,34.); vec3 c=exp(-x*x); c.r+=.22*exp(-pow((w-420.)/22.,2.)); return c; }
vec3 grating(vec3 V, vec3 N){
  // stamped foil is made of thousands of tiny plates, each ruled at its own angle
  vec2 q=vArt-uAxis; vec2 cell=floor(vArt*150.); float r1=h21(cell), r2=h21(cell+17.);
  float a=atan(q.y,q.x)+ (r1-.5)*.13 + .5*sin(length(q)*9.);
  vec3 T=normalize(vT*cos(a)+vB2*sin(a)); T=normalize(T-N*dot(N,T)); vec3 B=cross(N,T);
  float d=1500.+90.*(r2-.5)-420.*length(q); vec3 c=vec3(0.);
  for(int i=0;i<4;i++){ vec3 L=normalize(uL[i]-vWp); float nl=max(dot(N,L),0.); vec3 H=L+V; float u=abs(dot(H,T))*d, b=dot(H,B);
    float along=exp(-b*b/.085);
    vec3 k=spectrum(u)+.55*spectrum(u*.5)+.30*spectrum(u/3.); c+=uLc[i]*k*along*nl*(.62+.7*r2*r2); }
  return c*3.0; }
`
function foilMaterial(texN, texC, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, map: texN, alphaTest: .4, sheen: .35, sheenRoughness: .6, sheenColor: new THREE.Color(.5, .5, .5), ...o.mat })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: { value: texN }, uC: { value: texC }, uL: SHARED.uL, uLc: SHARED.uLc, uAxis: { value: o.axis || new THREE.Vector2(0, .4) }, uFlood: { value: 0 }, uGold: { value: o.gold || new THREE.Color(.98, .56, .19) }, uGlow: SHARED.uGlow, uFade: SHARED.uFade })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vArt; varying vec3 vWp; varying vec3 vT; varying vec3 vB2;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvArt=position.xy; vWp=(modelMatrix*vec4(transformed,1.)).xyz; vT=normalize(mat3(modelMatrix)*vec3(${o.flip ? '-1.' : '1.'},0,0)); vB2=normalize(mat3(modelMatrix)*vec3(0,1,0));`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FOIL)
      .replace('#include <map_fragment>', `vec4 nT=texture2D(uN,vMapUv); gC=texture2D(uC,vMapUv); gFoil=nT.b; diffuseColor.rgb=gC.rgb*gC.rgb; diffuseColor.a=nT.a;
        float gAo=gC.a>.9?1.:clamp(gC.a/.8,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb*mix(.35,1.,gAo),uGold*mix(.75,1.,gAo),smoothstep(.62,1.,gFoil));`)
      .replace('#include <alphatest_fragment>', 'if(diffuseColor.a<.004) discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.93,.20+.10*h21(floor(vArt*420.)),gFoil);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gFoil;')
      .replace('#include <normal_fragment_maps>', `vec2 nn=(nT.xy*2.-1.)*${(o.relief ?? 1).toFixed(2)}; vec3 vTv=normalize((viewMatrix*vec4(vT,0.)).xyz), vBv=normalize((viewMatrix*vec4(vB2,0.)).xyz); normal=normalize(normal*sqrt(max(.05,1.-dot(nn,nn)))+vTv*nn.x+vBv*nn.y);`)
      .replace('#include <opaque_fragment>', `{ vec3 Nw=inverseTransformDirection(normal,viewMatrix); vec3 Vw=normalize(cameraPosition-vWp);
        outgoingLight+=gFoil*grating(Vw,Nw)*mix(vec3(1.),uGold,.25)*mix(.4,1.,gAo);
        ${o.glow ? 'if(gC.a>.9) outgoingLight=vec3(2.3,.66,.09)*uGlow;' : ''}
        ${o.inside ? 'outgoingLight*=uFade;' : ''} }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => JSON.stringify([!!o.flip, !!o.glow, !!o.inside, o.relief])
  return m
}
const SHARED = {
  uL: { value: [new THREE.Vector3(-2.6, 3.2, 4.2), new THREE.Vector3(3.4, .6, 2.6), new THREE.Vector3(.4, -3.2, 3.6), new THREE.Vector3(-3.6, -.8, 2.2)] },
  uLc: { value: [new THREE.Vector3(1.5, 1.4, 1.25), new THREE.Vector3(.75, .9, 1.1), new THREE.Vector3(.5, .4, .4), new THREE.Vector3(.35, .4, .5)] },
  uGlow: { value: 1 }, uFade: { value: 1 }
}

/* --------------------------------------------------------------------- studio */
function studio(renderer) { // a black room, a big softbox, a strip and a warm bounce
  const s = new THREE.Scene(); s.background = new THREE.Color(.012, .009, .010)
  const plate = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  plate(4.2, 3.0, -3.4, 4.0, 3.6, [1, .93, .82], 6.5)
  plate(.55, 7, 5.0, .6, 1.8, [.72, .86, 1], 12)
  plate(.45, 6, -5.2, 0, -.6, [1, .80, .60], 8)
  plate(2.0, 6, -3.7, .6, -4.0, [1, .82, .60], 5); plate(1.6, 6, 3.9, .6, -4.0, [1, .86, .70], 3.5) // these two only the gilded edges can see
  plate(6, .8, 0, -4.4, 3.2, [1, .62, .45], 1.6)
  plate(1.2, 1.2, 1.6, 2.6, 6, [1, .95, .9], 2.2)
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .012).texture; g.dispose(); return t
}
const FS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
const roundRect = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s }
const archPath = (P, w, y0, y1) => { const s = new P(); s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w, y1); s.absarc(0, y1, w, 0, Math.PI, false); s.lineTo(-w, y0); return s }

/* ---------------------------------------------------------------------- mount */
/**
 * Smooth in motion, sharp at rest. Slow frames lower the resolution, but only while something moves and never in the first
 * second, when shaders compile; 0.3 s after it comes to rest every pixel is back, and pictures at rest are rationed.
 *
 *   stage: any CSS colour for the wall (or, as before, [r, g, b] in linear light). edge: 'fade' melts it into the page.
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
  const o = { label: 'Fortune card, The Slack Tide', front: 'Picture side: a full moon behind a tower, above a running tide.', back: 'Verse side: What the tide takes from the tower it carries home to the patient.', turnOnPress: true, fallback: new URL('./still.webp', import.meta.url).href, stage: [.115, .034, .040], ...options }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.createElement('div'); root.className = 'foil-card'
  root.innerHTML = `<style>.foil-card{position:absolute;inset:0;overflow:hidden;background:#1c0b0d;touch-action:pan-y}.foil-card canvas,.foil-card img{position:absolute;inset:0;width:100%;height:100%;display:block}.foil-card img{object-fit:cover}
  .foil-card button{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:none;border:0;padding:0;margin:0;cursor:grab;border-radius:22px;touch-action:pan-y;-webkit-tap-highlight-color:transparent;outline:0 solid transparent}.foil-card button:active{cursor:grabbing}
  .foil-card button:focus-visible{outline:2px solid var(--fc-ring,#f3cf8e);outline-offset:16px;box-shadow:0 0 60px 26px #f3b45a2e}
  .foil-card .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}</style>
  <button type="button"></button><span class="sr" aria-live="polite"></span>`
  element.append(root)
  // a stage given as a CSS colour is met exactly on screen; an array keeps its old meaning, a paint in linear light
  const own = typeof o.stage === 'string' ? colour(o.stage) : null; if (typeof o.stage === 'string' && !own) o.stage = [.115, .034, .040]
  if (own) { root.style.background = hex(own); root.style.setProperty('--fc-ring', ink(own)) }
  if (o.edge === 'fade') root.style.background = 'transparent'
  const ground = root.style.background
  const btn = root.querySelector('button'), live = root.querySelector('.sr')
  let side = 'front'
  const label = () => btn.setAttribute('aria-label', `${o.label}. ${side === 'front' ? o.front : o.back} Press to turn over.`)
  label()

  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true')
  let renderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }) } catch { /* no WebGL: a photograph of the card instead */ }
  if (!renderer) {
    const img = new Image(); img.src = o.fallback; img.alt = ''; root.prepend(img); btn.style.cssText = 'width:36vmin;height:60vmin'
    const flip = () => { side = side === 'front' ? 'back' : 'front'; label(); live.textContent = o[side]; element.dispatchEvent(new CustomEvent('foil-card:turn', { detail: { side } })) }
    btn.addEventListener('click', flip)
    return { turn: flip, get side() { return side }, destroy() { root.remove() } }
  }
  root.prepend(canvas)
  if (o.edge === 'fade') fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .06, bottom: .035 } : { wide: true, x: .16, y: .1, bottom: .06 })
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const trash = []; const keep = x => (trash.push(x), x)

  /* press the artwork into textures, once */
  const text = keep(new THREE.Texture()); text.colorSpace = THREE.NoColorSpace; text.generateMipmaps = false; text.minFilter = THREE.LinearFilter
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad)
  const FACE = [-.6, -1, 1.2, 2], DEEP = [-1, -.9, 2, 2]
  const press = (layer, rect, w, h) => [0, 1].map(pass => {
    const rt = keep(new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })); rt.texture.anisotropy = 8
    rt.redraw = () => { const m = new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: `#define LAYER ${layer}\n#define PASS ${pass}\n` + ART, uniforms: { uText: { value: text }, uRect: { value: new THREE.Vector4(...rect) }, uPx: { value: new THREE.Vector2(w, h) } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false }); quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc); renderer.setRenderTarget(null); m.dispose() }
    rt.redraw(); return rt
  })
  const q = o.quality ?? 1, F = [Math.round(1152 * q), Math.round(1920 * q)], D = [Math.round(1152 * q), Math.round(1152 * q)]
  const front = press(0, FACE, ...F), back = press(1, FACE, ...F)
  const img = new Image(); img.onload = () => { if (dead) return; text.image = img; text.needsUpdate = true;[...front, ...back].forEach(r => r.redraw()); wake() }; img.src = TEXT_SDF

  /* the card */
  const scene = new THREE.Scene(); scene.environment = keep(studio(renderer)); scene.environmentIntensity = .5
  const camera = new THREE.PerspectiveCamera(24, 1, .1, 30)
  const card = new THREE.Group(), pose = new THREE.Group(); pose.add(card); scene.add(pose)
  const uvRect = (g, r, flip) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = flip ? -p.getX(i) : p.getX(i); u[i * 2] = (x - r[0]) / r[2]; u[i * 2 + 1] = (p.getY(i) - r[1]) / r[3] } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g }
  const T = .088, B = .0045
  const gold = keep(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(1, .66, .27), metalness: 1, roughness: .27, side: THREE.FrontSide }))
  gold.onBeforeCompile = s => { // burnished leaf over trimmed cotton: fine vertical saw marks, small bare spots
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; float gh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);} float gS,gW;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat al=vO.x*1.+vO.y; gS=gn(vec2(al*5.,vO.z*420.)); gW=.7*smoothstep(.86,.98,gn(vec2(al*30.,vO.z*50.))*.7+gn(vec2(al*70.,vO.z*90.))*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.36,.2),gW);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.24+.16*gS,.6,gW);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=1.-gW;').replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(2.6,2.2,1.5));\n#include <opaque_fragment>')
  }
  const outline = roundRect(1.2 - B * 2, 2 - B * 2, .05), ex = (s, d) => keep(new THREE.ExtrudeGeometry(s, { depth: d - B * 2, bevelEnabled: true, bevelSize: B, bevelThickness: B, bevelSegments: 4, curveSegments: 28 }))
  // whole-card walls, caps thrown away
  const wall = ex(outline, T); wall.translate(0, 0, -T + B); wall.clearGroups(); { const g = wall.toNonIndexed ? (wall.index ? wall.toNonIndexed() : wall) : wall, n = g.attributes.normal, p = g.attributes.position, pi = []; for (let i = 0; i < p.count; i += 3) if (Math.abs(n.getZ(i)) < .995 || Math.abs(n.getZ(i + 1)) < .995) pi.push(i, i + 1, i + 2); g.setIndex(pi) }
  const walls = new THREE.Mesh(wall, gold); walls.castShadow = false; card.add(walls)
  const plate = roundRect(1.2 - B * 2, 2 - B * 2, .05); plate.holes.push(archPath(THREE.Path, .45 + B, -.6 - B, .38))
  const faceG = uvRect(keep(new THREE.ShapeGeometry(plate, 40)), FACE)
  const face = new THREE.Mesh(faceG, keep(foilMaterial(front[0].texture, front[1].texture, { axis: new THREE.Vector2(.075, .40) }))); face.castShadow = face.receiveShadow = true; card.add(face)
  const backM = new THREE.Mesh(uvRect(keep(new THREE.ShapeGeometry(outline, 24)), FACE), keep(foilMaterial(back[0].texture, back[1].texture, { axis: new THREE.Vector2(0, 0) }))); backM.position.z = -T; backM.rotation.y = Math.PI; card.add(backM)
  // gilded reveal of the window, then dark paper walls that run deeper than the card
  const tube = (d0, d1, w, mat, flare = 0, deep = 0) => { const pts = archPath(THREE.Path, w, -.6 - (w - .45), .38).getSpacedPoints(160), v = [], ix = []; pts.forEach(p => { const k = 1 + flare; v.push(p.x * k, p.y * k, d0, p.x * (1 + deep), .1 + (p.y - .1) * (1 + deep * .8), d1) }); for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, mat) }
  const reveal = tube(0, -.020, .4455, keep(gold.clone()), .011); reveal.material.side = THREE.DoubleSide; reveal.material.onBeforeCompile = gold.onBeforeCompile; card.add(reveal)

  const inside = (m, order) => { Object.assign(m.material, { stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 1, transparent: true, depthWrite: false }); m.renderOrder = order; card.add(m); return m }
  const mask = new THREE.Mesh(keep(new THREE.ShapeGeometry(archPath(THREE.Shape, .4475, -.5975, .38), 48)), keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }))); mask.position.z = -.0205; mask.renderOrder = 1; card.add(mask)
  const well = tube(-.02, -.34, .4475, keep(new THREE.MeshStandardMaterial({ color: 0x1b3550, roughness: 1, side: THREE.DoubleSide })), 0, .5); inside(well, 2); well.material.depthWrite = true; well.receiveShadow = true
  const DEPTH = [-.325, -.255, -.205, -.150, -.105, -.068, -.034]
  const layers = DEPTH.map((z, i) => {
    const t = press(i + 2, DEEP, ...D), g = uvRect(keep(new THREE.PlaneGeometry(2, 2)).translate(0, .1, 0), DEEP)
    const m = inside(new THREE.Mesh(g, keep(foilMaterial(t[0].texture, t[1].texture, { inside: true, glow: i === 3, axis: new THREE.Vector2(.075, .40), gold: i === 1 ? new THREE.Color(.96, .90, .78) : undefined }))), 3 + i)
    m.position.z = z; m.castShadow = i > 0; m.receiveShadow = true; return m
  })

  /* light */
  const key = new THREE.SpotLight(0xffe9d0, 165, 0, .26, .6, 2); key.position.set(-3.5, 4.1, 4.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 4; key.shadow.camera.far = 10; key.shadow.bias = -.0006; key.shadow.normalBias = .002; key.shadow.radius = 3.4
  scene.add(key, key.target); const rim = new THREE.DirectionalLight(0xbcd6ff, .55); rim.position.set(4, .6, 2); scene.add(rim)

  /* the wall behind: plaster in oxblood, with the card's own soft shadow worked out analytically */
  const wallMat = keep(new THREE.ShaderMaterial({ depthWrite: false, uniforms: { uCol: { value: new THREE.Vector3(...(own ? unfilmAces(own, 1 / .6) : o.stage)) }, uOwn: { value: own ? 1 : 0 }, uPose: { value: new THREE.Vector4() }, uRoll: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uCol; uniform vec4 uPose; uniform float uRoll,uOwn;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+1.7; a*=.5;} return s; }
    float e(float x){ return .5+.5*tanh(x*1.2); }
    void main(){ vec2 p=vP; float hgt=fb(p*13.); float gx=fb((p+vec2(.012,0))*13.)-hgt, gy=fb((p+vec2(0,.012))*13.)-hgt;
      float pool=exp(-dot((p-vec2(-.35,.45))*vec2(.50,.42),(p-vec2(-.35,.45))*vec2(.50,.42))); 
      float lit=(.10+1.5*pool)*(1.+.9*(gx-gy))*(.93+.14*fb(p*1.3)); 
      vec2 q=p-vec2(.50,-.52)-uPose.xy; float c=cos(uRoll),s=sin(uRoll); q=mat2(c,-s,s,c)*q; float so=.24+.14*uPose.w; vec2 b=vec2(max(.05,uPose.z),1.03);
      float sh=(e((b.x-q.x)/so)-e((-b.x-q.x)/so))*(e((b.y-q.y)/so)-e((-b.y-q.y)/so)); vec2 q2=p-vec2(.16,-.20)-uPose.xy; float so2=.55; float sh2=(e((b.x-q2.x)/so2)-e((-b.x-q2.x)/so2))*(e((b.y-q2.y)/so2)-e((-b.y-q2.y)/so2));
      vec3 col=uCol*lit*(1.-.86*sh)*(1.-.55*sh2)+uCol*vec3(.5,.55,.8)*.10*(1.-.5*sh2);
      // the caller's colour: exact in the open, with only the card's shadow on it
      if(uOwn>.5) col=uCol*(1.+.12*(gx-gy))*(.99+.02*fb(p*1.3))*(1.-.62*sh)*(1.-.34*sh2);
      gl_FragColor=vec4(col,1.); }` }))
  const backdrop = new THREE.Mesh(keep(new THREE.PlaneGeometry(16, 11)), wallMat); backdrop.position.z = -1.25; backdrop.renderOrder = -1; scene.add(backdrop)

  /* finish: glow from only the truly bright, vignette, grain, ACES */
  const hdr = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true })), g1 = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), g2 = keep(g1.clone())
  const pass = (f, u) => keep(new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform sampler2D g; uniform vec2 d; uniform float s;\n' + f, uniforms: { t: { value: null }, g: { value: null }, d: { value: new THREE.Vector2() }, s: { value: 0 }, ...u }, depthTest: false, depthWrite: false, toneMapped: true }))
  const bright = pass('void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=(vec2(mod(float(i),2.),floor(float(i)/2.))-.5)*d*2.; c+=min(texture2D(t,vUv+o).rgb,vec3(9.)); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(' + (own ? '5.,8.' : '1.1,2.6') + ',l),1.); }')
  const blur = pass('void main(){ vec3 c=texture2D(t,vUv).rgb*.18; float w=.18; for(int i=1;i<9;i++){ float k=exp(-float(i*i)/22.)*.18; c+=(texture2D(t,vUv+d*float(i)).rgb+texture2D(t,vUv-d*float(i)).rgb)*k; w+=2.*k; } gl_FragColor=vec4(c/w,1.); }')
  const final = pass('float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} void main(){ vec3 c=texture2D(t,vUv).rgb+texture2D(g,vUv).rgb*.42; vec2 q=vUv-.5; c*=1.-dot(q,q)*' + (own ? '0.' : '.75') + '; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy+s)-.5)*.022; }')
  const draw = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc) }

  /* ---------------------------------------------------------------- physics */
  // Turning is a heavy flywheel on a soft spring; tilting is a light, quick spring.
  const s = { yaw: 0, vy: 0, goal: 0, tx: 0, ty: 0, vtx: 0, vty: 0, gx: 0, gy: 0, roll: 0, lift: 0, vl: 0, drag: null, glow: 1 }
  const pace = pacer(); let gone = false, W = 1, H = 1, raf = 0, last = 0, seen = true, dead = false, time = 0, moved = false
  const sideOf = g => Math.abs(Math.round(g / Math.PI)) % 2 ? 'back' : 'front'
  const announce = () => { const n = sideOf(s.goal); if (n !== side) { side = n; label(); live.textContent = o[side]; element.dispatchEvent(new CustomEvent('foil-card:turn', { bubbles: true, detail: { side } })) } }
  function turn(dir = 1) { s.goal = (Math.round(s.goal / Math.PI) + dir) * Math.PI; if (reduce.matches) { s.yaw = s.goal; s.vy = 0; canvas.animate([{ opacity: .1 }, { opacity: 1 }], 320) } else { s.vy += dir * 2.2; s.vl += 2.2 } announce(); wake() }
  function step(dt) {
    if (s.drag) { s.vy += ((s.drag.yaw - s.yaw) * 420 - s.vy * 34) * dt }
    else s.vy += ((s.goal - s.yaw) * 30 - s.vy * 5.0) * dt          // w = 5.5 rad/s, zeta = .46: about 20% overshoot
    s.yaw += s.vy * dt
    const calm = reduce.matches ? .35 : 1
    s.vtx += ((s.gx * calm - s.tx) * 95 - s.vtx * 11) * dt; s.tx += s.vtx * dt
    s.vty += ((s.gy * calm - s.ty) * 95 - s.vty * 11) * dt; s.ty += s.vty * dt
    const open = Math.abs(Math.sin(s.yaw)); s.vl += ((open * .30 + (s.drag ? .06 : 0) - s.lift) * 70 - s.vl * 12) * dt; s.lift += s.vl * dt
  }
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden) return
    const go = moving(); if (!go && !pace.due(now)) { raf = requestAnimationFrame(frame); return } raf = -1 /* a wake() from in here must not start a second loop */; const real = last ? (now - last) / 1000 : 0, dt = Math.min(.05, real); last = now; if (pace.tick(real, !!go)) size(); time += dt
    for (let i = 0; i < 4; i++) step(dt / 4)
    render(); if (!reduce.matches || moving() || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0
  }
  const moving = () => s.drag || Math.abs(s.vy) + Math.abs(s.vtx) + Math.abs(s.vty) + Math.abs(s.vl) > .002 || Math.abs(s.goal - s.yaw) > .002
  function render() {
    const idle = reduce.matches ? 0 : 1, t = time
    const ix = idle * .055 * Math.sin(t * .62), iy = idle * .10 * Math.sin(t * .47 + .6)
    card.rotation.set(0, s.yaw, 0)
    pose.rotation.set(s.tx + ix - s.vy * .012, s.ty + iy, idle * .008 * Math.sin(t * .8) - s.vy * .010, 'XYZ')
    pose.position.set(0, .018 * idle * Math.sin(t * .9), s.lift)
    card.position.z = 0; const ty = s.yaw + pose.rotation.y
    // pivot in the middle of the card's thickness
    card.position.set(Math.sin(s.yaw) * T / 2, 0, Math.cos(s.yaw) * T / 2)
    const cs = Math.cos(ty); SHARED.uFade.value = THREE.MathUtils.smoothstep(cs, .12, .5); SHARED.uGlow.value = idle ? .92 + .06 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + .05 * Math.sin(t * 13.7) : 1
    wallMat.uniforms.uPose.value.set(s.lift * .35, pose.position.y - s.lift * .35, Math.abs(cs) * .6 + Math.abs(Math.sin(ty)) * T / 2, s.lift); wallMat.uniforms.uRoll.value = pose.rotation.z
    renderer.setRenderTarget(hdr); renderer.render(scene, camera)
    bright.uniforms.t.value = hdr.texture; bright.uniforms.d.value.set(1 / hdr.width, 1 / hdr.height); draw(bright, g1)
    for (const k of [1, 2.4]) { blur.uniforms.t.value = g1.texture; blur.uniforms.d.value.set(k / g1.width, 0); draw(blur, g2); blur.uniforms.t.value = g2.texture; blur.uniforms.d.value.set(0, k / g1.height); draw(blur, g1) }
    final.uniforms.t.value = hdr.texture; final.uniforms.g.value = g1.texture; final.uniforms.s.value = Math.floor(t * 24) % 97; draw(final, null)
  }
  const wake = () => { if (!raf && !dead && seen && !gone && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }
  function size() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false)
    const v = renderer.getDrawingBufferSize(new THREE.Vector2()); hdr.setSize(v.x, v.y); g1.setSize(Math.ceil(v.x / 4), Math.ceil(v.y / 4)); g2.setSize(Math.ceil(v.x / 4), Math.ceil(v.y / 4))
    camera.aspect = W / H; const t = Math.tan(12 * Math.PI / 180); const z = Math.max(2 / (.68 * 2 * t), 1.2 / (.68 * 2 * t * camera.aspect)); camera.position.set(0, 0, z); camera.updateProjectionMatrix()
    const px = H / (2 * t * z); btn.style.width = px * 1.2 + 'px'; btn.style.height = px * 2 + 'px'; wake()
  }

  /* ------------------------------------------------------------------ input */
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x })
  on(root, 'pointermove', e => {
    if (s.drag && e.pointerId === s.drag.id) {
      const dx = e.clientX - s.drag.x; if (Math.abs(dx) > 6) moved = true
      s.drag.yaw = s.drag.from + dx / btn.offsetWidth * 2.5; s.gx = THREE.MathUtils.clamp((e.clientY - s.drag.y) / btn.offsetHeight * .9, -.35, .35); s.gy = 0; wake(); return
    }
    if (e.pointerType === 'touch') return
    const r = root.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1
    s.gy = THREE.MathUtils.clamp(x * .62 * Math.max(1, W / H * .8), -.52, .52); s.gx = y * .36; wake()
  })
  on(root, 'pointerleave', () => { if (!s.drag) { s.gx = s.gy = 0; wake() } })
  on(btn, 'pointerdown', e => { if (e.button) return; moved = false; s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: s.yaw, yaw: s.yaw }; btn.setPointerCapture(e.pointerId); askTilt(); wake() })
  const release = e => {
    if (!s.drag || e.pointerId !== s.drag.id) return; s.drag = null; s.gx = s.gy = 0
    if (moved) { const v = THREE.MathUtils.clamp(s.vy, -16, 16); s.goal = Math.round((s.yaw + v * .22) / Math.PI) * Math.PI; if (reduce.matches) { s.yaw = s.goal; s.vy = 0 } announce() } wake()
  }
  on(btn, 'pointerup', release); on(btn, 'pointercancel', release)
  on(btn, 'click', e => { if (moved) { moved = false; return } if (o.turnOnPress) { const r = btn.getBoundingClientRect(); turn(e.detail && e.clientX < r.left + r.width / 2 ? -1 : 1) } })
  on(btn, 'keydown', e => { const k = { ArrowLeft: [0, -.42], ArrowRight: [0, .42], ArrowUp: [-.32, 0], ArrowDown: [.32, 0] }[e.key]; if (k) { e.preventDefault(); [s.gx, s.gy] = k; wake() } else if (e.key === 'Escape') { s.gx = s.gy = 0; wake() } })
  on(btn, 'blur', () => { s.gx = s.gy = 0; wake() })
  // device tilt: the first reading is taken as "level"
  let zero = null, asked = false
  const tilt = e => { if (e.beta == null || s.drag) return; zero ||= [e.beta, e.gamma]; s.gx = THREE.MathUtils.clamp((e.beta - zero[0]) / 60, -.4, .4); s.gy = THREE.MathUtils.clamp((e.gamma - zero[1]) / 45, -.55, .55); wake() }
  function askTilt() { const D = window.DeviceOrientationEvent; if (asked || !D?.requestPermission) return; asked = true; D.requestPermission().then(r => { if (r === 'granted') on(window, 'deviceorientation', tilt) }).catch(() => {}) }
  if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) on(window, 'deviceorientation', tilt)
  on(document, 'visibilitychange', wake); on(reduce, 'change', wake)
  on(canvas, 'webglcontextrestored', () => { gone = false; canvas.style.visibility = ''; root.style.background = ground; const old = scene.environment; scene.environment = keep(studio(renderer)); old.dispose(); [...trash].forEach(r => r.redraw?.()); wake() }); on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; cancelAnimationFrame(raf); raf = 0; canvas.style.visibility = 'hidden'; root.style.background = `center/cover url("${o.fallback}")` })
  const ro = new ResizeObserver(size); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root)
  size()

  return {
    turn, get side() { return side },
    tilt(x, y) { s.gx = y; s.gy = x; wake() },
    /** freeze at an exact pose, for stills and tests */
    pose(p = {}) { cancelAnimationFrame(raf); raf = 1; Object.assign(s, { yaw: 0, goal: 0, tx: 0, ty: 0, lift: 0, vy: 0 }, p); time = p.time ?? 0; render() },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); trash.forEach(x => x.dispose?.()); renderer.dispose(); root.remove() }
  }
}

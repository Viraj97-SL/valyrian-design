/**
 * Perfume bottle: a product viewer for one object. A heavy cut glass flask of amber on pale silk in
 * hard sun. Drag to turn it: the glass bends what is behind it, the liquid lags and settles, the light
 * it throws on the silk moves. Click to lift the stopper.
 *
 *   const flask = mount(element, { label: 'Turn the flask', stopperLabel: 'Lift the stopper' });
 *   element.addEventListener('perfume-bottle:turn', e => e.detail.degrees);
 *   element.addEventListener('perfume-bottle:stopper', e => e.detail.open);
 *   flask.turnTo(90); flask.open(true); flask.destroy();
 *
 * How it works, the parts that matter:
 *  1. The flask is three lists of planes: outside, inside, stopper. A ray meets the nearest plane and
 *     either bends or bounces, through glass, amber and air, so what you see through it is right.
 *  2. The silk is a cloth that was really dropped and pressed under the flask, then path traced: once
 *     in the sun alone, once in the sky alone. The flask can then take the sun away and give it back.
 *  3. The light on the silk is a sheet of sunlight sent through the same planes in the vertex shader.
 *     How much each small triangle shrank on the way is how bright it lands.
 *  4. Frames are averaged while it is still, so edges get finer the longer you look. Then it stops drawing.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, RAD = Math.PI / 180;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Shared with the bake. z is up; the flask stands at the origin. */
const EL = 19 * RAD, EYE = [0, -15 * Math.cos(EL), 1.42 + 15 * Math.sin(EL)], AT = [0, 0, 1.42], FOV = 18.5 * RAD, ASPECT = 4 / 3, SUN = (() => { const v = [-.74, .30, .60], l = Math.hypot(...v); return v.map(x => x / l); })(), MAX = 3.0;
const REACH = [1.55, -.62, 2.7];                       // the silk the light can land on: centre and half size

/* The cut, the way a glass cutter would write it: a direction and a point the wheel has to touch. */
const plane = (n, p) => { const l = Math.hypot(...n), m = n.map(x => x / l); return [...m, m[0] * p[0] + m[1] * p[1] + m[2] * p[2]]; };
const OUT = [], IN = [], TOP = [];
{ const S = [-1, 1], s = a => Math.sin(a * RAD), c = a => Math.cos(a * RAD);
  OUT.push([0, 0, -1, 0], [0, 0, 1, 1.94]);
  for (const a of S) {
    OUT.push(plane([a, 0, 0], [a * .84, 0, 0]), plane([0, a, 0], [0, a * .55, 0]));                                   // the four walls
    OUT.push(plane([0, a * c(24), s(24)], [0, a * .55, 1.42]), plane([0, a * c(17), -s(17)], [0, a * .55, .50]));     // above and below the window
    OUT.push(plane([a * c(24), 0, s(24)], [a * .84, 0, 1.38]), plane([a * c(17), 0, -s(17)], [a * .84, 0, .46]));
    OUT.push(plane([0, a * .62, .78], [0, a * .41, 1.74]), plane([a * .62, 0, .78], [a * .68, 0, 1.74]));             // shoulders
    OUT.push(plane([0, a * .7, -.7], [0, a * .47, 0]), plane([a * .7, 0, -.7], [a * .74, 0, 0]));                     // foot
    IN.push([a, 0, 0, .62], [0, a, 0, .345], plane([0, a * .75, .66], [0, a * .30, 1.56]), plane([a * .75, 0, .66], [a * .54, 0, 1.56]));
    TOP.push([a, 0, 0, .43], [0, a, 0, .33], plane([a * .55, 0, .83], [a * .36, 0, .62]), plane([0, a * .55, .83], [0, a * .27, .62]), plane([a * .7, 0, -.7], [a * .36, 0, 0]), plane([0, a * .7, -.7], [0, a * .27, 0]));
    for (const b of S) { OUT.push(plane([a * s(20), b * c(20), 0], [a * .50, b * .55, 0]), plane([a * .72, b * .70, 0], [a * .735, b * .42, 0]), plane([a * .46, b * .46, .76], [a * .55, b * .36, 1.72])); IN.push(plane([a * .6, b * .8, 0], [a * .53, b * .28, 0])); TOP.push(plane([a * .66, b * .75, 0], [a * .36, b * .29, 0]), plane([a * .42, b * .45, .78], [a * .30, b * .235, .62])); }
  }
  IN.push([0, 0, -1, -.33], [0, 0, 1, 1.70]); TOP.push([0, 0, 1, .68], [0, 0, -1, 0]); }
const NECK = .335, SEAT = 2.13, LEVEL = 1.18, NO = OUT.length, NI = IN.length, NT = TOP.length;

const COMMON = `
uniform vec4 uOut[${NO}], uIn[${NI}], uTop[${NT}]; uniform float uYaw; uniform vec4 uLiquid; uniform vec4 uStop; uniform vec3 uWave; const vec3 SUN=vec3(${SUN.map(x => x.toFixed(5))});
vec3 spin(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
/* the stopper has its own place: lifted by uStop.x, leaning by yz, turned by w */
vec3 lean(vec3 v,float k){ v=spin(v,0.); vec2 t=uStop.yz*k; v=vec3(v.x*cos(t.x)+v.z*sin(t.x),v.y,-v.x*sin(t.x)+v.z*cos(t.x)); return vec3(v.x,v.y*cos(t.y)-v.z*sin(t.y),v.y*sin(t.y)+v.z*cos(t.y)); }
vec3 unlean(vec3 v){ vec2 t=-uStop.yz; v=vec3(v.x,v.y*cos(t.y)-v.z*sin(t.y),v.y*sin(t.y)+v.z*cos(t.y)); return vec3(v.x*cos(t.x)+v.z*sin(t.x),v.y,-v.x*sin(t.x)+v.z*cos(t.x)); }
vec3 toStop(vec3 v){ return spin(unlean(v),-uYaw-uStop.w); } vec3 fromStop(vec3 v){ return lean(spin(v,uYaw+uStop.w),1.); }
#define ENTER(NAME,ARR,N) bool NAME(vec3 o,vec3 d,out float t0,out int f,out float t1){ t0=-1e4; t1=1e4; f=-1; bool ok=true; for(int i=0;i<N;i++){ float dn=dot(ARR[i].xyz,d),h=ARR[i].w-dot(ARR[i].xyz,o); float t=h/dn; if(dn<-1e-5){ if(t>t0){ t0=t; f=i; } } else if(dn>1e-5) t1=min(t1,t); else if(h<0.) ok=false; } return ok&&t0<t1; }
#define LEAVE(NAME,ARR,N) float NAME(vec3 o,vec3 d,out int f){ float t=1e4; f=0; for(int i=0;i<N;i++){ float dn=dot(ARR[i].xyz,d); if(dn>1e-5){ float k=(ARR[i].w-dot(ARR[i].xyz,o))/dn; if(k<t){ t=k; f=i; } } } return max(t,0.); }
ENTER(enterOut,uOut,${NO}) ENTER(enterIn,uIn,${NI}) ENTER(enterTop,uTop,${NT}) LEAVE(leaveOut,uOut,${NO}) LEAVE(leaveIn,uIn,${NI}) LEAVE(leaveTop,uTop,${NT})
float fresnel(float c,float n){ float r=(1.-n)/(1.+n); r*=r; return r+(1.-r)*pow(1.-clamp(c,0.,1.),5.); }
bool cyl(vec3 o,vec3 d,float r,float z0,float z1,out float t,out vec3 n){ float a=dot(d.xy,d.xy),b=dot(o.xy,d.xy),c=dot(o.xy,o.xy)-r*r,h=b*b-a*c; n=vec3(0.,0.,1.); t=1e4; if(h>0.){ h=sqrt(h); float k=(-b-h)/a, z=o.z+d.z*k; if(k>1e-4&&z>z0&&z<z1){ t=k; n=vec3((o.xy+d.xy*k)/r,0.); return true; } }
  float k=((d.z<0.?z1:z0)-o.z)/d.z; vec2 q=o.xy+d.xy*k; if(k>1e-4&&dot(q,q)<r*r){ t=k; n=vec3(0.,0.,-sign(d.z)); return true; } return false; }
/* One step of light inside the flask. gq, gk: where and which way; gt: what is left of it; gs: 0 in glass, 1 inside. Returns true when some of it gets out, in direction gx. */
vec3 gq,gk,gt,gx; float gf; int gs,gid; bool grod;
vec3 surface(vec2 p){ vec2 w=uWave.z*vec2(cos(p.x*15.+uWave.x*9.),cos(p.y*17.-uWave.x*8.))*.10+uWave.y*normalize(p+1e-3)*cos(length(p)*26.-uWave.x*20.)*exp(-length(p)*3.)*.30; return normalize(uLiquid.xyz+vec3(w,0.)); }
bool advance(float ng){
  int f,g; grod=false;
  if(gs==0){
    float t=leaveOut(gq,gk,f), a,b; if(enterIn(gq,gk,a,g,b)&&a>1e-4&&a<t){ gq+=gk*a; vec3 n=uIn[g].xyz; bool wet=dot(uLiquid.xyz,gq)<uLiquid.w; float m=wet?1.36:1.; vec3 x=refract(gk,n,ng/m); gid=gid*3+g+1; if(dot(x,x)>.5){ gt*=1.-fresnel(-dot(gk,n),ng/m); gk=x; gs=1; gq-=n*2e-4; } else { gk=reflect(gk,n); gq+=n*2e-4; } return false; }
    gq+=gk*t; vec3 n=uOut[f].xyz; gt*=exp(-t*vec3(.045,.018,.030)); gid=gid*3+f+1; if(f==0){ gt*=.80; gk=reflect(gk,n); gq-=n*2e-4; return false; }        // the foot sits on silk
    gx=refract(gk,-n,ng); bool out_=dot(gx,gx)>.5; gf=out_?fresnel(dot(gx,n),ng):1.; gk=reflect(gk,n); gq-=n*2e-4; return out_; }
  float h=uLiquid.w-dot(uLiquid.xyz,gq); bool wet=h>0.; float t=leaveIn(gq,gk,f), dn=dot(uLiquid.xyz,gk), s=dn!=0.?h/dn:-1.;
  float tr; vec3 nr; if(cyl(gq-vec3(0.,0.,uStop.x),gk,.040,.70,2.,tr,nr)&&tr<min(t,s>1e-4?s:1e4)){ if(wet) gt*=exp(-tr*vec3(.20,.84,2.7)); gq+=gk*tr; grod=true; gx=nr; return false; }
  if(s>1e-4&&s<t){ gq+=gk*s; if(wet) gt*=exp(-s*vec3(.20,.84,2.7)); vec3 n=surface(gq.xy)*(wet?-1.:1.); float e=wet?1.36:1./1.36; vec3 x=refract(gk,n,e); gid=gid*3+97; if(dot(x,x)>.5){ gt*=1.-fresnel(abs(dot(wet?x:gk,n)),1.36); gk=x; gq+=gk*3e-4; } else { gk=reflect(gk,n); gq+=n*3e-4; } return false; }
  gq+=gk*t; if(wet) gt*=exp(-t*vec3(.20,.84,2.7)); vec3 n=-uIn[f].xyz; float e=(wet?1.36:1.)/ng; vec3 x=refract(gk,n,e); gid=gid*3+f+41;
  float line=abs(uLiquid.w-dot(uLiquid.xyz,gq)); gt*=1.-.55*smoothstep(.022,.004,line);                          // the liquid climbs the wall a little
  if(dot(x,x)>.5){ gt*=1.-fresnel(-dot(gk,n),1./e); gk=x; gs=0; gq-=n*3e-4; } else { gk=reflect(gk,n); gq+=n*3e-4; } return false; }`;

/* ---- a sheet of sunlight, sent through ---- */
const LIGHT_VERT = `#version 300 es
precision highp float; precision highp int; in vec2 p; out vec2 vSrc; flat out float vPath; out float vPathS; out vec3 vC; ${COMMON}
void main(){
  vec3 U=normalize(cross(vec3(0.,0.,1.),SUN)), V=cross(SUN,U); int hue=gl_InstanceID; vSrc=vec2(p.x*1.02,p.y*1.62+.02); vPath=vPathS=-1.; vC=vec3(0.); gl_Position=vec4(9.,9.,0.,1.);
  float ng=hue==0?1.496:hue==1?1.507:1.520; vec3 tint=hue==0?vec3(1.,.04,0.):hue==1?vec3(0.,.94,.05):vec3(0.,.02,.95);
  vec3 o=vec3(0.,0.,1.36)+U*vSrc.x+V*vSrc.y+SUN*5., P,D; float t0,t1,s0,s1; int f,g;
  vec3 bo=spin(o,-uYaw), bd=spin(-SUN,-uYaw), so=toStop(o-vec3(0.,0.,${SEAT.toFixed(2)}+uStop.x)), sd=toStop(-SUN); float tc; vec3 nc;
  bool body=enterOut(bo,bd,t0,f,t1), stop=enterTop(so,sd,s0,g,s1); if(!body&&!stop) return; if(cyl(o,-SUN,${NECK.toFixed(3)},1.9,${SEAT.toFixed(2)},tc,nc)&&tc<min(body?t0:1e4,stop?s0:1e4)) return;
  bool got=false; gt=vec3(1.);
  if(stop&&(!body||s0<t0)){ vec3 q=so+sd*s0, k; gid=g+400; gt*=1.-fresnel(-dot(sd,uTop[g].xyz),ng); k=refract(sd,uTop[g].xyz,1./ng);
    for(int b=0;b<4;b++){ int e; q+=k*leaveTop(q,k,e); vec3 n=uTop[e].xyz; gid=gid*3+e+1; vec3 x=refract(k,-n,ng); if(dot(x,x)>.5){ gt*=1.-fresnel(dot(x,n),ng); P=fromStop(q)+vec3(0.,0.,${SEAT.toFixed(2)}+uStop.x); D=fromStop(x); got=true; break; } k=reflect(k,n); q-=n*2e-4; } }
  else { gq=bo+bd*t0; vec3 n=uOut[f].xyz; gid=f+1; gs=0; gt*=1.-fresnel(-dot(bd,n),ng); gk=refract(bd,n,1./ng); gq-=n*2e-4;
    for(int b=0;b<8;b++){ if(advance(ng)){ gt*=1.-gf; P=spin(gq,uYaw); D=spin(gx,uYaw); got=true; break; } if(grod) gq+=gk*.09; } }
  if(!got||D.z>-.04) return; vec2 q=P.xy+D.xy*(P.z/-D.z); vPath=vPathS=float(gid%4093); vC=gt*tint; gl_Position=vec4((q-vec2(${REACH[0]},${REACH[1]}))/${REACH[2]},0.,1.); }`;
const LIGHT_FRAG = `#version 300 es
precision highp float; in vec2 vSrc; flat in float vPath; in float vPathS; in vec3 vC; out vec4 frag; uniform float uTexel;
void main(){ if(vPath<0.||abs(vPathS-vPath)>1e-3) discard; vec2 a=dFdx(vSrc),b=dFdy(vSrc); float k=abs(a.x*b.y-a.y*b.x)/(uTexel*uTexel)*${(1 / SUN[2]).toFixed(4)}; frag=vec4(vC*min(k,14.),1.); }`;

const QUAD = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const SCENE = `#version 300 es
precision highp float; precision highp int; in vec2 vUv; out vec4 frag; uniform sampler2D tSun,tSky,tCast; uniform vec4 uView; uniform vec3 uEye,uR,uU,uF; uniform vec2 uTan,uJit; uniform float uFocus,uCast; ${COMMON}
vec3 light(sampler2D t,vec2 u){ return pow(texture(t,u).rgb,vec3(2.2))*${MAX.toFixed(2)}; }
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec2 project(vec3 P){ vec3 v=P-uEye; float z=dot(v,uF); return vec2(dot(v,uR),dot(v,uU))/z/uTan*.5+.5; }
/* how much sun reaches this spot past the flask */
float sunAt(vec3 q){ float v=1.,a,b; int f; vec3 n; vec3 bo=spin(q,-uYaw),bd=spin(SUN,-uYaw); if(enterOut(bo,bd,a,f,b)&&b>0.) v*=1.-smoothstep(0.,.012+.030*max(a,0.),b-max(a,0.));
  if(enterTop(toStop(q-vec3(0.,0.,${SEAT.toFixed(2)}+uStop.x)),toStop(SUN),a,f,b)&&b>0.) v*=1.-smoothstep(0.,.012+.030*max(a,0.),b-max(a,0.));
  { float k=(2.02-q.z)/SUN.z; vec2 p=q.xy+SUN.xy*k; float r=length(p); v*=smoothstep(${(NECK - .03).toFixed(3)},${(NECK + .05).toFixed(3)},r); if(uStop.x>.02){ float kk=(${SEAT.toFixed(2)}+uStop.x*.5-q.z)/SUN.z; p=q.xy+SUN.xy*kk; float ax=abs(dot(p,vec2(-SUN.y,SUN.x))/length(SUN.xy)), al=dot(p,SUN.xy)/length(SUN.xy)*SUN.z/length(SUN.xy); v*=1.-.8*smoothstep(.09,.02,ax)*smoothstep(uStop.x*.5+.05,uStop.x*.5-.05,abs(al)); } }
  return v; }
vec3 lit(vec2 u,vec3 q,float lod){
  vec3 a=light(tSky,u), s=light(tSun,u); vec2 k=(q.xy-vec2(${REACH[0]},${REACH[1]}))/${REACH[2]}; vec3 c=max(abs(k.x),abs(k.y))<.99?mix(textureLod(tCast,k*.5+.5,lod).rgb,textureLod(tCast,k*.5+.5,3.4).rgb,.30):vec3(0.);
  vec2 b=spin(q,-uYaw).xy; float near=length(max(abs(b)-vec2(.70,.42),0.)); a*=1.-.62*exp(-near*4.2)*smoothstep(1.2,.0,q.z);      // where no sky can reach
  float glow=exp(-pow(length((q.xy-vec2(.95,-.35))*vec2(.8,1.2)),2.)*1.1); return a+s*(sunAt(q)+c*uCast)+a*vec3(.55,.24,.02)*glow*.35; }
/* the room: silk below and behind, a tall window with the sun on the left, darkness on the right to draw the edges */
vec3 room(vec3 d){ float a=atan(d.x,-d.y), up=d.z; vec3 c=mix(vec3(.40,.35,.32),vec3(.85,.88,.95),smoothstep(.0,.9,up)); c*=mix(1.,.13,smoothstep(.25,1.3,a)*smoothstep(3.0,2.1,a)); c*=mix(1.,.22,smoothstep(.75,.25,abs(a+.10))*smoothstep(.75,.45,up));
  float w=smoothstep(-2.05,-1.97,a)*smoothstep(-.78,-.86,a)*smoothstep(.02,.08,up)*smoothstep(.88,.80,up); w*=mix(.15,1.,smoothstep(.018,.034,abs(a+1.42))*smoothstep(.016,.03,abs(up-.46))); c=mix(c,vec3(3.5,3.55,3.7),w);
  c+=vec3(2.1,1.9,1.7)*smoothstep(.09,.05,abs(a-1.02))*smoothstep(-.05,.1,up)*smoothstep(.85,.7,up); c+=vec3(1.,.90,.74)*(46.*smoothstep(.9972,.9990,dot(d,SUN))+2.4*smoothstep(.93,1.,dot(d,SUN))); return c; }
vec3 seen(vec3 p,vec3 d,float lod){
  if(d.z<-.01){ vec3 q=p+d*(-p.z/d.z); if(q.y<4.2){ vec2 u=project(q); if(u.x>.01&&u.x<.99&&u.y>.01&&u.y<.99) return lit(u,vec3(q.xy,0.),lod); return mix(vec3(.80,.68,.61),room(vec3(d.xy,.05)),.35)*.9; } }
  if(d.y>.12){ vec3 q=p+d*((6.2-p.y)/d.y); vec2 u=project(q); if(u.y<.985&&u.x>.0&&u.x<1.) return light(tSky,u)+light(tSun,u); }
  return room(d); }
vec3 metal(vec3 P,vec3 d,vec3 n){ vec3 r=reflect(d,n); vec3 e=mix(room(normalize(r+vec3(0.,0.,.10))),room(normalize(r-vec3(0.,0.,.16))),.5); if(r.z<-.05) e=mix(e,vec3(.78,.65,.57),.6); return e*mix(vec3(.93,.71,.43),vec3(1.),pow(1.-abs(dot(d,n)),5.)); }
vec3 bevel(vec3 n,vec3 en,float e,float w){ return normalize(n+en*smoothstep(w,w*.1,e)*.55); }
vec3 flask(vec3 o,vec3 d,float t0,int f,out float edge){
  vec3 q=o+d*t0, n=uOut[f].xyz, en=n; edge=1e3; for(int i=0;i<${NO};i++){ if(i==f) continue; float c=dot(uOut[i].xyz,n), h=(uOut[i].w-dot(uOut[i].xyz,q))/sqrt(max(1e-4,1.-c*c)); if(h<edge){ edge=h; en=uOut[i].xyz; } }
  vec3 m=bevel(n,en,edge,.016); float F=fresnel(-dot(d,m),1.5); vec3 col=F*seen(spin(q,uYaw),spin(reflect(d,m),uYaw),2.)*1.25;
  gq=q-n*2e-4; gk=refract(d,m,1./1.5); gt=vec3(1.-F); gs=0; gid=0; int exits=0;
  for(int b=0;b<12;b++){
    if(advance(1.507)){ vec3 s=seen(spin(gq,uYaw),spin(gx,uYaw),1.2); col+=gt*(1.-gf)*min(s,vec3(8.)); gt*=gf; if(++exits>2) break; }
    if(grod){ float k=abs(dot(gk,gx)); vec3 e=room(spin(reflect(gk,gx),uYaw)); col+=gt*e*(.05+.6*pow(1.-k,4.)); gt*=.22+.74*smoothstep(.18,.62,k); gq+=gk*(.080*k+.004); }       // the wand is glass too: clear in the middle, dark at its sides
    if(max(gt.r,gt.g)<.015) break; }
  col+=gt*vec3(.30,.22,.16); return col; }
vec3 stopper(vec3 o,vec3 d,float t0,int f){
  vec3 q=o+d*t0, n=uTop[f].xyz, en=n; float edge=1e3; for(int i=0;i<${NT};i++){ if(i==f) continue; float c=dot(uTop[i].xyz,n), h=(uTop[i].w-dot(uTop[i].xyz,q))/sqrt(max(1e-4,1.-c*c)); if(h<edge){ edge=h; en=uTop[i].xyz; } }
  vec3 base=vec3(0.,0.,${SEAT.toFixed(2)}+uStop.x), m=bevel(n,en,edge,.014); float F=fresnel(-dot(d,m),1.5); vec3 col=F*seen(fromStop(q)+base,fromStop(reflect(d,m)),2.)*1.25; vec3 k=refract(d,m,1./1.5); float thru=1.-F; vec3 tint=vec3(1.);
  for(int b=0;b<7;b++){ int e; float t=leaveTop(q,k,e); q+=k*t; vec3 nn=uTop[e].xyz; tint*=exp(-t*vec3(.045,.018,.030)); if(e==${NT - 1}&&length(q.xy)<.25){ col+=thru*tint*metal(q,fromStop(k),fromStop(-nn))*.8; thru=0.; break; }
    vec3 x=refract(k,-nn,1.507); if(dot(x,x)>.5){ float fr=fresnel(dot(x,nn),1.5); col+=thru*tint*(1.-fr)*min(seen(fromStop(q)+base,fromStop(x),1.2),vec3(8.)); thru*=fr; if(thru<.02) break; } k=reflect(k,nn); q-=nn*2e-4; }
  return col+thru*vec3(.32,.28,.25); }
void main(){
  vec2 u=mix(uView.xy,uView.zw,vUv+uJit); vec2 f=(u*2.-1.)*uTan; vec3 d=normalize(uF+uR*f.x+uU*f.y), o=uEye;
  vec3 G=o+d*(-o.z/d.z); G=G.y>4.?vec3(9.,9.,0.):G; vec3 col=lit(u,vec3(G.xy,0.),0.);
  if(uFocus>.001){ float r=length(G.xy); col=mix(col,vec3(.13,.045,.010),uFocus*smoothstep(.030,.016,abs(r-1.42))); }
  vec2 mid=vec2(dot(o+d*15.,uR),0.); if(abs(mid.x)<1.35){
    float t0,t1,s0,s1,tc,tf,tr; int a,b; vec3 nc,nf,nr; vec3 bo=spin(o,-uYaw), bd=spin(d,-uYaw), so=toStop(o-vec3(0.,0.,${SEAT.toFixed(2)}+uStop.x)), sd=toStop(d); float best=1e4;
    if(enterOut(bo,bd,t0,a,t1)){ best=t0; float e; col=flask(bo,bd,t0,a,e); }
    if(cyl(o,d,${NECK.toFixed(3)},1.92,2.10,tc,nc)&&tc<best){ best=tc; vec3 p=o+d*tc; if(abs(nc.z)<.5){ float z=p.z; float g=smoothstep(.012,.0,abs(z-2.03))-smoothstep(.012,.0,abs(z-2.055)); nc=normalize(nc+vec3(0.,0.,.7*smoothstep(2.08,2.10,z)-.7*smoothstep(1.955,1.925,z)+.5*g+.05*(n2(vec2(atan(p.y,p.x)*2.,z*420.))-.5))); col=metal(p,d,nc)*mix(1.,.45,smoothstep(.02,.0,abs(z-2.043))); } else { float r=length(p.xy); col=metal(p,d,nc)*mix(.05,1.,smoothstep(.17,.19,r)); } }
    if(uStop.x>.001&&cyl(o-vec3(0.,0.,uStop.x),d,.045,1.95-uStop.x,${SEAT.toFixed(2)},tr,nr)&&tr<best){ vec3 p=o+d*tr; if(p.z>2.09){ best=tr; vec3 r=reflect(d,nr); float k=abs(dot(d,nr)); col=seen(p+d*.1,normalize(d+nr*.35*(1.-k)),0.)*(.22+.72*smoothstep(.15,.6,k))+room(r)*(.05+.7*pow(1.-k,4.)); } }
    if(cyl(o-vec3(0.,0.,uStop.x),d,.235,2.085,${(SEAT + .012).toFixed(3)},tf,nf)&&tf<best){ best=tf; col=metal(o+d*tf,d,nf); }
    if(enterTop(so,sd,s0,b,s1)&&s0<best){ col=stopper(so,sd,s0,b); }
  }
  frag=vec4(min(col,vec3(12.)),1.); }`;
const GRADE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D t; uniform vec2 uRes; uniform float uTime;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=textureLod(t,vUv,0.).rgb; vec3 b=vec3(0.); for(int i=0;i<4;i++){ float l=2.5+float(i); b+=max(textureLod(t,vUv,l).rgb-1.15,0.)*vec3(1.,.93,.84); } c+=b*.075;
  vec2 q=(vUv-vec2(.46,.52))*vec2(min(1.4,uRes.x/uRes.y),1.); c*=1.-.42*smoothstep(.35,1.05,length(q)); c*=.80; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c=pow(c,vec3(1./2.2)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.10); c+=(h2(gl_FragCoord.xy+uTime)-.5)*.018; frag=vec4(c,1.); }`;

const CSS = `
.pb{position:relative;overflow:hidden;background:#d9c8bf center/cover no-repeat;-webkit-user-select:none;user-select:none}
.pb canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.pb-turn,.pb-stop{position:absolute;outline:0;-webkit-tap-highlight-color:transparent}
.pb-turn{cursor:grab;touch-action:pan-y}.pb-turn:active{cursor:grabbing}
.pb-stop{padding:0;border:0;background:none;cursor:pointer;touch-action:pan-y;border-radius:14px}.pb-stop:focus-visible{box-shadow:0 0 0 2px #5a2c0c,0 0 0 4px #fff8}
.pb.flat .pb-turn{left:32%;top:36%;width:36%;height:48%}.pb.flat .pb-stop{left:42%;top:16%;width:16%;height:20%}.pb.flat .pb-turn:focus-visible{outline:3px solid #5a2c0c}
.pb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { label='Turn the flask', stopperLabel='Lift the stopper', degrees=-28, open=false, words={open,closed} }
 * events:  perfume-bottle:turn {degrees}, perfume-bottle:stopper {open}
 */
export function mount(element, options = {}) {
  const o = { label: 'Turn the flask', stopperLabel: 'Lift the stopper', degrees: -28, open: false, ...options }, words = { open: 'Stopper lifted', closed: 'Stopper in place', ...o.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; }; element.classList.add('pb'); const css = make('style', ''); css.textContent = CSS;
  const turn = make('div', 'pb-turn'); turn.tabIndex = 0; turn.setAttribute('role', 'slider'); turn.setAttribute('aria-label', o.label); turn.setAttribute('aria-valuemin', 0); turn.setAttribute('aria-valuemax', 359);
  const stop = make('button', 'pb-stop'); stop.type = 'button'; stop.setAttribute('aria-label', o.stopperLabel); const live = make('div', 'pb-sr'); live.setAttribute('role', 'status'); element.append(css, turn, stop, live);
  let yaw = o.degrees * RAD, open = !!o.open, dead = false, stage = null, kick = () => {}, wakeUp = () => {}, said = -1; const deg = () => ((Math.round(yaw / RAD) % 360) + 360) % 360;
  function say() { const d = deg(); if (d === said) return; said = d; turn.setAttribute('aria-valuenow', d); turn.setAttribute('aria-valuetext', `${d} degrees`); element.dispatchEvent(new CustomEvent('perfume-bottle:turn', { detail: { degrees: d }, bubbles: true })); }
  function setOpen(v, quiet) { if (dead || v === open && !quiet) return; open = v; stop.setAttribute('aria-pressed', v); if (!quiet) { live.textContent = v ? words.open : words.closed; element.dispatchEvent(new CustomEvent('perfume-bottle:stopper', { detail: { open }, bubbles: true })); } wakeUp(); }
  setOpen(open, true); say();
  const api = { open: v => setOpen(v === undefined ? !open : !!v), turnTo: d => kick('to', d * RAD), get degrees() { return deg(); }, get isOpen() { return open; }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, turn, stop, live].forEach(n => n.remove()); element.classList.remove('pb', 'flat'); element.style.backgroundImage = ''; delete element.dataset.ready; } };
  on(stop, 'click', () => api.open());
  on(turn, 'keydown', e => { const k = { ArrowLeft: -12, ArrowDown: -12, ArrowRight: 12, ArrowUp: 12, PageUp: 45, PageDown: -45 }[e.key]; if (k) { e.preventDefault(); kick('by', k * RAD); } else if (e.key === 'Home') { e.preventDefault(); kick('to', o.degrees * RAD); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); api.open(); } });
  let hold = null; on(turn, 'pointerdown', e => { if (e.button) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, far: 0 }; try { turn.setPointerCapture(e.pointerId); } catch {} kick('hold'); });
  on(turn, 'pointermove', e => { if (!hold || e.pointerId !== hold.id) return; hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.x, e.clientY - hold.y)); kick('drag', (e.clientX - hold.last) * .0085); hold.last = e.clientX; });
  const drop = e => { if (!hold) return; const tap = hold.far < 5 && e.type === 'pointerup'; hold = null; kick('drop'); if (tap) api.open(); }; on(turn, 'pointerup', drop); on(turn, 'pointercancel', drop); on(turn, 'lostpointercapture', drop);

  function flat() { element.classList.add('flat'); const show = () => { element.style.backgroundImage = `url("${url(open ? 'lifted.webp' : 'rest.webp')}")`; }; show(); wakeUp = show; kick = (how, v = 0) => { if (how === 'by') yaw += v; else if (how === 'to') yaw = v; else if (how === 'drag') yaw += v; say(); }; return { destroy() {} }; }
  try { stage = build(); } catch (e) { console.warn('perfume-bottle: no WebGL, showing photographs', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets'); element.insertBefore(canvas, turn);
    const CAST = 768, NX = 150, NY = 230; let P = {}, tex = [], full = [], cast, quad, sheet, up = false, waiting = 2; const imgs = [];
    const sub = (a, b) => a.map((x, i) => x - b[i]), nrm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], F = nrm(sub(AT, EYE)), R = nrm(cross(F, [0, 0, 1])), Up = cross(R, F);
    function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const c = {}; return { p, u(n, ...v) { const k = c[n] ??= gl.getUniformLocation(p, n); if (k) gl[`uniform${v.length}f`](k, ...v); }, i(n, v) { gl.uniform1i(gl.getUniformLocation(p, n), v); }, a(n, v) { gl.uniform4fv(gl.getUniformLocation(p, n), v); } }; }
    const target = (w, h, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const n = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, n, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } }; };
    const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
    function upload(i) { tex[i] = gl.createTexture(); bind(0, tex[i]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgs[i]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    function setup() {
      P = { light: program(LIGHT_VERT, LIGHT_FRAG), scene: program(QUAD, SCENE), grade: program(QUAD, GRADE) };
      for (const k of ['light', 'scene']) { gl.useProgram(P[k].p); P[k].a('uOut', OUT.flat()); P[k].a('uIn', IN.flat()); P[k].a('uTop', TOP.flat()); } gl.useProgram(P.light.p); P.light.u('uTexel', REACH[2] * 2 / CAST);
      gl.useProgram(P.scene.p); P.scene.u('uEye', ...EYE); P.scene.u('uF', ...F); P.scene.u('uR', ...R); P.scene.u('uU', ...Up); P.scene.u('uTan', Math.tan(FOV / 2) * ASPECT, Math.tan(FOV / 2)); P.scene.i('tSun', 0); P.scene.i('tSky', 1); P.scene.i('tCast', 2);
      const vao = (data, ix) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); } return v; };
      quad = vao([-1, -1, 3, -1, -1, 3]); const v = [], ix = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { v.push(i / (NX - 1) * 2 - 1, j / (NY - 1) * 2 - 1); if (i < NX - 1 && j < NY - 1) { const a = j * NX + i; ix.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX); } } sheet = vao(v, ix); sheet.n = ix.length; cast = target(CAST, CAST, true); full = []; imgs.forEach((_, i) => upload(i));
    }
    setup(); ['sun.webp', 'sky.webp'].forEach((f, i) => { const im = new Image(); im.onload = () => { if (dead) return; imgs[i] = im; if (!--waiting) { upload(0); upload(1); ready(); } }; im.onerror = () => { if (!dead && stage) { stage.destroy(); stage = flat(); } }; im.src = url(f); });

    const pace = pacer(); let vw = 1, vh = 1, W = 1, H = 1, view = [0, 0, 1, 1];
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); W = canvas.width = Math.max(1, vw * dpr | 0); H = canvas.height = Math.max(1, vh * dpr | 0); full.forEach(f => f.free()); full = [target(W, H, true), target(W, H, true)]; still = 0;
      const a = vw / vh / ASPECT, h = a < 1 ? 1 : Math.max(.82, 1 / a), w = h * a, cx = w > 1 ? .5 : clamp(.505, w / 2, 1 - w / 2), cy = clamp(.522, h / 2, 1 - h / 2); view = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      const X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh, box = (n, u0, v0, u1, v1) => Object.assign(n.style, { left: `${X(u0)}px`, top: `${Y(v1)}px`, width: `${X(u1) - X(u0)}px`, height: `${Y(v0) - Y(v1)}px` }); box(turn, .355, .14, .645, .665); box(stop, .42, .665, .58, .90);
    }

    /* ---- weight ---- */
    let t = 0, vel = 0, dragged = 0, goal = null, held = false, lx = 0, ly = 0, lvx = 0, lvy = 0, lift = open ? .52 : 0, lv = 0, sx = 0, sy = 0, svx = 0, svy = 0, sw = 0, swv = 0, stir = 0, ring = 0, ringT = 9, focus = 0, still = 0, quiet = 0, moving = 1, last_ = yaw;
    kick = (how, v) => { quiet = 0; if (how === 'hold') { held = true; goal = null; vel = 0; dragged = 0; } else if (how === 'drag') { dragged += v; } else if (how === 'drop') held = false; else goal = { at: how === 'to' ? yaw + (((v - yaw) % TAU) + TAU + Math.PI) % TAU - Math.PI : (goal ? goal.at : yaw) + v }; wake(); };
    wakeUp = () => { quiet = 0; stage && wake(); };
    function step(dt) {
      t += dt; quiet += dt; const slow = calm.matches, before = vel;
      if (held) { const v = dragged / dt; vel += (clamp(v, -14, 14) - vel) * Math.min(1, dt * 26); yaw += vel * dt; dragged -= vel * dt; dragged *= .5; }
      else if (goal) { if (slow) { yaw += (goal.at - yaw) * Math.min(1, dt * 8); vel = 0; } else { vel += (70 * (goal.at - yaw) - 13.5 * vel) * dt; yaw += vel * dt; } if (Math.abs(goal.at - yaw) < .0006 && Math.abs(vel) < .002) { yaw = goal.at; vel = 0; goal = null; } }
      else { vel *= Math.exp(-dt * 2.3); if (slow) vel = 0; const idle = slow || quiet > 14 ? 0 : .010 * Math.sin(t * .8) * smooth(1, 3, quiet) * smooth(14, 11, quiet); yaw += (vel + idle) * dt; }
      const acc = clamp((vel - before) / dt, -90, 90); // the liquid is thrown the other way, then swings, at about two beats a second
      for (let i = 0; i < 3; i++) { const d = dt / 3; lvx += (-150 * lx - 2.7 * lvx - acc * .62 + vel * Math.abs(vel) * .10) * d; lx += lvx * d; lvy += (-215 * ly - 3.0 * lvy + acc * .16) * d; ly += lvy * d;
        const want = open ? .52 : 0; if (open) lv += (120 * (want - lift) - 11.5 * lv) * d; else lv += (-26 - 2 * lv) * d * (lift > 0 ? 1 : 0); lift += lv * d; if (lift < 0) { lift = 0; if (lv < -.6 && !slow) { ring = Math.min(1, -lv * .16); ringT = 0; lvx += lv * .12; svx += .5; } lv = lv < -.8 ? -lv * .22 : 0; }
        const hang = Math.min(1, lift * 3); svx += (-90 * sx - 5 * svx - acc * .16 * hang) * d; sx += svx * d; svy += (-90 * (sy - .035 * hang) - 5 * svy) * d; sy += svy * d; swv += (-40 * (sw - .22 * smooth(0, .52, lift)) - 7 * swv) * d; sw += swv * d; }
      if (slow) { lift = open ? .52 : 0; lv = sx = svx = lx = lvx = ly = lvy = 0; sw = open ? .22 : 0; }
      if (lift > .46 && lv > 0 && lift - lv * dt <= .46 && !slow) { ring = .7; ringT = 0; }                          // the wand leaves the liquid
      ringT += dt; ring *= Math.exp(-dt * 1.7); stir += (Math.min(1, Math.abs(lvx) * .45 + Math.abs(lvy) * .3) - stir) * Math.min(1, dt * 4); lx = clamp(lx, -.42, .42); ly = clamp(ly, -.3, .3);
      const f = turn.matches(':focus-visible') ? 1 : 0, fo = focus; focus += (f - focus) * Math.min(1, dt * 12); if (Math.abs(f - focus) < .004) focus = f;
      moving = Math.abs(yaw - last_) / dt * 1.5 + Math.abs(lvx) * 4 + Math.abs(lvy) * 4 + Math.abs(lv) * 6 + (Math.abs(svx) + Math.abs(svy)) * 5 * Math.min(1, lift * 9) + ring * 3 + stir + Math.abs(focus - fo) * 60; last_ = yaw; say();
    }
    const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
    function render() {
      still = moving > .04 ? 0 : still + 1; if (still > 40) return false; const n = nrm([lx * Math.cos(yaw) - ly * Math.sin(yaw) * -1, -lx * Math.sin(yaw) + ly * Math.cos(yaw), 1]);
      const common = p => { p.u('uYaw', yaw); p.u('uLiquid', ...n, n[2] * LEVEL); p.u('uStop', lift, sx, sy, sw); p.u('uWave', t, ring, stir * .5); };
      if (still < 2) { gl.bindFramebuffer(gl.FRAMEBUFFER, cast.f); gl.viewport(0, 0, CAST, CAST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P.light.p); common(P.light); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(sheet); gl.drawElementsInstanced(gl.TRIANGLES, sheet.n, gl.UNSIGNED_SHORT, 0, 3); gl.disable(gl.BLEND); bind(2, cast.t); gl.generateMipmap(gl.TEXTURE_2D); }
      // this frame, moved by less than a pixel, laid over the ones before it
      const k = still === 0 ? (moving > 1.2 ? .8 : .42) : Math.max(1 / (still + 2), .035); gl.bindVertexArray(quad); gl.bindFramebuffer(gl.FRAMEBUFFER, full[0].f); gl.viewport(0, 0, W, H); gl.useProgram(P.scene.p); common(P.scene); bind(0, tex[0]); bind(1, tex[1]); bind(2, cast.t); const j = 1 + (frameN++ % 32); P.scene.u('uView', ...view); P.scene.u('uJit', (halton(j, 2) - .5) / W, (halton(j, 3) - .5) / H); P.scene.u('uFocus', focus); P.scene.u('uCast', 1);
      if (first) first = false; else { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
      bind(0, full[0].t); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P.grade.p); P.grade.i('t', 0); P.grade.u('uRes', W, H); P.grade.u('uTime', frameN % 64); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
    }
    let raf = 0, last = 0, seen_ = true, manual = false, frameN = 0, first = true;
    function frame(now) { raf = requestAnimationFrame(frame); const busy = held || moving > .04; if (!busy && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, busy)) { resize(); first = true; } step(Math.min(raw, 1 / 20)); if (!render() && quiet > 15) { cancelAnimationFrame(raf); raf = 0; last = 0; } }
    function wake() { const go = up && seen_ && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); first = true; step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { if (!up) return; resize(); first = true; quiet = 0; render(); wake(); }), io = new IntersectionObserver(x => { seen_ = x[x.length - 1].isIntersecting; quiet = 0; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(turn, 'focus', () => wakeUp()); on(turn, 'blur', () => wakeUp());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.backgroundImage = `url("${url('still.webp')}")`; wake(); }); on(canvas, 'webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. `polish` averages extra frames. */
    api.advance = (s, polish = 0) => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); if (polish) { const m = moving; moving = 0; still = 0; first = true; for (let i = 0; i < polish; i++) render(); moving = m; } else render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

// Rune dial: a code input made of four turning rings of carved signs round a sealed centre.
// The signs are the ten figures of an old monks' numeral: a stave with strokes, here mirrored left and right.
//
//   mount(el, { verify: code => boolean | Promise<boolean>, digits: 4, label, name, light: '#4fc3f2', sound: false })
//   events: rune-dial:input {code}  rune-dial:detent {ring, digit}  rune-dial:open {code}  rune-dial:error  rune-dial:close
//
// The trick: every ring lies in one plane, so all carving is ONE top-down height map. It is written once by a
// shader at start (exact distances to each stroke), turned into slopes, and each ring reads it in its own
// turning frame. Light is marched through the same heights, so shadows inside the cuts swing as a ring turns.
import * as THREE from '../_shared/three.module.min.js'

const TAU = Math.PI * 2, STEP = TAU / 10, SPAN = 2.5, { clamp, smoothstep } = THREE.MathUtils
// outer to inner: [inner radius, outer radius, material, height of face]
const RINGS = [[.806, .985, 'stone', 0], [.636, .796, 'brass', -.018], [.468, .626, 'stone', -.070], [.306, .458, 'brass', -.088]]
const IRIS = .292, BLADES = 8

/* ------------------------------------------------------------------ carving, once */
const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);}
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+1.7; a*=.5;} return s; }
float g2(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); vec4 a=6.2831*vec4(h1(i),h1(i+vec2(1,0)),h1(i+vec2(0,1)),h1(i+vec2(1,1))); return .5+.72*mix(mix(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1,0)),u.x),mix(dot(vec2(cos(a.z),sin(a.z)),f-vec2(0,1)),dot(vec2(cos(a.w),sin(a.w)),f-vec2(1,1)),u.x),u.y); }
float fg(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*g2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+1.7; a*=.5;} return s; }
// round pores of mixed sizes, 0..1 deep
float pores(vec2 p,float keep){ vec2 i=floor(p),f=fract(p); float d=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),q=i+g; float k=h1(q+7.7); if(k>keep) continue; vec2 o=vec2(h1(q),h1(q+3.3)); float R=.10+.32*h1(q+5.1)*h1(q+9.); vec2 e=(g+o-f)*vec2(1.,.7+.6*h1(q+1.9)); d=max(d,smoothstep(R,R*.35,length(e))*min(1.,R*3.)); } return d; }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-6),0.,1.)); }\n`
const CARVE = `precision highp float; varying vec2 vUv; ${NOISE}
#define PI 3.14159265
const float SPAN=${SPAN.toFixed(3)};
// one sign: q.y runs up the stave -1..1, strokes mirrored in x
float sign_(int d, vec2 q){ q.x=abs(q.x); float s=seg(q,vec2(0,-1),vec2(0,1)); float w=.66, a=1., b=.14;
  if(d==1||d==5||d==7||d==9) s=min(s,seg(q,vec2(0,a),vec2(w,a)));
  if(d==2||d==8||d==9) s=min(s,seg(q,vec2(0,b),vec2(w,b)));
  if(d==3) s=min(s,seg(q,vec2(0,a),vec2(w,b)));
  if(d==4||d==5) s=min(s,seg(q,vec2(0,b),vec2(w,a)));
  if(d==6||d==7||d==8||d==9) s=min(s,seg(q,vec2(w,a),vec2(w,b)));
  if(d==0) s=min(s,abs(length(q-vec2(0,.45))-.30));
  s=min(s,seg(q,vec2(0,-1),vec2(.24,-1)));
  return s; }
// returns height, and the lit channel's distance in c
float H(vec2 p, out float c, out float kind){ float r=length(p), a=atan(p.x,p.y); c=1.; kind=0.; float h=0.;
  float wob=(fg(p*22.)-.5);
  for(int i=0;i<4;i++){ vec3 R= i==0?vec3(.806,.985,1.): i==1?vec3(.636,.796,0.): i==2?vec3(.468,.626,1.):vec3(.306,.458,0.);
    if(r<R.x-.006||r>R.y+.006) continue; bool stone=R.z>.5; kind=stone?1.:2.;
    float W=R.y-R.x, m=mix(R.x,R.y,.555); float k=floor(a/(PI*.2)+.5), da=a-k*PI*.2; int d=int(mod(-k+20.,10.));
    float hs=W*.31; vec2 q=vec2(da*r,r-m); float s=sign_(d,q/hs)*hs;
    float groove=abs(r-(R.x+W*.115)); float notch=seg(q,vec2(0,-hs),vec2(0,R.x+W*.115-m));
    float db=a-(floor(a/(PI*.2))+.5)*PI*.2; float dot_=length(vec2(db*r,r-m))-W*.028; float tick=max(abs(db*r)-.0018,abs(r-m)-W*.27);
    c=min(min(s,notch),groove);
    if(stone){ float ww=W*.082+wob*.007; h-=max(0.,ww-min(s,notch))*1.25; h-=max(0.,.0105+wob*.005-groove)*1.3; h-=max(0.,.007-abs(dot_))*.9*step(0.,.007-dot_);
      // edges knocked and rounded by use, tool marks, open pores
      float e=min(r-R.x,R.y-r); float chip=smoothstep(.50,.72,fg(p*9.+3.))*.017+.006; h-=pow(max(0.,1.-e/chip),2.)*.011;
      h+=(fg(p*9.)-.5)*.012+(fg(p*60.)-.5)*.0050; h-=pores(p*52.,.34*smoothstep(.40,.62,fg(p*5.+9.)))*.006;
    } else { float ww=W*.066; h-=smoothstep(ww+.0025,ww-.0045,min(s,notch))*.011; h-=smoothstep(.0075,.0035,groove)*.0075; h-=smoothstep(.0025,-.002,tick)*.003;
      
      h+=(fg(p*14.)-.5)*.0030; h-=pores(p*30.,.10)*.0012; }
    return h; }
  if(r<=.31){ kind=1.; float s8=PI*.25; float b=mod(a+s8*.5,s8)-s8*.5; float r8=abs(r-.235); // an eight-rayed star, one ray to a blade seam
    float ray=max(abs(b)*r-mix(.020,.002,clamp(r/.21,0.,1.)),r-.21); float a2=mod(a,s8)-s8*.5; float ray2=seg(vec2(a2*r,r),vec2(0,.085),vec2(0,.165)); float eye=abs(r-.062);
    float s=min(r8,ray2); c=min(s,min(max(ray,.0)+.004,1.)); c=min(c,eye); h-=max(0.,.0095+wob*.004-s)*1.25; h-=max(0.,.009-eye)*1.2; h-=smoothstep(.004,-.006,ray)*.009;
    h-=pow(max(0.,1.-(.292-r)/.012),2.)*.006; h+=(fg(p*9.)-.5)*.012+(fg(p*60.)-.5)*.0050; h-=pores(p*52.,.10)*.005; }
  return h; }
void main(){ vec2 p=(vUv-.5)*SPAN; float c,k; float h=H(p,c,k); gl_FragColor=vec4(h,c,fg(p*6.+20.),fg(p*48.+vec2(length(p)*30.,0.))); }`
// second pass: slopes, crevice shade and the light channel's core and halo, all read back from the height
const SLOPE = `precision highp float; varying vec2 vUv; layout(location=1) out vec4 o2; uniform sampler2D src; float g(ivec2 q){ return texelFetch(src,clamp(q,ivec2(0),textureSize(src,0)-1),0).r; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(src,q,0); float px=float(textureSize(src,0).x)/${SPAN.toFixed(3)}; vec2 s=vec2(g(q+ivec2(1,0))-g(q-ivec2(1,0)),g(q+ivec2(0,1))-g(q-ivec2(0,1)))*px*.5;
  float av=0.; for(int i=0;i<16;i++){ float a=float(i)*2.4, R=(.005+.024*float(i)/16.)*px; av+=g(q+ivec2(vec2(cos(a),sin(a))*R)); } float ao=clamp(1.-(av/16.-t.r)*62.,.10,1.);
  gl_FragColor=vec4(clamp(s,-2.4,2.4),ao,t.r); o2=vec4(smoothstep(.0095,.0040,t.g),exp(-max(t.g-.004,0.)/.022),t.b,t.a); }`
const WSLOPE = `precision highp float; varying vec2 vUv; uniform sampler2D src; float g(ivec2 q){ return texelFetch(src,clamp(q,ivec2(0),textureSize(src,0)-1),0).r; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(src,q,0); float px=float(textureSize(src,0).x)/8.; vec2 s=vec2(g(q+ivec2(1,0))-g(q-ivec2(1,0)),g(q+ivec2(0,1))-g(q-ivec2(0,1)))*px*.5; gl_FragColor=vec4(clamp(s,-2.,2.),t.r,t.g); }`
// the wall: wedge stones round the dial, then coursed blocks
const WALL = `precision highp float; varying vec2 vUv; ${NOISE}
#define PI 3.14159265
float H(vec2 p,out float id){ float r=length(p), a=atan(p.x,p.y); vec2 w=p+(vec2(fg(p*3.),fg(p*3.+9.))-.5)*.03; float j; float R=1.50; r=length(w); a=atan(w.x,w.y);
  if(r<R){ float n=10., k=floor(a/TAU_*n+.5), da=(fract(a/TAU_*n+.5)-.5)*TAU_/n; j=min((TAU_/n*.5-abs(da))*r,R-r); id=mod(k+n,n)+3.; }
  else { float row=floor(w.y/1.02+.72); float y=(fract(w.y/1.02+.72)-.5)*1.02; float x=w.x/2.1+row*.5+.13; j=min(.51-abs(y),(.5-abs(fract(x)-.5))*2.1); j=min(j,r-R); id=floor(x)*7.+row*3.; }
  float edge=.008+.026*smoothstep(.45,.70,fg(p*5.)); float h=-pow(max(0.,1.-j/edge),1.6)*.020; float tilt=(h1(vec2(id,3.1))-.5)*.02; h+=tilt*(w.x-w.y);
  h+=(fg(p*2.6)-.5)*.050+(fg(p*17.+4.)-.5)*.013+(fg(p*vec2(90.,60.))-.5)*.0045; h-=pores(p*vec2(17.,26.),.30*smoothstep(.45,.62,fg(p*2.4+2.)))*.012; return h; }
void main(){ vec2 p=(vUv-.5)*vec2(8.,5.); float i; float h=H(p,i); gl_FragColor=vec4(h,h1(vec2(i,1.7)),0.,1.); }`.replaceAll('TAU_', '6.2831853')

function carve(renderer, frag, slope, w, h, count, own) {
  const g = new THREE.PlaneGeometry(2, 2), s = new THREE.Scene(), q = new THREE.Mesh(g), cam = new THREE.Camera(); q.frustumCulled = false; s.add(q)
  const run = (f, rt, src) => { const m = q.material = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: f, uniforms: { src: { value: src } }, depthTest: false }); renderer.setRenderTarget(rt); renderer.render(s, cam); m.dispose() }
  const raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rt = own(new THREE.WebGLRenderTarget(w, h, { count, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }))
  const cut = () => { run(frag, raw); run(slope, rt, raw.texture); renderer.setRenderTarget(null); raw.dispose() }
  cut(); own({ dispose: () => g.dispose() }); return { maps: rt.textures, cut }
}

// what the sun leaves on the wall: a soft window of light, broken by leaves that stir
const SUN = `float g3(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),fract(sin(dot(i+vec2(1,0),vec2(12.9,78.2)))*43758.5),f.x),mix(fract(sin(dot(i+vec2(0,1),vec2(12.9,78.2)))*43758.5),fract(sin(dot(i+vec2(1,1),vec2(12.9,78.2)))*43758.5),f.x),f.y); }
float sunlight(vec3 w,float t){ vec2 p=w.xy-uSun.xy/uSun.z*w.z; float d=dot(p,vec2(.62,-.78)), e=dot(p,vec2(.78,.62)); float win=smoothstep(1.18,.30,d)*smoothstep(1.55,1.05,abs(e+.12)); vec2 q=p+vec2(.03*sin(t*.55),.02*sin(t*.8+1.)); float leaf=g3(q*2.3+4.)*.62+g3(q*5.6+vec2(.1*sin(t*.9),0.))*.38; float shade=smoothstep(.36,.60,leaf+.16*smoothstep(1.0,-.2,length(p-vec2(-.25,.25)))); return mix(.03,1.,win*mix(.12,1.,shade)); }\n`

/* ----------------------------------------------------------------------- materials */
// shared uniforms: light direction in the dial's frame, the light front, its colour
function surface(kind, tex, U, own) {
  const brass = kind === 'brass', u = { uTh: { value: 0 }, uFocus: { value: 0 }, uPick: { value: 1 } }
  const m = own(new THREE.MeshPhysicalMaterial({ metalness: brass ? 1 : 0, roughness: brass ? .3 : .8, color: 0xffffff, anisotropy: brass ? .72 : 0, envMapIntensity: brass ? 1 : .55 })); m.userData.u = u
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u, { tA: { value: tex[0] }, tB: { value: tex[1] } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn,vW; varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position; vLn=normal; vNM=normalMatrix; vW=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL,vLn; varying mat3 vNM; uniform sampler2D tA,tB; uniform float uTh,uFocus,uPick,uFlow,uTime,uOpen,uAlarm; uniform vec3 uSun,uLight; varying vec3 vW; vec4 A,B; float faceUp; vec2 tuv; ${SUN}`)
      .replace('#include <color_fragment>', `tuv=vL.xy/${SPAN.toFixed(3)}+.5; A=texture2D(tA,tuv); B=texture2D(tB,tuv); faceUp=smoothstep(.55,.95,normalize(vLn).z); float r0=length(vL.xy);
        float cut=1.-A.b;
        ${brass ? `vec3 clean=vec3(.83,.56,.25), old=vec3(.30,.165,.07); float wear=smoothstep(.34,.70,B.b*.60+B.a*.44); vec3 col=mix(clean,old,wear*.62); cut=max(cut,smoothstep(-.0035,-.0085,A.a)); col=mix(col,vec3(.030,.022,.017),cut*.97*faceUp); col=mix(col,vec3(.07,.15,.12),smoothstep(.12,.5,cut)*smoothstep(.50,.62,B.a)*.6*faceUp);`
        : `vec3 col=mix(vec3(.036,.042,.052),vec3(.125,.128,.134),smoothstep(.30,.70,B.b*.6+B.a*.45)); col=mix(col,vec3(.33,.31,.28),smoothstep(.58,.74,B.a)*.5); col*=mix(.42,1.,A.b); col=mix(col,vec3(.010,.011,.013),smoothstep(-.006,-.013,A.a)*.82*faceUp); float ed=smoothstep(.95,.70,normalize(vLn).z)*smoothstep(.15,.6,normalize(vLn).z); col=mix(col,vec3(.24,.235,.23),ed*.65*smoothstep(.3,.6,B.a));`}
        diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', brass ? 'float roughnessFactor=clamp(.25+.30*wear+.10*(B.a-.5)+cut*.35,.2,.9);' : 'float roughnessFactor=clamp(.50+.6*(B.a-.45)+cut*.3,.34,1.);')
      .replace('#include <metalnessmap_fragment>', brass ? 'float metalnessFactor=1.-.75*smoothstep(.15,.6,cut)*faceUp;' : 'float metalnessFactor=0.;')
      .replace('#include <normal_fragment_maps>', `vec3 lathe=vec3(0.); ${brass ? 'lathe=vec3(normalize(vL.xy+1e-5),0.)*((n1_(r0*900.)-.5)*.035+(n1_(r0*170.)-.5)*.03);' : ''} vec3 ln=normalize(normalize(vLn)+(vec3(-A.rg,0.)+lathe)*faceUp); normal=normalize(vNM*ln);`)
      .replace('varying vec3 vL,vLn;', 'float n1_(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(fract(sin(i*12.9898)*43758.5),fract(sin((i+1.)*12.9898)*43758.5),f); }\nvarying vec3 vL,vLn;')
      // a lathe leaves circular scratches, so highlights stretch across them: the bow-tie shine of turned metal
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${brass ? 'vec3 tang=normalize(vNM*vec3(-vL.y,vL.x,1e-4)); material.anisotropyT=normalize(tang-normal*dot(tang,normal)); material.anisotropyB=normalize(cross(normal,material.anisotropyT)); if(dot(material.anisotropyT,material.anisotropyT)<.5) material.anisotropyT=vec3(1.,0.,0.);' : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float ca=cos(uTh),sa=sin(uTh); vec3 ld=vec3(ca*uSun.x+sa*uSun.y,-sa*uSun.x+ca*uSun.y,uSun.z); float sh=1.; if(faceUp>.1){ vec2 st=ld.xy/ld.z; for(int i=1;i<9;i++){ float t=.0028*float(i); float hh=textureLod(tA,tuv+st*t/${SPAN.toFixed(3)},0.).a; sh=min(sh,1.-smoothstep(.0,.0045,hh-A.a-t)); } }
        sh*=sunlight(vW,uTime); reflectedLight.directDiffuse*=sh; reflectedLight.directSpecular*=sh; float ao=mix(1.,A.b,faceUp); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=mix(ao,1.,.15);`)
      .replace('#include <emissivemap_fragment>', `{ // light in the channels: it runs out from the centre, up the lined-up column first, then round each ring
        float wa=atan(ca0(vL.xy).x,ca0(vL.xy).y); wa=abs(wa); float s=r0+wa*.42; float lit=smoothstep(0.,.10,uFlow-s); float front=exp(-pow((uFlow-s-.05)/.055,2.))*step(.0,uFlow);
        float col1=1.-smoothstep(.10,.135,wa*r0/max(r0,.3)*1.); float pick=uPick*(1.-smoothstep(.20,.27,wa))*(.55+.10*sin(uTime*1.3+r0*9.));
        float fo=uFocus*(.30+.12*sin(uTime*3.));
        float band=lit*(.92+.08*sin(uTime*2.+r0*14.-wa*3.))+front*2.4; float e=max(band*(1.+col1*.5),max(pick,fo)*.42);
        vec3 lc=mix(uLight,vec3(1.,.085,.012),uAlarm); totalEmissiveRadiance+=faceUp*(lc*B.r*e*1.35+mix(vec3(1.),lc,mix(.45,.92,uAlarm))*pow(B.r,3.)*e*.75+lc*B.g*e*.13*(1.-B.r)); }`)
      .replace('uniform sampler2D tA,tB;', 'uniform sampler2D tA,tB; uniform float uTh; vec2 ca0(vec2 p){ float c=cos(uTh),s=sin(uTh); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }').replace('uniform float uTh,uFocus', 'uniform float uFocus')
  }
  m.customProgramCacheKey = () => 'dial-' + kind; return m
}

const turned = (pts, seg = 180) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).rotateX(Math.PI / 2)
const ringGeo = (a, b, z, bev) => { const lo = z === 0 ? -.2 : z - .046, q = [[a, lo]], n = 5; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; q.push([a + bev * (1 - Math.cos(t)), z - bev + bev * Math.sin(t)]) } for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; q.push([b - bev * (1 - Math.sin(t)), z - bev + bev * Math.cos(t)]) } q.push([b, lo]); return turned(q.reverse()) }

function studio(renderer) { // late sun through a high window: one tall warm panel up left, a cold sky strip right, a dim floor
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(20, 32, 16); s.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; float bx(vec3 n,vec3 c,vec3 u,vec2 s,float f){ c=normalize(c); vec3 r=normalize(cross(u,c)); u=cross(c,r); float z=dot(n,c); if(z<=0.) return 0.; vec2 p=vec2(dot(n,r),dot(n,u))/z; vec2 q=smoothstep(s+f,s-f,abs(p)); return q.x*q.y; }
    void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.10,.085,.07),vec3(.22,.25,.30),n.y*.5+.5); c+=vec3(1.,.84,.62)*8.*bx(n,vec3(-1.1,.95,.9),vec3(0,1,0),vec2(.42,.62),.10); c+=vec3(.62,.80,1.)*3.2*bx(n,vec3(1.5,.5,.6),vec3(0,1,0),vec2(.14,1.1),.05); c+=vec3(1.,.90,.76)*1.5*bx(n,vec3(.15,.55,1.),vec3(0,1,0),vec2(.9,.22),.2); gl_FragColor=vec4(c,1.); }` })))
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .01).texture; g.dispose(); geo.dispose(); return t
}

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
  const o = { digits: 4, code: null, verify: null, label: 'Enter the code', name: '', light: '#4fc3f2', openLabel: 'Open', fallback: new URL('./still.webp', import.meta.url).href, sound: false, autoTry: true, ...options }
  const N = clamp(o.digits, 2, 4) | 0, reduce = matchMedia('(prefers-reduced-motion: reduce)'); let dead = false
  const root = document.createElement('div'); root.className = 'rune-dial'
  root.innerHTML = `<style>
  @font-face{font-family:"Rune Dial Figures";src:url("${new URL('./figures.woff2', import.meta.url)}") format("woff2");font-display:block}
  .rune-dial{position:absolute;inset:0;overflow:hidden;background:#8b7b67;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  .rune-dial canvas,.rune-dial>img{position:absolute;inset:0;width:100%;height:100%;display:block}.rune-dial>img{object-fit:cover}.rune-dial canvas{touch-action:pan-y;cursor:default}
  .rune-dial .field{position:absolute;left:50%;transform:translateX(-50%);display:block;height:max(44px,calc(var(--u,0px)*.24));width:calc(var(--u,0px)*.23*${N});min-width:${N * 44}px}
  .rune-dial .figs{position:absolute;inset:0;display:flex;pointer-events:none;font:500 max(24px,calc(var(--u,0px)*.17))/1 "Rune Dial Figures",Georgia,serif;font-feature-settings:"lnum";color:#120a04}
  .rune-dial .figs i{flex:1;display:grid;place-items:center;font-style:normal;text-shadow:0 1px 0 #ffeccb70,0 0 1px #120a04;border-radius:4px;transition:color .5s,text-shadow .5s,opacity .3s}
  .rune-dial.open .figs i{color:#f2fdff;opacity:1;text-shadow:0 0 6px ${o.light},0 0 18px ${o.light}}
  .rune-dial input{position:absolute;inset:0;width:100%;height:100%;opacity:.001;border:0;padding:0;margin:0;font-size:16px;cursor:text;caret-color:transparent}
  .rune-dial input:focus~.figs i.at{outline:2px solid #2a2018;outline-offset:-3px;opacity:1;box-shadow:0 0 0 1px #ffeccb80}
  .rune-dial button{position:absolute;left:0;top:0;border:0;padding:0;margin:0;background:none;border-radius:50%;cursor:pointer;outline:0;touch-action:manipulation}
  .rune-dial button:focus-visible{outline:3px solid #fff4dc;outline-offset:2px;box-shadow:0 0 0 7px #2a2018b0}
  .rune-dial .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .rune-dial.flat::after{content:'';position:absolute;inset:auto 0 0;height:max(22%,124px);background:#4a3b2a;z-index:1}.rune-dial.flat .field,.rune-dial.flat button{z-index:2}
  .rune-dial.flat button{left:50%;top:auto;bottom:2vh;transform:translateX(-50%);min-width:88px;height:44px;border-radius:6px;background:#2a2018;color:#fff4dc}.rune-dial.flat .figs i{color:#fff4dc;background:#2a2018d8;margin:0 2px;text-shadow:none}
  </style><label class="field"><span class="sr"></span><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" spellcheck="false" aria-describedby=""><span class="figs" aria-hidden="true">${'<i>0</i>'.repeat(N)}</span></label><button type="button"></button><p class="sr" role="status"></p>`
  element.append(root)
  const field = root.querySelector('.field'), input = root.querySelector('input'), figs = [...root.querySelectorAll('.figs i')], btn = root.querySelector('button'), live = root.querySelector('[role=status]')
  field.firstChild.textContent = `${o.label}, ${N} figures. Type or paste, or use the up and down arrows to turn a ring.`; if (o.name) input.name = o.name; btn.setAttribute('aria-label', o.openLabel)
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x }), tell = (n, detail = {}) => element.dispatchEvent(new CustomEvent('rune-dial:' + n, { bubbles: true, detail }))

  /* ------------------------------------------------------------------------- state */
  // ring angle th = digit * STEP brings that digit under the pointer
  const rings = Array.from({ length: N }, (_, i) => ({ th: 0, v: 0, goal: 0, d: 0, drag: null, set: false, m: 1 - i * .16, focus: 0 }))
  const st = { mode: 'closed', at: 0, flow: -1, open: 0, vo: 0, og: 0, alarm: 0, shake: 0, t: 0, typed: '', due: 0, kick: 0, busy: false }
  const code = () => rings.map(r => r.d).join('')
  const near = (g, th) => g + TAU * Math.round((th - g) / TAU)
  function show() { const c = code(); figs.forEach((f, i) => { f.textContent = c[i]; f.classList.toggle('at', i === Math.min(st.at, N - 1)) }) }
  function turnTo(i, d, dir = 0) { const r = rings[i]; r.d = (d % 10 + 10) % 10; let g = near(r.d * STEP, r.th); if (dir && Math.sign(g - r.goal) !== dir && Math.abs(g - r.goal) > .01) g += dir * TAU; r.goal = g; r.set = true; if (reduce.matches) { r.th = g; r.v = 0 } show(); wake() }
  function changed() { tell('input', { code: code() }) }
  const check = async () => { const c = code(); if (o.verify) return o.verify(c); return o.code != null && c === String(o.code) }
  async function attempt() {
    if (st.mode !== 'closed' || st.busy) return; st.busy = true; st.due = 0; root.setAttribute('aria-busy', 'true'); let ok = false; try { ok = await check() } catch { ok = false } if (dead) return; st.busy = false; root.removeAttribute('aria-busy')
    if (ok) { st.mode = 'opening'; st.flow = 0; st.typed = ''; root.classList.add('open'); live.textContent = 'Open'; btn.setAttribute('aria-label', 'Close'); input.readOnly = true; input.value = code(); if (reduce.matches) { st.flow = 3; st.open = st.og = 1; st.mode = 'open' } tell('open', { code: code() }) }
    else { st.mode = 'wrong'; st.alarm = 1; st.shake = 1; st.t0 = st.t; st.typed = ''; input.value = ''; live.textContent = 'Wrong code. The rings have reset.'; input.setAttribute('aria-invalid', 'true'); tell('error', { code: code() }); if (o.sound) knock(60, .5); if (reduce.matches) { reset(); setTimeout(() => { st.alarm = 0; wake() }, 900) } }
    wake()
  }
  function reset(quiet) { rings.forEach((r, i) => { r.d = 0; r.set = false; r.goal = near(0, r.th); if (!reduce.matches && !quiet && Math.abs(r.goal - r.th) > .02) r.goal += (i % 2 ? 1 : -1) * (Math.sign(r.goal - r.th) === (i % 2 ? 1 : -1) ? 0 : TAU); if (reduce.matches) r.th = r.goal }); st.at = 0; st.typed = ''; input.value = ''; if (st.mode === 'wrong') st.mode = 'closed'; show(); wake() }
  function close() { if (st.mode !== 'open' && st.mode !== 'opening') return; st.mode = 'closing'; st.og = 0; root.classList.remove('open'); input.readOnly = false; btn.setAttribute('aria-label', o.openLabel); live.textContent = 'Closed'; if (reduce.matches) { st.open = 0; st.flow = -1; st.mode = 'closed'; reset(true) } tell('close'); wake() }

  /* the real input. Its text is what has been typed; the rings always show the whole code */
  function typedChange() { const was = st.typed, raw = input.value.replace(/\D/g, ''); let v = raw.slice(0, N), over = raw.length === N + 1 && was.length === N; if (over) { const c = raw[Math.max(0, (input.selectionStart ?? N + 1) - 1)] ?? raw[N]; v = was.slice(0, st.at) + c + was.slice(st.at + 1) } input.value = v; input.removeAttribute('aria-invalid'); if (st.mode !== 'closed') return; st.typed = v; for (let i = 0; i < v.length; i++) if (v[i] !== was[i]) turnTo(i, +v[i], i % 2 ? -1 : 1); st.at = Math.min(over ? st.at + 1 : v.length, N - 1); show(); changed(); if (v.length === N && o.autoTry) st.due = st.t + .55; wake() }
  on(input, 'input', typedChange)
  on(input, 'focus', () => { show(); wake() }); on(input, 'blur', () => wake())
  on(input, 'keydown', e => {
    if (st.mode !== 'closed') return; const k = e.key
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); turnTo(st.at, rings[st.at].d + (k === 'ArrowUp' ? 1 : -1)); input.value = st.typed = code(); live.textContent = `Ring ${st.at + 1}: ${rings[st.at].d}`; changed() }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); st.at = clamp(st.at + (k === 'ArrowRight' ? 1 : -1), 0, N - 1); live.textContent = `Ring ${st.at + 1}: ${rings[st.at].d}`; show(); wake() }
    else if (k === 'Enter') { e.preventDefault(); attempt() }
    else if (k === 'Escape') { reset() }
    else if (/^\d$/.test(k) && input.value.length >= N) { e.preventDefault(); turnTo(st.at, +k); st.at = Math.min(st.at + 1, N - 1); input.value = st.typed = code(); show(); changed() }
  })
  on(btn, 'click', () => { if (st.mode === 'open' || st.mode === 'opening') close(); else attempt() })
  on(field, 'pointerdown', e => { const r = field.getBoundingClientRect(); st.at = clamp(Math.floor((e.clientX - r.left) / r.width * N), 0, N - 1); show() })

  const api = { get code() { return code() }, get state() { return st.mode }, setCode(c) { [...String(c)].slice(0, N).forEach((x, i) => turnTo(i, +x || 0)); input.value = st.typed = code(); changed() }, submit: attempt, close, reset: () => reset(), input }
  show()
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true')
  let wake = () => {}, renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }) } catch { /* no WebGL */ }
  if (!renderer) { root.classList.add('flat'); field.style.bottom = 'calc(2vh + 52px)'; root.style.setProperty('--u', '210px'); btn.textContent = o.openLabel; const img = new Image(); img.src = o.fallback; img.alt = ''; root.prepend(img); wake = () => { if (st.due) { st.due = 0; setTimeout(attempt, 400) } if (st.mode === 'wrong') setTimeout(() => reset(true), 400); if (st.mode === 'opening') st.mode = 'open'; if (st.mode === 'closing') { st.mode = 'closed'; reset(true) } }; return Object.assign(api, { destroy() { dead = true; ac.abort(); root.remove() } }) }
  root.prepend(canvas)

  /* ------------------------------------------------------------------------- scene */
  const trash = [], own = x => (trash.push(x), x)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene(); scene.environment = own(studio(renderer)); scene.environmentIntensity = .42
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 30), sunDir = new THREE.Vector3(-1.45, 1.35, 1.15).normalize()
  const cutDial = carve(renderer, CARVE, SLOPE, 2048, 2048, 2, own), cutWall = carve(renderer, WALL, WSLOPE, 3072, 1920, 1, own), tex = cutDial.maps, wtex = cutWall.maps
  const U = { uFlow: { value: -1 }, uTime: { value: 0 }, uOpen: { value: 0 }, uAlarm: { value: 0 }, uSun: { value: sunDir }, uLight: { value: new THREE.Color(o.light) } }
  const add = (g, m, parent = scene, cast = true) => { const x = new THREE.Mesh(own(g), m); x.castShadow = cast; x.receiveShadow = true; parent.add(x); return x }

  const discs = RINGS.map(([a, b, k, z], i) => { const m = surface(k, tex, U, own), x = add(ringGeo(a, b, z, k === 'stone' ? .012 : .007), m); x.userData.u = m.userData.u; if (i >= N) m.userData.u.uPick.value = 0; return x })
  // blades of the centre: each slides away along its own edge, so neighbours never cross
  const bladeM = surface('stone', tex, U, own); bladeM.userData.u.uPick.value = 0
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const a0 = i / BLADES * TAU, a1 = a0 + TAU / BLADES, s = new THREE.Shape(), g = .0016, mid = (a0 + a1) / 2, ox = Math.cos(mid) * g * 2.6, oy = Math.sin(mid) * g * 2.6; s.moveTo(ox, oy); for (let j = 0; j <= 12; j++) { const a = a0 + (a1 - a0) * j / 12; s.lineTo(Math.cos(a) * (IRIS - .005) + ox * .6, Math.sin(a) * (IRIS - .005) + oy * .6) }
    const x = add(new THREE.ExtrudeGeometry(s, { depth: .034, bevelEnabled: true, bevelSize: -.0001 + .0014, bevelThickness: .003, bevelSegments: 2 }).translate(0, 0, -.178), bladeM); x.userData.dir = new THREE.Vector2(Math.cos(a0), Math.sin(a0)); return x })

  // fixed brass: the rim with its pointer
  const rimM = surface('brass', tex, U, own); rimM.userData.u.uPick.value = 0; const plain = own(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.72, .46, .19), metalness: 1, roughness: .3 }))
  plain.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; ' + NOISE).replace('#include <color_fragment>', 'float w0=fb(vL.xy*7.+vL.z*9.), w1=fb(vL.xy*45.+vL.z*50.); float wr=smoothstep(.36,.64,w0*.6+w1*.42); diffuseColor.rgb=mix(vec3(.80,.53,.23),vec3(.27,.145,.06),wr*.75);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.22+.32*wr+.1*(w1-.5);') }
  add(turned([[1.125, -.03], [1.125, .040], [1.118, .062], [1.100, .074], [1.080, .070], [1.070, .056], [1.060, .056], [1.052, .072], [1.030, .082], [1.008, .072], [.997, .050], [.995, -.2]], 220), plain)
  for (let i = 0; i < 40; i++) if (i % 4 === 0 && i) { const a = i / 40 * TAU; add(new THREE.SphereGeometry(.013, 20, 10).scale(1, 1, .7).translate(Math.sin(a) * 1.065, Math.cos(a) * 1.065, .060), plain, scene, false) }
  { const s = new THREE.Shape(); s.moveTo(-.075, 1.118); s.lineTo(.075, 1.118); s.quadraticCurveTo(.050, 1.03, .009, .948); s.lineTo(0, .938); s.lineTo(-.009, .948); s.quadraticCurveTo(-.050, 1.03, -.075, 1.118); add(new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelSize: .007, bevelThickness: .009, bevelSegments: 4, curveSegments: 20 }).translate(0, 0, .076), plain) }
  const gemM = own(new THREE.MeshPhysicalMaterial({ color: 0x0b1a22, roughness: .06, clearcoat: 1, emissive: new THREE.Color(o.light), emissiveIntensity: .1 })); add(new THREE.SphereGeometry(.026, 32, 20).scale(1, 1, .7).translate(0, 1.076, .106), gemM); add(new THREE.TorusGeometry(.028, .0055, 12, 40).translate(0, 1.076, .109), plain)

  // the well behind the seal: stepped shaft, a pool of light, and light standing in the air
  const well = new THREE.Group(); scene.add(well)
  const wellM = own(new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .75, side: THREE.DoubleSide })); wellM.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position; vLn=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn; uniform vec3 uLight; uniform float uOpen,uTime;').replace('#include <emissivemap_fragment>', 'float dpt=clamp((-vL.z-.18)/.46,0.,1.); float ledge=smoothstep(.5,.9,abs(normalize(vLn).z)); float ri=length(vL.xy); float lip=ledge*(1.-smoothstep(.0,.016,abs(fract((ri-.186)/.038)*.038))); float cw=.75+.25*sin(atan(vL.y,vL.x)*24.); totalEmissiveRadiance+=uLight*((.018+.42*dpt*dpt)*mix(cw*.7,1.7,ledge)+lip*.9)*uOpen;') }
  add(turned([[.300, -.19], [.300, -.26], [.262, -.26], [.262, -.36], [.224, -.36], [.224, -.46], [.186, -.46], [.186, -.64]], 96), wellM, well, false)
  const poolM = own(new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 p; void main(){ p=position.xy/.19; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; uniform vec3 uLight; uniform float uTime,uOpen; ${NOISE} void main(){ float r=length(p), a=atan(p.y,p.x); float t=uTime*.25; float f=fb(vec2(cos(a+r*2.4-t*2.),sin(a+r*2.4-t*2.))*2.2*r+3.); float g=fb(p*3.+vec2(t,-t*.7)); float arm=.5+.5*sin(a*3.+log(r+.08)*5.-t*3.+f*4.); vec3 c=uLight*(.10+.55*arm*g*smoothstep(1.,.3,r)+1.3*exp(-r*r*7.)); gl_FragColor=vec4(c*uOpen,1.); }` })); { const x = new THREE.Mesh(own(new THREE.CircleGeometry(.19, 64)), poolM); x.position.z = -.62; well.add(x) }
  const shaftM = own(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; uniform vec3 uLight; uniform float uTime,uOpen; ${NOISE} void main(){ float r=length(p), a=atan(p.y,p.x); float ray=.55+.9*fb(vec2(cos(a),sin(a))*3.+uTime*.12); float k=exp(-r/.26)*.20*ray*smoothstep(.12,.34,r); k*=smoothstep(1.05,.4,r); gl_FragColor=vec4(uLight*k*uOpen,1.); }` })); const shaft = new THREE.Mesh(own(new THREE.CircleGeometry(1.1, 48)), shaftM); shaft.position.z = .12; shaft.renderOrder = 5; scene.add(shaft)
  // what was locked away: a cut stone that floats up out of the well and turns
  const stone = new THREE.Group(); { const pr = [[0, .105], [.052, .062], [.074, .010], [.060, -.030], [0, -.125]], v = [], K = 7; const P = (j, k) => { const a = (k + (j % 2) * .5) / K * TAU; return [Math.cos(a) * pr[j][0], pr[j][1], Math.sin(a) * pr[j][0]] }; for (let j = 0; j < 4; j++) for (let k = 0; k < K; k++) { const s = j % 2; v.push(...P(j, k), ...P(j + 1, s ? k + 1 : k), ...P(j, k + 1), ...P(j, k + 1), ...P(j + 1, s ? k + 1 : k), ...P(j + 1, s ? k + 2 : k + 1)) } const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals()
    const mk = side => own(new THREE.ShaderMaterial({ uniforms: { ...U, env: { value: null }, back: { value: side === THREE.BackSide ? 1 : 0 } }, side, transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v,l; void main(){ l=position; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec3 n,v,l; uniform vec3 uLight; uniform float uTime,uOpen,back; void main(){ vec3 N=normalize(n)*(back>.5?-1.:1.), V=normalize(v); float f=pow(1.-max(dot(N,V),0.),3.); vec3 R=reflect(-V,N), T=refract(-V,N,.62); float box=smoothstep(.80,.90,dot(R,normalize(vec3(-.55,.62,.56))))*5.+smoothstep(.90,.96,dot(R,normalize(vec3(.75,.2,.62))))*2.5; float fire=pow(.5+.5*sin(dot(T,vec3(7.,11.,5.))*2.1+l.y*30.),5.); float under=smoothstep(.10,-.12,l.y); float facet=.35+.65*fract(sin(dot(floor(N*9.+.5),vec3(12.9,78.2,37.7)))*4375.5); vec3 deep=uLight*uLight; vec3 c=back>.5? deep*(.10+facet*facet*1.3)+uLight*(fire*2.2+under*.5) : uLight*(facet*facet*.22+.22*under+fire*.8)+mix(vec3(1.),uLight,.25)*(box*(.10+.9*f)+f*.8); gl_FragColor=vec4(c,back>.5?1.:.34+f*.45+min(box*.2,.3)); }` }))
    for (const side of [THREE.BackSide, THREE.FrontSide]) { const x = new THREE.Mesh(g, mk(side)); x.renderOrder = side === THREE.BackSide ? 6 : 7; stone.add(x) } stone.rotation.x = .25; scene.add(stone) }
  const spill = new THREE.PointLight(new THREE.Color(o.light), 0, 3, 2); spill.position.set(0, 0, .20); scene.add(spill)
  add(new THREE.RingGeometry(.29, 1.0, 96).translate(0, 0, -.235), own(new THREE.MeshBasicMaterial({ color: 0x020202 })), scene, false)

  // wall
  const wallM = own(new THREE.MeshStandardMaterial({ roughness: .92, envMapIntensity: .9 })); wallM.onBeforeCompile = s => { s.uniforms.tA = { value: wtex[0] }; Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xy;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform sampler2D tA; uniform vec3 uSun; uniform float uTime,uFlow; vec4 A; vec2 wu; ' + NOISE + SUN).replace('#include <color_fragment>', `wu=vP/vec2(8.,5.)+.5; A=texture2D(tA,wu,smoothstep(1.2,2.6,length(vP))*2.2); vec3 c=mix(vec3(.42,.315,.215),vec3(.60,.485,.35),smoothstep(-.035,.03,A.b)); c*=.86+.28*A.a; c=mix(c,c*vec3(.80,.72,.62),smoothstep(.45,.75,n2(vP*2.1)*.6+n2(vP*7.)*.4)*.55); c*=mix(.62,1.,smoothstep(-.045,-.012,A.b)); float rr=length(vP); c*=1.-.45*exp(-max(rr-1.1,0.)/.045); vec2 pq=abs(vP-vec2(0.,-1.335))/vec2(.66,.21); float palm=1.-smoothstep(.55,1.05,length(pow(pq,vec2(1.5)))); /* rubbed pale by hands, where the figures stand */ c*=mix(1.,mix(1.50,.62,clamp(uFlow,0.,1.)),palm); diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vec3(-A.rg*mix(.9,.45,palm),0.));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat sh=1.; vec2 sd=uSun.xy/uSun.z; for(int i=1;i<7;i++){ float t=.0075*float(i); sh=min(sh,1.-smoothstep(0.,.012,textureLod(tA,wu+sd*t/vec2(8.,5.),1.).b-A.b-t)); } reflectedLight.directDiffuse*=sh;
        reflectedLight.directDiffuse*=sunlight(vec3(vP,0.),uTime);`) }
  { const s = new THREE.Shape(); s.moveTo(-4, -2.5); s.lineTo(4, -2.5); s.lineTo(4, 2.5); s.lineTo(-4, 2.5); s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, 1.11, 0, TAU, true); s.holes.push(h); add(new THREE.ShapeGeometry(s, 128).translate(0, 0, -.004), wallM, scene, false) }

  const sun = new THREE.DirectionalLight(0xffd6a0, 6.6); sun.position.copy(sunDir).multiplyScalar(5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: 3, far: 7 }); sun.shadow.radius = 3; sun.shadow.bias = -.0006; sun.shadow.normalBias = .004; scene.add(sun)

  // stone dust shaken from a ring as it grinds
  const DN = 70, dp = new Float32Array(DN * 3), dl = new Float32Array(DN), dv = Array.from({ length: DN }, () => [0, 0, 0]), dg = own(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('life', new THREE.BufferAttribute(dl, 1)); let dn = 0
  const dustM = own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: 1 } }, vertexShader: 'attribute float life; varying float l; uniform float s; void main(){ l=life; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=s*(2.2-1.4*life); }', fragmentShader: 'varying float l; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.92,.80,.62),smoothstep(1.,.0,r)*.20*smoothstep(0.,.5,l)); }' })); const dust = new THREE.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust)
  function puff(i, n, force) { if (reduce.matches) return; const [a, b, , z] = RINGS[i]; while (n-- > 0) { const k = dn++ % DN, t = Math.random() * TAU, r = Math.random() < .5 ? a : b; dp[k * 3] = Math.sin(t) * r; dp[k * 3 + 1] = Math.cos(t) * r; dp[k * 3 + 2] = z + .01; dl[k] = .7 + Math.random() * .3; dv[k][0] = (Math.random() - .5) * .16 * force; dv[k][1] = -.03 - Math.random() * .06; dv[k][2] = .05 + Math.random() * .22 * force } }

  /* ------------------------------------------------------------------------ finish */
  const RT = x => own(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...x })), hdr = RT({ depthBuffer: true, samples: 4 }), g1 = RT(), g2 = RT(), qs = new THREE.Scene(), qc = new THREE.Camera(), quad = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2))); quad.frustumCulled = false; qs.add(quad)
  const pass = f => own(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, g: { value: null }, d: { value: new THREE.Vector2() }, s: { value: 0 }, e: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D t,g; uniform vec2 d; uniform float s,e;\n' + f }))
  const bright = pass('void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(t,vUv+d*(vec2(i%2,i/2)*2.-1.)).rgb,vec3(6.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.2,2.6,l),1.); }')
  const blur = pass('void main(){ vec3 c=texture2D(t,vUv).rgb; float w=1.; for(int i=1;i<8;i++){ float k=exp(-float(i*i)/18.); c+=(texture2D(t,vUv+d*float(i)).rgb+texture2D(t,vUv-d*float(i)).rgb)*k; w+=2.*k; } gl_FragColor=vec4(c/w,1.); }')
  const final = pass('float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} void main(){ vec3 k=texture2D(t,vUv).rgb+texture2D(g,vUv).rgb*.30; vec2 q=vUv-.5; k*=e*(1.-dot(q,q)*1.35); gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy+s)-.5)*.022; }')
  const draw = (m, t, rt) => { m.uniforms.t.value = t; quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc) }

  /* ----------------------------------------------------------------------- physics */
  let audio = null, clicks = 0
  function knock(f, v) { try { audio ||= new AudioContext(); const t = audio.currentTime, n = audio.createBufferSource(), b = audio.createBuffer(1, 2400, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 2400; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 260); n.buffer = b; const q = audio.createBiquadFilter(), g = audio.createGain(); q.type = 'bandpass'; q.frequency.value = f * 9; q.Q.value = 2.5; g.gain.value = v * .4; n.connect(q).connect(g).connect(audio.destination); n.start(t) } catch { /* not allowed yet */ } }
  function detent(i, force) { clicks++; st.kick = Math.min(1, st.kick + force * .35); if (force > .25) puff(i, 1 + force * 3 | 0, force); tell('detent', { ring: i, digit: rings[i].d }); if (o.sound) knock(180 + i * 60, Math.min(1, force)) }
  function step(dt) {
    st.t += dt; let moving = false
    rings.forEach((r, i) => {
      const was = Math.round(r.th / STEP); let acc
      if (r.drag != null) acc = (r.drag - r.th) * 520 - r.v * 34 - Math.sin(r.th / STEP * TAU) * 26              // the pointer pulls; each detent holds and lets go
      else { const e = r.goal - r.th; acc = clamp(e * 95, -46, 46) - r.v * (Math.abs(e) < STEP * .5 ? 8.2 : 6) }    // a heavy wheel: travels at its own top speed, drops in with one small overshoot
      r.v += acc * dt / r.m; r.th += r.v * dt; const now = Math.round(r.th / STEP); if (now !== was) detent(i, clamp(Math.abs(r.v) / 5, .15, 1.2)); if (Math.abs(r.v) > .01 || r.drag != null || Math.abs(r.goal - r.th) > .001) moving = true
      const f = document.activeElement === input && st.at === i && st.mode === 'closed' ? 1 : 0; r.focus += (f - r.focus) * Math.min(1, dt * 9)
    })
    if (st.due && st.t > st.due && !rings.some(r => r.drag != null || Math.abs(r.goal - r.th) > .02 || Math.abs(r.v) > .2)) { st.due = 0; attempt() }
    if (st.mode === 'opening' || st.mode === 'open') { st.flow = Math.min(3, st.flow + dt * (st.flow < 1 ? 1.15 : 1.5)); if (st.flow > 1.55) { st.og = 1 } }
    if (st.mode === 'closing') { st.flow = Math.min(st.flow, 2.4) - dt * 2.6; if (st.flow < -.2 && st.open < .01) { st.mode = 'closed'; reset() } }
    const ko = st.og > .5 ? 26 : 60; st.vo += ((st.og - st.open) * ko - st.vo * (st.og > .5 ? 6.4 : 12)) * dt; st.open += st.vo * dt; if (st.open < 0) { st.open = 0; st.vo *= -.25 }
    if (st.mode === 'opening' && st.open > .97) st.mode = 'open'
    if (st.mode === 'wrong') { const t = st.t - st.t0; st.shake = Math.max(0, 1 - t / .62); if (t > .55) { reset() } }
    if (st.mode !== 'wrong') { st.alarm = Math.max(0, st.alarm - dt * 1.1); st.shake = Math.max(0, st.shake - dt * 4) }
    st.kick *= Math.exp(-dt * 16)
    let any = false; for (let k = 0; k < DN; k++) if (dl[k] > 0) { any = true; dl[k] = Math.max(0, dl[k] - dt * .9); const q = dv[k]; q[1] -= .22 * dt; for (let a = 0; a < 3; a++) dp[k * 3 + a] += q[a] * dt } st.dust = any
    return moving
  }
  const pace = pacer(25); let W = 1, H = 1, raf = 0, last = 0, seen = true, sleepT = 0; const size = new THREE.Vector2(), v3 = new THREE.Vector3(), cam0 = new THREE.Vector3(), look = new THREE.Vector3()
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 }
  function render() {
    U.uTime.value = reduce.matches ? 0 : st.t; U.uFlow.value = st.alarm > 0 ? st.alarm * 1.1 : st.flow; U.uOpen.value = smoothstep(st.open, 0, 1) + (st.flow > 1 ? .15 : 0); U.uAlarm.value = st.alarm > 0 ? 1 : 0
    const jolt = reduce.matches ? 0 : st.shake
    discs.forEach((x, i) => { const r = rings[i]; if (!r) return; const grind = Math.min(1, Math.abs(r.v) * .4) * .0011 * Math.sin(st.t * 210 + i); const th = r.th + jolt * .055 * Math.sin(st.t * 58 + i * 1.7); x.rotation.z = th; x.position.set(grind, grind * .6, jolt * .004 * Math.sin(st.t * 90 + i)); x.userData.u.uTh.value = th; x.userData.u.uFocus.value = r.focus })
    const op = st.open; blades.forEach((b, i) => { const d = b.userData.dir, k = op * .315; b.position.set(d.x * k, d.y * k, -.012 * smoothstep(op, 0, .15) + jolt * .003 * Math.sin(st.t * 80 + i)); }); shaft.visible = stone.visible = op > .02; { const k = smoothstep(op, .25, 1), t = reduce.matches ? 0 : st.t; stone.position.set(0, .006 * Math.sin(t * 1.1), -.55 + .48 * k); stone.rotation.y = t * .5 + k * 2.4; stone.scale.setScalar((.55 + .45 * k) * 1.75) } spill.intensity = 1.1 * op + Math.max(0, Math.min(1, st.flow)) * .12
    gemM.emissiveIntensity = .12 + (st.alarm > 0 ? st.alarm * 2 : 0) + smoothstep(st.flow, .9, 1.2) * 3; gemM.emissive.set(st.alarm > 0 ? '#ff3a10' : o.light)
    // evening falls a little while it is open, so the light can be the brightest thing in the room
    const dim = smoothstep(Math.max(st.flow, 0), 0, 1.6); sun.intensity = 6.6 * (1 - .50 * dim); scene.environmentIntensity = .42 * (1 - .40 * dim)
    ptr.sx += (ptr.x - ptr.sx) * .06; ptr.sy += (ptr.y - ptr.sy) * .06; const j = jolt * .012 * Math.sin(st.t * 66) + st.kick * .0022 * Math.sin(st.t * 120); camera.position.set(cam0.x + ptr.sx * .16 + j, cam0.y - ptr.sy * .11, cam0.z); camera.lookAt(look.x + j * .7, look.y, 0); camera.updateMatrixWorld()
    dg.attributes.position.needsUpdate = dg.attributes.life.needsUpdate = true; dust.visible = !!st.dust
    renderer.shadowMap.needsUpdate = st.first !== true || op > 0 && op < 1 || jolt > 0; st.first = true
    renderer.setRenderTarget(hdr); renderer.render(scene, camera)
    bright.uniforms.d.value.set(1 / hdr.width, 1 / hdr.height); draw(bright, hdr.texture, g1); for (const q of [1, 2.6]) { blur.uniforms.d.value.set(q / g1.width, 0); draw(blur, g1.texture, g2); blur.uniforms.d.value.set(0, q / g1.height); draw(blur, g2.texture, g1) }
    final.uniforms.g.value = g1.texture; final.uniforms.s.value = Math.floor(st.t * 24) % 97; draw(final, hdr.texture, null)
  }
  const lively = () => rings.some(r => r.drag != null || Math.abs(r.v) > .003 || Math.abs(r.goal - r.th) > .0006) || st.alarm > 0 || st.due || st.dust || /ing$|wrong/.test(st.mode) || Math.abs(st.vo) > .002 || Math.abs(ptr.x - ptr.sx) + Math.abs(ptr.y - ptr.sy) > .004
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden) return; const real = (now - (last || now)) / 1000, dt = Math.min(.05, real), busy = lively(); 
    if (!busy && !pace.due(now)) { raf = requestAnimationFrame(frame); return } // at rest only the light breathes: 24 pictures a second is plenty
    last = now; raf = -1 /* a wake() from in here must not start a second loop */; if (pace.tick(real, !!busy)) resize(); const n = Math.max(1, Math.ceil(dt * 480)); for (let i = 0; i < n; i++) step(dt / n); render()
    if (!reduce.matches || lively() || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0
  }
  wake = () => { if (!raf && !dead && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false); renderer.getDrawingBufferSize(size); hdr.setSize(size.x, size.y); g1.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4)); g2.setSize(g1.width, g1.height)
    const T = Math.tan(12 * Math.PI / 180), asp = W / H, d = Math.max(3.02 / (2 * T), 2.42 / (2 * T * asp)); camera.aspect = asp; camera.updateProjectionMatrix(); look.set(0, -.155, 0); cam0.set(.20 * d, -.155 - .20 * d, d * .960); camera.position.copy(cam0); camera.lookAt(look); camera.updateMatrixWorld()
    const u = H / (2 * T * d); root.style.setProperty('--u', u + 'px'); v3.set(0, -1.335, 0).project(camera); field.style.left = (v3.x + 1) / 2 * W + 'px'; field.style.top = (1 - v3.y) / 2 * H - field.offsetHeight / 2 + 'px'
    v3.set(0, 0, 0).project(camera); const b = IRIS * 2 * u; Object.assign(btn.style, { width: b + 'px', height: b + 'px', transform: `translate(${(v3.x + 1) / 2 * W - b / 2}px,${(1 - v3.y) / 2 * H - b / 2}px)` }); dustM.uniforms.s.value = size.y * .010; wake()
  }

  /* ------------------------------------------------------------------------ pointer */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), nd = new THREE.Vector2()
  const at = e => { const b = root.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(nd, camera); ray.ray.intersectPlane(plane, hit); const r = Math.hypot(hit.x, hit.y); return { r, a: Math.atan2(hit.y, hit.x), i: rings.findIndex((_, i) => r > RINGS[i][0] - .006 && r < RINGS[i][1] + .006) } }
  let grab = null
  on(canvas, 'touchstart', e => { if (e.cancelable && st.mode === 'closed' && at(e.touches[0]).i >= 0) e.preventDefault() }, { passive: false }) // a finger on a ring turns it; anywhere else the page scrolls
  on(canvas, 'pointerdown', e => { if (e.button || st.mode !== 'closed') return; const p = at(e); if (p.i < 0) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); const r = rings[p.i]; grab = { id: e.pointerId, i: p.i, a: p.a, x: e.clientX, y: e.clientY, moved: 0 }; r.drag = r.th; st.at = p.i; st.due = 0; canvas.style.cursor = 'grabbing'; input.removeAttribute('aria-invalid'); show(); wake() })
  on(window, 'pointermove', e => {
    if (e.pointerType === 'mouse' && !reduce.matches) { ptr.x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); ptr.y = clamp(e.clientY / innerHeight * 2 - 1, -1, 1) }
    if (grab && e.pointerId === grab.id) { const p = at(e); let d = p.a - grab.a; d -= TAU * Math.round(d / TAU); grab.a = p.a; grab.moved += Math.abs(d); rings[grab.i].drag += d; const n = Math.round(rings[grab.i].drag / STEP); rings[grab.i].d = (n % 10 + 10) % 10; show(); wake() }
    else if (e.target === canvas) canvas.style.cursor = st.mode === 'closed' && at(e).i >= 0 ? 'grab' : 'default'
  })
  const drop = e => { if (!grab || e.pointerId !== grab.id) return; const r = rings[grab.i], i = grab.i; r.drag = null; canvas.style.cursor = 'grab'
    let n = Math.round((r.th + clamp(r.v, -14, 14) * .05) / STEP); if (grab.moved < .02) { const p = at(e); let d = Math.PI / 2 - p.a; d -= TAU * Math.round(d / TAU); n = Math.round(r.th / STEP) + Math.round(d / STEP) } // a tap brings the tapped sign to the pointer
    r.goal = n * STEP; r.d = (n % 10 + 10) % 10; r.set = true; grab = null; if (reduce.matches) { r.th = r.goal; r.v = 0 } input.value = st.typed = rings.every(q => q.set) ? code() : ''; live.textContent = `Ring ${i + 1}: ${r.d}`; show(); changed(); if (o.autoTry && rings.every(q => q.set)) st.due = st.t + .9; wake() }
  on(window, 'pointerup', drop); on(window, 'pointercancel', drop)
  on(document, 'visibilitychange', () => wake()); on(reduce, 'change', () => wake()); on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 1; canvas.style.visibility = 'hidden'; root.classList.add('flat'); btn.style.cssText = ''; root.style.background = `center/cover url("${o.fallback}")` }); on(canvas, 'webglcontextrestored', () => { canvas.style.visibility = root.style.background = ''; root.classList.remove('flat'); resize(); const old = scene.environment; scene.environment = own(studio(renderer)); old.dispose(); cutDial.cut(); cutWall.cut(); st.first = false; raf = 0; wake() })
  const ro = new ResizeObserver(() => resize()); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root); resize()

  return Object.assign(api, {
    get clicks() { return clicks },
    /** advance the physics by s seconds without drawing, then draw once and hold; for stills and tests */
    hold(s = 0) { cancelAnimationFrame(raf); raf = 1; for (let i = 0; i < s * 480; i++) step(1 / 480); render(); return st.mode + ' ' + code() },
    resume() { raf = 0; wake() },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); trash.forEach(x => x.dispose?.()); renderer.dispose(); audio?.close(); root.remove() }
  })
}

/**
 * Night sea: open water under a low moon.
 *
 * The trick: the surface is not drawn waves but a wave spectrum, the way oceanographers
 * describe wind on water, turned into a surface on the graphics card by a Fourier
 * transform in three sizes (swell, chop, ripple). Each map also keeps the average of its
 * squared slope, so where waves get too small for a pixel they become roughness instead
 * of noise. That is what gives a long, calm glitter path that breaks into sparks nearby.
 */

const N = 256, SIZES = [241, 43, 8.7];          // metres covered by each map; no common factor, so no visible repeat
const G = SIZES.map(v => v.toFixed(2));

const VERT = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }
const float PI = 3.14159265;
`;

// ---- the wind: one random phase and height for every wave length and direction
const WIND = `${HEAD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uWind, uSwell; uniform vec2 uDir;
vec2 gauss(vec2 p){ float u = max(h21(p),1e-5), v = h21(p+91.7); return sqrt(-2.*log(u))*vec2(cos(2.*PI*v),sin(2.*PI*v)); }
vec2 wave(vec2 n, float L, vec2 band, float seed){ vec2 k = 2.*PI*n/L; float q = length(k); if(q<band.x||q>=band.y) return vec2(0.);
  float g = 9.81, kp = .74*g/(uWind*uWind); float s = .0081*.5/(q*q*q*q)*exp(-1.25*(kp/q)*(kp/q));                                 // how much energy
  float w = dot(k/q,uDir), spread = pow(max(w,0.),mix(5.,1.8,smoothstep(1.,14.,q/kp)))*.75+.05; s *= spread; s *= exp(-q*q*.00002);
  float ks = 2.*PI/62.; float sw = uSwell*.9*exp(-pow((q-ks)/(ks*.22),2.))*pow(max(dot(k/q,normalize(vec2(.28,1.))),0.),26.);          // an old swell from another storm
  s += sw; float dk = 2.*PI/L; return gauss(n+seed+300.)*sqrt(s*.5)*dk; }
vec4 pair(float L, vec2 band, float seed){ vec2 c = floor(gl_FragCoord.xy), n = c-${N}.*step(${N / 2}.,c); if(n.x==-${N / 2}.||n.y==-${N / 2}.) return vec4(0.); vec2 a = wave(n,L,band,seed), b = wave(-n,L,band,seed); return vec4(a,b.x,-b.y); }
void main(){ float a = 2.*PI/${G[1]}*5., b = 2.*PI/${G[2]}*5.; o0 = pair(${G[0]},vec2(0.0001,a),0.); o1 = pair(${G[1]},vec2(a,b),1000.); o2 = pair(${G[2]},vec2(b,1e3),2000.); }`;

// ---- those waves at this moment. xy = height + i * push in x, zw = push in z
const MOMENT = `${HEAD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D u0, u1, u2; uniform float uTime, uChop;
vec2 mul(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
vec4 at(sampler2D t, float L){ ivec2 c = ivec2(gl_FragCoord.xy); vec2 n = vec2(c)-${N}.*step(${N / 2}.,vec2(c)); vec2 k = 2.*PI*n/L; float q = max(length(k),1e-5); float w = sqrt(9.81*q+.000074*q*q*q)*uTime; vec2 e = vec2(cos(w),sin(w)); vec4 h = texelFetch(t,c,0);
  vec2 H = mul(h.xy,vec2(e.x,-e.y))+mul(h.zw,e); vec2 iH = vec2(-H.y,H.x); vec2 X = uChop*iH*k.x/q, Z = uChop*iH*k.y/q; return vec4(H.x-X.y,H.y+X.x,Z); }
void main(){ o0 = at(u0,${G[0]}); o1 = at(u1,${G[1]}); o2 = at(u2,${G[2]}); }`;

const FFT = `${HEAD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D u0, u1, u2; uniform float uSub, uAcross;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int i = uAcross>.5 ? c.x : c.y, s = int(uSub), e = (i/s)*(s/2)+i%(s/2); ivec2 a = uAcross>.5 ? ivec2(e,c.y) : ivec2(c.x,e), b = a+(uAcross>.5 ? ivec2(${N / 2},0) : ivec2(0,${N / 2}));
  float t = 2.*PI*float(i)/uSub; vec2 w = vec2(cos(t),sin(t)); vec4 p;
  p = texelFetch(u0,b,0); o0 = texelFetch(u0,a,0)+vec4(p.x*w.x-p.y*w.y,p.x*w.y+p.y*w.x,p.z*w.x-p.w*w.y,p.z*w.y+p.w*w.x);
  p = texelFetch(u1,b,0); o1 = texelFetch(u1,a,0)+vec4(p.x*w.x-p.y*w.y,p.x*w.y+p.y*w.x,p.z*w.x-p.w*w.y,p.z*w.y+p.w*w.x);
  p = texelFetch(u2,b,0); o2 = texelFetch(u2,a,0)+vec4(p.x*w.x-p.y*w.y,p.x*w.y+p.y*w.x,p.z*w.x-p.w*w.y,p.z*w.y+p.w*w.x); }`;
const COPY = `${HEAD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D u0, u1, u2; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); o0 = texelFetch(u0,c,0); o1 = texelFetch(u1,c,0); o2 = texelFetch(u2,c,0); }`;

// ---- slopes, foam, and the square of the slope. x,y = slope, z = foam, w = slope squared
const SLOPE = `${HEAD}
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform sampler2D u0, u1, u2, p0, p1; uniform float uDt, uBreak;
vec4 at(sampler2D t, float L, float old, float lim){ ivec2 c = ivec2(gl_FragCoord.xy); const int M = ${N - 1}; float d = 2.*L/${N}.; vec4 l = texelFetch(t,ivec2((c.x-1)&M,c.y),0), r = texelFetch(t,ivec2((c.x+1)&M,c.y),0), b = texelFetch(t,ivec2(c.x,(c.y-1)&M),0), u = texelFetch(t,ivec2(c.x,(c.y+1)&M),0);
  float xx = (r.y-l.y)/d, zz = (u.z-b.z)/d, xz = (r.z-l.z)/d; vec2 s = vec2((r.x-l.x)/d/max(1.+xx,.35),(u.x-b.x)/d/max(1.+zz,.35)); float J = (1.+xx)*(1.+zz)-xz*xz;                        // where the surface folds, it breaks
  float f = max(old*exp(-uDt*.55)-uDt*.03,smoothstep(lim,lim-.45,J)); return vec4(s,f,dot(s,s)); }
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); o0 = at(u0,${G[0]},texelFetch(p0,c,0).z,uBreak); o1 = at(u1,${G[1]},texelFetch(p1,c,0).z,uBreak-.10); o2 = at(u2,${G[2]},0.,-9.); }`;

// ---- what the visitor stirs: a patch of water in front of the eye. x = height, y = speed, z = foam, w = glow of small living things
const WAKE = `${HEAD}
out vec4 o; uniform sampler2D uS; uniform vec4 uSeg; uniform float uDt, uPush; uniform vec4 uPatch;
void main(){ vec2 px = 1./vec2(textureSize(uS,0)), p = uPatch.xy+vUv*uPatch.zw; vec4 s = texture(uS,vUv), l = texture(uS,vUv-vec2(px.x,0)), r = texture(uS,vUv+vec2(px.x,0)), b = texture(uS,vUv-vec2(0,px.y)), t = texture(uS,vUv+vec2(0,px.y));
  float cell = uPatch.z*px.x, c2 = 11.; float lap = (l.x+r.x+b.x+t.x-4.*s.x)/(cell*cell); float v = s.y+lap*c2*uDt; v += (l.y+r.y+b.y+t.y-4.*s.y)*.045; v *= exp(-uDt*.42);
  vec2 q = p-uSeg.xy, d = uSeg.zw-uSeg.xy; float u = clamp(dot(q,d)/max(dot(d,d),1e-5),0.,1.), R = .33+.0135*length(p-vec2(0.,uPatch.y)); vec2 k = q-d*u; float g = exp(-dot(k,k)/(R*R)); float g2 = exp(-dot(k,k)/(R*R*3.6));
  v += -(g*1.55-g2*.43)*uPush*uDt*78.; float h = s.x+v*uDt; h *= exp(-uDt*.10);
  float edge = smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x)*smoothstep(1.,.86,vUv.y)*smoothstep(0.,.03,vUv.y);
  float foam = max(mix(s.z,(l.z+r.z+b.z+t.z)*.25,.06)*exp(-uDt*.36),g*min(1.,uPush*1.5)*(.55+.45*vn(p*5.))+smoothstep(.9,2.6,abs(v))*.5); float glow = max(mix(s.w,(l.w+r.w+b.w+t.w)*.25,.05)*exp(-uDt*.62),min(1.,g*uPush*1.6+smoothstep(.9,2.6,abs(v))*.5));
  o = vec4(clamp(h,-.9,.9)*edge,clamp(v,-6.,6.)*edge,foam*edge,glow*edge); }`;

// ---- the sky, kept on a map: u is direction, v is height above the horizon (finer near it)
const SKYMAP = `
const float AZ = 1.25; vec2 skyUv(vec3 d){ return vec2(atan(d.x,d.z)/AZ*.5+.5,sqrt(clamp(d.y,0.,1.)/.85)); }
vec3 skyDir(vec2 u){ float y = u.y*u.y*.85, a = (u.x*2.-1.)*AZ, c = sqrt(1.-y*y); return vec3(sin(a)*c,y,cos(a)*c); }`;
const SKY = `${HEAD}${SKYMAP}
out vec4 o; uniform vec3 uMoon, uMoonC, uLow, uHigh; uniform float uTime, uCloud, uHaze; uniform vec4 uBolt[2];
float cover(vec2 p){ vec2 w = vec2(fbm(p*.7+uTime*.004),fbm(p*.7+9.)); return fbm(p*vec2(.75,1.25)+w*1.1+vec2(uTime*.0085,0.)); }
// heaped cloud: rounded lumps on rounded lumps
float lump(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 1.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = g+.15+.7*vec2(h21(i+g),h21(i+g+31.))-f; d = min(d,dot(o,o)); } return 1.-d; }
float heap(vec2 p){ return lump(p)*.52+lump(p*2.13+3.)*.29+lump(p*4.7+8.)*.13+fbm(p*7.)*.10; }
float bank(float az, float el){ float m = atan(uMoon.x,uMoon.z); float gapM = 1.-.72*exp(-(az-m)*(az-m)*26.)*(1.-uCloud*.6); float top = .012+(.21*mix(.45,1.,uCloud)*smoothstep(.28,.72,fbm(vec2(az*2.3+3.,1.)))+.050*fbm(vec2(az*7.,4.)))*gapM; return top; }
void main(){ vec3 d = skyDir(vUv); float az = atan(d.x,d.z), el = asin(d.y), mu = max(dot(d,uMoon),0.);
  float g = pow(1.-clamp(d.y,0.,1.),7.); vec3 c = mix(uHigh,uLow,g); float halo = exp(-(1.-mu)*900.)*.55+exp(-(1.-mu)*90.)*.16+exp(-(1.-mu)*9.)*.055; float tr = 1.;
  c += uMoonC*halo*(.35+uHaze);
  // broken layer cloud, seen from below. Thin edges near the moon light up
  vec2 p = d.xz/(d.y+.075); float n = cover(p), lim = mix(.62,.30,uCloud); float den = smoothstep(lim,lim+.26,n); vec2 tl = normalize(uMoon.xz/(uMoon.y+.075)-p+1e-3); float n2 = cover(p+tl*.35); float lit = clamp((n-n2)*2.6+.45,0.,1.);
  float far = smoothstep(.015,.10,d.y); den *= far; float thin = den*(1.-den)*4.; vec3 cl = uHigh*.35+uLow*.38+uMoonC*(.010+.10*pow(mu,5.)*lit+.9*exp(-(1.-mu)*55.)*(.12+thin*.9))*(1.-den*.55);
  c = mix(c,cl,den*.93); tr *= 1.-den*.965;
  // storm bank standing on the horizon, billowed, lit from inside when lightning runs through it
  float top = bank(az,el), m0 = atan(uMoon.x,uMoon.z); vec2 bq = vec2(az*12.,el*17.); bq += (vec2(fbm(bq*.9),fbm(bq*.9+7.))-.5)*.9; float puff = heap(bq), b = smoothstep(top+.007,top-.010,el+(.62-puff)*.085);
  float side = clamp(.5+(puff-heap(bq+normalize(vec2(m0-az,uMoon.y-el+.02))*.16))*3.2,0.,1.4); float body = clamp(puff*1.35-.35+side*.35,0.,1.3); vec3 bc = mix(uLow*.34,uHigh*.55,.35)*(.45+.85*body)+uMoonC*pow(mu,10.)*(.012+.095*side*side)*(.35+2.2*smoothstep(top-.05,top,el));
  vec3 fl = vec3(0.); for(int i=0;i<2;i++){ vec2 q = vec2(az-uBolt[i].x,(el-uBolt[i].y)*1.35); float r = length(q+vec2(puff-.5,body-.5)*.06); fl += vec3(.80,.86,1.)*uBolt[i].w*(exp(-r*r*190.)*1.6+exp(-r*7.)*.22)*(.18+1.5*body*body); }
  c = mix(c,bc,b); c += fl*(b*.95+.05+den*.10); tr *= 1.-b*.995;
  // rain falling out of it
  float rain = smoothstep(.45,.8,fbm(vec2(az*9.+el*2.,2.)))*uCloud*smoothstep(.10,.0,el); c = mix(c,uLow*.55,rain*.4);
  c = mix(c,uLow*1.05,exp(-el*mix(75.,30.,uHaze))*(.35+.5*uHaze)); o = vec4(c,tr); }`;

const SKYVIEW = `${HEAD}${SKYMAP}
out vec4 o; uniform sampler2D uSky; uniform mat3 uCam; uniform vec2 uTan; uniform vec3 uMoon, uMoonC; uniform float uTime, uStars, uSize;
void main(){ vec3 d = normalize(uCam*vec3((vUv*2.-1.)*uTan,1.)); if(d.y<-.02){ o = vec4(0.,0.,0.,1.); return; } vec4 s = texture(uSky,skyUv(vec3(d.x,max(d.y,.0),d.z))); vec3 c = s.rgb;
  // stars: few, unequal, twinkling harder near the horizon
  vec3 a = d*210.; vec2 q = vec2(atan(d.x,d.z)*210.,d.y*225.), id = floor(q); vec2 f = fract(q)-.5-(vec2(h21(id),h21(id+5.))-.5)*.7; float m = h21(id+17.); float mag = pow(smoothstep(.93,1.,m),5.)*2.4; float tw = 1.-.5*exp(-d.y*5.)*(.5+.5*sin(uTime*(5.+9.*h21(id+3.))+m*90.));
  c += mix(vec3(.75,.85,1.),vec3(1.,.86,.70),h21(id+29.))*mag*exp(-dot(f,f)*230.)*tw*uStars*s.a*smoothstep(.01,.12,d.y);
  // the moon, with its seas, and the dark limb still faintly there
  vec3 X = normalize(cross(vec3(0,1,0),uMoon)), Y = cross(uMoon,X); vec2 p = vec2(dot(d,X),dot(d,Y))/uSize; float r = length(p); if(dot(d,uMoon)>0.&&r<1.3){ float disc = smoothstep(1.02,.965,r); vec3 n = vec3(p,sqrt(max(1.-r*r,0.))); float ph = smoothstep(-.06,.30,dot(n,normalize(vec3(-.34,.16,.93)))); vec2 k = p*2.1+7.; float maria = smoothstep(.42,.66,fbm(k)+.10*fbm(k*3.)); float cr = fbm(p*9.+3.);
    c = mix(c,uMoonC*(.92-.42*maria+.22*(cr-.5))*(ph*1.9+.012),disc*smoothstep(.0,.8,s.a)); }
  o = vec4(c,1.); }`;

const SEA_V = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 g; uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uSpan; uniform sampler2D u0, u1, uW; uniform vec4 uPatch; out vec3 vP; out vec2 vX; out float vH;
void main(){ float dep = mix(uSpan.y,.00055,pow(g.y,.62)); float z = uEye.y/tan(dep), step_ = z*z/uEye.y*uSpan.y/230.; float x = (g.x*2.-1.)*(z*uSpan.x+9.); vec2 X = vec2(x,z)+uEye.xz;
  float a = max(0.,log2(step_/${(SIZES[0] / N).toFixed(3)})), b = max(0.,log2(step_/${(SIZES[1] / N).toFixed(3)})); vec4 A = textureLod(u0,X/${G[0]},a), B = textureLod(u1,X/${G[1]},b); vec3 D = A.yxz+B.yxz; vec2 w = (X-uPatch.xy)/uPatch.zw; float wh = w.y<1.&&w.y>0.&&w.x>0.&&w.x<1. ? textureLod(uW,w,0.).x : 0.; D.y += wh;
  D *= smoothstep(5200.,1500.,z); vP = vec3(X.x+D.x,D.y,X.y+D.z); vX = X; vH = D.y; vec3 q = vP; q.y -= z*z/2./6.371e6*3.; gl_Position = uVP*vec4(q,1.); }`;
const SEA_F = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vP; in vec2 vX; in float vH; out vec4 o; uniform vec3 uEye, uMoon, uMoonC, uLow, uHigh, uGlowC; uniform sampler2D s0, s1, s2, uSky, uW; uniform vec4 uPatch; uniform float uTime, uFoam, uGlow, uHaze; uniform vec4 uBolt[2];
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }
${SKYMAP}
void main(){ vec3 V = uEye-vP; float dist = length(V); V /= dist; vec4 a = texture(s0,vX/${G[0]}), b = texture(s1,vX/${G[1]}), c = texture(s2,vX/${G[2]});
  // where the eye can no longer tell waves apart, their spread of slopes becomes roughness
  vec2 s = a.xy+b.xy+c.xy; float var = max(a.w-dot(a.xy,a.xy),0.)+max(b.w-dot(b.xy,b.xy),0.)+max(c.w-dot(c.xy,c.xy),0.); var = max(var*.5,0.)+.0011;
  vec2 wu = (vX-uPatch.xy)/uPatch.zw; vec4 w = vec4(0.); if(wu.x>0.&&wu.x<1.&&wu.y>0.&&wu.y<1.){ vec2 e = 1./vec2(textureSize(uW,0)); w = texture(uW,wu); s += vec2(texture(uW,wu+vec2(e.x,0)).x-texture(uW,wu-vec2(e.x,0)).x,texture(uW,wu+vec2(0,e.y)).x-texture(uW,wu-vec2(0,e.y)).x)/(2.*e*uPatch.zw); }
  // faces turned away from a low eye are hidden by their neighbours
  vec3 n = normalize(vec3(-s.x,1.,-s.y)); float nv = dot(n,V); if(nv<.02){ n = normalize(n+V*(.02-nv)); nv = .02; } float sg = sqrt(var);
  float F = .02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); vec3 r = reflect(-V,n); r.y = abs(r.y)+.32*sg*(1.-nv); r = normalize(r); vec3 sky = textureLod(uSky,skyUv(r),1.+sg*9.).rgb;
  vec3 col = sky*F;
  // moon path
  vec3 h = normalize(V+uMoon); vec2 z = -h.xz/h.y-s; float p = exp(-.5*dot(z,z)/var)/(6.2832*var); float Fm = .02+.98*pow(1.-max(dot(V,h),0.),5.); float path = p*Fm/(4.*pow(h.y,4.)*max(nv,.10)); float shade = smoothstep(.0,.12,dot(n,uMoon)+.06); vec3 M = uMoonC*min(path*.0125,9.)*shade; col += M;
  // light that goes into the water and comes back: only through thin crests
  vec3 deep = vec3(.012,.027,.029); float crest = smoothstep(.15,1.7,vH); float thru = pow(max(dot(-V,normalize(uMoon+n*.35)),0.),4.); col += (1.-F)*(deep*(uLow+uHigh)*3.2+vec3(.020,.060,.048)*(crest*thru*.55+.05*crest)*uMoonC*.55);
  // foam: old foam stretches into lace
  float f = a.z*.95+b.z*.55; vec2 q = vX*1.7+s*.6; float lace = 1.-abs(fbm(q+fbm(q*.6)*1.7)*2.-1.); float fine = vn(vX*19.)*.5+vn(vX*41.)*.5; float near = smoothstep(260.,20.,dist); float cov = f*uFoam; float foam = smoothstep(1.02-cov*.72,1.22-cov*.34,mix(.74,lace*.86+fine*.24,near))*mix(.55,1.,fine*lace+.3); float wf = w.z*smoothstep(.42,.90,lace*.60+fine*.34+w.z*.50); foam = clamp(foam+wf*1.1,0.,1.);
  float fl = max(dot(n,uMoon),0.)*1.4+.10; vec3 fc = vec3(.62,.64,.64)*(uMoonC*fl*.17+(uLow+uHigh)*.9); for(int i=0;i<2;i++) fc += vec3(.8,.86,1.)*uBolt[i].w*.012; col = mix(col,fc,foam*.92);
  // sea sparkle: plankton that lights up where it is disturbed
  float sp = smoothstep(.80,.97,vn(vX*23.+uTime*.7))*1.6+.35+.9*lace; col += uGlowC*uGlow*pow(w.w,2.4)*(smoothstep(.70,.97,vn(vX*15.+vec2(uTime*.5,0.)))*2.2*near+.16+.75*pow(lace,3.));
  vec3 hz = textureLod(uSky,skyUv(vec3(-V.x,.004,-V.z)),2.).rgb; float fog = 1.-exp(-dist*mix(.00016,.0011,uHaze)); col = mix(col,hz,fog*.92); o = vec4(col,1.); }`;

const DOWN = `${HEAD} out vec4 o; uniform sampler2D uT; uniform float uCut; void main(){ vec2 px = .5/vec2(textureSize(uT,0)); vec3 c = vec3(0.); for(int i=0;i<4;i++) c += min(max(textureLod(uT,vUv+px*2.*vec2(i&1,i>>1)-px,0.).rgb,vec3(0.)),vec3(6.)); c *= .25; float l = max(c.r,max(c.g,c.b)); o = vec4(c*smoothstep(uCut,uCut*3.,l),1.); }`;
const GRADE = `${HEAD} out vec4 o; uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uTime, uExp;
vec3 aces(vec3 v){ const mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v = a*v; v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
// edge smoothing on squeezed colour, so hot edges do not stay jagged
vec3 sq(vec2 u){ vec3 c = textureLod(uT,u,0.).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
vec3 smooth_(vec2 u){ vec2 p = 1./uRes; const vec3 L = vec3(.3,.59,.11); vec3 m = sq(u); float a = dot(sq(u+vec2(-p.x,p.y)),L), b = dot(sq(u+p),L), c = dot(sq(u-p),L), d = dot(sq(u+vec2(p.x,-p.y)),L), e = dot(m,L), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d)));
  if(hi-lo>max(.02,hi*.12)){ vec2 g = vec2((c+d)-(a+b),(a+c)-(b+d)); g = clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-6.,6.)*p; vec3 A = .5*(sq(u+g*-.1667)+sq(u+g*.1667)), B = A*.5+.25*(sq(u-g*.5)+sq(u+g*.5)); float l = dot(B,L); m = l<lo||l>hi ? A : B; }
  return m/max(1.-max(m.r,max(m.g,m.b)),.02); }
void main(){ vec2 uv = vUv; vec3 c = smooth_(uv); c += textureLod(uB,uv,1.).rgb*.05+textureLod(uB,uv,2.5).rgb*.06+textureLod(uB,uv,4.).rgb*.07+textureLod(uB,uv,5.5).rgb*.06;
  vec2 v = vUv-.5; c *= 1.-.55*smoothstep(.12,.62,dot(v,v)*1.6); c = aces(c*uExp); c = mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  o = vec4(c+(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.020,1.); }`;

// the night in four stops: moonrise, low moon, high moon, first light
const HOURS = [
  { at: 0, el: 2.6, size: .038, moon: [2.7, 1.30, .50], low: [.135, .072, .052], high: [.020, .021, .031], stars: .9, exp: 1.3 },
  { at: .35, el: 7.2, size: .030, moon: [2.6, 2.20, 1.68], low: [.094, .094, .097], high: [.021, .030, .040], stars: 1, exp: 1.3 },
  { at: .7, el: 13, size: .025, moon: [2.25, 2.3, 2.3], low: [.066, .078, .088], high: [.018, .025, .035], stars: 1.1, exp: 1.3 },
  { at: 1, el: 10, size: .024, moon: [1.7, 1.55, 1.35], low: [.56, .335, .235], high: [.060, .088, .128], stars: .10, exp: 1.25 },
];

const CSS = `
.ns{position:relative;overflow:hidden;background:#15171a center/cover no-repeat;color:#e8e2d6;touch-action:pan-y}
.ns>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ns-pause{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:2;width:44px;height:44px;border:0;border-radius:50%;background:none;color:inherit;opacity:.55;cursor:pointer;display:grid;place-items:center}
.ns-pause:hover{opacity:1}.ns-pause:focus-visible{opacity:1;outline:2px solid #f1dcae;outline-offset:-3px}
.ns-pause i{width:12px;height:14px;border:solid currentColor;border-width:0 3px;box-sizing:border-box}
.ns-pause[aria-pressed=true] i{border-width:7px 0 7px 12px;border-color:transparent transparent transparent currentColor;width:0;height:0}`;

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
 * options: { hour=.35 (0 moonrise .. 1 first light), weather=.45 (0 calm .. 1 storm), glow=.6 (sea sparkle in the wake),
 *            wake=1, moonSide=-.09 (radians from the middle), pausable=true, pauseLabel, fallback='./still.webp' }
 * api:     hour, weather (get and set; both glide), pause(), play(), paused, strike() one flash of lightning, destroy()
 * events:  pausechange {paused}
 */
export function mount(element, options = {}) {
  const o = { hour: .35, weather: .45, glow: .6, wake: 1, moonSide: -.09, pausable: true, pauseLabel: 'Pause the sea', fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = v => Math.max(0, Math.min(1, +v || 0));
  element.classList.add('ns'); const css = document.createElement('style'); css.textContent = CSS; const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); element.prepend(css, canvas);
  let btn = null, paused = false, engine = null, dead = false, hourTo = clamp(o.hour), weatherTo = clamp(o.weather);
  const setPaused = v => { if (paused === v) return; paused = v; btn?.setAttribute('aria-pressed', v); element.dispatchEvent(new CustomEvent('pausechange', { detail: { paused: v }, bubbles: true })); engine?.wake(); };
  if (o.pausable) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ns-pause'; btn.setAttribute('aria-label', o.pauseLabel); btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = '<i></i>'; btn.addEventListener('click', () => setPaused(!paused)); element.append(btn); }
  const api = {
    get hour() { return hourTo; }, set hour(v) { hourTo = clamp(v); engine?.wake(); }, get weather() { return weatherTo; }, set weather(v) { weatherTo = clamp(v); engine?.wake(); },
    pause() { setPaused(true); }, play() { setPaused(false); }, get paused() { return paused; }, strike() { engine?.strike(); },
    destroy() { dead = true; engine?.destroy(); [css, canvas, btn].forEach(n => n?.remove()); element.classList.remove('ns'); element.style.backgroundImage = ''; },
  };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { canvas.remove(); btn?.remove(); btn = null; element.style.backgroundImage = `url("${o.fallback}")`; return api; }
  engine = start(); return api;

  function start() {
    const PATCH = [-30, 5.5, 60, 60], WN = 384, SW = 1024, SH = 384, GX = 260, GY = 230;
    let P, vao, seaVao, fbo, sceneFbo, depth, t = {}, W = 1, H = 1; const pace = pacer();
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const link = (vs, fs, attr = 'a') => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
      gl.bindAttribLocation(p, 0, attr); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    const F32 = [gl.RGBA32F, gl.RGBA, gl.FLOAT], F16 = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
    const mk = (w, h, f, { mip = false, near = false, wrap = gl.CLAMP_TO_EDGE } = {}) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], null); const m = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); if (mip) gl.generateMipmap(gl.TEXTURE_2D); x.w = w; x.h = h; return x; };
    const mips = x => { gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D); };
    const uniforms = (prog, set) => { gl.useProgram(prog.p); let unit = 0; for (const k in set) { const l = prog.u[k], v = set[k]; if (!l) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); } else if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v); else if (v.length === 8) gl.uniform4fv(l, v); else gl[`uniform${v.length}fv`](l, v); } };
    /** Run a full-screen program into up to three textures, a named framebuffer, or the page. */
    function pass(prog, out, set) {
      if (out === sceneFbo) { gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.viewport(0, 0, canvas.width, canvas.height); } else if (!out) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); }
      else { const list = [].concat(out); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); for (let i = 0; i < 3; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, list[i] || null, 0); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, list[0].w, list[0].h); }
      uniforms(prog, set); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const three = k => ({ u0: t[k][0], u1: t[k][1], u2: t[k][2] });
    function setup() {
      P = { wind: link(VERT, WIND), moment: link(VERT, MOMENT), fft: link(VERT, FFT), copy: link(VERT, COPY), slope: link(VERT, SLOPE), wake: link(VERT, WAKE), sky: link(VERT, SKY), view: link(VERT, SKYVIEW), sea: link(SEA_V, SEA_F, 'g'), down: link(VERT, DOWN), grade: link(VERT, GRADE) };
      fbo = gl.createFramebuffer(); sceneFbo = gl.createFramebuffer(); depth = gl.createRenderbuffer(); t = {}; vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const v = new Float32Array((GX + 1) * (GY + 1) * 2), ix = new Uint32Array(GX * GY * 6); let q = 0; for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) { v[q++] = x / GX; v[q++] = y / GY; } q = 0; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const a = y * (GX + 1) + x; ix.set([a, a + 1, a + GX + 1, a + 1, a + GX + 2, a + GX + 1], q); q += 6; }
      seaVao = gl.createVertexArray(); gl.bindVertexArray(seaVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
      const set3 = f => [0, 1, 2].map(f); t.h0 = set3(() => mk(N, N, F32, { near: true })); t.a = set3(() => mk(N, N, F32, { near: true })); t.b = set3(() => mk(N, N, F32, { near: true })); t.d = set3(() => mk(N, N, F16, { mip: true, wrap: gl.REPEAT }));
      const sl = () => set3(() => { const x = mk(N, N, F16, { mip: true, wrap: gl.REPEAT }); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return x; }); t.s = sl(); t.so = sl(); t.w0 = mk(WN, WN, F16); t.w1 = mk(WN, WN, F16); t.sky = mk(SW, SH, F16, { mip: true }); windNow = -1;
    }
    let windNow = -1; setup();

    let cam = new Float32Array(9), VP = new Float32Array(16), eye = [0, 5, 0], tan = [1, 1], horizon = .5;
    function layout() {
      W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const d = pace.ratio(W, H), w = Math.max(1, Math.round(W * d)), h = Math.max(1, Math.round(H * d)); if (canvas.width === w && canvas.height === h && t.scene) return;
      canvas.width = w; canvas.height = h; [t.scene, t.bloom].forEach(x => x && gl.deleteTexture(x)); t.scene = mk(w, h, F16); t.bloom = mk(Math.max(1, w >> 2), Math.max(1, h >> 2), F16, { mip: true });
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.scene, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    function aim() {
      const a = W / H, fy = Math.tan((a < .8 ? 25 : 19) * Math.PI / 180); tan = [fy * a, fy]; const q = calm.matches ? 0 : 1, pitch = (a < .8 ? -.075 : -.055) + q * .006 * Math.sin(time * .42), roll = q * .006 * Math.sin(time * .31 + 1), yaw = q * .008 * Math.sin(time * .11); eye = [0, 4.6 + 4.2 * weather * weather + q * .32 * Math.sin(time * .52 + .6), 0];
      const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], r0 = [Math.cos(yaw), 0, -Math.sin(yaw)], u0 = [f[1] * r0[2] - f[2] * r0[1], f[2] * r0[0] - f[0] * r0[2], f[0] * r0[1] - f[1] * r0[0]], c = Math.cos(roll), s = Math.sin(roll), r = r0.map((v, i) => v * c + u0[i] * s), u = u0.map((v, i) => v * c - r0[i] * s); cam.set([...r, ...u, ...f]);
      const d = v => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2], n = 1, F = 12000, A = (F + n) / (F - n), B = -2 * F * n / (F - n); VP.set([r[0] / tan[0], u[0] / tan[1], f[0] * A, f[0], r[1] / tan[0], u[1] / tan[1], f[1] * A, f[1], r[2] / tan[0], u[2] / tan[1], f[2] * A, f[2], -d(r) / tan[0], -d(u) / tan[1], -d(f) * A + B, -d(f)]);
    }
    const toSea = (x, y) => { const sx = (x * 2 - 1) * tan[0], sy = (1 - y * 2) * tan[1], r = [0, 1, 2].map(i => cam[i] * sx + cam[3 + i] * sy + cam[6 + i]); if (r[1] > -.004) r[1] = -.004; const k = Math.min(-eye[1] / r[1], 400); return [eye[0] + r[0] * k, eye[2] + r[2] * k]; };

    let time = 40, skyAge = 99, hour = hourTo, weather = weatherTo, bolts = [{ az: .5, el: .05, e: 0, k: [] }, { az: -.5, el: .06, e: 0, k: [] }], nextBolt = 2.5, hand = null, to = null, push = 0, light = {};
    const mix = (a, b, k) => a + (b - a) * k;
    function atHour(h) { let i = HOURS.findIndex(k => k.at >= h); i = Math.max(1, i); const a = HOURS[i - 1], b = HOURS[i], k = (h - a.at) / (b.at - a.at), v = n => a[n].map((q, j) => mix(q, b[n][j], k)), el = mix(a.el, b.el, k) * Math.PI / 180, az = o.moonSide * (W / H < .8 ? .35 : 1); light = { moon: [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], c: v('moon').map(q => q * mix(1, .62, weather)), low: v('low').map(q => q * mix(1.1, .72, weather)), high: v('high'), size: mix(a.size, b.size, k), stars: mix(a.stars, b.stars, k), exp: mix(a.exp, b.exp, k) }; }
    function strike(i = Math.random() < .5 ? 0 : 1) { const b = bolts[i]; b.az = (i ? -1 : 1) * (.12 + Math.random() * .55) * Math.min(1, tan[0] * 1.6); b.el = .015 + Math.random() * .075; const n = 2 + Math.floor(Math.random() * 2); let s = 0;   // never more than three flashes in a second
      b.k = Array.from({ length: n }, () => { const q = { t: s, p: .5 + Math.random() * .7 }; s += .05 + Math.random() * .17; return q; }); b.age = 0; }
    function step(dt) {
      const s = calm.matches ? .45 : 1; time += dt * s; const g = 1 - Math.exp(-dt * 1.4); if (Math.abs(hourTo - hour) > .0004) { hour += (hourTo - hour) * g; skyAge = 99; } else hour = hourTo; if (Math.abs(weatherTo - weather) > .0004) { weather += (weatherTo - weather) * g; skyAge = 99; } else weather = weatherTo;
      nextBolt -= dt; if (nextBolt < 0) { nextBolt = mix(9, 2.2, weather) * (.5 + Math.random() * 1.2); if (!calm.matches && weather > .12) strike(); }
      for (const b of bolts) { b.age = (b.age ?? 9) + dt; let e = 0; for (const k of b.k) { const q = b.age - k.t; if (q > 0) e += k.p * Math.exp(-q * 9); } b.e = e * mix(.55, 1.5, weather); if (e > .01) skyAge = 99; }
      // the patch of stirred water
      if (to) { hand ??= [...to]; const px = hand[0], pz = hand[1], k = 1 - Math.exp(-dt * 16); hand[0] += (to[0] - px) * k; hand[1] += (to[1] - pz) * k; const d = Math.hypot(hand[0] - px, hand[1] - pz), sp = d / Math.max(dt, .001); push = Math.min(1, sp / 7) * o.wake * (calm.matches ? .5 : 1); seg = [px, pz, hand[0], hand[1]]; if (push > .02) wakeLife = 14; } else push = 0;
      if (wakeLife > 0) { wakeLife -= dt; const n = 2; for (let i = 0; i < n; i++) { pass(P.wake, t.w1, { uS: t.w0, uSeg: seg, uDt: Math.min(dt / n, .012), uPush: push, uPatch: PATCH }); [t.w0, t.w1] = [t.w1, t.w0]; } }
      pend += dt * s;
    }
    let seg = [0, 0, 0, 0], wakeLife = 0, pend = 0;
    function water() {
      const wind = mix(3.4, 15.5, Math.pow(weather, .85)); if (Math.abs(wind - windNow) > .03) { windNow = wind; pass(P.wind, t.h0, { uWind: wind, uSwell: mix(.10, .75, weather), uDir: [.42, -.907] }); }
      pass(P.moment, t.a, { ...three('h0'), uTime: time, uChop: 1.28 }); for (const across of [1, 0]) for (let s = 2; s <= N; s *= 2) { pass(P.fft, t.b, { ...three('a'), uSub: s, uAcross: across }); [t.a, t.b] = [t.b, t.a]; }
      pass(P.copy, t.d, three('a')); mips(t.d[0]); mips(t.d[1]); [t.s, t.so] = [t.so, t.s]; pass(P.slope, t.s, { ...three('a'), p0: t.so[0], p1: t.so[1], uDt: Math.min(pend, .2), uBreak: mix(.50, .93, weather) }); t.s.forEach(mips); pend = 0;
    }
    function draw() {
      if (!t.scene || gl.isContextLost()) return; aim(); atHour(hour); water(); const B = new Float32Array(bolts.flatMap(b => [b.az, b.el, 0, b.e])), haze = mix(.10, .60, weather * weather);
      if (++skyAge > 5) { skyAge = 0; pass(P.sky, t.sky, { uMoon: light.moon, uMoonC: light.c, uLow: light.low, uHigh: light.high, uTime: time, uCloud: mix(.12, 1, weather), uHaze: haze, uBolt: B }); mips(t.sky); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo); pass(P.view, sceneFbo, { uSky: t.sky, uCam: cam, uTan: tan, uMoon: light.moon, uMoonC: light.c, uTime: time, uStars: light.stars, uSize: light.size });
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); uniforms(P.sea, { uVP: VP, uEye: eye, uSpan: [tan[0] * 1.25, Math.min(1.1, Math.atan(tan[1]) + .16 + .5 * weather)], u0: t.d[0], u1: t.d[1], uW: t.w0, uPatch: PATCH, s0: t.s[0], s1: t.s[1], s2: t.s[2], uSky: t.sky, uMoon: light.moon, uMoonC: light.c, uLow: light.low, uHigh: light.high, uGlowC: [.030, .30, .27], uTime: time, uFoam: 1, uGlow: o.glow, uHaze: haze, uBolt: B }); gl.bindVertexArray(seaVao); gl.drawElements(gl.TRIANGLES, GX * GY * 6, gl.UNSIGNED_INT, 0); gl.disable(gl.DEPTH_TEST);
      pass(P.down, t.bloom, { uT: t.scene, uCut: .55 }); mips(t.bloom); pass(P.grade, null, { uT: t.scene, uB: t.bloom, uRes: [canvas.width, canvas.height], uTime: time, uExp: light.exp });
    }

    let raf = 0, last = 0, seen = true, manual = false; const gliding = () => Math.abs(hourTo - hour) > .0004 || Math.abs(weatherTo - weather) > .0004;
    function frame(now) { raf = requestAnimationFrame(frame); const go = gliding(); if (!go && !to && !pace.due(now, 1000 / 30)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, !paused || go, 1 / 24)) layout(); /* the sea never rests, so it keeps its speed; a paused sea is sharp */ step(Math.min(raw, .034)); draw(); if (paused && !gliding() && pace.calm) wake(); }
    function wake() { const on = seen && !document.hidden && !dead && !manual && !gl.isContextLost() && (!paused || gliding() || !pace.calm); if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const move = e => { if (e.target === btn) { to = hand = null; return; } const r = element.getBoundingClientRect(); to = toSea((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, leave = () => { to = hand = null; };
    element.addEventListener('pointermove', move, { passive: true }); element.addEventListener('pointerdown', move, { passive: true }); element.addEventListener('pointerleave', leave); element.addEventListener('pointercancel', leave);
    const ro = new ResizeObserver(() => { layout(); if (!raf) draw(); }), io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }), vis = () => wake(), lost = e => { e.preventDefault(); wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${o.fallback}")`; }, back = () => { for (const x of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic']) gl.getExtension(x); canvas.style.visibility = ''; element.style.backgroundImage = ''; setup(); layout(); skyAge = 99; wake(); if (!raf) draw(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    layout(); ro.observe(element); io.observe(element); wake();
    /** Step the clock by hand: for tests and frame-exact recording. */
    api.advance = (s, paint = true) => { manual = true; wake(); const n = Math.max(1, Math.ceil(s / .02)); for (let i = 0; i < n; i++) step(s / n); if (paint) draw(); }; api.resume = () => { manual = false; wake(); }; api.hand = (x, y) => { to = x === null ? null : toSea(x, y); if (!to) hand = null; };
    api.foamUp = n => { for (let i = 0; i < n; i++) { time += .12; pend = .12; water(); } };
    return { wake, strike, destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', lost); for (const [n, f] of [['pointermove', move], ['pointerdown', move], ['pointerleave', leave], ['pointercancel', leave]]) element.removeEventListener(n, f); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}

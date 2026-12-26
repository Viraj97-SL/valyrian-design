/**
 * Crystal cavern: a slow flight between giant selenite beams that glow from inside.
 *
 * The trick: every crystal is a true convex solid. A pixel on its face bends the view ray
 * into it, works out exactly where that ray leaves again, and gathers light on the way
 * through: the glow of the root, milky veils, and whatever lamp is near. The light all
 * crystals shed on the cave is worked out once into a small 3D map, which then lights
 * rock, mist, dust and neighbouring crystals for the price of a texture read.
 */

const END = 67, VOL = [30, 22, 96], BOX = [12, 10, -10, 98];   // camera travel; light map cells; half width, half height, first and last metre
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const pathX = z => Math.sin(z * .075) * 2.6 + Math.sin(z * .031 + 1) * 1.6 - 1.35, pathY = z => Math.sin(z * .055 + .6) * 1.1 - .62;
const PATH = `vec2 path(float z){ return vec2(sin(z*.075)*2.6+sin(z*.031+1.)*1.6-1.35,sin(z*.055+.6)*1.1-.62); }`;

const COMMON = `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler3D;`;
// light of all crystals at a place, and the visitor's lamp with soft shadows from the nearest beams
const LIGHT = `${PATH}
uniform sampler3D uVol; uniform vec4 uLamp; uniform vec3 uLampC; uniform vec4 uCapA[8], uCapB[8];
vec3 around(vec3 P){ vec2 c = path(P.z); return texture(uVol,vec3((P.x-c.x)/${BOX[0]}.*.5+.5,(P.y-c.y)/${BOX[1]}.*.5+.5,(P.z-(${BOX[2]}.))/${BOX[3] - BOX[2]}.)).rgb; }
float gap(vec3 a, vec3 b, vec3 c, vec3 d){ vec3 u = b-a, v = d-c, w = a-c; float A = dot(u,u), B = dot(u,v), C = dot(v,v), D = dot(u,w), E = dot(v,w), M = max(A*C-B*B,1e-4); float s = clamp((B*E-C*D)/M,0.,1.), t = clamp((B*s+E)/C,0.,1.); s = clamp((B*t-D)/A,0.,1.); return length(w+u*s-v*t); }
float veil(vec3 P){ float k = 1.; for(int i=0;i<8;i++){ float r = uCapA[i].w; if(r<=0.) continue; k *= mix(.16,1.,smoothstep(r*.55,r*1.45,gap(P,uLamp.xyz,uCapA[i].xyz,uCapB[i].xyz))); } return k; }`;

const VERT = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

// ---- bake: a tile of cave rock. xy = slope, z = height, w = colour
const TILE = `${HEAD} in vec2 vUv; out vec4 o;
float h(vec2 i, float n){ i = mod(i,n); vec3 q = fract(vec3(i.xyx)*.1031+n*.013); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float v(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y); }
float cel(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); float d = 1.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y); d = min(d,length(g+vec2(h(i+g,n),h(i+g+37.,n))-f)); } return d; }
float H(vec2 p){ p += (vec2(v(p,5.),v(p+.5,5.))-.5)*.10; float r = 0., a = .5; for(int i=0;i<5;i++){ r += a*(1.-abs(v(p+float(i)*.37,4.*exp2(float(i)))*2.-1.)); a *= .5; } return r*.62+cel(p,9.)*.30+cel(p+.3,31.)*.13+v(p,150.)*.05; }
void main(){ float e = 1./512., c = H(vUv); o = vec4((H(vUv+vec2(e,0))-H(vUv-vec2(e,0)))/(2.*e),(H(vUv+vec2(0,e))-H(vUv-vec2(0,e)))/(2.*e),c,v(vUv,6.)*.6+v(vUv,23.)*.4); }`;

const ROCK_V = `#version 300 es
in vec3 pos; in vec3 nor; in float occ; uniform mat4 uVP; out vec3 vP, vN; out float vO; void main(){ vP = pos; vN = nor; vO = occ; gl_Position = uVP*vec4(pos,1.); }`;
const ROCK_F = `${HEAD}
in vec3 vP, vN; in float vO; out vec4 o; uniform vec3 uEye; uniform sampler2D uTile; uniform float uTime; ${COMMON}${LIGHT}
void main(){ vec3 V = uEye-vP; float dist = length(V); V /= dist; vec3 N = normalize(vN), w = pow(abs(N),vec3(5.)); w /= w.x+w.y+w.z; vec3 P = vP*.17;
  vec4 a = texture(uTile,P.zy), b = texture(uTile,P.xz+.3), c = texture(uTile,P.xy+.6); vec3 g = vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; float H = a.z*w.x+b.z*w.y+c.z*w.z, T = a.w*w.x+b.w*w.y+c.w*w.z;
  vec4 a2 = texture(uTile,P.zy*4.3+.1), b2 = texture(uTile,P.xz*4.3), c2 = texture(uTile,P.xy*4.3+.4); g += (vec3(0.,a2.y,a2.x)*w.x+vec3(b2.x,0.,b2.y)*w.y+vec3(c2.x,c2.y,0.)*w.z)*.45; H = H*.75+.25*(a2.z*w.x+b2.z*w.y+c2.z*w.z);
  g *= .115; vec3 n = normalize(N-(g-N*dot(g,N))); float cav = smoothstep(.30,.72,H)*vO;
  vec3 alb = mix(vec3(.085,.058,.043),vec3(.30,.22,.165),smoothstep(.25,.75,T)*.6+.4*H); alb = mix(alb,vec3(.42,.37,.31),smoothstep(.60,.80,H)*.45*T);
  // light of the crystals, read a little way off the wall so each bump faces its own part of the cave
  vec3 near = around(vP+n*.9), far = around(vP+n*2.6); vec3 col = alb*(near*.75+far*.65)*mix(.18,1.,cav);
  vec3 L = uLamp.xyz-vP; float d2 = dot(L,L); L /= sqrt(d2); float nl = max(dot(n,L),0.); vec3 lit = uLampC*uLamp.w*nl/(1.+d2*.55)*veil(vP+N*.12); col += alb*lit*mix(.45,1.,cav)*2.6;
  // damp film, and druse: a crust of tiny crystals that flash one by one
  float nv = max(dot(n,V),.05), F = .03+.97*pow(1.-nv,5.); vec3 h = normalize(L+V); float s = pow(max(dot(n,h),0.),42.)*5.; col += lit*s*.10*cav+far*F*.30*cav;
  vec2 uv = w.x>w.y&&w.x>w.z ? vP.zy : w.y>w.z ? vP.xz : vP.xy; vec2 q = uv*46., id = floor(q); float pick = h21(id); vec3 fn = normalize(n+(vec3(h21(id+3.),h21(id+7.),h21(id+11.))-.5)*1.5); vec3 R = reflect(-V,fn); float fl = step(.80,pick)*smoothstep(.42,.12,length(fract(q)-.5))*smoothstep(26.,5.,dist);
  col += fl*(lit*pow(max(dot(R,L),0.),22.)*26.+near*pow(max(dot(R,normalize(vec3(.2,.5,.8))),0.),30.)*2.2)*smoothstep(.35,.6,H); o = vec4(col,dist); }`;

const GEM_V = `#version 300 es
in vec4 v; in vec3 fn; in vec4 iRoot, iAxis, iSide, iMisc; uniform mat4 uVP; out vec3 vP, vL; flat out vec3 vF, vA, vB, vR, vS; flat out vec4 vM; flat out float vLen;
void main(){ float H = iRoot.w/iAxis.w; vec3 l = vec3(v.x,v.y+v.w*H,v.z); vec3 A = iAxis.xyz, B = iSide.xyz, C = cross(B,A); vS = vec3(iAxis.w,iAxis.w,iSide.w); vL = l; vP = iRoot.xyz+B*l.x*vS.x+A*l.y*vS.y+C*l.z*vS.z; vF = fn; vA = A; vB = B; vR = iRoot.xyz; vM = iMisc; vLen = H; gl_Position = uVP*vec4(vP,1.); }`;
const GEM_F = `${HEAD}
in vec3 vP, vL; flat in vec3 vF, vA, vB, vR, vS; flat in vec4 vM; flat in float vLen; out vec4 o; uniform vec3 uEye; uniform float uTime, uPulse, uSee; uniform vec3 uWarm, uCool; uniform sampler2D uBack; uniform mat4 uVP; ${COMMON}${LIGHT}
uniform vec4 uPl[@@NP@@]; const int NP = @@NP@@;
mat3 B; vec3 S; vec3 toL(vec3 d){ return vec3(dot(d,B[0]),dot(d,B[1]),dot(d,B[2]))/S; }
float side(int i, vec3 p){ vec4 q = uPl[i]; return dot(q.xyz,p)-abs(q.w)-(q.w<0.?vLen:0.); }
// fibres run the length of the beam, veils cross it
float milk(vec3 l){ float f = vn(vec2(l.x*5.+l.z*3.7+vM.z*40.,l.y*.16)), g = vn(vec2(l.z*7.-l.x*4.+vM.z*90.,l.y*.22+3.)), c = fbm(vec2(l.y*.42+l.x*.5,l.z*1.1+vM.z*30.)); return smoothstep(.45,.95,f*.55+g*.45)*.38+smoothstep(.46,.76,c)*1.15; }
void main(){ B = mat3(vB,vA,cross(vB,vA)); S = vS; vec3 V = uEye-vP; float dist = length(V); V /= dist;
  vec3 n = normalize(B*(vF/S)); float near = smoothstep(34.,4.,dist);
  // growth lines and a little frost on the skin
  float st = vn(vec2(vL.x*9.+vL.z*8.+vM.z*60.,vL.y*.35)), st2 = vn(vec2(vL.x*31.+vL.z*27.,vL.y*.9+vM.z*9.)); float frost = smoothstep(.46,.80,fbm(vec2(vL.y*.7,(vL.x+vL.z)*1.6)+vM.z*20.)); vec3 across = normalize(cross(vA,n)+1e-4); n = normalize(n+across*((st-.5)*.075+(st2-.5)*.05*near)+vA*(vn(vec2(vL.y*2.3,vM.z*50.))-.5)*.05);
  float e1 = 9., e2 = 9.; for(int i=0;i<NP;i++){ float d = -side(i,vL)/length(uPl[i].xyz/S)*1.; if(d<e1){ e2 = e1; e1 = d; } else e2 = min(e2,d); } float chip = (vn(vec2(vL.y*3.1,vM.z*17.))+vn(vec2(vL.y*11.,vM.z*37.))*.6)*.022*min(1.,S.x*3.); float ew = max(chip+.014*S.x+.003,fwidth(e2)*1.2); float edge = smoothstep(ew,ew*.25,e2)*min(1.,(chip+.014*S.x+.006)/ew*1.3);
  n = normalize(mix(n,V,edge*.35)); float nv = clamp(dot(n,V),.03,1.), F = .043+.957*pow(1.-nv,5.);
  // into the crystal, and out of the far side
  vec3 T = refract(-V,n,1./1.53); vec3 lo = vL, ld = toL(T); float tx = 40.; vec3 nx = n; for(int i=0;i<NP;i++){ float dn = dot(uPl[i].xyz,ld); if(dn>1e-4){ float t = -side(i,lo)/dn; if(t<tx){ tx = max(t,0.); nx = uPl[i].xyz; } } } tx = min(tx,7.);
  vec3 core = mix(uWarm,uCool,vM.y); vec3 sum = vec3(0.); float tr = 1.; float j = .5+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.5; const int K = 6; float dt = tx/float(K);
  for(int i=0;i<K;i++){ float t = dt*(float(i)+j); vec3 l = lo+ld*t, W = vP+T*t; float m = milk(l), sg = .05+.85*m*m; float y = l.y/vLen; float root = exp(-y*3.6)*.95+.035+.05*smoothstep(.75,1.,y); vec3 q = l; float ax = exp(-dot(q.xz,q.xz)*2.6);
    vec3 inL = core*vM.x*uPulse*root*(.42+4.2*ax); vec3 d = uLamp.xyz-W; float r2 = dot(d,d); float ph = .55+.9*pow(max(dot(normalize(d),T)*.5+.5,0.),4.); inL += mix(uLampC,core,.22)*uLamp.w*ph*1.7/(.40+r2*.85); inL += around(W)*.42; inL *= exp(-(1.-core)*t*.55);                                     // the longer the way out, the deeper the colour
    float a = 1.-exp(-sg*dt*(.7+.6/S.x)); sum += tr*a*inL; tr *= 1.-a; }
  // what is left leaves by the far face, or turns back at it
  vec3 xw = vP+T*tx, wn = normalize(B*(nx/S)); vec3 outd = refract(T,-wn,1.53); bool tir = dot(outd,outd)<.01; if(tir) outd = reflect(T,wn); vec3 back = around(xw+outd*1.4)*(tir?1.15:.62); float seam = 0.; { vec3 xl = lo+ld*tx; float s1 = 9., s2 = 9.; for(int i=0;i<NP;i++){ float d = -side(i,xl); if(d<s1){ s2 = s1; s1 = d; } else s2 = min(s2,d); } seam = smoothstep(.10,.0,s2); }
  // near beams are clear enough to see the cave through, bent
  if(uSee>.5&&!tir){ vec4 q = uVP*vec4(xw+outd*2.6,1.); vec2 u = q.xy/max(q.w,.1)*.5+.5; float in_ = smoothstep(.0,.06,min(min(u.x,u.y),min(1.-u.x,1.-u.y)))*step(.1,q.w)*smoothstep(15.,9.5,dist); vec3 b0 = textureLod(uBack,clamp(u,0.,1.),1.+3.5*frost).rgb; back = mix(back*.6,min(b0,vec3(4.))*1.05+back*.10,in_); }
  sum += tr*(back*(1.+seam*1.3)+seam*around(xw)*.5); vec3 tint = mix(vec3(1.,.93,.82),vec3(.93,1.,.98),vM.y); vec3 col = sum*tint*(1.-F);
  // skin: reflections of the lit cave, the lamp, and frosted broken edges
  vec3 R = reflect(-V,n); vec3 rl = around(vP+R*2.2)*.8+around(vP+R*5.)*.9; float streak = .35+1.5*smoothstep(.45,.8,vn(vec2(dot(R,vec3(3.1,1.7,2.3))*3.+vM.z*9.,R.y*5.))); col += rl*F*streak*(1.-frost*.5);
  vec3 L = uLamp.xyz-vP; float d2 = dot(L,L); L /= sqrt(d2); vec3 h = normalize(L+V); vec3 lit = uLampC*uLamp.w/(1.+d2*.55); float sh = mix(420.,60.,frost); col += lit*pow(max(dot(n,h),0.),sh)*(sh*.022+.05)*(F*5.+.06); float fr = max(frost*.35,edge*.85); vec3 skin = (around(vP+n*.8)*.55+lit*max(dot(n,L)*.7+.3,0.)*1.1+core*vM.x*uPulse*.10*exp(-vL.y/vLen*2.5))*vec3(.92,.90,.86); col = mix(col,col*.55+skin,fr*.62);
  // roots sit in dirt
  float dirt = smoothstep(1.7,.1,vL.y*S.y/max(S.x,.2)+fbm(vL.xz*3.+vL.y)*1.2-.5); col *= mix(1.,.34,dirt); o = vec4(col,dist); }`;

const MIST = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D uScene; uniform vec3 uEye; uniform mat3 uCam; uniform vec2 uTan; uniform float uTime, uThick, uFrame; uniform sampler3D uNoise; ${COMMON}${LIGHT}
void main(){ vec3 rd = uCam*vec3((vUv*2.-1.)*uTan,1.); float len = length(rd); rd /= len; float far = min(textureLod(uScene,vUv,0.).a,46.); const int N = 18; float j = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618); vec3 sum = vec3(0.); float tr = 1., pt = 0.;
  for(int i=0;i<N;i++){ float f = (float(i)+j)/float(N); float t = far*f*sqrt(f), dt = t-pt; pt = t; vec3 P = uEye+rd*t; vec2 c = path(P.z); vec3 q = P*vec3(.085,.12,.085); q += vec3(uTime*.006,uTime*-.004,uTime*-.011); float n = texture(uNoise,q).r*.65+texture(uNoise,q*2.7+.3).r*.35; float low = smoothstep(2.4,-4.2,P.y-c.y); float den = uThick*(.020+.230*smoothstep(.40,.80,n)*(.16+low))*smoothstep(.2,2.2,t);
    vec3 d = uLamp.xyz-P; float r2 = dot(d,d); float g = .5+.7*pow(max(dot(normalize(d),rd),0.),6.); vec3 L = around(P)*.85+uLampC*uLamp.w*g*veil(P)*.42/(.30+r2*1.1); float a = 1.-exp(-den*dt); sum += tr*a*L; tr *= 1.-a; }
  o = vec4(sum,tr); }`;
const JOIN = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D uScene, uMist; uniform vec2 uMs; void main(){ vec4 s = textureLod(uScene,vUv,0.); vec4 m = vec4(0.); float w = 0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 b = floor(vUv*uMs-.5)+vec2(x,y)+.5, u = b/uMs; vec2 d = vUv*uMs-b; float k = exp(-dot(d,d)*.45); float z = textureLod(uScene,u,0.).a; k *= 1./(.04+abs(z-s.a)/max(s.a,1.)); m += texelFetch(uMist,clamp(ivec2(b),ivec2(0),ivec2(uMs)-1),0)*k; w += k; } m /= w; o = vec4(s.rgb*m.a+m.rgb,s.a); }`;

const DUST_V = `#version 300 es
precision highp float; precision highp sampler3D; in vec4 s; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uPx; out vec3 vC; out float vB; ${LIGHT}
void main(){ vec3 B = vec3(9.,6.,12.); vec3 p = s.xyz*B+vec3(sin(uTime*.13+s.w*40.)*.5+uTime*.05,sin(uTime*.17+s.w*70.)*.35-uTime*.022,cos(uTime*.11+s.w*50.)*.4); vec3 c = uEye+vec3(0.,0.,5.); p = mod(p-c+B*.5,B)-B*.5+c; float d = length(p-uEye); gl_Position = uVP*vec4(p,1.); float focus = abs(d-5.)/d; vB = clamp(focus*1.6,0.,1.); float sz = uPx*(.0035+.020*vB*s.w)/max(d,.4); gl_PointSize = clamp(sz,1.5,uPx*.05);
  vec3 q = uLamp.xyz-p; vC = (around(p)*.55+uLampC*uLamp.w*2.2/(.25+dot(q,q)*1.1))*smoothstep(.3,1.2,d)*smoothstep(11.,6.,d)*(.4+.9*s.w)*mix(1.,.16,vB); }`;
const DUST_F = `${HEAD} in vec3 vC; in float vB; out vec4 o; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = mix(exp(-r*r*4.),smoothstep(1.,.82,r)*(.65+.35*r),vB); o = vec4(vC*a,0.); }`;
const ORB_V = `#version 300 es
uniform mat4 uVP; uniform vec4 uLamp; uniform float uPx; void main(){ gl_Position = uVP*vec4(uLamp.xyz,1.); gl_PointSize = uPx*.34/gl_Position.w; }`;
const ORB_F = `${HEAD} out vec4 o; uniform vec3 uLampC; uniform vec4 uLamp; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = exp(-r*r*46.)*9.+exp(-r*5.)*.35*smoothstep(1.,.5,r); o = vec4(uLampC*a*min(uLamp.w*.45,1.4),0.); }`;

const DOWN = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform float uCut; void main(){ vec2 px = .5/vec2(textureSize(uT,0)); vec3 c = vec3(0.); for(int i=0;i<4;i++) c += min(max(textureLod(uT,vUv+px*2.*vec2(i&1,i>>1)-px,0.).rgb,vec3(0.)),vec3(6.)); c *= .25; float l = max(c.r,max(c.g,c.b)); o = vec4(c*smoothstep(uCut,uCut*3.5,l),1.); }`;
const GRADE = `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uTime, uExp; ${COMMON}
vec3 aces(vec3 v){ const mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v = a*v; v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
// edge smoothing on squeezed colour, so hot edges do not stay jagged
vec3 sq(vec2 u){ vec3 c = textureLod(uT,u,0.).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
vec3 smooth_(vec2 u){ vec2 p = 1./uRes; const vec3 L = vec3(.3,.59,.11); vec3 m = sq(u); float a = dot(sq(u+vec2(-p.x,p.y)),L), b = dot(sq(u+p),L), c = dot(sq(u-p),L), d = dot(sq(u+vec2(p.x,-p.y)),L), e = dot(m,L), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d)));
  if(hi-lo>max(.02,hi*.12)){ vec2 g = vec2((c+d)-(a+b),(a+c)-(b+d)); g = clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-6.,6.)*p; vec3 A = .5*(sq(u+g*-.1667)+sq(u+g*.1667)), B = A*.5+.25*(sq(u-g*.5)+sq(u+g*.5)); float l = dot(B,L); m = l<lo||l>hi ? A : B; }
  return m/max(1.-max(m.r,max(m.g,m.b)),.02); }
void main(){ vec2 uv = vUv; vec3 c = smooth_(uv); c += textureLod(uB,uv,1.).rgb*.05+textureLod(uB,uv,2.5).rgb*.07+textureLod(uB,uv,4.).rgb*.08+textureLod(uB,uv,5.5).rgb*.08;
  vec2 v = vUv-.5; c *= 1.-.55*smoothstep(.12,.62,dot(v,v)*1.6); c = aces(c*uExp); c = mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); o = vec4(c+(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.020,1.); }`;

const CSS = `
.cc{position:relative;overflow:hidden;background:#191310 center/cover no-repeat;color:#f3e9da;touch-action:pan-y}
.cc>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cc-pause{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:2;width:44px;height:44px;border:0;border-radius:50%;background:none;color:inherit;opacity:.6;cursor:pointer;display:grid;place-items:center;filter:drop-shadow(0 0 4px #000)}
.cc-pause:hover{opacity:1}.cc-pause:focus-visible{opacity:1;outline:2px solid #ffe2b0;outline-offset:-3px}
.cc-pause i{width:12px;height:14px;border:solid currentColor;border-width:0 3px;box-sizing:border-box}
.cc-pause[aria-pressed=true] i{border-width:7px 0 7px 12px;border-color:transparent transparent transparent currentColor;width:0;height:0}`;

// ---- the crystal: a flattened six-sided beam with a chisel end. Planes as normal + offset; a negative offset counts from the tip
const PLANES = [[1, 0, 0, 1], [-1, 0, 0, 1], [.5, 0, .866, 1], [-.5, 0, -.866, 1], [.5, 0, -.866, 1], [-.5, 0, .866, 1], [.78, .62, .10, -.0001], [-.50, .86, .20, -.0001], [.10, .74, -.66, -.02], [0, -1, 0, .35]];
function solid() {
  const verts = [], P = PLANES.map(p => ({ n: p.slice(0, 3), d: Math.abs(p[3]) + (p[3] < 0 ? 0 : 0), tip: p[3] < 0 })), H = 10, at = p => p.d + (p.tip ? p.n[1] * 0 + H : 0), faces = P.map(() => []);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) { const c = cross(P[j].n, P[k].n), det = dot(P[i].n, c); if (Math.abs(det) < 1e-6) continue; const a = cross(P[k].n, P[i].n), b = cross(P[i].n, P[j].n), v = [0, 1, 2].map(q => (at(P[i]) * c[q] + at(P[j]) * a[q] + at(P[k]) * b[q]) / det); if (P.every(p => dot(p.n, v) <= at(p) + 1e-5)) for (const q of [i, j, k]) if (!faces[q].some(o => Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) < 1e-4)) faces[q].push(v); }
  faces.forEach((f, i) => { if (f.length < 3) return; const n = P[i].n, c = [0, 1, 2].map(q => f.reduce((s, v) => s + v[q], 0) / f.length), u = f[0].map((v, q) => v - c[q]), w = cross(n, u); f.sort((a, b) => { const g = v => { const d = v.map((x, q) => x - c[q]); return Math.atan2(dot(d, w), dot(d, u)); }; return g(a) - g(b); }); for (let k = 1; k < f.length - 1; k++) for (const v of [f[0], f[k], f[k + 1]]) { const tip = v[1] > H / 2 ? 1 : 0; verts.push(v[0], v[1] - tip * H, v[2], tip, ...n); } });
  return new Float32Array(verts);
}

/** Where everything stands. The same seed always grows the same cave. */
function grow(seed) {
  let s = seed * 7919 + 17; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => { v -= Math.floor(v); return v * v * (3 - 2 * v); }, a = f(x), b = f(y), c = f(z), m = (p, q, t) => p + (q - p) * t, h = (p, q, r) => hash(i + p, j + q, k + r + seed); return m(m(m(h(0, 0, 0), h(1, 0, 0), a), m(h(0, 1, 0), h(1, 1, 0), a), b), m(m(h(0, 0, 1), h(1, 0, 1), a), m(h(0, 1, 1), h(1, 1, 1), a), b), c); };
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const radius = (z, th) => { const c = Math.cos(th), q = Math.sin(th); let r = 5.3 + 1.1 * Math.sin(z * .16 + .8) + 4.6 * ss(50, 74, z); r *= 1 + .16 * Math.abs(c) - .10 * Math.max(0, -q); const X = c * 1.3, Y = q * 1.3, Z = z * .22; r += (n3(X + 5, Y + 5, Z + 9) - .5) * 3.2 + (n3(X * 2.7 + 9, Y * 2.7, z * .62) - .5) * 1.7 + (n3(X * 6 + 20, Y * 6, z * 1.5) - .5) * .62; if (z > 78) r *= Math.sqrt(Math.max(0, 1 - ((z - 78) / 17) ** 2)); return Math.max(.02, r); };
  const wall = (z, th) => { const r = radius(z, th); return [pathX(z) + Math.cos(th) * r, pathY(z) + Math.sin(th) * r, z]; };
  // rock tube
  const NZ = 330, NT = 110, pos = new Float32Array(NZ * (NT + 1) * 3), nor = new Float32Array(NZ * (NT + 1) * 3), occ = new Float32Array(NZ * (NT + 1)), ix = [], zs = Array.from({ length: NZ }, (_, i) => -9 + 103.9 * Math.pow(i / (NZ - 1), 1.12));
  for (let i = 0; i < NZ; i++) for (let j = 0; j <= NT; j++) { const p = wall(zs[i], j / NT * Math.PI * 2); pos.set(p, (i * (NT + 1) + j) * 3); if (i < NZ - 1 && j < NT) { const a = i * (NT + 1) + j; ix.push(a, a + 1, a + NT + 1, a + 1, a + NT + 2, a + NT + 1); } }
  const g = (i, j) => { const k = (Math.max(0, Math.min(NZ - 1, i)) * (NT + 1) + ((j % NT) + NT) % NT) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
  for (let i = 0; i < NZ; i++) for (let j = 0; j <= NT; j++) { const k = i * (NT + 1) + j, a = sub(g(i + 1, j), g(i - 1, j)), b = sub(g(i, j + 1), g(i, j - 1)), n = nrm(cross(b, a)), me = g(i, j), c = [pathX(me[2]) - me[0], pathY(me[2]) - me[1], 0], f = n[0] * c[0] + n[1] * c[1] < 0 ? -1 : 1; nor.set(n.map(v => v * f), k * 3); const rr = len(c), av = [g(i, j + 4), g(i, j - 4), g(i + 4, j), g(i - 4, j), g(i + 2, j + 2), g(i - 2, j - 2)].reduce((q, v) => q + Math.hypot(v[0] - pathX(v[2]), v[1] - pathY(v[2])), 0) / 6; occ[k] = Math.max(.15, Math.min(1, .72 + (av - rr) * .75)); }
  // beams
  const gems = [], clear = (a, b, r) => { for (let i = 0; i <= 10; i++) { const p = a.map((v, q) => v + (b[q] - v) * i / 10), z = p[2]; if (z < -4 || z > END + 3) continue; if (Math.hypot(p[0] - pathX(z), (p[1] - pathY(z)) * 1.1) < r * 1.25 + 1.45) return false; } return true; };
  const add = (root, dir, L, r, glow, hue, flat = .55 + rnd() * .4) => { const d = nrm(dir), up = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], a = nrm(cross(up, d)), b = cross(d, a), t = rnd() * 6.28, sd = a.map((v, i) => v * Math.cos(t) + b[i] * Math.sin(t)); gems.push({ root, dir: d, side: sd, L, r, rz: r * flat, glow, hue, seed: rnd(), end: root.map((v, i) => v + d[i] * L) }); };
  // most beams only pass light on; about one in three carries its own
  const ember = z => rnd() < (z < 17 ? .5 : .34) ? 1.4 + rnd() * 1.5 : .03 + rnd() * .10;
  const hueAt = z => Math.max(0, Math.min(1, ss(16, 58, z) * .95 + (rnd() - .5) * .35)), brood = (root, dir, n, size, z, heat) => { for (let i = 0; i < n; i++) { const d = nrm(dir.map(v => v + (rnd() - .5) * 1.7)), L = size * (.5 + rnd() * 1.6), r = L * (.055 + rnd() * .06), at = root.map((v, q) => v + (rnd() - .5) * size * 1.1 - dir[q] * size * .55 - d[q] * .1); if (clear(at, at.map((v, q) => v + d[q] * L), r)) add(at, d, L, r, heat * (.35 + rnd() * .8), hueAt(z)); } };
  for (let i = 0, tries = 0; i < 62 && tries < 2600; tries++) { const z = 3.5 + 74 * (i / 62) + rnd() * 4, th = rnd() * 6.283, root = wall(z, th), inn = nrm([pathX(z) - root[0], pathY(z) - root[1], 0]), tan = [-inn[1], inn[0], 0], k = (rnd() - .5) * 1.7, f = (rnd() - .5) * 1.5, d = nrm([inn[0] + tan[0] * k, inn[1] + tan[1] * k, f]), big = rnd(), L = 3.5 + 9 * Math.pow(rnd(), .8), r = .16 + .52 * big * big + L * .012; const sink = .7 + r * 2.2, from = root.map((v, q) => v - d[q] * sink), to = root.map((v, q) => v + d[q] * L); if (!clear(from, to, r)) continue; const heat = ember(root[2]); add(from, d, L + sink, r, heat, hueAt(z)); brood(root, inn, 6 + Math.floor(rnd() * 8), .6 + r * 1.5, z, heat); i++; }
  // the great cluster at the end of the way
  const zc = 84, base = wall(zc, -Math.PI / 2); base[1] -= .9; for (let i = 0; i < 15; i++) { const a = (i / 14 - .5) * 2.5 + (rnd() - .5) * .2, d = [Math.sin(a), Math.cos(a) * .95, -.18 - rnd() * .5]; add(base.map((v, q) => v + (rnd() - .5) * (q === 1 ? .4 : 2.2)), d, 7 + rnd() * 6.5 * (1.1 - Math.abs(a) * .4), .5 + rnd() * .55, rnd() < .5 ? 2.2 + rnd() * 1.4 : .15, .7 + rnd() * .3); } brood(base, [0, 1, -.3], 44, 2.2, 84, 1.1);
  return { pos, nor, occ, ix: new Uint32Array(ix), gems };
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

/**
 * options: { scroll=false | true (page) | element, progress=0 (0..1 along the way), drift=true (fly by itself when not scrolled),
 *            warm, cool, lamp: linear [r,g,b] colours, mist=1, glow=1, seed=7, pausable=true, pauseLabel, fallback }
 * api:     progress (get and set; glides), pause(), play(), paused, destroy()
 * events:  pausechange {paused}
 */
export function mount(element, options = {}) {
  const o = { scroll: false, progress: 0, drift: true, warm: [1, .46, .15], cool: [.42, .92, .86], lamp: [1, .94, .84], mist: 1, glow: 1, seed: 7, pausable: true, pauseLabel: 'Pause the cavern', fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = v => Math.max(0, Math.min(1, +v || 0));
  element.classList.add('cc'); const css = document.createElement('style'); css.textContent = CSS; const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); element.prepend(css, canvas);
  let btn = null, paused = false, engine = null, dead = false, goal = clamp(o.progress);
  const setPaused = v => { if (paused === v) return; paused = v; btn?.setAttribute('aria-pressed', v); element.dispatchEvent(new CustomEvent('pausechange', { detail: { paused: v }, bubbles: true })); engine?.wake(); };
  if (o.pausable) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cc-pause'; btn.setAttribute('aria-label', o.pauseLabel); btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = '<i></i>'; btn.addEventListener('click', () => setPaused(!paused)); element.append(btn); }
  const scroller = o.scroll === true ? document.scrollingElement : o.scroll || null, onScroll = () => { const m = scroller.scrollHeight - scroller.clientHeight; if (m > 0) { goal = clamp(scroller.scrollTop / m); engine?.wake(); } };
  const target = o.scroll === true ? window : o.scroll; if (target) { target.addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
  const api = {
    get progress() { return goal; }, set progress(v) { goal = clamp(v); engine?.wake(); }, pause() { setPaused(true); }, play() { setPaused(false); }, get paused() { return paused; },
    destroy() { dead = true; if (target) target.removeEventListener('scroll', onScroll); engine?.destroy(); [css, canvas, btn].forEach(n => n?.remove()); element.classList.remove('cc'); element.style.backgroundImage = ''; },
  };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { canvas.remove(); btn?.remove(); btn = null; element.style.backgroundImage = `url("${o.fallback}")`; return api; }
  engine = start(); return api;

  function start() {
    const cave = grow(o.seed), mesh = solid(), DUST = 520; let P, vao, rockVao, gemVao, dustVao, fbo, msFbo, colB, depB, t = {}, W = 1, H = 1, order = [], samples = 0; const pace = pacer();
    const big = cave.gems.filter(g => g.r > .24);
    const link = (vs, fs, attrs = ['a']) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    const F16 = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
    const mk = (w, h, { mip = false, wrap = gl.CLAMP_TO_EDGE, near = false } = {}) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, F16[0], w, h, 0, F16[1], F16[2], null); const m = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); if (mip) gl.generateMipmap(gl.TEXTURE_2D); x.w = w; x.h = h; return x; };
    const mk3 = (w, h, d, ifmt, fmt, type, data, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, x); gl.texImage3D(gl.TEXTURE_3D, 0, ifmt, w, h, d, 0, fmt, type, data); for (const m of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, m, gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, s, wrap); x.three = true; return x; };
    const mips = x => { gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D); };
    const use = (prog, set) => { gl.useProgram(prog.p); let unit = 0; for (const k in set) { const l = prog.u[k], v = set[k]; if (!l) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.three ? gl.TEXTURE_3D : gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); } else if (typeof v === 'number') gl.uniform1f(l, v); else if (k === 'uVP') gl.uniformMatrix4fv(l, false, v); else if (k === 'uCam') gl.uniformMatrix3fv(l, false, v); else if (v.length > 4) gl.uniform4fv(l, v); else gl[`uniform${v.length}fv`](l, v); } };
    const pass = (prog, out, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, out ? fbo : null); if (out) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0); gl.viewport(0, 0, out.w, out.h); } else gl.viewport(0, 0, canvas.width, canvas.height); use(prog, set); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const buf = (d, k = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); return b; }, attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(i, div); };
    /** Light every crystal sheds, added up once on a grid that follows the bends of the cave. */
    function lightMap() {
      const [nx, ny, nz] = VOL, out = new Float32Array(nx * ny * nz * 4); const src = cave.gems.filter(g => g.L > .9).map(g => ({ ...g, c: o.warm.map((w, i) => (w + (o.cool[i] - w) * g.hue) * g.glow * g.r * Math.min(g.L, 8) * .24 * o.glow) }));
      for (let k = 0; k < nz; k++) { const z = BOX[2] + (k + .5) / nz * (BOX[3] - BOX[2]), cx = pathX(z), cy = pathY(z), here = src.filter(g => Math.min(g.root[2], g.end[2]) < z + 15 && Math.max(g.root[2], g.end[2]) > z - 15);
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = cx + ((i + .5) / nx * 2 - 1) * BOX[0], y = cy + ((j + .5) / ny * 2 - 1) * BOX[1]; let r = 0, g = 0, b = 0; for (const q of here) { const px = x - q.root[0], py = y - q.root[1], pz = z - q.root[2]; let u = px * q.dir[0] + py * q.dir[1] + pz * q.dir[2]; u = u < 0 ? 0 : u > q.L ? q.L : u; const dx = px - q.dir[0] * u, dy = py - q.dir[1] * u, dz = pz - q.dir[2] * u, w = (Math.exp(-u / q.L * 2.6) + .22) / (.55 + dx * dx + dy * dy + dz * dz); r += q.c[0] * w; g += q.c[1] * w; b += q.c[2] * w; } const p = ((k * ny + j) * nx + i) * 4; out[p] = r; out[p + 1] = g; out[p + 2] = b; out[p + 3] = 1; } }
      return out;
    }
    let volData = null; const noiseData = (() => { const n = 32, d = new Uint8Array(n ** 3), v = (x, y, z, f) => { const h = (a, b, c) => hash(((a % f) + f) % f, ((b % f) + f) % f, ((c % f) + f) % f + f * 9), i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), m = (p, q, t) => p + (q - p) * t; return m(m(m(h(i, j, k), h(i + 1, j, k), a), m(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), m(m(h(i, j, k + 1), h(i + 1, j, k + 1), a), m(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c); }; for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(k * n + j) * n + i] = 255 * (v(i / 8, j / 8, k / 8, 4) * .55 + v(i / 4, j / 4, k / 4, 8) * .3 + v(i / 2, j / 2, k / 2, 16) * .15); return d; })();
    function setup() {
      const NP = PLANES.length; P = { tile: link(VERT, TILE), rock: link(ROCK_V, ROCK_F, ['pos', 'nor', 'occ']), gem: link(GEM_V, GEM_F.replaceAll('@@NP@@', NP), ['v', 'fn', 'iRoot', 'iAxis', 'iSide', 'iMisc']), mist: link(VERT, MIST), join: link(VERT, JOIN), dust: link(DUST_V, DUST_F, ['s']), orb: link(ORB_V, ORB_F, []), down: link(VERT, DOWN), shrink: link(VERT, `${HEAD} in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = textureLod(uT,vUv,0.); }`), grade: link(VERT, GRADE) };
      fbo = gl.createFramebuffer(); msFbo = gl.createFramebuffer(); colB = gl.createRenderbuffer(); depB = gl.createRenderbuffer(); t = {};
      vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array([-1, -1, 3, -1, -1, 3])); attr(0, 2, 0, 0);
      rockVao = gl.createVertexArray(); gl.bindVertexArray(rockVao); buf(cave.pos); attr(0, 3, 0, 0); buf(cave.nor); attr(1, 3, 0, 0); buf(cave.occ); attr(2, 1, 0, 0); buf(cave.ix, gl.ELEMENT_ARRAY_BUFFER);
      gemVao = gl.createVertexArray(); gl.bindVertexArray(gemVao); buf(mesh); attr(0, 4, 28, 0); attr(1, 3, 28, 16); gemVao.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gemVao.b); gl.bufferData(gl.ARRAY_BUFFER, cave.gems.length * 64, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) attr(2 + i, 4, 64, i * 16, 1);
      dustVao = gl.createVertexArray(); gl.bindVertexArray(dustVao); buf(Float32Array.from({ length: DUST * 4 }, (_, i) => i % 4 === 3 ? hash(i, 5) ** 2 : hash(i, 2))); attr(0, 4, 0, 0); gl.bindVertexArray(null);
      volData ??= lightMap(); const h = new Float32Array(volData); t.vol = mk3(...VOL, gl.RGBA16F, gl.RGBA, gl.FLOAT, h, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); t.noise = mk3(32, 32, 32, gl.R8, gl.RED, gl.UNSIGNED_BYTE, noiseData, gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      t.tile = mk(1024, 1024, { mip: true, wrap: gl.REPEAT }); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); pass(P.tile, t.tile, {}); mips(t.tile); sortedAt = 1e9;
    }
    let sortedAt = 1e9; setup();
    const inst = new Float32Array(cave.gems.length * 16); let shown = 0, nearN = 0;
    function sortGems(z) { // near ones first, so hidden ones cost nothing
      if (Math.abs(z - sortedAt) < .8) return; sortedAt = z; order = cave.gems.filter(g => Math.max(g.root[2], g.end[2]) > z - 1.5 && Math.min(g.root[2], g.end[2]) < z + 60).sort((a, b) => (a.root[2] + a.end[2]) - (b.root[2] + b.end[2])); shown = order.length; nearN = order.filter(g => (g.root[2] + g.end[2]) / 2 < z + 15).length; order.forEach((g, i) => inst.set([...g.root, g.L, ...g.dir, g.r, ...g.side, g.rz, g.glow * o.glow, g.hue, g.seed, 0], i * 16)); gl.bindBuffer(gl.ARRAY_BUFFER, gemVao.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, shown * 16);
    }

    let mw = 1, mh = 1;
    function layout() {
      W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const d = pace.ratio(W, H), w = Math.max(1, Math.round(W * d)), h = Math.max(1, Math.round(H * d)); if (canvas.width === w && canvas.height === h && t.scene) return; canvas.width = w; canvas.height = h; for (const k of ['scene', 'joined', 'mist', 'bloom', 'back']) if (t[k]) gl.deleteTexture(t[k]);
      t.back = mk(Math.max(1, w >> 1), Math.max(1, h >> 1), { mip: true }); t.scene = mk(w, h); t.joined = mk(w, h); const q = Math.min(.5, 420 / Math.max(W, H)) * Math.sqrt(pace.scale); mw = Math.max(2, Math.round(W * q)); mh = Math.max(2, Math.round(H * q)); t.mist = mk(mw, mh, { near: true }); t.bloom = mk(Math.max(1, w >> 2), Math.max(1, h >> 2), { mip: true });
      samples = d < 1.5 ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : 0; gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo); for (const [b, f, a] of [[colB, gl.RGBA16F, gl.COLOR_ATTACHMENT0], [depB, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); }
    }

    // ---- flying
    let time = 0, at = goal, vel = 0, self = 0, eye = [0, 0, 0], cam = new Float32Array(9), VP = new Float32Array(16), tan = [1, 1], look = [0, 0], lookTo = [0, 0], over = false, lampOn = 0, ghost = [0, 0], lamp = [0, 0, 6], lv = [0, 0, 0], lampSet = false, frameNo = 0; const pt = [0, 0];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    function aim() {
      const q = calm.matches ? 0 : 1, z = at * END + self; eye = [pathX(z) + q * Math.sin(time * .21) * .13, pathY(z) + q * Math.sin(time * .33 + 1) * .09, z]; const zz = z + 9; const f = unit([pathX(zz) - eye[0] + look[0] * 1.5, pathY(zz) - eye[1] + look[1] * 1.0 + .25, 9]), roll = q * (-(pathX(z + 6) - 2 * pathX(z + 3) + pathX(z)) * .35 + Math.sin(time * .17) * .008), r0 = unit(crs([0, 1, 0], f)), u0 = crs(f, r0), c = Math.cos(roll), s = Math.sin(roll), r = r0.map((v, i) => v * c + u0[i] * s), u = u0.map((v, i) => v * c - r0[i] * s); cam.set([...r, ...u, ...f]);
      const a = W / H, fy = Math.tan((a < .8 ? 34 : 27) * Math.PI / 180); tan = [fy * a, fy]; const n = .12, F = 130, A = (F + n) / (F - n), B = -2 * F * n / (F - n); VP.set([r[0] / tan[0], u[0] / tan[1], f[0] * A, f[0], r[1] / tan[0], u[1] / tan[1], f[1] * A, f[1], r[2] / tan[0], u[2] / tan[1], f[2] * A, f[2], -dot(r, eye) / tan[0], -dot(u, eye) / tan[1], -dot(f, eye) * A + B, -dot(f, eye)]);
    }
    function step(dt) {
      if (!paused) { time += dt * (calm.matches ? .3 : 1); if (o.drift && !target && !calm.matches) goal = .5 - .5 * Math.cos((phase += dt / 70 * Math.PI)); }
      if (calm.matches) at += (goal - at) * (1 - Math.exp(-dt * 9)); else { vel += ((goal - at) * 15 - vel * 7.8) * dt; at += vel * dt; }
      for (let i = 0; i < 2; i++) { look[i] += ((over ? lookTo[i] : 0) - look[i]) * (1 - Math.exp(-dt * 2.2)); ghost[i] = i ? .15 + Math.sin(time * .43) * .30 : Math.sin(time * .29 + .5) * .55; }
      aim(); const g = over ? pt : ghost, D = over ? 5.2 : 6.4, r = [0, 1, 2].map(i => cam[i] * g[0] * tan[0] + cam[3 + i] * g[1] * tan[1] + cam[6 + i]); let want = eye.map((v, i) => v + r[i] * D);
      { const c = [pathX(want[2]), pathY(want[2])], dx = want[0] - c[0], dy = want[1] - c[1], l = Math.hypot(dx, dy), m = 3.6; if (l > m) want = [c[0] + dx / l * m, c[1] + dy / l * m, want[2]]; }   // keep it out of the rock
      if (!lampSet) { lamp = want; lampSet = true; } for (let i = 0; i < 3; i++) { lv[i] += ((want[i] - lamp[i]) * 70 - lv[i] * 13) * dt; lamp[i] += lv[i] * dt; } lampOn += ((over ? 1 : .55) - lampOn) * (1 - Math.exp(-dt * 3));
    }
    let phase = Math.acos(1 - 2 * goal);
    function draw() {
      if (!t.scene || gl.isContextLost()) return; aim(); sortGems(eye[2]); const fl = calm.matches ? 1 : 1 + .05 * Math.sin(time * 7.3) * Math.sin(time * 3.1), near = big.map(g => { const p = lamp.map((v, i) => v - g.root[i]), u = Math.max(0, Math.min(g.L, dot(p, g.dir))); return [Math.hypot(...p.map((v, i) => v - g.dir[i] * u)), g]; }).sort((a, b) => a[0] - b[0]).slice(0, 8), A = new Float32Array(32), B = new Float32Array(32); near.forEach(([d, g], i) => { A.set([...g.root, d < g.r * 1.3 ? 0 : g.r], i * 4); B.set([...g.end, 0], i * 4); });
      const shared = { uVP: VP, uEye: eye, uVol: t.vol, uLamp: [...lamp, 5.2 * lampOn * fl], uLampC: o.lamp, uCapA: A, uCapB: B, uTime: time };
      gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 90); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const gems = { ...shared, uPl: new Float32Array(PLANES.flat()), uPulse: calm.matches ? 1 : 1 + .10 * Math.sin(time * .55), uWarm: o.warm, uCool: o.cool }, drawGems = (from, n, see) => { if (n < 1) return; use(P.gem, { ...gems, uSee: see, uBack: t.back }); gl.bindVertexArray(gemVao); gl.bindBuffer(gl.ARRAY_BUFFER, gemVao.b); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 64, from * 64 + i * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 7, n); };
      // far beams and rock first; that picture is what the near beams bend
      drawGems(nearN, shown - nearN, 0); use(P.rock, { ...shared, uTile: t.tile }); gl.bindVertexArray(rockVao); gl.drawElements(gl.TRIANGLES, cave.ix.length, gl.UNSIGNED_INT, 0); resolve(); pass(P.shrink, t.back, { uT: t.scene }); mips(t.back); gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); drawGems(0, nearN, 1);
      const px = canvas.height / tan[1] / 2; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); use(P.dust, { ...shared, uPx: px }); gl.bindVertexArray(dustVao); gl.drawArrays(gl.POINTS, 0, DUST); use(P.orb, { ...shared, uPx: px }); gl.bindVertexArray(null); gl.drawArrays(gl.POINTS, 0, 1); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      resolve();
      pass(P.mist, t.mist, { ...shared, uScene: t.scene, uCam: cam, uTan: tan, uNoise: t.noise, uThick: o.mist, uFrame: calm.matches || paused ? 0 : frameNo++ % 8 }); pass(P.join, t.joined, { uScene: t.scene, uMist: t.mist, uMs: [mw, mh] }); pass(P.down, t.bloom, { uT: t.joined, uCut: .7 }); mips(t.bloom); pass(P.grade, null, { uT: t.joined, uB: t.bloom, uRes: [canvas.width, canvas.height], uTime: time, uExp: 1.3 });
    }

    function resolve() { gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.scene, 0); gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    let raf = 0, last = 0, seen = true, manual = false, busy = 0; const moving = () => Math.abs(goal - at) > .0006 || Math.abs(vel) > .002 || busy > 0;
    function frame(now) { raf = requestAnimationFrame(frame); const go = moving(); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) layout(); const d = Math.min(raw, .034); busy -= raw; step(d / 2); step(d / 2); draw(); if (paused && !moving() && pace.calm) wake(); }
    function wake() { const on = seen && !document.hidden && !dead && !manual && !gl.isContextLost() && (!paused || moving() || !pace.calm); if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const place = (x, y) => { pt[0] = x * 2 - 1; pt[1] = 1 - y * 2; lookTo = calm.matches ? [0, 0] : [...pt]; over = true; busy = 1.2; wake(); }, move = e => { const r = element.getBoundingClientRect(); place((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, leave = () => { over = false; busy = 1.5; };
    const src = target ? window : element; src.addEventListener('pointermove', move, { passive: true }); src.addEventListener('pointerdown', move, { passive: true }); element.addEventListener('pointerleave', leave); document.documentElement.addEventListener('pointerleave', leave);
    const ro = new ResizeObserver(() => { layout(); if (!raf) draw(); }), io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }), vis = () => wake(), lost = e => { e.preventDefault(); wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${o.fallback}")`; }, back = () => { for (const x of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic']) gl.getExtension(x); canvas.style.visibility = ''; element.style.backgroundImage = ''; setup(); layout(); wake(); if (!raf) draw(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    layout(); ro.observe(element); io.observe(element); wake();
    /** Step the clock by hand: for tests and frame-exact recording. */
    api.advance = (s, paint = true) => { manual = true; wake(); const n = Math.max(1, Math.ceil(s / .012)); for (let i = 0; i < n; i++) step(s / n); if (paint) draw(); }; api.resume = () => { manual = false; wake(); }; api.hand = (x, y) => { if (x === null) over = false; else place(x, y); }; api.jump = p => { goal = at = clamp(p); vel = 0; lampSet = false; phase = Math.acos(1 - 2 * goal); }; api.count = () => [cave.gems.length, shown];
    return { wake, destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', lost); src.removeEventListener('pointermove', move); src.removeEventListener('pointerdown', move); element.removeEventListener('pointerleave', leave); document.documentElement.removeEventListener('pointerleave', leave); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}

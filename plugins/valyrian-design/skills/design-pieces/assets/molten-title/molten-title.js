/**
 * Molten title: any words, poured as liquid metal into a sand mould.
 *
 * The trick: before anything is drawn, a shortest-path search walks the channels of
 * the mould from the pouring cup and writes down when metal would reach every point.
 * Pouring is then one clock compared with that map, so metal turns corners, splits at
 * junctions and creeps along each stroke of any letter in any font. Heat lives in a
 * small simulation beside it (cooling, spreading, slopping waves), and everything ends
 * up as one height map that a single shader walks, lights and shadows.
 */

const VERT = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }
// colour of hot metal, 0 cold to 1 pouring heat
vec3 heat(float t){ t = max(t,0.); return vec3(2.5*pow(t,2.4),.80*pow(t,4.2),.09*pow(t,9.)); }
const float DEPTH = .135, BENCH = -.27, RIM = .055;
`;

// ---- bake: everything about the mould that never changes
const BASE = `${HEAD}
layout(location=0) out vec4 o; layout(location=1) out vec4 m; uniform sampler2D uMap; uniform vec2 uExt;
void main(){ vec2 p = (vUv*2.-1.)*uExt;
  // damp sand: grain, small clods, a few pits, and the strokes of the board that levelled it
  mat2 R1 = mat2(.8,.6,-.6,.8); float grain = vn(R1*p*330.)*.45+vn(p*R1*190.+7.)*.35+vn(p*97.)*.2, clod = fbm(R1*p*17.);
  float strike = vn(vec2(p.x*.7+p.y*.3,p.y*34.-p.x*9.));
  float h = (grain-.5)*.0085+(clod-.5)*.0085+(fbm(p*4.)-.5)*.012+(strike-.5)*.0030-smoothstep(.62,.80,fbm(R1*p*21.+3.))*.007;
  vec4 t = texture(uMap,vUv);                                       // letter distance, runner distance, arrival time
  o = vec4(h,t.r+(vn(p*75.)-.5)*.0050,t.g+(vn(p*48.)-.5)*.0075,t.b);
  mat2 R = mat2(.8,.6,-.6,.8); float lumps = fbm(p*5.+11.)*.62+smoothstep(.50,.72,fbm(R*p*19.))*.20+fbm(p*R*50.)*.30;
  // skin of a sand casting: orange peel at two sizes and the odd blow hole
  float peel = fbm(R*p*52.)*.55+vn(p*R*150.+9.)*.30+fbm(p*13.)*.35-smoothstep(.70,.80,fbm(R*p*24.+20.))*.45;
  m = vec4(lumps,clamp(peel,0.,1.),fbm(p*3.2+31.),grain); }`;

// ---- heat and slop. r = heat, g = wave height, b = wave speed, a = how set the surface is
const SIM = `${HEAD}
out vec4 o; uniform sampler2D uS, uBase; uniform vec2 uExt, uPx; uniform float uClock, uDt, uDrain, uCalm, uCool; uniform vec3 uHand; uniform vec2 uPush; uniform float uWarm;
void main(){ vec2 p = (vUv*2.-1.)*uExt; vec4 s = texture(uS,vUv), b = texture(uBase,vUv); float d = max(b.g,b.b);
  vec4 l = texture(uS,vUv-vec2(uPx.x,0)), r = texture(uS,vUv+vec2(uPx.x,0)), e = texture(uS,vUv-vec2(0,uPx.y)), t = texture(uS,vUv+vec2(0,uPx.y));
  float inside = smoothstep(-.004,.004,d), since = uClock-b.a;
  if(inside<.01){ o = vec4(s.r*exp(-uDt*2.),0.,0.,0.); return; }
  float T = s.r+((l.r+r.r+e.r+t.r)*.25-s.r)*min(1.,uDt*9.);
  // thin metal and edges lose heat first
  float thin = .7+1.1*exp(-max(d,0.)*32.); T -= uDt*uCool*thin*(.022+.175*T*T)*step(0.,since);
  float fresh = step(0.,since)*smoothstep(1.7,.2,since); T = max(T,fresh*1.03);
  if(b.g<b.b && uDrain>0.) T -= uDt*.35*uDrain;                       // the runner empties and cools at once
  if(since<0.) T = 0.;
  float hd = length(p-uHand.xy); T += uDt*(uHand.z*4.2*exp(-hd*hd/.030)+uWarm*.55*(1.-T))*step(.6,since)*step(0.,b.g)*max(0.,1.06-T)*2.;
  // waves only where it is still liquid
  float liq = smoothstep(.50,.80,T); vec4 q = vec4(l.g,r.g,e.g,t.g); float w = s.g, v = s.b;
  v += ((q.x+q.y+q.z+q.w)*.25-w)*uDt*620.; v *= exp(-uDt*(1.6+(1.-liq)*26.)); 
  v += exp(-since*since*26.)*step(0.,since)*uDt*.30*(vn(p*24.+uClock*3.)-.35)*uCalm;
  v += uHand.z*exp(-hd*hd/.0045)*dot(uPush,normalize(p-uHand.xy+1e-4))*uDt*1.3*uCalm;
  w = clamp(w+v*uDt*7.,-.02,.02)*inside*exp(-uDt*.4);
  o = vec4(clamp(T,0.,1.08),w,v,1.); }`;

// ---- compose: the present shape of sand and metal in one map
// r = height, g = metal, b = hot liquid, a = skin
const SHAPE = `${HEAD}
out vec4 o; uniform sampler2D uBase, uMat, uS; uniform vec2 uExt, uHalf; uniform float uClock, uShake, uDrain, uTime;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ vec2 p = (vUv*2.-1.)*uExt; vec4 b = texture(uBase,vUv), m = texture(uMat,vUv), s = texture(uS,vUv);
  float d = b.g, rd = b.b, since = uClock-b.a, T = s.r, wall = box(p,uHalf,.06);
  float cav = smoothstep(-.007,.009,d), run = smoothstep(-.012,.030,rd);
  float z = b.r-cav*(DEPTH-.004*m.g)-(1.-cav)*run*.060;
  // sand heaps a little at the lip of a cut
  z += .006*exp(-abs(d+.012)*90.)*(1.-cav)+.004*exp(-abs(rd+.015)*80.)*(1.-cav);
  // knocking out: the sand lets go in clods and settles low around the letters
  float loose = clamp(uShake*1.7-m.b*.9+.12,0.,1.); loose = loose*loose*(3.-2.*loose);
  float low = -.112+(m.r-.5)*.050+b.r*.7+.022*exp(min(d,0.)*20.)+.030*smoothstep(-.22,.0,wall)*m.r;
  float shiver = (vn(p*60.+floor(uTime*40.)*7.)-.5)*.022*sin(3.14159*clamp(loose,0.,1.));
  z = mix(z,low,loose)+shiver*(1.-cav);
  // metal: a thin tongue first, then the level comes up
  float in_ = smoothstep(-.003,.004,d), rn = smoothstep(.000,.007,rd)*(1.-in_);
  float edge = since-(vn(p*30.)-.5)*.10, on = step(0.,edge);
  float up = 1.-exp(-max(edge,0.)*1.9); float nose = 1.-exp(-max(edge,0.)*26.);
  float level = mix(-DEPTH+.012+.030*nose,-.004,up);
  float round_ = .030*(1.-exp(-max(d,0.)*26.))-.022*exp(-max(d,0.)*80.);   // surface tension, then a rounded shoulder
  float liq = smoothstep(.46,.80,T), set = 1.-liq;
  float ring = sin(b.a*34.+m.b*9.+m.r*3.)*.5+.5;                         // creases where the skin was dragged
  float solid = (m.g-.5)*.0068*set+(ring*ring-.4)*.0014*set-.0050*set*smoothstep(.02,.07,d);
  float mh = level+round_*min(1.,.35+up)+s.g*.9+solid;
  float rh = mix(-.058,-.022,up)-uDrain*.055+.010*min(1.,rd*30.)+s.g*.6;
  float metal = in_*on; z = mix(z,max(z,mh),metal); float rm = rn*on*step(uDrain,.92)*(1.-loose); z = mix(z,max(z,rh),rm); metal = max(metal,rm*step(z-.0005,rh));
  // skin: dark oxide that floats in plates and closes over as heat goes
  vec2 fl = p+vec2(vn(p*3.+uTime*.10),vn(p*3.+9.-uTime*.08))*.10; float cell = fbm(fl*15.)*.62+fbm(fl*46.)*.38;
  float skin = smoothstep(T-.09,T+.10,cell*.95+.40)*metal*mix(.25,1.,smoothstep(.0,.05,max(d,rd)+.02*T));
  o = vec4(z,metal,T*metal,skin); }`;

// normal map and the light the metal gives off
const RELIEF = `${HEAD}
layout(location=0) out vec4 n; layout(location=1) out vec4 e; uniform sampler2D uH, uMat; uniform vec2 uSize; uniform vec3 uCup; uniform vec2 uExt;
void main(){ vec2 px = 1./vec2(textureSize(uH,0)); vec4 c = texture(uH,vUv);
  float l=texture(uH,vUv-vec2(px.x,0)).r, r=texture(uH,vUv+vec2(px.x,0)).r, b=texture(uH,vUv-vec2(0,px.y)).r, t=texture(uH,vUv+vec2(0,px.y)).r;
  vec2 g = vec2(r-l,t-b)/(2.*px*uSize); vec3 N = normalize(vec3(-g,1.));
  float av = 0.; for(int i=0;i<14;i++){ float a = float(i)*2.4, q = 2.+float(i)*2.3; av += textureLod(uH,vUv+vec2(cos(a),sin(a))*q*px,1.).r; }
  float ao = clamp(1.-(av/14.-c.r)*13.,.12,1.15)/1.15;
  float T = c.b-c.a*(.24+.22*(1.-c.b)); vec4 m = texture(uMat,vUv); vec3 em = heat(T)*c.g*mix(1.,.35+1.25*m.g,smoothstep(.85,.45,c.b)); vec2 p = (vUv*2.-1.)*uExt; float q = length(p-uCup.xy); em += heat(1.05)*uCup.z*exp(-q*q/.0016);
  n = vec4(N.xy*.5+.5,ao,c.a); e = vec4(em,c.g); }`;

// ---- the picture
const MAIN = `${HEAD}
out vec4 o; uniform sampler2D uH, uN, uE, uMat, uBase; uniform vec2 uExt, uHalf; uniform vec3 uEye; uniform mat3 uCam; uniform vec2 uTan; uniform float uIron, uTime, uShake; uniform vec4 uStream; uniform vec3 uSand; uniform float uLit;
const vec3 KEY = normalize(vec3(-.62,.62,.62));
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec2 uvOf(vec2 p){ return p/uExt*.5+.5; }
// flask: an iron box with a rounded lip, standing on the bench
float rim(vec2 p){ float w = abs(box(p,uHalf+.040,.09))-.040; return w; }
float top(vec2 p){ float w = rim(p); float in_ = box(p,uHalf,.06); float z = in_<0. ? textureLod(uH,uvOf(p),0.).r : BENCH; if(w<.012) z = max(z,mix(RIM,RIM-.030,smoothstep(-.020,.012,w))-step(.004,w)*.3); return z; }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
float floor_(vec2 p){ float c = abs(fbm(p*1.3+20.)-.5); return fbm(p*5.)*.6+fbm(p*31.)*.4-.20*smoothstep(.007,.0,c)*smoothstep(.45,.6,fbm(p*.9+3.)); }
// what polished metal sees: one tall window of light behind the bench, a strip to the right, a brown room
float card(vec3 r, vec3 c, vec3 u, vec3 v, vec2 s, float k){ vec3 n = normalize(c); float q = dot(r,n); if(q<=0.) return 0.; vec3 h = r/q*length(c)-c; vec2 e = abs(vec2(dot(h,u),dot(h,v)))-s; vec2 w = smoothstep(vec2(k),vec2(-k),e); return w.x*w.y; }
vec3 room(vec3 r, float k){ vec3 c = mix(vec3(.050,.038,.030),vec3(.13,.125,.125),smoothstep(-.3,.9,r.z));
  c += vec3(1.,.93,.83)*5.6*card(r,vec3(-1.0,2.1,2.0),normalize(vec3(2.1,1.,0.)),normalize(vec3(-.4,-.85,1.1)),vec2(1.35,.62),.10+k*1.7)/(1.+k*1.4);
  c += vec3(.62,.78,1.)*1.7*card(r,vec3(2.6,.2,1.1),vec3(0,1,0),vec3(-.39,0,.92),vec2(1.5,.16),.06+k)/(1.+k*2.); return c; }
void main(){
  vec2 s = (vUv*2.-1.)*uTan; vec3 rd = normalize(uCam*vec3(s,-1.)); vec3 ro = uEye;
  float t0 = (RIM+.004-ro.z)/rd.z, t1 = (BENCH-ro.z)/rd.z; vec3 col; float t = t1;
  // walk down through the height map, then close in on the surface
  const int N = 44; float dt = (t1-t0)/float(N), prev = t0; bool hit = false; vec2 pa = ro.xy+rd.xy*t0; float o0 = box(pa,uHalf+.10,.12), o1 = box(ro.xy+rd.xy*t1,uHalf+.10,.12);
  if(min(o0,o1)<.0){ for(int i=1;i<=N;i++){ float q = t0+dt*float(i); vec3 P = ro+rd*q; if(top(P.xy)>=P.z){ float a = prev, b = q; for(int j=0;j<6;j++){ float mI = (a+b)*.5; vec3 M = ro+rd*mI; if(top(M.xy)>=M.z) b = mI; else a = mI; } t = b; hit = true; break; } prev = q; } }
  vec3 P = ro+rd*t, V = -rd; vec2 p = P.xy, uv = uvOf(p); float in_ = box(p,uHalf,.06), w = rim(p); bool flask = w<.013&&P.z>BENCH+.004, bench = !flask&&in_>=0.;
  vec4 nm = texture(uN,uv), mt = texture(uMat,uv), hh = textureLod(uH,uv,0.); vec2 g = nm.xy*2.-1.; vec3 N_ = vec3(g,sqrt(max(1.-dot(g,g),.03))); float ao = nm.z*1.15, metal = 0., wetness = 0.; vec3 alb, F0 = vec3(.035), em = vec3(0.); float rough = .9;
  if(flask){ // cast lip, worn bright along the edge
    vec2 e = vec2(.004,0.); vec2 gr = normalize(vec2(rim(p+e)-rim(p-e),rim(p+e.yx)-rim(p-e.yx))+1e-5); float sideWall = smoothstep(RIM-.030,RIM-.040,P.z); float bend = smoothstep(-.026,.010,w);
    vec2 fp = sideWall>.5 ? vec2(p.x+p.y,P.z) : p; float n = fbm(fp*22.), n2 = fbm(fp*90.); vec2 bump = vec2(fbm(p*42.)-.5,fbm(p*42.+5.)-.5)*.42+vec2(vn(p*9.)-.5,vn(p*9.+5.)-.5)*.16; N_ = normalize(vec3(gr*mix(bend*.95,3.,sideWall)+bump,1.-sideWall*.85));
    float wear = smoothstep(.25,.95,bend+n*.45-.25)*(1.-sideWall); float rust = smoothstep(.46,.74,fbm(fp*7.+3.)+.12*sideWall); metal = mix(.75,.15,rust); alb = mix(vec3(.035,.032,.031),vec3(.16,.070,.032),rust*.8)*(.6+.8*n); F0 = mix(vec3(.10,.095,.09),vec3(.42,.39,.36),wear); rough = mix(.62,.36,wear)+.12*n2; ao = 1.; }
  else if(bench){ // worn stone floor, a little spilt sand near the box
    float a0 = floor_(p); vec2 e = vec2(.006,0.); N_ = normalize(vec3((a0-floor_(p+e))*.020/e.x,(a0-floor_(p+e.yx))*.020/e.x,1.)); float od = max(box(p,uHalf+.08,.10),0.);
    alb = mix(vec3(.105,.108,.112),vec3(.215,.215,.210),a0)*(.75+.5*fbm(p*1.7+4.)); float veil = exp(-od*4.5)*.55+fbm(p*2.2+8.)*.55-.42; float gr = fbm(p*95.); float sd = smoothstep(.0,.35,veil+(gr-.5)*.9)*.75; alb = mix(alb,uSand*(.5+.6*gr),sd); N_ = normalize(N_+vec3(vn(p*120.)-.5,vn(p*120.+4.)-.5,0.)*.5*sd);
    rough = mix(.55,.95,sd); ao = mix(.22,1.,smoothstep(-.02,.42,od)); }
  else { float mk = smoothstep(.35,.65,hh.g); float damp = mt.b;
    vec3 sand = uSand*(.62+.62*mt.a)*(.80+.40*damp); sand *= mix(1.,.72,smoothstep(.02,-.10,P.z)*(1.-uShake)); 
    vec4 ba = texture(uBase,uv); float burnt = smoothstep(-.085,.0,max(ba.g,ba.b-.02))*uLit; sand = mix(sand,vec3(.050,.040,.034)*(.6+.8*mt.a),burnt*.78);     // binder burns black against the metal
    sand *= .82+.36*step(.93,h21(floor(p*420.)));                                                        // quartz
    // cooled metal
    float peel = mt.g, high = smoothstep(-.03,.022,P.z+peel*.010), patina = smoothstep(.42,.68,fbm(p*5.+2.)*.65+peel*.35);
    vec3 fB = mix(vec3(.26,.125,.052),vec3(.95,.54,.23),clamp(high*.75+.35*peel-.38*patina,0.,1.)), fI = mix(vec3(.13,.122,.118),vec3(.52,.50,.475),clamp(high*.65+.35*peel-.30*patina,0.,1.)); vec3 fM = mix(fB,fI,uIron);
    fM = mix(fM,fM*vec3(.62,.62,.95),.35*smoothstep(.35,.0,ba.g*9.)*(1.-uIron*.4));                     // straw and blue from the heat near thin edges
    float T = hh.b, liq = smoothstep(.50,.82,T)*(1.-nm.w); alb = mix(sand,vec3(.012),mk); F0 = mix(vec3(.03),mix(fM,vec3(.75,.62,.50),liq),mk); rough = mix(.93,mix(.50+.20*peel+.12*patina,.16,liq),mk); metal = mk; em = texture(uE,uv).rgb*mk/max(hh.g,.5); }
  // shadow of the sand, lip and letters
  float sh = 1.; { vec3 S = P+N_*.004; float far = (RIM+.004-S.z)/KEY.z; float mn = 1.; if(far>0.&&(in_<.35)) for(int i=1;i<=18;i++){ float f = float(i)/18.; f *= f; vec3 Q = S+KEY*far*f; float gap = Q.z-top(Q.xy); mn = min(mn,(bench?1.:.5)+gap/((bench?.05:.012)+.30*far*f)); } sh = smoothstep(0.,1.,mn); }
  float nl = max(dot(N_,KEY),0.), nv = clamp(dot(N_,V),.04,1.); vec3 H = normalize(KEY+V); float nh = max(dot(N_,H),0.), vh = max(dot(V,H),0.); vec3 KEYC = vec3(1.,.90,.76)*3.0;
  // a pool of light on the bench, falling away to the corners
  float pool = 1./(1.+.10*pow(length(p-vec2(-.35,.35)),3.));
  vec3 R = reflect(-V,N_), fr = F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.); vec3 spec = room(R,rough*rough)*fr*mix(.35,1.,sh)*min(1.,ao+.15);
  vec3 amb = mix(vec3(.12,.11,.115),vec3(.38,.365,.365),N_.z*.5+.5)*ao; amb += vec3(.20,.27,.36)*max(dot(N_,normalize(vec3(.9,.1,.35))),0.)*ao;
  col = alb*(1.-metal*.9)*(KEYC*nl*sh+amb)*pool + spec*pool + fr*ggx(nh,max(rough*rough,.03))*.25*nl*sh*KEYC*pool*(.25+metal);
  // what the hot metal throws on everything near it: the light map read at coarse levels, shifted along the normal
  { vec2 k = N_.xy*.045/uExt; vec2 u = clamp(uv,.002,.998); vec3 gl = textureLod(uE,u+k,3.).rgb*.34+textureLod(uE,u+k*2.,4.3).rgb*.46+textureLod(uE,u+k*4.,5.6).rgb*.42+textureLod(uE,u,7.).rgb*.22; float inUv = smoothstep(.30,.0,max(box(p,uExt*.98,.1),0.)); gl *= inUv*vec3(1.,.72,.5); float depthIn = bench ? .16 : 1.; col += (alb*(1.-metal*.8)*1.35+fr*.16)*gl*depthIn*(.35+.65*ao); }
  col += em;
  // the falling stream
  if(uStream.w>.001){ vec3 A = vec3(uStream.xy,-.03), D = normalize(vec3(.10,.34,1.)); vec3 q = ro-A; float b = dot(rd,D), d1 = dot(rd,q), e1 = dot(D,q), den = 1.-b*b; float sr = (b*e1-d1)/den, sd = (e1-b*d1)/den; vec3 C = ro+rd*sr-(A+D*sd); float rr = length(C);
    float rad = uStream.z*(.024+.018*exp(-max(sd,0.)*9.))*(1.+.16*sin(sd*21.+uTime*31.)*exp(-sd*.8)+.22*(vn(vec2(sd*7.+uTime*13.,3.))-.5)); float lit = smoothstep(rad,rad*.80,rr)*step(-.01,sd); float cr = clamp(rr/rad,0.,1.); vec3 hot = heat(1.06-.13*cr*cr-.10*vn(vec2(sd*14.+uTime*22.,cr*3.)));
    col = mix(col,hot,lit*uStream.w); }
  o = vec4(col,1.); }`;

const SPARK_V = `#version 300 es
in vec4 s; uniform mat4 uVP; uniform float uPx; out float vT; void main(){ gl_Position = uVP*vec4(s.xyz,1.); gl_PointSize = max(1.,uPx*(.35+.65*s.w)/gl_Position.w); vT = s.w; }`;
const SPARK_F = `#version 300 es
precision highp float; in float vT; out vec4 o; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,.1,r); o = vec4(vec3(9.,3.6,.8)*pow(vT,1.6)*a,0.); }`;

const DOWN = `${HEAD} out vec4 o; uniform sampler2D uT; uniform float uCut; void main(){ vec2 px = .5/vec2(textureSize(uT,0)); vec3 c = vec3(0.); for(int i=0;i<4;i++){ c += min(max(textureLod(uT,vUv+px*2.*vec2(i&1,i>>1)-px,0.).rgb,vec3(0.)),vec3(12.)); } c *= .25; float l = max(c.r,max(c.g,c.b)); o = vec4(c*smoothstep(uCut,uCut*3.,l),1.); }`;
const GRADE = `${HEAD} out vec4 o; uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uTime, uHaze;
vec3 aces(vec3 v){ const mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v = a*v; v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
// edge smoothing on squeezed colour, so hot edges do not stay jagged
vec3 sq(vec2 u){ vec3 c = textureLod(uT,u,0.).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
vec3 smooth_(vec2 u){ vec2 p = 1./uRes; const vec3 L = vec3(.3,.59,.11); vec3 m = sq(u); float a = dot(sq(u+vec2(-p.x,p.y)),L), b = dot(sq(u+p),L), c = dot(sq(u-p),L), d = dot(sq(u+vec2(p.x,-p.y)),L), e = dot(m,L), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d)));
  if(hi-lo>max(.02,hi*.12)){ vec2 g = vec2((c+d)-(a+b),(a+c)-(b+d)); g = clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-6.,6.)*p; vec3 A = .5*(sq(u+g*-.1667)+sq(u+g*.1667)), B = A*.5+.25*(sq(u-g*.5)+sq(u+g*.5)); float l = dot(B,L); m = l<lo||l>hi ? A : B; }
  return m/max(1.-max(m.r,max(m.g,m.b)),.02); }
void main(){ vec2 uv = vUv, as = vec2(uRes.x/uRes.y,1.);
  // air shivering over the heat
  float hot = dot(textureLod(uB,uv-vec2(0,.03),3.5).rgb,vec3(.5)); vec2 wob = vec2(vn(uv*as*34.-vec2(0,uTime*2.6)),vn(uv*as*34.+9.-vec2(0,uTime*2.9)))-.5; uv += wob*uHaze*.0052*min(hot*1.6,1.);
  vec3 c = smooth_(uv); vec3 b = textureLod(uB,uv,0.).rgb*.05+textureLod(uB,uv,1.5).rgb*.05+textureLod(uB,uv,3.).rgb*.06+textureLod(uB,uv,4.5).rgb*.08+textureLod(uB,uv,6.).rgb*.06; c += b;
  // a little smoke, only visible where something lights it
  float sm = fbm(uv*as*vec2(3.2,2.1)+vec2(uTime*.03,-uTime*.16)); c += textureLod(uB,uv-vec2(0,.10),5.).rgb*smoothstep(.42,.80,sm)*.16*uHaze;
  vec2 v = vUv-.5; c *= 1.-.62*smoothstep(.12,.62,dot(v,v)*1.7); c = aces(c*1.12); c = mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  o = vec4(c+(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.022,1.); }`;

const CSS = `
.mt{position:relative;overflow:hidden;touch-action:pan-y;background:#1b1512 center/cover no-repeat;color:#eadbc8}
.mt>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mt-text{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mt-pour{position:absolute;left:50%;bottom:clamp(14px,3.4%,34px);transform:translateX(-50%);min-height:44px;padding:0 18px;border:0;background:none;color:inherit;font:inherit;font-size:17px;cursor:pointer;opacity:.82;text-decoration:underline;text-decoration-color:#eadbc866;text-underline-offset:6px;text-decoration-thickness:1px;text-shadow:0 1px 6px #000}
.mt-pour:hover{opacity:1;text-decoration-color:currentColor}
.mt-pour:focus-visible{opacity:1;outline:2px solid #ffb066;outline-offset:1px;border-radius:3px;text-decoration:none}
.mt.flat .mt-text{inset:16% 8%;width:auto;height:auto;clip-path:none;white-space:normal;display:grid;place-items:center;text-align:center;font-weight:900;font-size:clamp(32px,9vw,110px);line-height:1;color:transparent;background:linear-gradient(#f0c587,#a5682f 55%,#5d3516);background-clip:text;-webkit-background-clip:text}`;

function edt1d(f, d, v, z, n) {
  v[0] = 0; z[0] = -1e20; z[1] = 1e20; let k = 0;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; const r = v[i]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1d(f, d, v, z, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1d(f, d, v, z, w); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
}
/** Signed distance in pixels, positive inside, from an antialiased RGBA drawing. */
function signed(px, w, h) {
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const c = px[i * 4] / 255; a[i] = c <= 0 ? 0 : c >= 1 ? 1e10 : Math.max(0, c - .5) ** 2; b[i] = c >= 1 ? 0 : c <= 0 ? 1e10 : Math.max(0, .5 - c) ** 2; }
  edt(a, w, h); edt(b, w, h); for (let i = 0; i < w * h; i++) a[i] -= b[i]; return a;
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
 * options: { text, font='900 1em Georgia, serif', metal='bronze'|'iron', sand=[r,g,b] linear, tag='h1',
 *            autoplay=true, pourTime=4.6, coolRate=1, pourText='Pour it again' }
 * api:     pour(), finish() (jump to the cold casting), setText(text), setMetal(name), state, destroy()
 * events:  pour, cast (mould full), cooled   (all bubble)
 */
export function mount(element, options = {}) {
  const o = { text: 'Born of fire', font: '900 1em Georgia, serif', letterSpacing: .02, metal: 'bronze', sand: [.56, .355, .185], tag: 'h1', autoplay: true, pourTime: 4.6, coolRate: 1, pourText: 'Pour it again', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  element.classList.add('mt');
  const css = document.createElement('style'); css.textContent = CSS;
  const real = document.createElement(o.tag); real.className = 'mt-text'; real.textContent = o.text;
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mt-pour'; btn.textContent = o.pourText;
  element.append(css, canvas, real, btn);
  let dead = false, engine = null, state = 'empty';
  const say = (name, st) => { state = st; element.dataset.state = st; element.dispatchEvent(new CustomEvent(name, { detail: { text: o.text }, bubbles: true })); };
  btn.addEventListener('click', () => api.pour());
  const api = {
    get state() { return state; }, pour() { engine?.pour(); }, finish() { engine?.finish(); },
    setText(t) { o.text = t; real.textContent = t; engine?.bake(); engine?.pour(); }, setMetal(m) { o.metal = m; engine?.wake(); },
    destroy() { dead = true; engine?.destroy(); [css, canvas, real, btn].forEach(n => n.remove()); element.classList.remove('mt', 'flat'); delete element.dataset.state; },
  };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('OES_texture_float_linear')) { canvas.remove(); btn.hidden = true; element.classList.add('flat'); return api; }
  engine = start(); return api;

  function start() {
    let P, vao, sparkVao, sparkBuf, fbo, tex = {}, half = [1, 1], ext = [1, 1], cup = [0, 0], tEnd = 1;
    const link = (vs, fs, attr) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
      gl.bindAttribLocation(p, 0, attr); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    const F16 = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], B8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    const mk = (w, h, f, data = null, mip = false) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D); t.w = w; t.h = h; return t; };
    const mips = t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); };
    /** Run a full-screen program into one or two textures (or the page). */
    function pass(prog, out, set) {
      const list = out ? [].concat(out) : []; gl.bindFramebuffer(gl.FRAMEBUFFER, out ? fbo : null);
      if (out) { for (let i = 0; i < 2; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, list[i] || null, 0); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, list[0].w, list[0].h); } else gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog.p); let unit = 0; for (const k in set) { const l = prog.u[k], v = set[k]; if (!l) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); } else if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v); else gl[`uniform${v.length}fv`](l, v); }
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const SPARKS = 90, sp = new Float32Array(SPARKS * 4), sv = new Float32Array(SPARKS * 4);
    function setup() {
      P = { base: link(VERT, BASE, 'a'), sim: link(VERT, SIM, 'a'), shape: link(VERT, SHAPE, 'a'), relief: link(VERT, RELIEF, 'a'), main: link(VERT, MAIN, 'a'), down: link(VERT, DOWN, 'a'), grade: link(VERT, GRADE, 'a'), spark: link(SPARK_V, SPARK_F, 's') };
      fbo = gl.createFramebuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      sparkVao = gl.createVertexArray(); gl.bindVertexArray(sparkVao); sparkBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, sp.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); tex = {};
    }
    setup();

    // ---- camera: leaning over the bench
    const pace = pacer(); let W = 1, H = 1, eye = [0, 0, 5], cam = new Float32Array(9), tan = [1, 1], VP = new Float32Array(16), bakedFor = '', lean = [0, 0];
    function layout() {
      W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const dpr = pace.ratio(W, H), w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
      if (canvas.width !== w || canvas.height !== h || !tex.scene) { canvas.width = w; canvas.height = h; [tex.scene, tex.bloom].forEach(t => t && gl.deleteTexture(t)); tex.scene = mk(w, h, F16); tex.bloom = mk(Math.max(1, w >> 1), Math.max(1, h >> 1), F16, null, true); }
    }
    function aimCamera() {
      const a = W / H, fy = Math.tan(13 * Math.PI / 180); tan = [fy * a, fy]; const tilt = (a < .8 ? 22 : 27) * Math.PI / 180 + lean[1] * .035, yaw = lean[0] * .045;
      const fw = half[0] + .14, fh = (half[1] + .14) * Math.cos(tilt) + .12, dist = Math.max(fw / (tan[0] * (a < .8 ? .92 : .87)), fh / (tan[1] * (a < .8 ? .76 : .78))) + .1;
      const f = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)], c = [0, a < .8 ? -.02 : .015, -.05]; eye = [c[0] - f[0] * dist, c[1] - f[1] * dist, c[2] - f[2] * dist];
      const l = Math.hypot(f[2], f[0]), r = [-f[2] / l, 0, f[0] / l], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; cam.set([...r, ...u, -f[0], -f[1], -f[2]]);
      const d = v => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]; VP.set([r[0] / tan[0], u[0] / tan[1], f[0], f[0], r[1] / tan[0], u[1] / tan[1], f[1], f[1], r[2] / tan[0], u[2] / tan[1], f[2], f[2], -d(r) / tan[0], -d(u) / tan[1], -d(f) - .2, -d(f)]);
    }
    /** Screen point to a point on the mould. */
    const toMould = (x, y) => { const sx = (x * 2 - 1) * tan[0], sy = (1 - y * 2) * tan[1], r = [0, 1, 2].map(i => cam[i] * sx + cam[3 + i] * sy - cam[6 + i]), t = -eye[2] / r[2]; return [eye[0] + r[0] * t, eye[1] + r[1] * t]; };

    const setFace = (x, s) => { x.font = o.font.replace(/1em/, `${s}px`); if ('letterSpacing' in x) x.letterSpacing = `${o.letterSpacing * s}px`; };
    /** Best number of lines for a box, each split as evenly as possible. Sizes are per 100 px of type. */
    function fit(x, bw, bh) {
      const words = o.text.trim().split(/\s+/); let best = null; setFace(x, 100);
      for (let n = 1; n <= Math.min(words.length, 6); n++) {
        let lo = 0, hi = x.measureText(words.join(' ')).width + 1, lines; const wrap = m => { const L = []; let l = ''; for (const k of words) { const t = l ? `${l} ${k}` : k; if (l && x.measureText(t).width > m) { L.push(l); l = k; } else l = t; } L.push(l); return L; };
        for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2, L = wrap(m); if (L.length <= n) { hi = m; lines = L; } else lo = m; }
        const ms = lines.map(t => x.measureText(t)), wide = Math.max(...ms.map(m => m.width)), tall = ms.reduce((s, m) => s + m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, 0) + ms.length * 26;
        const s = Math.min(bw / wide, bh / tall); if (!best || s > best.s) best = { s, lines, ms, tall: tall * s };
      }
      return best;
    }
    // ---- the pattern: text to channels, channels to arrival times
    function pattern(w, h, unit) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
      const best = fit(x, half[0] * 2 * unit * .90, half[1] * 2 * unit * .88), face = s => setFace(x, s);
      const s = best.s, size = 100 * s, gap = 26 * s, tall = best.ms.reduce((q, m) => q + (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * s + gap, 0); let y = (h - tall) / 2; face(size); x.textAlign = 'center'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
      const rows = best.lines.map((t, i) => { const m = best.ms[i], top = y + gap, base = top + m.actualBoundingBoxAscent * s; x.fillText(t, w / 2, base); const r = { run: y + gap * .36, top, bottom: base + m.actualBoundingBoxDescent * s, l: w / 2 - m.width * s / 2, r: w / 2 + m.width * s / 2 }; y += gap + (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * s; return r; });
      const px = x.getImageData(0, 0, w, h).data, letters = signed(px, w, h);
      // find each separate shape and cut it a gate from the runner above
      const lab = new Int32Array(w * h), stack = [], gates = []; let id = 0;
      for (let i = 0; i < w * h; i++) if (letters[i] > 0 && !lab[i]) { id++; let n = 0, sx = 0, ty = i / w | 0; stack.push(i); lab[i] = id; const tops = []; while (stack.length) { const q = stack.pop(), qy = q / w | 0; n++; if (qy < ty + size * .05) tops.push(q); for (const k of [q - 1, q + 1, q - w, q + w]) if (k >= 0 && k < w * h && letters[k] > 0 && !lab[k]) { lab[k] = id; stack.push(k); } }
        if (n < 12) continue; for (const q of tops) sx += q % w; sx /= tops.length; let bx = tops[0]; for (const q of tops) if (Math.abs(q % w - sx) < Math.abs(bx % w - sx)) bx = q; const row = rows.find(r => ty <= r.bottom) || rows[rows.length - 1]; gates.push([bx % w, bx / w | 0, row]); }
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; const thick = Math.max(4, gap * .27);
      const side = Math.max(w * .5 - half[0] * unit * .955, Math.min(...rows.map(r => r.l)) - gap * .4); cup = [side, rows[0].run];
      x.lineWidth = thick * 1.25; x.beginPath(); x.moveTo(side, rows[0].run); x.lineTo(side, rows[rows.length - 1].run); x.stroke();
      for (const r of rows) { const ends = gates.filter(g => g[2] === r).map(g => g[0]); x.beginPath(); x.moveTo(side, r.run); x.lineTo(Math.max(side, ...ends), r.run); x.stroke(); }
      x.lineWidth = thick; for (const [gx, gy, r] of gates) { x.beginPath(); x.moveTo(gx, r.run); x.lineTo(gx, gy + 2); x.stroke(); } x.beginPath(); x.arc(cup[0], cup[1], gap * .40, 0, 7); x.fill();
      const runner = signed(x.getImageData(0, 0, w, h).data, w, h);
      // shortest path from the cup, with a heap. Metal runs quicker in the middle of a channel
      const time = new Float64Array(w * h).fill(1e9), heapK = [], heapT = []; const push = (k, t) => { let i = heapK.length; heapK.push(k); heapT.push(t); while (i) { const q = (i - 1) >> 1; if (heapT[q] <= t) break; heapK[i] = heapK[q]; heapT[i] = heapT[q]; i = q; } heapK[i] = k; heapT[i] = t; };
      const pop = () => { const k = heapK[0], t = heapT[0], lk = heapK.pop(), lt = heapT.pop(), n = heapK.length; if (n) { let i = 0; for (;;) { let c1 = 2 * i + 1; if (c1 >= n) break; if (c1 + 1 < n && heapT[c1 + 1] < heapT[c1]) c1++; if (heapT[c1] >= lt) break; heapK[i] = heapK[c1]; heapT[i] = heapT[c1]; i = c1; } heapK[i] = lk; heapT[i] = lt; } return [k, t]; };
      const open = i => Math.max(letters[i], runner[i]) > -.6, s0 = Math.round(cup[1]) * w + Math.round(cup[0]); time[s0] = 0; push(s0, 0); const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].map(([a, b]) => [a, b, Math.hypot(a, b)]);
      while (heapK.length) { const [k, t] = pop(); if (t > time[k]) continue; const kx = k % w, ky = k / w | 0; for (const [a, b, l] of nb) { const X = kx + a, Y = ky + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!open(j)) continue; const dl = Math.max(letters[j], 0), speed = letters[j] > runner[j] ? .62 + .5 * Math.min(1, dl / (thick * .8)) : 2.1, nt = t + l / speed; if (nt < time[j]) { time[j] = nt; push(j, nt); } } }
      let far = 0; for (let i = 0; i < w * h; i++) if (time[i] < 1e8 && time[i] > far) far = time[i];
      // spread the times a few pixels into the sand so filtering never sees the wall
      for (let k = 0; k < 5; k++) { const old = time.slice(); for (let i = w; i < w * h - w; i++) if (old[i] > 1e8) { let q = 1e9; for (const j of [i - 1, i + 1, i - w, i + w]) if (old[j] < q) q = old[j]; time[i] = q; } }
      const out = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { out[i * 4] = letters[i] / unit; out[i * 4 + 1] = runner[i] / unit; out[i * 4 + 2] = time[i] > 1e8 ? 99 : time[i] / far; out[i * 4 + 3] = 1; }
      cup = [(cup[0] / w * 2 - 1) * ext[0], (1 - cup[1] / h * 2) * ext[1]]; return out;
    }
    function bake() {
      if (dead || gl.isContextLost()) return; const a = W / H; half = a < .8 ? [.92, Math.min(1.35, .80 / a)] : [1.5, Math.min(.90, 1.5 / a * .78)];
      half[1] = Math.max(.36, Math.min(half[1], fit(document.createElement('canvas').getContext('2d'), half[0] * 1.8, half[1] * 1.76).tall / 2 + .10));   // the box is built to suit the words
      ext = [half[0] + .02, half[1] + .02]; const mw = Math.min(900, Math.round(420 * ext[0])), unit = mw / (2 * ext[0]), mh = Math.round(unit * 2 * ext[1]), map = pattern(mw, mh, unit); bakedFor = `${W}x${H}`;
      aimCamera(); const dist = Math.hypot(...eye), ppu = H * Math.min(devicePixelRatio || 1, 2) / (2 * tan[1] * dist), w = Math.min(2048, Math.round(ppu * 2 * ext[0])), h = Math.max(8, Math.round(w * ext[1] / ext[0])), sw = Math.min(512, w), sh = Math.round(sw * ext[1] / ext[0]);
      for (const k of ['base', 'mat', 'h', 'n', 'e', 's0', 's1']) if (tex[k]) gl.deleteTexture(tex[k]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const m = mk(mw, mh, [gl.RGBA16F, gl.RGBA, gl.FLOAT], map); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      tex.base = mk(w, h, F16); tex.mat = mk(w, h, B8, null, true); tex.h = mk(w, h, F16, null, true); tex.n = mk(w, h, B8, null, true); tex.e = mk(w, h, F16, null, true); tex.s0 = mk(sw, sh, F16); tex.s1 = mk(sw, sh, F16);
      pass(P.base, [tex.base, tex.mat], { uMap: m, uExt: ext }); mips(tex.mat); gl.deleteTexture(m); pass(P.sim, tex.s0, { uS: tex.s1, uBase: tex.base, uClock: -9, uDt: .01, uExt: ext, uPx: [1 / sw, 1 / sh], uHand: [9, 9, 0], uPush: [0, 0], uDrain: 0, uCalm: 1, uCool: 1, uWarm: 0 }); shapeDirty = true;
    }

    // ---- the clock of one casting
    const REST = calm.matches ? 2 : 60; let time = 0, clock = -1, shake = 0, drain = 0, stage = 'empty', since = 0, hand = [9, 9, 0], handTo = [9, 9], heatOn = 0, press = 0, push = [0, 0], shapeDirty = true, warmth = 0, kick = [0, 0], kv = [0, 0], idle = 0, ghost = 0;
    function pour() { stage = 'pour'; clock = -.42; shake = 0; drain = 0; since = 0; warmth = 0; say('pour', 'pouring'); btn.textContent = o.pourText; if (tex.s0) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); for (const t of [tex.s0, tex.s1]) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } } if (calm.matches) finish(); wake(); }
    function finish() { clock = 60; shake = 1; drain = 1; stage = 'cold'; if (state !== 'cold') say('cooled', 'cold'); shapeDirty = true; wake(); }
    function sim(dt) {
      const span = o.pourTime; pass(P.sim, tex.s1, { uS: tex.s0, uBase: tex.base, uExt: ext, uPx: [1 / tex.s0.w, 1 / tex.s0.h], uClock: clock / span, uDt: dt, uDrain: drain, uCalm: calm.matches ? .15 : 1, uCool: o.coolRate * (stage === 'pour' ? .25 : 1), uHand: [hand[0], hand[1], heatOn], uPush: push, uWarm: warmth }); [tex.s0, tex.s1] = [tex.s1, tex.s0];
    }
    function step(dt) {
      time += dt; const span = o.pourTime;
      if (stage === 'pour') { clock += dt; if (clock > span + .25) { stage = 'full'; since = 0; say('cast', 'cast'); } }
      else if (stage !== 'empty') { clock += dt; since += dt; drain = Math.min(1, drain + dt / 1.5);
        if (stage === 'full' && since > 2.3 / o.coolRate) { stage = 'shake'; since = 0; kv[0] += .9; kv[1] -= .7; }
        if (stage === 'shake') { const q = Math.min(1, since / 1.5); shake = q; if (q < .8 && Math.random() < dt * 9) { kv[0] += (Math.random() - .5) * .8; kv[1] += (Math.random() - .5) * .8; } if (q >= 1) { stage = 'cooling'; since = 0; } }
        if (stage === 'cooling' && since > 6) { stage = 'cold'; say('cooled', 'cold'); } }
      const k = 1 - Math.exp(-dt * 14), ox = hand[0], oy = hand[1]; if (hand[0] > 8) { hand[0] = handTo[0]; hand[1] = handTo[1]; } hand[0] += (handTo[0] - hand[0]) * k; hand[1] += (handTo[1] - hand[1]) * k; const inv = 1 / Math.max(dt, .001); push = [Math.max(-3, Math.min(3, (hand[0] - ox) * inv)), Math.max(-3, Math.min(3, (hand[1] - oy) * inv))].map(v => (hand[0] > 8 || Math.abs(ox) > 8) ? 0 : v);
      heatOn += ((press ? 1.7 : over ? 1 : ghost) - heatOn) * (1 - Math.exp(-dt * 7)); const wantWarm = btn.matches(':focus-visible') && stage === 'cold' ? .35 : 0; warmth += (wantWarm - warmth) * (1 - Math.exp(-dt * 2));
      for (let i = 0; i < 2; i++) { kv[i] += (-260 * kick[i] - 11 * kv[i]) * dt; kick[i] += kv[i] * dt; const want = calm.matches || !over ? 0 : (i ? -1 : 1) * Math.max(-1, Math.min(1, handTo[i] / half[i])); lean[i] += (want + kick[i] * 6 - lean[i]) * (1 - Math.exp(-dt * (Math.abs(kick[i]) > .004 ? 30 : 4))); }
      // sparks from the cup and along the front
      const pouring = stage === 'pour' && clock < span * .80; for (let i = 0; i < SPARKS; i++) { const q = i * 4; if (sp[q + 3] > 0) { sv[q + 2] -= 2.6 * dt; sp[q] += sv[q] * dt; sp[q + 1] += sv[q + 1] * dt; sp[q + 2] += sv[q + 2] * dt; if (sp[q + 2] < 0 && sv[q + 2] < 0) { sp[q + 2] = 0; sv[q + 2] *= -.35; sv[q] *= .6; sv[q + 1] *= .6; } sp[q + 3] = Math.max(0, sp[q + 3] - dt * sv[q + 3]); }
        else if (pouring && clock > 0 && Math.random() < dt * .55 && !calm.matches) { const a = Math.random() * 6.3, v = .25 + Math.random() * .8; sp[q] = cup[0]; sp[q + 1] = cup[1]; sp[q + 2] = .02; sp[q + 3] = 1; sv[q] = Math.cos(a) * v; sv[q + 1] = Math.sin(a) * v; sv[q + 2] = .5 + Math.random() * .9; sv[q + 3] = .8 + Math.random() * 1.4; } }
      // left alone, an ember wanders through the letters now and then; after a minute the piece sleeps
      idle = stage === 'cold' && !over && warmth < .01 ? idle + dt : 0; ghost = idle > 3 && !calm.matches && idle % 9 < 2.4 ? .62 : 0;
      if (ghost) { const g = idle % 9 / 2.4, n = Math.floor(idle / 9); handTo = [half[0] * (n % 2 ? -1 : 1) * (g * 1.4 - .7), half[1] * (n % 4 < 2 ? .42 : -.42) + Math.sin(g * 6) * .08]; if (g < .06) { hand[0] = handTo[0]; hand[1] = handTo[1]; } }
    }
    function draw() {
      if (!tex.base || gl.isContextLost()) return; aimCamera(); const span = o.pourTime, flow = stage === 'pour' ? Math.min(1, Math.max(0, (clock + .42) * 4)) * (clock < span * .84 ? 1 : Math.max(0, 1 - (clock - span * .84) / .22)) : 0;
      if (idle < REST || shapeDirty) { pass(P.shape, tex.h, { uBase: tex.base, uMat: tex.mat, uS: tex.s0, uExt: ext, uHalf: half, uClock: clock / span, uShake: shake, uDrain: drain, uTime: time }); mips(tex.h); pass(P.relief, [tex.n, tex.e], { uH: tex.h, uMat: tex.mat, uSize: [2 * ext[0], 2 * ext[1]], uCup: [cup[0], cup[1], clock > -.2 ? flow : 0], uExt: ext }); mips(tex.n); mips(tex.e); shapeDirty = false; }
      pass(P.main, tex.scene, { uH: tex.h, uN: tex.n, uE: tex.e, uMat: tex.mat, uBase: tex.base, uExt: ext, uHalf: half, uEye: eye, uCam: cam, uTan: tan, uIron: o.metal === 'iron' ? 1 : 0, uTime: time, uShake: shake, uStream: [cup[0], cup[1], .75 + .25 * flow, flow], uSand: o.sand, uLit: Math.min(1, Math.max(0, clock / span)) });
      if (stage !== 'cold') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.spark.p); gl.uniformMatrix4fv(P.spark.u.uVP, false, VP); gl.uniform1f(P.spark.u.uPx, canvas.height * .040); gl.bindVertexArray(sparkVao); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sp); gl.drawArrays(gl.POINTS, 0, SPARKS); gl.disable(gl.BLEND); }
      pass(P.down, tex.bloom, { uT: tex.scene, uCut: .8 }); mips(tex.bloom); pass(P.grade, null, { uT: tex.scene, uB: tex.bloom, uRes: [canvas.width, canvas.height], uTime: time, uHaze: calm.matches ? 0 : 1 });
    }

    let raf = 0, last = 0, seen = true, manual = false, over = false; const moving = () => stage === 'pour' || stage === 'full' || stage === 'shake' || press || over && Math.hypot(handTo[0] - hand[0], handTo[1] - hand[1]) > .01;
    const advance = d => { const n = Math.max(1, Math.ceil(d / .0085)); for (let i = 0; i < n; i++) { step(d / n); sim(d / n); } };
    function frame(now) { raf = requestAnimationFrame(frame); const go = moving(); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) layout(); advance(Math.min(raw, .034)); draw(); if (idle > REST) wake(); }
    // a cold casting with nobody near it costs nothing
    function wake() { if (over || stage !== 'cold') idle = 0; const on = seen && !document.hidden && !dead && !manual && !gl.isContextLost() && idle <= REST; if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const at = e => { const r = element.getBoundingClientRect(); handTo = toMould((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (!over) { hand[0] = handTo[0]; hand[1] = handTo[1]; } over = true; idle = 0; wake(); };
    const down = e => { at(e); press = 1; }, up = () => { press = 0; }, leave = () => { over = false; press = 0; };
    element.addEventListener('pointermove', at); element.addEventListener('pointerdown', down); element.addEventListener('pointerup', up); element.addEventListener('pointerleave', leave); element.addEventListener('pointercancel', leave); const foc = () => { idle = 0; wake(); }; btn.addEventListener('focus', foc);
    let wait = 0; const settle = () => { bake(); if (stage !== 'empty') finish(); if (!raf) draw(); };
    const ro = new ResizeObserver(() => { layout(); if (`${W}x${H}` !== bakedFor) { clearTimeout(wait); wait = setTimeout(settle, 160); } else if (!raf) draw(); }), io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }), vis = () => wake();
    const lost = e => { e.preventDefault(); wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${new URL('./still.webp', import.meta.url)}")`; }, back = () => { for (const x of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic']) gl.getExtension(x); canvas.style.visibility = ''; element.style.backgroundImage = ''; setup(); layout(); bake(); finish(); wake(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    const begin = () => { if (dead) return; layout(); bake(); if (o.autoplay) pour(); else finish(); ro.observe(element); io.observe(element); wake(); };
    // the mould is cut from the real font, so wait for it (but not for long)
    Promise.race([document.fonts?.load(o.font.replace(/1em/, '40px'), o.text) ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(begin);
    /** Step the clock by hand: for tests and frame-exact recording. */
    api.advance = (s, paint = true) => { manual = true; wake(); if (!tex.base) return; if (s > 0) advance(s); if (paint) draw(); }; api.resume = () => { manual = false; wake(); }; api.hover = (x, y, on = true) => { handTo = toMould(x, y); if (!over) { hand[0] = handTo[0]; hand[1] = handTo[1]; } over = on; idle = 0; }; api.isReady = () => !!tex.base;
    return { bake, pour, finish, wake, destroy() { cancelAnimationFrame(raf); clearTimeout(wait); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', lost); for (const [n, f] of [['pointermove', at], ['pointerdown', down], ['pointerup', up], ['pointerleave', leave], ['pointercancel', leave]]) element.removeEventListener(n, f); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}

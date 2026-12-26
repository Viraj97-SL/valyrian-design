/**
 * Gold leaf: a carved board whose lettering you gild by rubbing.
 *
 * The trick: only one small texture is alive. It remembers where leaf has been laid,
 * how hard each spot was rubbed and how far it is burnished. Everything else is derived
 * from it: square sheets drop where the hand comes near, lie loose and wrinkled over the
 * carving, cling to the red clay on the letters, and tear off the bare ground as flakes.
 * The result is one height map and one material map, lit by a single tall window.
 */

const VERT = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
const float TABLE = -.17, RIM = .075;
`;

// ---- the room gold can see: a tall window with panes at the left, white walls, a dim ceiling, the black board below
const ROOM = `
vec3 room(vec3 r, float k){
  vec3 c = mix(vec3(.16,.15,.14),vec3(.42,.42,.43),smoothstep(-.1,.75,r.z)); c = mix(c,vec3(.12,.11,.11),smoothstep(.80,.99,r.z)*.75);
  c += vec3(.55,.44,.32)*.55*smoothstep(.35,.9,r.x)*smoothstep(-.2,.5,r.z);                                    // sun coming back off the far wall
  vec3 n = normalize(vec3(-.80,.34,.62)); float q = dot(r,n); if(q>0.){ vec3 U = normalize(cross(vec3(0,0,1),n)), V = cross(n,U); vec2 e = vec2(dot(r,U),dot(r,V))/q; vec2 s = vec2(.30,.50); vec2 w = smoothstep(vec2(.03+k*1.1),vec2(-.03-k*1.1),abs(e)-s);
    vec2 g = abs(fract((e/s*.5+.5)*vec2(2.,3.)+.5)-.5); vec2 bar = smoothstep(vec2(.045),vec2(.085+k*.8),g); float pane = mix(1.,bar.x*bar.y,smoothstep(.34,.0,k)); c += vec3(1.,.985,.95)*7.5*w.x*w.y*pane/(1.+k*k*7.); }
  return c; }
`;

// ---- bake: the carved board
const BASE = `${HEAD}
layout(location=0) out vec4 o; layout(location=1) out vec4 m; uniform sampler2D uMap; uniform vec2 uExt, uHalf;
void main(){ vec2 p = (vUv*2.-1.)*uExt; float t = texture(uMap,vUv).r; mat2 R = mat2(.8,.6,-.6,.8);
  float d = t+(vn(p*26.)-.5)*.0035;                                     // a hand held the gouge
  float in_ = smoothstep(-.004,.004,d);
  // letters: two faces meeting in a ridge, standing on a short wall
  float face = min(max(d,0.)*.62,.040); face = face-.004*exp(-abs(d-.0645)*90.);
  float cuts = fbm(vec2(p.x*9.+p.y*4.,p.y*9.-p.x*4.))*.0030+vn(p*R*62.)*.0009;
  float letter = in_*(.024+face+cuts-.003);
  // ground: sunk with a small round punch, then painted black
  vec2 q = p*27.; vec2 id = floor(q); float dots = 0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c = id+vec2(i,j); vec2 k = c+.5+(vec2(h21(c),h21(c+7.))-.5)*.75; dots = max(dots,smoothstep(.52,.10,length(q-k))); }
  float near = smoothstep(.0,.030,-d); float ground = -.0085*dots*near+(fbm(p*6.)-.5)*.006+(vn(p*R*140.)-.5)*.0010;
  // moulded border: a bead, a hollow, a square lip
  float w = -box(p,uHalf,.045); float lip = smoothstep(.002,.012,w)*(1.-smoothstep(.060,.066,w)); float hollow = smoothstep(.060,.066,w)*(1.-smoothstep(.12,.126,w)); float bead = smoothstep(.12,.126,w)*(1.-smoothstep(.158,.164,w));
  float z = ground+letter; float hx = (w-.064)/.058; z = mix(z,.060+(vn(p*22.)-.5)*.0030,lip); z = mix(z,.056-.050*sqrt(clamp(1.-pow(1.-clamp(hx,0.,1.),2.),0.,1.)),hollow); float bx = (w-.142)/.018; z = mix(z,.004+.022*sqrt(clamp(1.-bx*bx,0.,1.)),bead);
  float border = 1.-smoothstep(.158,.166,w);
  o = vec4(z,d,border,w);
  float grain = vn(vec2(p.x*5.+fbm(p*3.)*1.5,p.y*85.))*.6+vn(vec2(p.x*12.,p.y*210.))*.4;
  m = vec4(fbm(p*R*30.),grain,fbm(p*4.+31.),vn(p*R*170.)); }`;

// ---- memory of the hand. r = leaf laid, g = rubbed, b = burnish, a = last breath of air
const HAND = `${HEAD}
out vec4 o; uniform sampler2D uS; uniform vec2 uExt; uniform vec4 uSeg; uniform float uPress, uNear, uDt, uGust, uClear;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, l = b-a; return length(q-l*clamp(dot(q,l)/max(dot(l,l),1e-6),0.,1.)); }
void main(){ vec2 p = (vUv*2.-1.)*uExt; vec4 s = texture(uS,vUv); float d = seg(p,uSeg.xy,uSeg.zw), len = length(uSeg.zw-uSeg.xy);
  s.r = max(s.r,uNear*smoothstep(.36,.10,d)*min(1.,s.r+uDt*7.));
  float b = exp(-d*d/.0105)*uPress; s.g = min(1.,s.g+b*(len*3.6+uDt*.55)*(1.05-s.g)); s.b = min(1.,s.b+b*smoothstep(.45,.9,s.g)*(len*2.6+uDt*.35)*(1.05-s.b));
  s.a = max(s.a*exp(-uDt*1.6),exp(-d*d/.10)*min(1.,uGust)); s *= 1.-uClear; o = s; }`;

// ---- shape: where leaf lies, how it wrinkles
const SHAPE = `${HEAD}
layout(location=0) out vec4 o; layout(location=1) out vec4 k; uniform sampler2D uBase, uMat, uS; uniform vec2 uExt; uniform float uTime;
float crease(vec2 p){ float s = 0., a = .62; p += vec2(vn(p*.6+3.),vn(p*.6+8.))*1.4; for(int i=0;i<4;i++){ float n = 1.-abs(vn(p)*2.-1.); s += a*n*n*n; p = mat2(1.5,1.1,-1.1,1.5)*p+5.1; a *= .42; } return s; }
void main(){ vec2 p = (vUv*2.-1.)*uExt; vec4 b = texture(uBase,vUv), m = texture(uMat,vUv), s = texture(uS,vUv);
  float in_ = smoothstep(-.012,.002,b.g);
  // square sheets, each a little askew. The newest one lies on top
  float C = .30, sheet = 0., edge = 0., top = -1., drop = 0.; vec2 sid = vec2(0.); vec2 g = p/C; vec2 g0 = floor(g);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c = g0+vec2(i,j); vec2 at = (c+.5+(vec2(h21(c+3.),h21(c+11.))-.5)*.28)*C; float L = textureLod(uS,clamp(at/uExt*.5+.5,.01,.99),0.).r; if(L<.12||textureLod(uBase,clamp(at/uExt*.5+.5,.01,.99),2.).g<-.13) continue;
    float a = (h21(c+5.)-.5)*.42; vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*(p-at); float e = C*.74-max(abs(q.x),abs(q.y))-(fbm(p*21.+c*9.)-.5)*.028-smoothstep(.55,.8,vn(p*7.+c*5.))*.05; float order = h21(c+1.);
    if(e>0. && order>top){ top = order; sheet = 1.; edge = e; sid = c; drop = smoothstep(1.,.12,L); } }
  sheet *= 1.-smoothstep(.0,.05,b.b);
  float tear = fbm(p*19.+sid*3.)*.62+vn(p*47.)*.38;
  float rub = s.g, stay = step(rub*1.25,.16+.60*tear);                    // off the clay, leaf tears where it is rubbed
  float split = smoothstep(.77,.81,fbm(p*34.+sid*7.)*.72+.34*crease(p*13.))*(1.-smoothstep(.35,.95,rub));   // faults that show the clay
  float stuck = in_*smoothstep(.10,.34,rub+.10*(m.r-.5)); float loose = sheet*(1.-stuck)*mix(stay,1.,in_*step(rub,.3)); float gold = sheet*max(stuck*(1.-split),loose);
  // loose leaf drapes over the carving instead of following it
  float th = h21(sid+21.)*3.14; float air = s.a; vec2 fl = mat2(cos(th),sin(th),-sin(th),cos(th))*p*vec2(8.,3.2)+sid*4.+vec2(vn(p*2.+uTime*.5),vn(p*2.+7.-uTime*.45))*(.16+1.3*air); float cr = crease(fl*1.05), cf = crease(fl*3.9+2.);
  float soft = mix(textureLod(uBase,vUv,3.2).r,b.r,.22); float free_ = exp(-edge*22.);
  float drape = max(soft+.004,b.r+.0015)+(cr-.35)*.034+cf*.0022+free_*(.008+.030*air+.006*sin(uTime*1.7+sid.x*3.+sid.y*5.))+drop*.10;
  float z = mix(b.r,drape,loose*sheet);
  // laid leaf keeps faint laps and wrinkles until it is burnished
  float burn = s.b; z += stuck*sheet*(1.-loose)*((cf-.5)*.0040*(1.-burn*.92)+(cr-.6)*.0045*(1.-smoothstep(.2,.8,rub)*.9)+.0012*smoothstep(.006,.0,edge));
  o = vec4(z,b.g,b.b,b.a); k = vec4(gold,loose*sheet,burn,clamp(edge*12.,0.,1.)); }`;

const RELIEF = `${HEAD}
out vec4 n; uniform sampler2D uH; uniform vec2 uSize;
void main(){ vec2 px = 1./vec2(textureSize(uH,0)); vec4 c = texture(uH,vUv);
  float l=texture(uH,vUv-vec2(px.x,0)).r, r=texture(uH,vUv+vec2(px.x,0)).r, b=texture(uH,vUv-vec2(0,px.y)).r, t=texture(uH,vUv+vec2(0,px.y)).r;
  vec2 g = vec2(r-l,t-b)/(2.*px*uSize); g *= 1./(1.+.10*dot(g,g)); vec3 N = normalize(vec3(-g,1.));
  float av = 0.; for(int i=0;i<14;i++){ float a = float(i)*2.4, q = 2.+float(i)*2.2; av += textureLod(uH,vUv+vec2(cos(a),sin(a))*q*px,1.).r; }
  n = vec4(N.xy*.5+.5,clamp(1.-(av/14.-c.r)*22.,.10,1.15)/1.15,1.); }`;

const MAIN = `${HEAD}${ROOM}
out vec4 o; uniform sampler2D uH, uN, uK, uMat; uniform vec2 uExt, uHalf; uniform vec3 uEye; uniform mat3 uCam; uniform vec2 uTan; uniform float uTime; uniform vec3 uTable, uGold, uGround, uClay; uniform vec4 uHandAt;
const vec3 KEY = normalize(vec3(-.80,.40,.58));
vec2 uvOf(vec2 p){ return p/uExt*.5+.5; }
float top(vec2 p){ float w = box(p,uHalf,.045); return w<-.002 ? textureLod(uH,uvOf(p),0.).r : TABLE; }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
float stone(vec2 p){ return fbm(p*2.6)*.7+fbm(p*17.)*.22-smoothstep(.70,.84,fbm(p*7.+4.))*.30; }
void main(){
  vec2 s = (vUv*2.-1.)*uTan; vec3 rd = normalize(uCam*vec3(s,-1.)), ro = uEye; float t0 = (RIM+.07-ro.z)/rd.z, t1 = (TABLE-ro.z)/rd.z, t = t1; const int N = 34; float dt = (t1-t0)/float(N), prev = t0;
  if(min(box(ro.xy+rd.xy*t0,uHalf,.05),box(ro.xy+rd.xy*t1,uHalf,.05))<.02) for(int i=1;i<=N;i++){ float q = t0+dt*float(i); vec3 P = ro+rd*q; if(top(P.xy)>=P.z){ float a = prev, b = q; for(int j=0;j<6;j++){ float h = (a+b)*.5; vec3 M = ro+rd*h; if(top(M.xy)>=M.z) b = h; else a = h; } t = b; break; } prev = q; }
  vec3 P = ro+rd*t, V = -rd; vec2 p = P.xy, uv = uvOf(p); float w = box(p,uHalf,.045); bool table = P.z<TABLE+.004, side = !table&&w>-.004;
  vec3 alb, F0 = vec3(.04), n; float rough = .8, ao = 1., metal = 0., sheen = 1.;
  if(table){ float a = stone(p); vec2 e = vec2(.006,0.); n = normalize(vec3((a-stone(p+e))*.016/e.x,(a-stone(p+e.yx))*.016/e.x,1.)); alb = uTable*(.74+.34*a+.06*vn(p*90.)); alb = mix(alb,alb*vec3(.86,.80,.70),smoothstep(.52,.72,fbm(p*3.+9.))*.5); rough = .55; ao = mix(.30,1.,smoothstep(-.01,.30,max(w,0.)))*mix(.7,1.,smoothstep(0.,.05,w)); }
  else if(side){ vec2 e = vec2(.004,0.); n = normalize(vec3(box(p+e,uHalf,.045)-box(p-e,uHalf,.045),box(p+e.yx,uHalf,.045)-box(p-e.yx,uHalf,.045),.0012)); float g = vn(vec2((p.x+p.y)*4.,P.z*120.)); alb = uGround*(.8+.6*g); rough = .5; ao = mix(.35,1.,smoothstep(TABLE,TABLE+.08,P.z)); }
  else { vec4 nm = texture(uN,uv), k = texture(uK,uv), m = texture(uMat,uv), h = textureLod(uH,uv,0.); vec2 g = nm.xy*2.-1.; n = normalize(vec3(g,sqrt(max(1.-dot(g,g),.02)))); ao = nm.z*1.15;
    float clay = smoothstep(-.004,.003,h.g)*(1.-h.b), ridge = smoothstep(.80,1.05,nm.z*1.15);
    // paint worn through to wood on the high edges of the border
    float lipW = 1.-smoothstep(.058,.066,h.a), wear = max(lipW*(.93-.25*smoothstep(.55,.75,m.b)),h.b*smoothstep(.98,1.10,nm.z*1.15+.12*(m.r-.5))*.8); vec3 wood = mix(vec3(.070,.030,.014),vec3(.215,.105,.048),m.g)*(.8+.4*m.b);
    vec3 paint = uGround*(.75+.6*m.b)*(.85+.3*m.a); paint = mix(paint,wood,wear); vec3 red = uClay*(.70+.5*m.r)*(.88+.24*m.a); alb = mix(paint,red,clay); rough = mix(mix(.50,.42,wear),.58,clay)+.10*(m.r-.5);
    // gold: matt where it was only laid, a mirror with depth where it was burnished
    float gold = smoothstep(.35,.65,k.r); vec3 au = uGold*(.93+.10*m.b); float thin = (1.-k.g)*smoothstep(.55,.25,ao)*0.; float scuff = smoothstep(.60,.75,m.r*.6+vn(vec2(p.x*30.+p.y*18.,p.y*160.-p.x*90.))*.45);
    float gr = mix(mix(.40,.26,k.g),.135,k.b)+.07*scuff*(1.-k.g); au = mix(au,mix(au,uClay*2.4,.32),(1.-k.g)*(.35+.65*scuff)*(.55-.35*k.b));    // clay warms the gold from beneath
    metal = gold; F0 = mix(vec3(.04),au,gold); alb = mix(alb,vec3(0.),gold); rough = mix(rough,gr,gold); n = normalize(mix(n,normalize(n+vec3(vn(p*85.)-.5,vn(p*85.+9.)-.5,0.)*.10),gold*(1.-k.b*.7))); }
  // soft window shadow
  float sh = 1.; { vec3 S = P+n*.004; float far = (RIM+.06-S.z)/KEY.z, mn = 1.; if(w<.55) for(int i=1;i<=16;i++){ float f = (float(i)-h21(gl_FragCoord.xy)*.9)/16.; f *= sqrt(f); vec3 Q = S+KEY*far*f; mn = min(mn,(table?1.:.55)+(Q.z-top(Q.xy))/(.014+.55*far*f)); } sh = smoothstep(0.,1.,mn); }
  // hand-sized shade where the visitor is pressing
  float nl = max(dot(n,KEY),0.), nv = clamp(dot(n,V),.04,1.), nh = max(dot(n,normalize(KEY+V)),0.); vec3 day = vec3(1.,.965,.90)*3.1;
  float fall = 1.06/(1.+.055*pow(length(p-vec2(-1.3,.7)),2.)); vec3 R = reflect(-V,n), fr = F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  // what is below the horizon of the letter is the board itself
  float hor = table ? 1. : smoothstep(-.10,.42,R.z+.10*ao); vec3 seen = mix(uGround*1.4+vec3(.012),room(R,rough*rough),hor); float occ = mix(1.,mix(.40,1.,sh),.75)*min(1.,ao+.20);
  // dark parts of gold are gold seen in gold: redder, not greyer
  fr = mix(fr,mix(fr*fr*vec3(1.08,1.04,.85)*1.12,fr,smoothstep(.10,1.6,seen.g)),metal);
  vec3 spec = seen*fr*occ; vec3 amb = mix(vec3(.20,.195,.19),vec3(.44,.45,.48),n.z*.5+.5)*ao+vec3(.18,.13,.08)*max(n.x,0.)*ao;
  vec3 c = alb*(1.-metal)*(day*nl*sh+amb)*fall+spec*fall*(table?.55:1.)+fr*min(ggx(nh,max(rough*rough,.04)),14.)*.16*nl*sh*day*fall*metal;
  o = vec4(c,1.); }`;

// loose flakes, tumbling. Each is drawn once as a shadow and once as gold
const FLAKE_V = `#version 300 es
in vec2 q; in vec4 at; in vec4 spin; uniform mat4 uVP; uniform float uShade; out vec3 vN; out vec3 vP; out vec2 vQ; out float vS, vA;
mat3 rot(vec3 a){ vec3 s = sin(a), c = cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
void main(){ mat3 R = rot(spin.xyz); float sz = at.w; vec3 l = vec3(q*sz,(q.x*q.x*.55-q.x*q.y*.5+q.y*.12)*sz); vec3 P = at.xyz+R*l; vN = R*normalize(vec3(-(q.x*1.1-q.y*.5),q.x*.5-.12,1.)); vQ = q; vS = fract(spin.w); vA = floor(spin.w)*.01;
  if(uShade>.5){ float z = abs(at.z); float g = max(P.z+.0,0.); P = vec3(P.xy+vec2(.80,-.40)/.58*g,.004); } vP = P; gl_Position = uVP*vec4(P,1.); }`;
const FLAKE_F = `#version 300 es
precision highp float; in vec3 vN, vP; in vec2 vQ; in float vS, vA; out vec4 o; uniform float uShade; uniform vec3 uEye, uGold;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
${ROOM}
void main(){ float r = length(vQ)+(vn(vQ*2.6+vS*40.)-.5)*.75+(vn(vQ*8.+vS*70.)-.5)*.25; if(r>.72||vA<.01) discard; if(uShade>.5){ o = vec4(0.,0.,0.,.34*vA); return; }
  vec3 V = normalize(uEye-vP), n = normalize(normalize(vN)+vec3(vn(vQ*3.+vS*9.)-.5,vn(vQ*3.+vS*19.)-.5,0.)*.7); if(dot(n,V)<0.) n = -n; vec3 e = room(reflect(-V,n),.05)*1.25+.12; o = vec4(mix(uGold*uGold*1.2,uGold,smoothstep(.2,1.8,e.g))*e*vA,vA); }`;

const DOWN = `${HEAD} out vec4 o; uniform sampler2D uT; uniform float uCut; void main(){ vec2 px = .5/vec2(textureSize(uT,0)); vec3 c = vec3(0.); for(int i=0;i<4;i++) c += min(max(textureLod(uT,vUv+px*2.*vec2(i&1,i>>1)-px,0.).rgb,vec3(0.)),vec3(9.)); c *= .25; float l = max(c.r,max(c.g,c.b)); o = vec4(c*smoothstep(uCut,uCut*3.,l),1.); }`;
const GRADE = `${HEAD} out vec4 o; uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uTime;
vec3 aces(vec3 v){ const mat3 a = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v = a*v; v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
// edge smoothing on squeezed colour, so hot edges do not stay jagged
vec3 sq(vec2 u){ vec3 c = textureLod(uT,u,0.).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
vec3 smooth_(vec2 u){ vec2 p = 1./uRes; const vec3 L = vec3(.3,.59,.11); vec3 m = sq(u); float a = dot(sq(u+vec2(-p.x,p.y)),L), b = dot(sq(u+p),L), c = dot(sq(u-p),L), d = dot(sq(u+vec2(p.x,-p.y)),L), e = dot(m,L), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d)));
  if(hi-lo>max(.02,hi*.12)){ vec2 g = vec2((c+d)-(a+b),(a+c)-(b+d)); g = clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-6.,6.)*p; vec3 A = .5*(sq(u+g*-.1667)+sq(u+g*.1667)), B = A*.5+.25*(sq(u-g*.5)+sq(u+g*.5)); float l = dot(B,L); m = l<lo||l>hi ? A : B; }
  return m/max(1.-max(m.r,max(m.g,m.b)),.02); }
void main(){ vec2 uv = vUv; vec3 c = smooth_(uv); c += textureLod(uB,uv,1.).rgb*.035+textureLod(uB,uv,3.).rgb*.05+textureLod(uB,uv,5.).rgb*.05;
  vec2 v = vUv-.5; c *= 1.-.42*smoothstep(.14,.62,dot(v,v)*1.7); c = aces(c*.92); c = mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  o = vec4(c+(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.016,1.); }`;

const CSS = `
.gf{position:relative;overflow:hidden;touch-action:pan-y;background:#cfc8bb center/cover no-repeat;color:#352a1f;cursor:grab}
.gf:active{cursor:grabbing}
.gf>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.gf-text,.gf-say{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.gf-all{position:absolute;left:50%;bottom:clamp(14px,3.6%,36px);transform:translateX(-50%);min-height:44px;padding:0 18px;border:0;background:none;color:inherit;font:inherit;font-size:17px;cursor:pointer;text-decoration:underline;text-decoration-color:#352a1f66;text-underline-offset:6px;text-decoration-thickness:1px}
.gf-all:hover{text-decoration-color:currentColor}
.gf-all:focus-visible{outline:2px solid #7a4d08;outline-offset:1px;border-radius:3px;text-decoration:none}
.gf.flat .gf-text{inset:22% 9%;width:auto;height:auto;clip-path:none;white-space:normal;display:grid;place-items:center;text-align:center;padding:4%;font-size:clamp(30px,8.5vw,104px);line-height:1.05;color:transparent;background:linear-gradient(115deg,#8a5a12,#f7dd92 28%,#b98222 46%,#ffeeb6 62%,#93600f) text,#191512;-webkit-background-clip:text,border-box;border-radius:6px;box-shadow:0 18px 40px #0006}`;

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
 * options: { text, font='400 1em Georgia, serif', letterSpacing=0 (em), tag='h1', start=.16 (share already gilded),
 *            table, ground, clay, gold: linear [r,g,b], allText='Gild it all', againText='Start again', doneText='Gilded' }
 * api:     gild() gild everything, clear() back to bare clay, rub(x0,y0,x1,y1) in 0..1 of the element, setText(t), progress, destroy()
 * events:  progress {value 0..1}, gilded, cleared   (all bubble)
 */
export function mount(element, options = {}) {
  const o = { text: 'Midas was here', font: '400 1em Georgia, serif', letterSpacing: 0, tag: 'h1', start: .16, table: [.66, .62, .55], ground: [.017, .0155, .0145], clay: [.25, .040, .022], gold: [1.0, .67, .235], allText: 'Gild it all', againText: 'Start again', doneText: 'Gilded', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  element.classList.add('gf');
  const css = document.createElement('style'); css.textContent = CSS;
  const real = document.createElement(o.tag); real.className = 'gf-text'; real.textContent = o.text;
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gf-all'; btn.textContent = o.allText;
  const live = document.createElement('span'); live.className = 'gf-say'; live.setAttribute('role', 'status');
  element.append(css, canvas, real, btn, live);
  let dead = false, engine = null, progress = 0, done = false;
  const say = (name, detail) => element.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  function setProgress(v) { if (Math.abs(v - progress) < .004 && v < .985) return; progress = v; say('progress', { value: v }); if (v > .93 && !done) { done = true; btn.textContent = o.againText; live.textContent = o.doneText; say('gilded', {}); } }
  btn.addEventListener('click', () => done ? api.clear() : api.gild());
  const api = {
    get progress() { return progress; }, gild() { engine?.gild(); }, clear() { done = false; btn.textContent = o.allText; live.textContent = ''; engine?.clear(); progress = 0; say('cleared', {}); },
    rub(a, b, c, d) { engine?.rub(a, b, c, d); }, setText(t) { o.text = t; real.textContent = t; done = false; btn.textContent = o.allText; progress = 0; engine?.bake(); },
    destroy() { dead = true; engine?.destroy(); [css, canvas, real, btn, live].forEach(n => n.remove()); element.classList.remove('gf', 'flat'); },
  };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('OES_texture_float_linear')) { canvas.remove(); btn.hidden = true; element.classList.add('flat'); return api; }
  engine = start(); return api;

  function start() {
    let P, vao, flakeVao, flakeBuf, fbo, tex = {}, half = [1, 1], ext = [1, 1], lines = [];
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
    const FLAKES = 170, fd = new Float32Array(FLAKES * 8), fl = Array.from({ length: FLAKES }, () => ({ life: 0 }));
    function setup() {
      P = { base: link(VERT, BASE, 'a'), hand: link(VERT, HAND, 'a'), shape: link(VERT, SHAPE, 'a'), relief: link(VERT, RELIEF, 'a'), main: link(VERT, MAIN, 'a'), down: link(VERT, DOWN, 'a'), grade: link(VERT, GRADE, 'a'), flake: link(FLAKE_V, FLAKE_F, 'q') };
      fbo = gl.createFramebuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      flakeVao = gl.createVertexArray(); gl.bindVertexArray(flakeVao); const v = [], N = 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / N * 2 - 1, b = y / N * 2 - 1, s = 2 / N; v.push(a, b, a + s, b, a + s, b + s, a, b, a + s, b + s, a, b + s); }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      flakeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flakeBuf); gl.bufferData(gl.ARRAY_BUFFER, fd.byteLength, gl.DYNAMIC_DRAW); ['at', 'spin'].forEach((n, i) => { const l = gl.getAttribLocation(P.flake.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(l, 1); }); tex = {};
    }
    setup();

    const pace = pacer(); let W = 1, H = 1, eye = [0, 0, 5], cam = new Float32Array(9), tan = [1, 1], VP = new Float32Array(16), bakedFor = '', lean = [0, 0];
    function layout() {
      W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const dpr = pace.ratio(W, H), w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
      if (canvas.width !== w || canvas.height !== h || !tex.scene) { canvas.width = w; canvas.height = h; [tex.scene, tex.bloom].forEach(t => t && gl.deleteTexture(t)); tex.scene = mk(w, h, F16); tex.bloom = mk(Math.max(1, w >> 1), Math.max(1, h >> 1), F16, null, true); }
    }
    function aimCamera() {
      const a = W / H, fy = Math.tan(12 * Math.PI / 180); tan = [fy * a, fy]; const tilt = .30 + lean[1] * .05, yaw = lean[0] * .07;
      const fw = half[0] + .06, fh = half[1] * Math.cos(tilt) + .06, dist = Math.max(fw / (tan[0] * (a < .8 ? .92 : .85)), fh / (tan[1] * .76)) + .1;
      const f = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)], c = [0, -.02, -.05]; eye = [c[0] - f[0] * dist, c[1] - f[1] * dist, c[2] - f[2] * dist];
      const l = Math.hypot(f[2], f[0]), r = [-f[2] / l, 0, f[0] / l], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; cam.set([...r, ...u, -f[0], -f[1], -f[2]]);
      const d = v => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]; VP.set([r[0] / tan[0], u[0] / tan[1], f[0], f[0], r[1] / tan[0], u[1] / tan[1], f[1], f[1], r[2] / tan[0], u[2] / tan[1], f[2], f[2], -d(r) / tan[0], -d(u) / tan[1], -d(f) - .2, -d(f)]);
    }
    const toBoard = (x, y) => { const sx = (x * 2 - 1) * tan[0], sy = (1 - y * 2) * tan[1], r = [0, 1, 2].map(i => cam[i] * sx + cam[3 + i] * sy - cam[6 + i]), t = (.03 - eye[2]) / r[2]; return [eye[0] + r[0] * t, eye[1] + r[1] * t]; };

    const setFace = (x, s) => { x.font = o.font.replace(/1em/, `${s}px`); if ('letterSpacing' in x) x.letterSpacing = `${o.letterSpacing * s}px`; };
    /** Best number of lines for a box, each split as evenly as possible. Sizes are per 100 px of type. */
    function fit(x, bw, bh) {
      const words = o.text.trim().split(/\s+/); let best = null; setFace(x, 100); const cap = x.measureText('H').actualBoundingBoxAscent;
      for (let n = 1; n <= Math.min(words.length, 6); n++) {
        let lo = 0, hi = x.measureText(words.join(' ')).width + 1, L0; const wrap = m => { const L = []; let l = ''; for (const k of words) { const t = l ? `${l} ${k}` : k; if (l && x.measureText(t).width > m) { L.push(l); l = k; } else l = t; } L.push(l); return L; };
        for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2, L = wrap(m); if (L.length <= n) { hi = m; L0 = L; } else lo = m; }
        const wide = Math.max(...L0.map(t => x.measureText(t).width)), lead = 98, tall = cap + lead * (L0.length - 1), s = Math.min(bw / wide, bh / tall); if (!best || s > best.s) best = { s, lines: L0, cap, lead, tall: tall * s };
      }
      return best;
    }
    // a coarse copy of the letters and of the rubbing, so progress and flakes need no read-back
    let GW = 1, GH = 1, mask, gRub, gLaid, total = 1;
    function bake() {
      if (dead || gl.isContextLost()) return; const a = W / H, M = .23; half = a < .8 ? [.95, 1.3] : [1.55, .92]; const probe = document.createElement('canvas').getContext('2d'); half[1] = Math.max(.40, Math.min(half[1], fit(probe, (half[0] - M) * 2, (half[1] - M) * 2).tall / 2 + M + .07)); ext = [half[0], half[1]]; bakedFor = `${W}x${H}`;
      aimCamera(); const mw = Math.round(560 * ext[0]), unit = mw / (2 * ext[0]), mh = Math.round(unit * 2 * ext[1]), c = document.createElement('canvas'); c.width = mw; c.height = mh; const x = c.getContext('2d', { willReadFrequently: true }), b = fit(x, (half[0] - M) * 2 * unit, (half[1] - M) * 2 * unit);
      setFace(x, 100 * b.s); x.fillStyle = '#000'; x.fillRect(0, 0, mw, mh); x.fillStyle = '#fff'; x.textAlign = 'center'; lines = []; const y0 = (mh - b.tall) / 2 + b.cap * b.s; b.lines.forEach((t, i) => { const y = y0 + i * b.lead * b.s, w = x.measureText(t).width; x.fillText(t, mw / 2, y); lines.push({ y: (1 - (y - b.cap * b.s * .42) / mh * 2) * ext[1], l: -w / 2 / unit, r: w / 2 / unit, h: b.cap * b.s / unit }); });
      const px = x.getImageData(0, 0, mw, mh).data, sd = signed(px, mw, mh), map = new Float32Array(mw * mh * 4); for (let i = 0; i < mw * mh; i++) map[i * 4] = sd[i] / unit;
      GW = 110; GH = Math.round(GW * ext[1] / ext[0]); mask = new Uint8Array(GW * GH); gRub = new Float32Array(GW * GH); gLaid = new Float32Array(GW * GH); total = 0; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (sd[Math.min(mh - 1, Math.round((1 - (j + .5) / GH) * mh)) * mw + Math.round((i + .5) / GW * mw)] > 0) { mask[j * GW + i] = 1; total++; }
      const ppu = H * Math.min(devicePixelRatio || 1, 2) / (2 * tan[1] * Math.hypot(...eye)), w = Math.min(2048, Math.round(ppu * 2 * ext[0])), h = Math.max(8, Math.round(w * ext[1] / ext[0])), sw = Math.min(640, w), sh = Math.round(sw * ext[1] / ext[0]);
      for (const k of ['base', 'mat', 'h', 'k', 'n', 's0', 's1']) if (tex[k]) gl.deleteTexture(tex[k]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const m = mk(mw, mh, [gl.RGBA16F, gl.RGBA, gl.FLOAT], map); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      tex.base = mk(w, h, F16, null, true); tex.mat = mk(w, h, B8, null, true); tex.h = mk(w, h, F16, null, true); tex.k = mk(w, h, B8, null, true); tex.n = mk(w, h, B8, null, true); tex.s0 = mk(sw, sh, F16); tex.s1 = mk(sw, sh, F16);
      pass(P.base, [tex.base, tex.mat], { uMap: m, uExt: ext, uHalf: half }); mips(tex.base); mips(tex.mat); gl.deleteTexture(m); wipe(); opening(); stale = 1; idle = 0;
    }
    function wipe() { for (const t of [tex.s0, tex.s1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gRub.fill(0); gLaid.fill(0); }
    /** The first letters are done already, so the board shows what is wanted of you. */
    function opening() { if (!o.start || !lines.length) return; const l = lines[0], x1 = l.l + (l.r - l.l) * o.start; for (let k = 0; k < 5; k++) for (let i = 0; i < 14; i++) { const y = l.y + (k / 4 - .5) * l.h, a = l.l - .06 + (x1 - l.l + .06) * i / 14; stroke(a, y, a + (x1 - l.l + .06) / 14, y, 1, 1, .016, 0, true); } stroke(x1 + .12, l.y, x1 + .14, l.y, 0, 1, .2, 0, true); }

    // ---- the hand
    let time = 0, stale = 1, idle = 0, over = false, down = false, handTo = [0, 0], hand = [0, 0], air = 0, auto = null, calmNow = () => calm.matches;
    function stroke(x0, y0, x1, y1, press, near, dt, gust, quiet) {
      pass(P.hand, tex.s1, { uS: tex.s0, uExt: ext, uSeg: [x0, y0, x1, y1], uPress: press, uNear: near, uDt: dt, uGust: gust, uClear: 0 }); [tex.s0, tex.s1] = [tex.s1, tex.s0]; stale = 1; const len = Math.hypot(x1 - x0, y1 - y0);
      if (!near) return; const R = .36, i0 = Math.max(0, Math.floor(((Math.min(x0, x1) - R) / ext[0] * .5 + .5) * GW)), i1 = Math.min(GW - 1, Math.ceil(((Math.max(x0, x1) + R) / ext[0] * .5 + .5) * GW)), j0 = Math.max(0, Math.floor(((Math.min(y0, y1) - R) / ext[1] * .5 + .5) * GH)), j1 = Math.min(GH - 1, Math.ceil(((Math.max(y0, y1) + R) / ext[1] * .5 + .5) * GH));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * GW + i, x = ((i + .5) / GW * 2 - 1) * ext[0], y = ((j + .5) / GH * 2 - 1) * ext[1], l2 = Math.max(1e-6, len * len), u = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / l2)), d = Math.hypot(x - x0 - (x1 - x0) * u, y - y0 - (y1 - y0) * u);
        if (d < .3) gLaid[q] = 1; const b = Math.exp(-d * d / .0105) * press, was = gRub[q]; gRub[q] = Math.min(1, was + b * (len * 3.6 + dt * .55) * (1.05 - was));
        // bare ground giving up its leaf: some of it takes to the air
        if (!quiet && !mask[q] && gLaid[q] && was < .42 && gRub[q] > was + .004 && Math.random() < (gRub[q] - was) * (calmNow() ? .12 : .95)) spawn(x, y, (x1 - x0) / Math.max(dt, .004), (y1 - y0) / Math.max(dt, .004)); }
      if (press && !quiet) measure();
    }
    function measure() { let s = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) s += Math.min(1, gRub[i] / .34); setProgress(Math.min(1, s / total)); }
    function spawn(x, y, vx, vy) { const f = fl.find(f => f.life <= 0); if (!f) return; const sp = Math.min(1, Math.hypot(vx, vy)), r = Math.random; Object.assign(f, { life: 1, x, y, z: .05 + r() * .05, vx: vx * .16 * r() + (r() - .35) * .30, vy: vy * .16 * r() + (r() - .3) * .26, vz: .20 + r() * .55 * (.4 + sp), a: [r() * 6, r() * 6, r() * 6], w: [(r() - .5) * 9, (r() - .5) * 9, (r() - .5) * 5], s: .012 + Math.pow(r(), 2.2) * .052, seed: r() * .98 + .01, t: r() * 9, rest: 0 }); }
    function fly(dt) {
      let n = 0; for (const f of fl) { if (f.life <= 0) continue; n++; f.t += dt; const inside = Math.abs(f.x) < half[0] && Math.abs(f.y) < half[1], floor = (inside ? .035 : -.165) + f.s * .3;
        if (!f.rest) { // thin as breath: air decides where it goes
          const br = .10 + air * .5; f.vx += (br * .9 + Math.sin(f.t * 2.1 + f.seed * 30) * .16 - f.vx * 1.5) * dt; f.vy += (br * .35 + Math.cos(f.t * 1.7 + f.seed * 50) * .14 - f.vy * 1.5) * dt; const flat = Math.abs(Math.cos(f.a[0]) * Math.cos(f.a[1])); f.vz += (-.62 - f.vz * (1.1 + 2.6 * flat)) * dt; f.vx += Math.sin(f.a[1]) * .5 * dt; f.vy -= Math.sin(f.a[0]) * .5 * dt;
          f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; for (let i = 0; i < 3; i++) { f.w[i] += (Math.sin(f.t * 3 + i * 2 + f.seed * 20) * 5 - f.w[i] * .9) * dt; f.a[i] += f.w[i] * dt; }
          if (f.z < floor && f.vz < 0) { f.z = floor; f.rest = 1; f.vx = f.vy = 0; } f.life -= dt * .05; }
        else { f.rest += dt; const k = Math.exp(-dt * 9); f.a[0] = Math.sin(f.a[0]) * k * .98 + .06; f.a[1] = Math.sin(f.a[1]) * k * .98; if (over) { const d = Math.hypot(f.x - hand[0], f.y - hand[1]); if (d < .16 && air > .25) { f.rest = 0; f.vz = .3 + Math.random() * .4; f.vx = (f.x - hand[0]) * 3; f.vy = (f.y - hand[1]) * 3; f.w = [4, -3, 2]; } } f.life -= dt * (f.rest > 5 ? .8 : .02); } }
      return n;
    }
    function gild() { if (auto) return; if (calmNow()) { for (const l of lines) for (let k = 0; k < 5; k++) for (let i = 0; i < 30; i++) { const y = l.y + (k / 4 - .5) * l.h * 1.25, x = l.l - .05 + (l.r - l.l + .1) * i / 30; stroke(x, y, x + (l.r - l.l + .1) / 30, y, 1.3, 1, .02, 0, true); } measure(); setProgress(1); wake(); return; } auto = { t: 0, i: 0 }; idle = 0; wake(); }
    function clear() { auto = null; sweep = 0; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (mask[j * GW + i] && gRub[j * GW + i] > .1 && Math.random() < .10 && !calmNow()) spawn(((i + .5) / GW * 2 - 1) * ext[0], ((j + .5) / GH * 2 - 1) * ext[1], .4, .2); clearing = 1; idle = 0; wake(); }
    let clearing = 0, sweep = 0;
    function step(dt) {
      time += dt; const px = hand[0], py = hand[1], k = 1 - Math.exp(-dt * 24); hand[0] += (handTo[0] - px) * k; hand[1] += (handTo[1] - py) * k; let vx = hand[0] - px, vy = hand[1] - py; const sp = Math.hypot(vx, vy) / Math.max(dt, .001);
      air += (Math.min(1, sp * .55) - air) * (1 - Math.exp(-dt * (sp * .55 > air ? 10 : 1.4)));
      if (clearing) { pass(P.hand, tex.s1, { uS: tex.s0, uExt: ext, uSeg: [9, 9, 9, 9], uPress: 0, uNear: 0, uDt: dt, uGust: 0, uClear: 1 - Math.exp(-dt * 4) }); [tex.s0, tex.s1] = [tex.s1, tex.s0]; stale = 1; clearing -= dt * 1.1; if (clearing <= 0) { clearing = 0; wipe(); opening(); } }
      else if (over && !auto && sweep <= 0) { if (down || sp > .02) stroke(px, py, hand[0], hand[1], down ? 1.5 : .62, 1, dt, Math.min(1, sp * .5)); }
      if (auto) { // the unseen gilder: quick strokes along each line
        const l = lines[auto.i], w = l.r - l.l + .16, T = .45 + w * .62, t0 = auto.t / T; auto.t += dt; const t1 = Math.min(1, auto.t / T), at = t => [l.l - .08 + w * t, l.y + Math.sin(t * w * 34) * l.h * .56], a = at(t0), b = at(t1); stroke(a[0], a[1], b[0], b[1], 1.5, 1, dt, .5); hand = [...b]; handTo = [...b];
        if (t1 >= 1) { auto.t = 0; if (++auto.i >= lines.length) { auto = null; sweep = 1; setProgress(1); } } }
      else if (sweep > 0) { // the soft brush at the end: what never stuck is swept off the board
        const x = -ext[0] + (1 - sweep) * 2.3 * ext[0]; sweep -= dt * 1.1; const x1 = x + dt * 2.6 * ext[0]; for (let y = -ext[1]; y <= ext[1]; y += .12) stroke(x, y, x1, y + .02, .9, 0, dt * 2.2, .5, true);
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 26 && !calmNow()) spawn(x, (Math.random() * 1.6 - .8) * half[1], 1.6, .5); hand = handTo = [x, 0]; }
      else if (!over) stroke(9, 9, 9, 9, 0, 0, dt, 0, true);
      for (let i = 0; i < 2; i++) { const want = calmNow() || !over ? 0 : (i ? -1 : 1) * Math.max(-1, Math.min(1, handTo[i] / half[i])); lean[i] += (want - lean[i]) * (1 - Math.exp(-dt * 3)); }
      const n = fly(dt); idle = over || auto || clearing || sweep > 0 || n ? 0 : idle + dt;
    }
    let shapeWait = 0;
    function draw() {
      if (!tex.base || gl.isContextLost()) return; aimCamera(); const active = over || auto || clearing || sweep > 0 || idle < .5;
      // at rest the loose leaf only stirs, so its shape is rebuilt at half the rate
      if (stale > 1 || active || ++shapeWait % 2 === 0 || manual) { pass(P.shape, [tex.h, tex.k], { uBase: tex.base, uMat: tex.mat, uS: tex.s0, uExt: ext, uTime: calmNow() ? 1 : time }); mips(tex.h); mips(tex.k); pass(P.relief, tex.n, { uH: tex.h, uSize: [2 * ext[0], 2 * ext[1]] }); mips(tex.n); stale = 0; }
      pass(P.main, tex.scene, { uH: tex.h, uN: tex.n, uK: tex.k, uMat: tex.mat, uExt: ext, uHalf: half, uEye: eye, uCam: cam, uTan: tan, uTime: time, uTable: o.table, uGold: o.gold, uGround: o.ground, uClay: o.clay });
      let n = 0; for (const f of fl) if (f.life > 0) { fd.set([f.x, f.y, f.z, f.s, f.a[0], f.a[1], f.a[2], Math.max(1, Math.round(Math.min(1, f.life * 5) * 100)) + f.seed], n++ * 8); }
      if (n) { gl.enable(gl.BLEND); gl.useProgram(P.flake.p); const u = P.flake.u; gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uGold, o.gold); gl.bindVertexArray(flakeVao); gl.bindBuffer(gl.ARRAY_BUFFER, flakeBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fd, 0, n * 8);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const s of [1, 0]) { gl.uniform1f(u.uShade, s); gl.drawArraysInstanced(gl.TRIANGLES, 0, 96, n); } gl.disable(gl.BLEND); }
      pass(P.down, tex.bloom, { uT: tex.scene, uCut: 1.6 }); mips(tex.bloom); pass(P.grade, null, { uT: tex.scene, uB: tex.bloom, uRes: [canvas.width, canvas.height], uTime: time });
    }

    let raf = 0, last = 0, seen = true, manual = false; const REST = 40, moving = () => down || auto || clearing || sweep > 0 || fl.some(f => f.life > 0) || over && Math.hypot(handTo[0] - hand[0], handTo[1] - hand[1]) > .01;
    const advance = d => { const n = Math.max(1, Math.ceil(d / .017)); for (let i = 0; i < n; i++) step(d / n); };
    function frame(now) { raf = requestAnimationFrame(frame); const go = moving(); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) layout(); advance(Math.min(raw, .034)); draw(); if (idle > REST || (calmNow() && idle > .6)) wake(); }
    function wake() { const on = seen && !document.hidden && !dead && !manual && !gl.isContextLost() && !(idle > REST || (calmNow() && idle > .6 && pace.calm)); if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const place = e => { const r = element.getBoundingClientRect(); handTo = toBoard((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (!over) hand = [...handTo]; over = true; idle = 0; wake(); };
    const onDown = e => { if (e.target === btn) return; place(e); down = true; }, onUp = e => { down = false; if (e.pointerType === 'touch') over = false; }, onMove = e => { if (e.target === btn) { over = false; return; } place(e); }, onLeave = () => { over = false; down = false; };
    // a finger that starts on the board rubs it; anywhere else the page scrolls
    const onTouch = e => { const t = e.touches[0], r = element.getBoundingClientRect(), p = toBoard((t.clientX - r.left) / r.width, (t.clientY - r.top) / r.height); if (e.target !== btn && Math.abs(p[0]) < half[0] && Math.abs(p[1]) < half[1] && e.cancelable) e.preventDefault(); };
    element.addEventListener('pointermove', onMove); element.addEventListener('pointerdown', onDown); element.addEventListener('pointerup', onUp); element.addEventListener('pointerleave', onLeave); element.addEventListener('pointercancel', onLeave); element.addEventListener('touchstart', onTouch, { passive: false });
    let wait = 0; const settle = () => { const was = progress; bake(); if (was > .93) { for (const l of lines) for (let k = 0; k < 5; k++) for (let i = 0; i < 30; i++) { const y = l.y + (k / 4 - .5) * l.h * 1.25, x = l.l - .05 + (l.r - l.l + .1) * i / 30; stroke(x, y, x + (l.r - l.l + .1) / 30, y, 1.3, 1, .02, 0, true); } } wake(); if (!raf) draw(); };
    const ro = new ResizeObserver(() => { layout(); if (`${W}x${H}` !== bakedFor) { clearTimeout(wait); wait = setTimeout(settle, 160); } else if (!raf) draw(); }), io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }), vis = () => wake();
    const lost = e => { e.preventDefault(); wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${new URL('./still.webp', import.meta.url)}")`; }, back = () => { for (const x of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic']) gl.getExtension(x); canvas.style.visibility = ''; element.style.backgroundImage = ''; setup(); layout(); settle(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    const begin = () => { if (dead) return; layout(); bake(); draw(); ro.observe(element); io.observe(element); wake(); };
    Promise.race([document.fonts?.load(o.font.replace(/1em/, '40px'), o.text) ?? 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(begin);
    /** Step the clock by hand: for tests and frame-exact recording. */
    api.advance = (s, paint = true) => { manual = true; wake(); if (!tex.base) return; if (s > 0) advance(s); if (paint) draw(); }; api.resume = () => { manual = false; wake(); };
    api.hand = (x, y, press = false, on = true) => { handTo = toBoard(x, y); if (!over) hand = [...handTo]; over = on; down = press && on; idle = 0; };
    const rub = (a, b, c, d) => { const p = toBoard(a, b), q = toBoard(c, d), n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .05)); for (let i = 0; i < n; i++) stroke(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, p[0] + (q[0] - p[0]) * (i + 1) / n, p[1] + (q[1] - p[1]) * (i + 1) / n, 1.4, 1, .02, .3); idle = 0; wake(); };
    return { bake, gild, clear, rub, destroy() { cancelAnimationFrame(raf); clearTimeout(wait); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', lost); for (const [n, f] of [['pointermove', onMove], ['pointerdown', onDown], ['pointerup', onUp], ['pointerleave', onLeave], ['pointercancel', onLeave], ['touchstart', onTouch]]) element.removeEventListener(n, f); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}

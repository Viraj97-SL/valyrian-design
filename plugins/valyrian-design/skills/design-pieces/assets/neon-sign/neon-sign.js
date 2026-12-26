/**
 * Neon sign: any short words as one run of bent glass tube on a glazed tile wall.
 * Press it and it strikes: a glow, one soft dip, then full light on the wall and in every tile.
 *
 *   const sign = mount(element, { text: 'open late', color: '#ff3f2c' });
 *   element.addEventListener('neon-sign:change', e => e.detail.on);
 *   sign.toggle(); sign.setText('back soon'); sign.destroy();
 *
 * How it works, the parts that matter:
 *  1. Letters are strokes, not outlines. Each is a path a glass bender could follow; sharp corners are
 *     softened, and the strokes are linked behind by tube painted black, ending in two electrodes.
 *  2. The tube is drawn once into a texture as "how far across the glass am I, and which way". From that
 *     the shader has the true round normal of every tube for the price of one texture read.
 *  3. Light on the wall is added up along the tube, with its direction, so each uneven tile answers it.
 *  4. Tiles are shiny: every one mirrors the sign from its own slightly wrong angle.
 *  5. It strikes once. Brightness rises, dips a single time and settles; it never flashes.
 */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), DIST = 15, HIGH = .30, LOW = .075, POINTS = 200;

/* Strokes on a grid: capitals from 0 to 100, small letters from 36, tails to 130. [width, stroke, stroke...] */
const GLYPH = {
  A: [80, 'M4 100L40 0L76 100', 'M17 66H63'], B: [68, 'M36 48H6V0H34A24 24 0 0 1 34 48', 'M6 48V100H36A26 26 0 0 0 40 49'], C: [82, 'M78 20A42 50 0 1 0 78 80'], D: [84, 'M24 0H6V100H30A50 50 0 0 0 34 1'], E: [62, 'M58 0H6V100H58', 'M8 49H48'], F: [58, 'M56 0H6V100', 'M8 49H46'], G: [92, 'M78 20A42 50 0 1 0 87 62V54H54'], H: [72, 'M6 0V100', 'M66 0V100', 'M8 49H64'], I: [12, 'M6 0V100'], J: [56, 'M50 0V72A23 28 0 0 1 4 72'], K: [68, 'M6 0V100', 'M62 0L8 56', 'M27 40L66 100'], L: [56, 'M6 0V100H54'], M: [92, 'M6 100V0L46 72L86 0V100'], N: [74, 'M6 100V0L68 100V0'], O: [92, 'M41 .3A42 50 0 1 0 52 .5'], P: [66, 'M6 100V0H34A27 27 0 0 1 34 54H8'], Q: [94, 'M41 .3A42 50 0 1 0 52 .5', 'M58 72L88 104'], R: [68, 'M6 100V0H34A27 27 0 0 1 34 54H8', 'M36 56L64 100'], S: [68, 'M60 15A28 25 0 1 0 34 50A30 25 0 1 1 5 83'], T: [68, 'M2 0H66', 'M34 2V100'], U: [72, 'M6 0V68A30 32 0 0 0 66 68V0'], V: [76, 'M2 0L38 100L74 0'], W: [108, 'M2 0L28 100L54 8L80 100L106 0'], X: [72, 'M4 0L68 100', 'M68 0L4 100'], Y: [72, 'M2 0L36 52L70 0', 'M36 54V100'], Z: [70, 'M4 0H64L4 100H66'],
  a: [67, 'M58 56A28 32 0 1 0 58 80', 'M61 36V100'], b: [66, 'M6 0V100', 'M9 56A28 32 0 1 1 9 80'], c: [58, 'M56 48A28 32 0 1 0 56 88'], d: [67, 'M58 56A28 32 0 1 0 58 80', 'M61 0V100'], e: [68, 'M7 67H62A28 32 0 1 0 55 90'], f: [42, 'M44 4A18 20 0 0 0 20 22V100', 'M4 38H40'], g: [67, 'M58 56A28 32 0 1 0 58 80', 'M61 36V104A27 26 0 0 1 10 114'], h: [62, 'M6 0V100', 'M7 58A25 25 0 0 1 56 62V100'], i: [12, 'M6 36V100', 'M6 9V16'], j: [24, 'M18 36V108A16 18 0 0 1 2 126', 'M18 9V16'], k: [54, 'M6 0V100', 'M50 36L8 76', 'M25 62L54 100'], l: [12, 'M6 0V100'], m: [92, 'M6 36V100', 'M7 56A20 21 0 0 1 46 58V100', 'M47 56A20 21 0 0 1 86 58V100'], n: [62, 'M6 36V100', 'M7 58A25 25 0 0 1 56 62V100'], o: [68, 'M29 36.4A28 32 0 1 0 39 36.4'], p: [66, 'M6 36V130', 'M9 56A28 32 0 1 1 9 80'], q: [67, 'M58 56A28 32 0 1 0 58 80', 'M61 36V130'], r: [40, 'M6 36V100', 'M7 60A24 26 0 0 1 38 39'], s: [54, 'M47 45A21 16 0 1 0 28 68A23 16 0 1 1 6 89'], t: [42, 'M18 8V80A18 19 0 0 0 42 98', 'M2 36H40'], u: [62, 'M6 36V74A25 26 0 0 0 55 78', 'M56 36V100'], v: [56, 'M2 36L28 100L54 36'], w: [84, 'M2 36L22 100L42 44L62 100L82 36'], x: [54, 'M4 36L50 100', 'M50 36L4 100'], y: [58, 'M2 36L29 98', 'M56 36L26 114A16 14 0 0 1 4 124'], z: [54, 'M4 36H48L4 100H50'],
  0: [70, 'M30 .3A29 50 0 1 0 40 .3'], 1: [30, 'M4 20L24 0V100'], 2: [66, 'M5 26A27 28 0 1 1 52 46L5 100H62'], 3: [66, 'M6 16A26 25 0 1 1 30 48', 'M30 48A29 26 0 1 1 4 82'], 4: [70, 'M52 100V0L4 70H66'], 5: [66, 'M56 0H14L10 46A30 30 0 1 1 5 84'], 6: [66, 'M50 2Q8 34 8 70A26 29 0 1 0 60 70A26 29 0 0 0 12 60'], 7: [62, 'M4 0H60L24 100'], 8: [68, 'M30 48A24 24 0 1 1 38 48', 'M30 49A28 26 0 1 0 38 49'], 9: [66, 'M16 98Q58 66 58 30A26 29 0 1 0 6 30A26 29 0 0 0 54 40'],
  '!': [14, 'M7 0V68', 'M7 92V99'], '?': [58, 'M4 24A25 25 0 1 1 38 46Q29 52 29 70', 'M29 92V99'], '.': [12, 'M6 93V99'], ',': [14, 'M8 92L4 110'], ':': [12, 'M6 48V55', 'M6 91V98'], "'": [12, 'M6 0V20'], '-': [42, 'M4 62H38'], '+': [60, 'M4 60H56', 'M30 34V86'], '/': [54, 'M50 0L4 100'], '&': [78, 'M74 100L18 32A17 17 0 1 1 46 26Q44 42 18 56A23 23 0 1 0 66 70'], '♥': [100, 'M46 96L10 50A25 25 0 0 1 50 22A25 25 0 0 1 90 50L54 96'], '→': [92, 'M4 60H86', 'M60 34L86 60L60 86'],
}; GLYPH['\u2019'] = GLYPH["'"];

const BASE = /* glsl */`#version 300 es
precision highp float;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
`;
// tubes, painted returns, cables and clips, each a chain of short straight pieces drawn into a map
const SEG_V = /* glsl */`#version 300 es
precision highp float; layout(location=1) in vec4 aEnds; layout(location=2) in vec4 aInfo; uniform vec4 uView; out vec2 vP; flat out vec4 vE,vI;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec2 d=aEnds.zw-aEnds.xy; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x); float w=aInfo.x*2.; vP=(c.x<0.?aEnds.xy-d*w:aEnds.zw+d*w)+n*c.y*w; vE=aEnds; vI=aInfo; gl_Position=vec4((vP-uView.xy)/uView.zw,0.,1.); }`;
const SEG_F = /* glsl */`#version 300 es
precision highp float; in vec2 vP; flat in vec4 vE,vI; uniform int uMask; out vec4 o;
void main(){ vec2 e=vE.zw-vE.xy; float t=clamp(dot(vP-vE.xy,e)/max(dot(e,e),1e-9),0.,1.); vec2 off=(vP-vE.xy-e*t)/vI.x; float d=length(off); bool clip=vI.w>4.5; if(uMask==1){ if(d>1.||clip) discard; o=vec4(1.); return; } if(d>(clip?1.05:1.9)) discard; gl_FragDepth=clamp(d*.4+(clip?.0:.1)-vI.z*.0,0.,1.); o=vec4(off,mix(vI.y,vI.z,t),vI.w); }`;
// light reaching the wall, as a direction: many small lamps along the tube
const GLOW = BASE + /* glsl */`uniform vec4 uLamp[${POINTS / 2}]; uniform vec4 uView; uniform vec2 uPx; uniform float uN; out vec4 o;
void main(){ vec2 p=uView.xy+(gl_FragCoord.xy/uPx*2.-1.)*uView.zw; vec3 s=vec3(0.); for(int i=0;i<${POINTS};i++){ if(float(i)>=uN) break; vec4 q=uLamp[i>>1]; vec3 d=vec3(((i&1)==0?q.xy:q.zw)-p,${HIGH.toFixed(2)}); float r=dot(d,d); s+=d/(r*sqrt(r)+.004); } o=vec4(s,1.); }`;
const FRAG = BASE + /* glsl */`uniform sampler2D tHigh,tLow,tMask,tGlow,tClip; uniform vec4 uView; uniform vec2 uRes; uniform vec3 uEye,uX,uY,uZ,uNeon,uTile; uniform float uFoc,uTime,uOn,uLen,uR,uCool; out vec4 o;
const vec3 L=normalize(vec3(-.62,.50,.66)); const float TS=.50, H=${HIGH.toFixed(2)}, LO=${LOW.toFixed(3)};
vec2 at(vec2 p){ return (p-uView.xy)/uView.zw*.5+.5; }
// smooth reading inside one piece, exact reading where two pieces meet and an average would mean nothing
vec4 pick(sampler2D t,vec2 u){ vec4 a=textureLod(t,u,0.),b=texelFetch(t,ivec2(u*vec2(textureSize(t,0))),0); return distance(a.xyw,b.xyw)>.22?b:a; }
float box(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
// evening room: a tall window behind on the left, a lit doorway far right
vec3 room(vec3 r,float e){ vec3 c=mix(vec3(.050,.050,.062),vec3(.13,.14,.17),smoothstep(-.6,.9,r.y)); c+=vec3(.80,.90,1.)*box(r,normalize(vec3(-.66,.34,.66)),vec2(.17,.52),.02+e)*3.6; c+=vec3(.80,.90,1.)*box(r,normalize(vec3(-.26,.32,.90)),vec2(.13,.48),.02+e)*2.2; c+=vec3(1.,.80,.56)*box(r,normalize(vec3(.88,-.05,.44)),vec2(.10,.55),.03+e)*1.8; return c*uCool; }
float cover(vec2 off,float a){ return smoothstep(1.+a,1.-a,length(off)); }
vec3 wall(vec2 p,vec3 rd,float fine){
  vec2 g=p/TS+vec2(.5,.13), id=floor(g), f=(fract(g)-.5)*TS; float r1=h2(id+3.1),r2=h2(id+17.7),r3=h2(id+41.3); vec2 wob=(vec2(n2(p*5.+id*7.),n2(p*5.+id*7.+9.))-.5)*.012; vec2 q=abs(f+wob)-(TS*.5-.013); float d=max(q.x,q.y); float tile=smoothstep(.0035,-.0035,d);
  vec2 lip=vec2(smoothstep(-.050,.0,q.x)*sign(f.x),smoothstep(-.050,.0,q.y)*sign(f.y)); vec2 roll=(vec2(n2(p*4.6+id*13.),n2(p*4.6+id*13.+5.))-.5)*.085+(vec2(n2(p*17.),n2(p*17.+5.))-.5)*.020*fine; vec3 N=normalize(vec3((vec2(r1,r2)-.5)*.085+roll+lip*lip*lip*.42,1.)); N=mix(normalize(vec3((vec2(n2(p*70.),n2(p*70.+3.))-.5)*.5,1.)),N,tile);
  vec3 c=uTile*(.86+.26*r3)*(1.-.10*n2(p*3.1+id*5.)); c=mix(c,c*vec3(.90,.94,1.02),r1*.7); c*=1.-.24*smoothstep(-.045,.0,d); c=mix(vec3(.40,.375,.35)*(.8+.3*n2(p*60.)),c,tile); vec2 pc=floor(p*19.); float pit=step(.988,h2(pc+.7))*smoothstep(.16,.03,length(fract(p*19.)-.5+(vec2(h2(pc+3.),h2(pc+8.))-.5)*.5))*tile; c*=1.-.45*pit;
  // what stands in front of the wall takes some of the window's light
  vec2 sp=p+L.xy/L.z*H; float sh=1.-.42*textureLod(tMask,at(sp),1.6).r; vec4 l=pick(tLow,at(p+L.xy/L.z*LO)); sh*=1.-.62*step(.5,l.w)*smoothstep(1.35,.6,length(l.xy)); l=pick(tLow,at(p)); float ao=1.-.45*step(.5,l.w)*smoothstep(1.9,.6,length(l.xy));
  float day=mix(.50,1.06,smoothstep(3.4,-2.6,p.x-p.y*.35)); vec3 e=vec3(.86,.93,1.05)*(max(dot(N,L),0.)*1.18*sh*day+.30*ao)*uCool; vec3 gl=texture(tGlow,at(p)).xyz; e+=uNeon*uOn*uLen*(max(dot(N,gl),0.)*.80+.07*gl.z)*ao*(1.-.0*sh); vec3 col=c*e;
  vec3 r=reflect(rd,N); float F=(.045+.955*pow(1.-max(dot(-rd,N),0.),5.))*mix(.05,1.,tile)*(1.-pit*.7); vec3 m=room(r,.05); vec2 hit=p+r.xy/max(r.z,.2)*H; float s=textureLod(tMask,at(hit),1.3+2.*n2(p*2.)).r*.62+textureLod(tMask,at(hit),4.).r*.8; m+=uNeon*uOn*s*17.; return col+m*F; }
vec3 low(vec4 l,vec2 p,vec3 rd){ // painted glass, rubber boots, cables, steel feet
  vec3 n=vec3(l.xy,sqrt(max(1.-dot(l.xy,l.xy),0.))); int k=int(l.w+.5); vec3 a=k==1?vec3(.030,.029,.031):k==2?vec3(.022,.021,.023):k==3?vec3(.085,.080,.080):vec3(.50,.50,.52); if(k==4) n=normalize(vec3(l.xy*smoothstep(.62,1.,length(l.xy))*.9,1.)); vec3 gl=texture(tGlow,at(p)).xyz; vec3 up=normalize(vec3(gl.xy,.35*gl.z+.001)); vec3 e=vec3(.86,.93,1.05)*(max(dot(n,L),0.)*1.2+.28)*uCool+uNeon*uOn*uLen*length(gl)*(max(dot(n,up),0.)*.8+.12); float gloss=k==1?.045:k==4?.62:.028; float F=gloss+(1.-gloss)*pow(1.-max(dot(-rd,n),0.),5.)*.6; vec3 r=reflect(rd,n); return a*e*(k==4?.35:1.)+(room(r,k==1?.05:.25)+uNeon*uOn*.5*max(r.z,0.))*F; }
vec3 behind(vec2 p,vec3 rd,float px,float fine){ vec2 q=p+rd.xy/rd.z*LO; vec4 l=pick(tLow,at(q)); vec3 c=wall(p,rd,fine); if(l.w>.5){ float a=cover(l.xy,px/uR*.8); if(a>.0) c=mix(c,low(l,q,rd),a); } return c; }
vec3 film(vec3 c){ c*=.86; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.12); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){ vec2 s=gl_FragCoord.xy-.5*uRes; vec3 rd=normalize(uX*s.x+uY*s.y+uZ*uFoc); vec2 p=(uEye-rd*uEye.z/rd.z).xy, q=(uEye+rd*(H-uEye.z)/rd.z).xy; float px=${DIST.toFixed(1)}/uFoc;
  vec4 h=pick(tHigh,at(q)); float len=length(h.xy), c0=h.w>.5?cover(h.xy,px/uR*.9):0.; vec3 col;
  if(c0<.999) col=behind(p,rd,px,1.);
  if(c0>.001){ vec3 t; vec2 off=h.xy; vec3 n=vec3(off,sqrt(max(1.-min(len*len,1.),.0))); vec3 r=reflect(rd,n);
    { float edge=smoothstep(.70,.99,len); vec2 bend=off*len*len*(-.62)*uR*3.2; vec3 bg=behind(p+bend,rd,px,0.); // the wall, turned inside out near the glass edge
      float wallg=smoothstep(.76,.80,len)*smoothstep(.93,.86,len); vec3 glass=bg*mix(vec3(.93,.955,.95),vec3(.28,.34,.36),edge*.88); glass*=1.-.22*wallg; float F=.045+.955*pow(1.-max(dot(-rd,n),0.),4.); vec3 off_=glass*(1.-F*.6)+room(r,.012)*F*1.25+room(reflect(rd,normalize(vec3(-off*.8,n.z))),.02)*.022;
      float path=sqrt(max(1.-len*len*.80,0.)); float e=uOn; vec3 hot=uNeon*(1.5+2.6*path)*e+mix(uNeon,vec3(1.),.33)*pow(path,3.)*1.25*e*e; vec3 lit=glass*.25*(1.-e)+hot*mix(1.,.42,edge)+room(r,.012)*F; t=mix(off_,lit,smoothstep(0.,.10,e));
      float end=h.z; float paint=smoothstep(1.05,.80,end+.10*sin(atan(off.y,off.x)*3.)); float cap=smoothstep(2.6,1.0,end); t*=1.-.45*cap*(1.-paint)*e; vec3 pc=vec3(.024,.023,.025)*(vec3(.86,.93,1.05)*(max(dot(n,L),0.)*1.2+.3)*uCool)+room(r,.03)*(.04+.5*pow(1.-n.z,4.))+uNeon*e*.05*smoothstep(.2,1.,len); t=mix(t,pc,paint); }
    col=mix(col,t,c0); }
  vec4 w=pick(tClip,at(q)); float cw=cover(w.xy,px/uR*3.5)*step(.1,w.w); if(cw>.001){ vec3 n=normalize(vec3(w.xy,sqrt(max(1.-dot(w.xy,w.xy),0.))+.02)); vec3 r=reflect(rd,n); vec3 t=room(r,.12)*1.3+vec3(.55,.56,.58)*vec3(.86,.93,1.05)*(max(dot(n,L),0.)*.5+.10)*uCool+uNeon*uOn*(.05+.75*pow(1.-n.z,2.)); col=mix(col,t,cw); }
  // light scattering in the lens and the evening air
  vec2 u=at(q); vec3 halo=uNeon*uOn*(textureLod(tMask,u,3.).r*.10+textureLod(tMask,u,4.5).r*.13+textureLod(tMask,u,6.).r*.16); col+=halo;
  col=film(col); vec2 v=gl_FragCoord.xy/uRes-.5; col*=1.-.62*dot(v,v); o=vec4(col+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016,1.); }`;

const CSS = `.ns{position:relative;overflow:hidden;isolation:isolate;background:#8d8896}.ns>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ns-hit{position:absolute;margin:0;padding:0;border:0;background:none;cursor:pointer;border-radius:22px;outline:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.ns-hit:focus-visible{outline:2px solid #fff7ea;box-shadow:0 0 0 4px #1b1620,inset 0 0 0 2px #1b1620}
.ns.flat{background:#77727f linear-gradient(120deg,#a09ba9,#5f5a68)}.ns.flat[data-lit]{background:#5a4550 radial-gradient(circle at 50% 50%,#c98a80,#4b4250 75%)}.ns svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}.ns path{fill:none;stroke-linecap:round;stroke-linejoin:round}`;

/** Turn words into strokes: sampled, corners softened, centred. Units are capital heights. */
function bend(lines) {
  const strokes = []; let wide = 0; const LEAD = 1.62, probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  lines.forEach((line, row) => { let x = 0; const mine = [];
    for (const ch of line) { if (ch === ' ') { x += .46; continue; } const g = GLYPH[ch] || GLYPH[ch.normalize('NFD')[0]] || GLYPH[ch.toUpperCase()]; if (!g) continue;
      for (const d of g.slice(1)) { probe.setAttribute('d', d); const len = probe.getTotalLength(), n = Math.max(3, Math.ceil(len / 2)); let pts = Array.from({ length: n + 1 }, (_, i) => { const p = probe.getPointAtLength(len * i / n); return [p.x, p.y]; });
        for (let k = 0; k < 9; k++) pts = pts.map((p, i) => i && i < n ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p);   // glass cannot turn a sharp corner
        mine.push(Object.assign(pts.map(([a, b]) => [x + a / 100, -(b / 100) - row * LEAD]), { row })); }
      x += g[0] / 100 + .20; }
    x = Math.max(.1, x - .20); wide = Math.max(wide, x); if (row % 2) mine.reverse(); mine.forEach(s => { s.shift = x; strokes.push(s); });   /* the next line is wired back the other way, so no cable crosses the words */ });
  strokes.forEach(s => s.forEach(p => { p[0] -= s.shift / 2; })); let lo = 1e9, hi = -1e9; strokes.forEach(s => s.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); })); if (!strokes.length) lo = hi = 0; strokes.forEach(s => s.forEach(p => { p[1] -= (lo + hi) / 2; })); return { strokes, w: wide, h: hi - lo };
}
/** Break the words into the lines that let the sign be largest in this box. */
function set(text, w, h, most = 2.1) { const fixed = text.split('\n'); if (fixed.length > 1) return bend(fixed); const words = text.trim().split(/\s+/); let best = null; for (let m = 0; m < 1 << Math.min(5, words.length - 1); m++) { const lines = [[words[0]]]; words.slice(1).forEach((x, i) => m >> i & 1 ? lines.push([x]) : lines[lines.length - 1].push(x)); const b = bend(lines.map(l => l.join(' '))); b.k = Math.min(w / b.w, h / Math.max(b.h, .6), most); if (!best || b.k > best.k * 1.02) best = b; } return best; }

export function mount(element, options = {}) {
  const o = { text: 'open late', on: true, color: '#ff3f2c', tile: '#d9d3dc', label: null, ...options }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), listen = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const css = make('style'), hit = make('button', 'ns-hit'); css.textContent = CSS; hit.type = 'button'; hit.setAttribute('role', 'switch'); element.classList.add('ns'); element.append(css, hit); let on = !!o.on, text = String(o.text), dead = false, stage = null, svg = null, ro = null;
  const say = () => { hit.setAttribute('aria-label', o.label || `Neon sign: ${text.replace(/\s+/g, ' ')}`); hit.setAttribute('aria-checked', String(on)); }; say();
  function toggle(to = !on) { to = !!to; if (to === on) return; on = to; say(); stage ? stage.strike() : flat(); element.dispatchEvent(new CustomEvent('neon-sign:change', { bubbles: true, detail: { on, text } })); }
  listen(hit, 'click', () => toggle());
  const api = { get on() { return on; }, get text() { return text; }, toggle, setText(t) { text = String(t); say(); stage ? stage.words() : flat(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); ro?.disconnect(); [css, hit, svg].forEach(e => e?.remove()); element.classList.remove('ns', 'flat'); delete element.dataset.ready; delete element.dataset.lit; } };
  function flat() { // no WebGL: the same strokes in vector, still a switch
    element.classList.add('flat'); on ? element.dataset.lit = '' : delete element.dataset.lit; const W = element.clientWidth || 600, H = element.clientHeight || 400, b = set(text, W * .8, H * .6, 1e4), k = b.k, d = b.strokes.map(s => 'M' + s.map(p => `${(W / 2 + p[0] * k).toFixed(1)} ${(H / 2 - p[1] * k).toFixed(1)}`).join('L')).join(''), r = k * .105; svg ??= element.insertBefore(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), hit); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = on ? `<path d="${d}" stroke="${o.color}" stroke-opacity=".28" stroke-width="${r * 3.4}"/><path d="${d}" stroke="${o.color}" stroke-width="${r}"/><path d="${d}" stroke="#ffe2d2" stroke-width="${r * .42}"/>` : `<path d="${d}" stroke="#3d3a45" stroke-opacity=".75" stroke-width="${r}"/><path d="${d}" stroke="#c9c6d0" stroke-width="${r * .72}"/><path d="${d}" stroke="#fff" stroke-opacity=".8" stroke-width="${r * .14}" transform="translate(${-r * .2} ${-r * .2})"/>`;
    Object.assign(hit.style, { left: `${W / 2 - b.w * k / 2 - 24}px`, top: `${H / 2 - b.h * k / 2 - 24}px`, width: `${b.w * k + 48}px`, height: `${b.h * k + 48}px` }); element.dataset.ready = ''; }
  const fallback = e => { if (dead) return; console.warn('neon-sign: no WebGL, drawing it flat', e?.message || e); flat(); ro = new ResizeObserver(flat); ro.observe(element); };
  try { build(); } catch (e) { stage?.destroy(); stage = null; element.querySelector(':scope>canvas')?.remove(); fallback(e); } return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, hit); const P = painter(canvas), { gl } = P; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float targets are missing');
    const main = P.program(FRAG), glow = P.program(GLOW), seg = P.program(SEG_F, SEG_V), T = [0, 1, 2, 3, 4].map(i => P.texture(i, { mips: i === 2 })), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(), vao = gl.createVertexArray(), buf = gl.createBuffer(), rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); };
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); [1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    let W = 1, H = 1, foc = 1, time = 0, view = [0, 0, 1, 1], R = .05, sum = 0, cam, px = 0, py = 0, cx = 0, cy = 0, level = 0, age = 9, from = 0, wait = .55, key = ''; if (calm.matches) { level = on ? 1 : 0; wait = 0; } else if (on) age = -wait;
    function look() { const a = .17 + cx * .075, b = .07 + cy * .05, z = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], X = [Math.cos(a), 0, -Math.sin(a)], Y = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]; cam = { e: z.map(v => v * DIST), X, Y, Z: z.map(v => -v) }; }

    /** Lay the glass: lit strokes in front, painted returns, boots and cables behind, clips across. */
    function lay(full) {
      const ppu = foc / DIST, vw = W / ppu / 2, vh = H / ppu / 2, b = set(text, vw * 2 * (W < 600 ? .84 : .74), vh * 2 * .62), k = b.k; view = [0, 0, vw * 1.12, vh * 1.12]; R = .050 * k; const hi = [], lo = [], wire = [], S = b.strokes.map(s => s.map(p => [p[0] * k, p[1] * k]));
      const run = (list, pts, r, kind, z0, z1) => { let s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = s[s.length - 1]; for (let i = 1; i < pts.length; i++) list.push(...pts[i - 1], ...pts[i], r, z0 ?? Math.min(s[i - 1], L - s[i - 1]) / r, z1 ?? Math.min(s[i], L - s[i]) / r, kind); return L; };
      // take the strokes in reading order, turning each round when that makes the link behind it shorter
      const gap = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]); for (let i = 1; i < S.length; i++) { const end = S[i - 1][S[i - 1].length - 1]; if (gap(end, S[i][S[i].length - 1]) < gap(end, S[i][0])) S[i].reverse(); }
      const lamps = []; sum = 0; S.forEach(s => { let l = 0; for (let i = 1; i < s.length; i++) l += gap(s[i], s[i - 1]); sum += l < R * 6 ? run(hi, s, R, 1, 3, 3) : run(hi, s, R, 1); });
      const curve = (a, c, d, e, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(j => u * u * u * a[j] + 3 * u * u * t * c[j] + 3 * u * t * t * d[j] + t * t * t * e[j]); });
      for (let i = 1; i < S.length; i++) { const a = S[i - 1][S[i - 1].length - 1], c = S[i][0], l = gap(a, c); if (l > R * 2.4 && l < k * .62) run(lo, [a, c], R * .80, 1, LOW, LOW); else if (l >= k * .62) run(lo, curve(a, [a[0], a[1] - k * .16], [c[0], c[1] + k * .16], c), R * .34, 2, LOW * .6, LOW * .6); }   // short links are glass, long ones wire
      if (S.length) { const a = S[0][0], z = S[S.length - 1][S[S.length - 1].length - 1], low = -vh * 1.1, out = (p, side) => { const q = [p[0] + side * R * 1.5, p[1] - R * 6.2], v = [p[0] + side * R * 1.9, q[1] - R * 6]; run(lo, [p, q], R * .92, 1, LOW, LOW); run(lo, [q, v], R * 1.22, 3, LOW, LOW); run(lo, curve(v, [v[0] + side * R, v[1] - R * 9], [v[0] + side * vw * .22, low * .55], [v[0] + side * vw * .16, low]), R * .40, 2, LOW * .6, LOW * .6); }; const s = z[0] < 0 ? -1 : 1; out(a, -1); out(z, s); }
      S.forEach(s => { let l = 0; const cum = s.map((p, i) => l += i ? gap(p, s[i - 1]) : 0); if (l < R * 9) return; const n = Math.max(1, Math.round(l / (k * 1.15))); for (let j = 0; j < n; j++) { const want = l * (j + .5) / n, i = clamp(cum.findIndex(v => v >= want), 1, s.length - 1), p = s[i], q = s[i - 1], g = gap(p, q) || 1, nx = -(p[1] - q[1]) / g, ny = (p[0] - q[0]) / g, w = R * 1.02; for (const e of [-.40, .40]) { const ox = (p[0] - q[0]) / g * R * e, oy = (p[1] - q[1]) / g * R * e; wire.push(p[0] - nx * w + ox, p[1] - ny * w + oy, p[0] + nx * w + ox, p[1] + ny * w + oy, R * .19, 0, 0, 5); } lo.push(p[0], p[1], p[0], p[1] + 1e-4, R * 1.55, .01, .01, 4); } });
      const all = []; S.forEach(s => s.forEach((p, i) => { if (i) all.push(p); })); const every = Math.max(1, all.length / POINTS); for (let i = 0; i < all.length && lamps.length < POINTS; i += every) lamps.push(all[Math.floor(i)]); const flatLamps = new Float32Array(POINTS * 2); lamps.forEach((p, i) => { flatLamps[i * 2] = p[0]; flatLamps[i * 2 + 1] = p[1]; });
      // three small renders: front map, back map, and a plain mask whose blurred copies serve as reflections and haze
      const aspect = view[3] / view[2], draw = (i, list, w, mask) => { const h = Math.max(2, Math.round(w * aspect)); T[i].blank(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T[i].t, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); if (!mask) gl.clearColor(9, 9, 9, -20); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); seg.use(); seg.f('uView', ...view); seg.i('uMask', mask ? 1 : 0); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 8); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); T[i].finish(); };
      const big = Math.min(2048, Math.round(W * full * 1.12 / 256 + .5) * 256); draw(0, hi, big); draw(1, lo, big); draw(4, wire, big); draw(2, hi, 768, true); const gw = 288, gh = Math.max(2, Math.round(gw * aspect)); P.bake(T[3], gw, gh, () => { glow.use(); glow.f('uView', ...view); glow.f('uPx', gw, gh); glow.f('uN', lamps.length); gl.uniform4fv(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'uLamp'), flatLamps); }); sum /= Math.max(1, lamps.length);
      const c = ppu, m = 22; Object.assign(hit.style, { left: `${W / 2 - b.w * k * c / 2 - m}px`, top: `${H / 2 - b.h * k * c / 2 - m}px`, width: `${b.w * k * c + 2 * m}px`, height: `${b.h * k * c + 2 * m}px` }); }
    function resize(r, full) { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); foc = DIST * (W < 600 ? W / 3.2 : Math.min(H / 3.5, W / 4.3)); const now = `${W}x${H}x${text}`; if (now !== key) { key = now; lay(full); } }
    /** One strike: up to a third, one soft dip, then full. Under one flash a second by design. */
    const curve = t => { const s = (a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }; return .36 * s(0, .16) - .24 * s(.22, .42) + .62 * s(.46, .95) + .26 * s(.8, 2.4); };
    function step(dt) { time += dt; let live = false; if (calm.matches) { level = on ? 1 : 0; } else { if (age < 9) { age += dt; live = age < 2.6; } if (on) level = age < 0 ? 0 : Math.max(from * (1 - clamp(age / .1, 0, 1)), curve(age)); else level *= Math.exp(-dt * 13); if (!on && level < .002) level = 0; }
      const m = calm.matches ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 3); cy += (py * m - cy) * Math.min(1, dt * 3); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .004) live = true; const ox = cx, oy = cy; cx += Math.sin(time * .37) * .10 * m; cy += Math.sin(time * .29) * .10 * m; look(); cx = ox; cy = oy; return live; }
    function render() { const k = canvas.width / W; main.use(); ['tHigh', 'tLow', 'tMask', 'tGlow', 'tClip'].forEach((n, i) => main.i(n, i)); main.f('uView', ...view); main.f('uRes', canvas.width, canvas.height); main.f('uEye', ...cam.e); main.f('uX', ...cam.X); main.f('uY', ...cam.Y); main.f('uZ', ...cam.Z); main.f('uFoc', foc * k); main.f('uTime', time); main.f('uOn', level); main.f('uLen', sum * .34); main.f('uR', R); main.f('uCool', 1 - .74 * level); main.f('uNeon', ...rgb(o.color)); main.f('uTile', ...rgb(o.tile)); P.draw(); }
    const ticker = { current: null }; stage = { strike() { from = on ? 0 : level; age = 0; ticker.current?.poke(); if (calm.matches) ticker.current?.redraw(); }, words() { key = ''; ticker.current?.redraw(true); }, destroy() { ticker.current?.destroy(); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(depth); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); P.destroy(); canvas.remove(); } };
    listen(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; ticker.current?.poke(); }); listen(element, 'pointerleave', () => { px = py = 0; ticker.current?.poke(); });
    listen(canvas, 'webglcontextlost', e => { e.preventDefault(); if (dead || !stage) return; const s = stage; stage = null; s.destroy(); fallback('context lost'); });
    const c = ticker.current = clock(element, listen, calm, { step, render, resize, hz: 90 }); canvas.style.opacity = 1; element.dataset.ready = ''; api.advance = c.advance; api.resume = c.resume;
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

/**
 * Embroidered title: any words sewn in satin stitch on heavy twill. The needle sews them in when they
 * appear, and the sheen of each thread changes with the light and with the way the stitch runs.
 *
 *   const title = mount(element, { text: 'Made by hand', thread: '#cf9130', hem: '#dccfae', cloth: '#33547c' });
 *   element.addEventListener('embroidered-title:sewn', () => {});
 *   title.sew(); title.setText('New words'); title.destroy();
 *
 * How it works, the parts that matter:
 *  1. The lettering is drawn for this piece as paths, the way an embroidery pattern is: each stroke of each
 *     letter is one satin column. Latin letters with common accents, digits and simple punctuation; any other
 *     character shows the words flat instead of leaving it out.
 *  2. A column is a ribbon along its path, and the threads are drawn across it: parallel, packed, turning
 *     smoothly round curves. Wide columns are split into two rows.
 *  3. A thread is shaded as a bundle of fibres, so one broad band of sheen crosses the letters and moves
 *     with the light.
 *  4. The twill is woven thread by thread in Blender.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* satin: the threads are drawn across the ribbon, so they can neither gap nor cross */
const SATIN_VS = `#version 300 es
in vec2 p; in vec2 tan_; in vec4 b; uniform vec2 uRes,uOff; out vec2 vT; out vec4 vB; out vec2 vP;
void main(){ vT=tan_; vB=b; vec2 q=p+uOff; vP=p; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.); }`;
const SATIN_FS = `#version 300 es
precision highp float; in vec2 vT; in vec4 vB; in vec2 vP; out vec4 o; uniform vec3 uL,uC; uniform float uProg,uShadow;
float h1(float x){ return fract(sin(x*91.7)*43758.5); }
void main(){ float u=vB.y, k=floor(u); if(k>=uProg) discard;
  if(uShadow>.5){ o=vec4(1.); return; }
  float v=vB.x, half_=vB.z, f=fract(u)*2.-1.; float rnd=h1(k+vB.w*311.);
  float reach=1.-rnd*1.1/max(half_,3.); float edge=(reach-abs(v))*half_; float al=smoothstep(-.5,.7,edge); if(al<=0.) discard;   // ends a hair uneven
  vec2 t=normalize(vT), n=vec2(-t.y,t.x);
  float round_=sqrt(max(0.,1.-f*f*.86)); float dome=v*v*v;                                   // each thread is round, and the column is padded
  vec3 N=normalize(vec3(t*f*.52+n*(dome*.85+v*.16),.55+.45*round_));
  vec3 T=normalize(vec3(n,-dome*.55));                                                       // the way the thread runs, diving at its ends
  vec3 L=uL, H=normalize(L+vec3(0.,0.,1.)); float th=dot(T,H); float s2=max(0.,1.-th*th);
  float sheen=pow(s2,11.), core=pow(s2,40.);
  vec3 base=uC*(.95+.09*rnd)*(.97+.05*h1(floor(vP.x*.7+vP.y*.31)+k));
  float dif=max(0.,dot(N,L));
  vec3 c=base*(dif*vec3(.82,.76,.66)+vec3(.19,.22,.29));
  c+=mix(base,vec3(1.,.95,.84),.42)*(sheen*.44+core*.34)*smoothstep(0.,.5,dot(N,L))*(.86+.14*rnd);
  c*=(.70+.30*round_)*(.80+.20*smoothstep(0.,2.6,edge));                                        // the valley between threads, and the fall at the edge
  c=c/(1.+max(c-.78,0.)*.8); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*al,al); }`;
const THREAD_VS = `#version 300 es
in vec2 corner; in vec4 a; in vec4 b; uniform vec2 uRes,uOff; uniform float uProg,uGrow; out vec2 q; flat out vec4 info; flat out vec2 dir; flat out float len,hw;
void main(){ float order=b.y; float f=clamp(uProg-order,0.,1.); if(order<0.) f=1.;
  vec2 p0=a.xy, p1=mix(a.xy,a.zw,f); vec2 d=p1-p0; len=length(d); d=len>1e-3?d/len:vec2(1,0); dir=d; hw=b.x*.5*uGrow; vec2 n=vec2(-d.y,d.x);
  float pad=hw+1.5; q=vec2(mix(-pad,len+pad,corner.x*.5+.5), corner.y*pad); info=b;
  vec2 p=p0+d*q.x+n*q.y+uOff*hw; gl_Position=f<=0.?vec4(2.,2.,0.,1.):vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const THREAD_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec4 info; flat in vec2 dir; flat in float len,hw; out vec4 o; uniform vec3 uL,uC0,uC1,uC2; uniform float uShadow,uPx;
float h1(float x){ return fract(sin(x*91.7)*43758.5); }
void main(){ float x=clamp(q.x,0.,len); float d=length(vec2(q.x-x,q.y))-hw;
  if(uShadow>.5){ float c=smoothstep(hw*.9,-hw*.6,d); o=vec4(c); return; }
  float al=smoothstep(uPx*.8,-uPx*.8,d); if(al<=0.) discard;
  float v=clamp(q.y/hw,-1.,1.), z=sqrt(max(0.,1.-v*v*.94));
  // the ends go down into the cloth
  float e=hw*2.2, s0=clamp(q.x/e,0.,1.), s1=clamp((len-q.x)/e,0.,1.); float lift=min(s0,s1); float slope=(1.-s0)*(1.-s0)*.9-(1.-s1)*(1.-s1)*.9;
  float ply=sin((q.x*.55+q.y*1.15)/hw*3.1+info.w*9.); float fibre=sin((q.y*4.2+q.x*.35)/hw*3.+info.w*31.+sin(q.x*.21)*2.);
  vec3 D=vec3(dir,0.), P=vec3(-dir.y,dir.x,0.);
  vec3 N=normalize(P*(v*.95+ply*.08+fibre*.035)+D*(-slope)+vec3(0.,0.,z+.08));
  vec3 T=normalize(D+P*(.30+.04*fibre)+vec3(0.,0.,slope*.8));                      // the twist of the thread
  vec3 L=uL, H=normalize(L+vec3(0.,0.,1.)); vec3 base=info.z<.5?uC0:info.z<1.5?uC1:uC2; base*=.95+.1*h1(info.w);
  float th=dot(T,H), sheen=pow(max(0.,1.-th*th),38.), broad=pow(max(0.,1.-th*th),7.);
  float dif=max(0.,dot(N,L)*.82+.18);
  vec3 c=base*(dif*1.06*vec3(1.05,.99,.90)+vec3(.20,.24,.32))*(.91+.09*ply)*(.96+.04*fibre);
  c+=mix(base,vec3(1.),.55)*(sheen*.42+broad*.10)*smoothstep(-.1,.6,dot(N,L))*(.88+.12*fibre);
  c*=(.80+.20*smoothstep(0.,1.,lift))*(.76+.24*z);
  c=c/(1.+max(c-.8,0.)*.8); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*al,al); }`;
const FULL_VS = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const CLOTH_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D tCloth,tShade; uniform vec2 uRes,uLamp; uniform vec3 uL,uCloth; uniform float uTile,uThick;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vec2(u.x,1.-u.y)*uRes; vec2 t=p/uTile+vec2(n2(p*.006),n2(p*.006+7.))*.02;
  vec4 c=texture(tCloth,t); float e=1.4/512.;
  vec2 g=vec2(texture(tCloth,t+vec2(e,0.)).r-texture(tCloth,t-vec2(e,0.)).r, texture(tCloth,t+vec2(0.,e)).r-texture(tCloth,t-vec2(0.,e)).r);
  vec3 N=normalize(vec3(-g*1.9+vec2(n2(p*.011)-.5,n2(p*.011+3.)-.5)*.22,1.));
  // dyed warp over pale weft, faded unevenly, with the slubs of a heavy cloth
  float slub=n2(vec2(p.x*.55,p.y*.018))*.6+n2(vec2(p.x*1.7,p.y*.05))*.4, fade=n2(p*.0045+2.)*.65+n2(p*.017)*.35;
  vec3 dyed=uCloth*(.68+.62*slub)*(.82+.42*fade), pale=mix(uCloth*1.9,vec3(.30,.33,.37),.6);
  vec3 alb=mix(pale,dyed,smoothstep(.2,.8,c.g))*(.62+.62*c.r);
  float sh=texture(tShade,u).r, ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; ao+=texture(tShade,u+vec2(cos(a),sin(a))*uThick*2.4/uRes).r; } ao/=8.;
  float nl=max(0.,dot(N,uL)); vec2 dl=(p-uLamp)/max(uRes.x,uRes.y); float fall=1.14-.62*dot(dl,dl);
  vec3 col=alb*(vec3(1.18,1.08,.95)*nl*(1.-.56*sh)*fall+vec3(.30,.36,.48)*(1.-.45*ao));
  vec2 v=u-.5; col*=1.-.38*dot(v,v); col=col/(1.+max(col-.8,0.)*.8); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)*.008; o=vec4(col,1.);
}`;
/* a steel needle: tip at uTip, eye behind it */
const NEEDLE_VS = `#version 300 es
in vec2 corner; uniform vec2 uRes,uTip,uAxis; uniform float uLen; out vec2 q;
void main(){ vec2 n=vec2(-uAxis.y,uAxis.x); q=vec2(mix(-.06,1.06,corner.x*.5+.5)*uLen, corner.y*uLen*.09); vec2 p=uTip+uAxis*q.x+n*q.y; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const NEEDLE_FS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform float uLen,uPx,uShadow; uniform vec2 uAxis; uniform vec3 uL;
void main(){ float x=q.x/uLen; float w=uLen*.022*smoothstep(0.,.34,x)*(1.+.18*smoothstep(.75,.9,x)); float d=length(vec2(q.x-clamp(q.x,0.,uLen),q.y))-w;
  float eye=length(vec2(q.x-clamp(q.x,uLen*.82,uLen*.93),q.y))-uLen*.0075;
  if(uShadow>.5){ float a=smoothstep(uLen*.025,-uLen*.005,d)*.34*smoothstep(0.,.15,x); o=vec4(0.,0.,0.,a); return; }
  float al=smoothstep(uPx*.8,-uPx*.8,d)*smoothstep(-uPx,uPx,eye); if(al<=0.) discard;
  float v=clamp(q.y/max(w,.3),-1.,1.); vec2 P=vec2(-uAxis.y,uAxis.x); vec3 N=vec3(P*v,sqrt(max(0.,1.-v*v)));
  vec3 R=reflect(vec3(0.,0.,-1.),N); float band=smoothstep(.1,.9,R.y*-.7+R.x*-.5+.45); vec3 c=mix(vec3(.10,.11,.13),vec3(.78,.80,.84),band);
  c+=pow(max(0.,dot(R,uL)),24.)*.9; c*=.75+.25*smoothstep(uPx*2.,0.,-eye)+.25; o=vec4(clamp(c,0.,1.)*al,al); }`;

const CSS = `@font-face{font-family:"Stitch Serif";src:url("${url('gabarito.woff2')}") format("woff2");font-weight:100 900;font-display:block}
.em{position:relative;overflow:hidden;background:#3a5777;-webkit-user-select:none;user-select:none}
.em canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.em-hit{position:absolute;margin:0;padding:0;border:0;border-radius:10px;background:none;color:transparent;cursor:pointer;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
.em-hit:focus-visible{outline:3px dashed #fff3d6;outline-offset:6px;box-shadow:0 0 0 14px #16283c80}
.em-sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.em.flat .em-hit{left:8%!important;top:18%!important;width:84%!important;height:64%!important;display:grid;place-items:center;text-align:center;border:3px dashed var(--em-edge);color:var(--em-thread);font:900 clamp(32px,11vw,150px)/1.02 "Stitch Serif",Georgia,serif;text-shadow:0 3px 2px #0009;white-space:pre-line;cursor:auto;overflow-wrap:anywhere}`;

/*
 * The lettering, drawn for this piece: every letter is the path the satin column follows. Baseline 0, capitals
 * 100 high, small letters 70. "|" parts the strokes, "x,y" is a point, A(cx,cy,rx,ry,from,to) an arc in degrees.
 */
const GLYPHS = {
  A: '0,0 30,100|30,100 60,0|11,32 49,32', B: '0,0 0,100|0,100 27,100 A(27,76,23,24,90,-90) 0,52|0,52 30,52 A(30,26,26,26,90,-90) 0,0', C: 'A(40,50,40,50,48,312)', D: '0,0 0,100|0,100 14,100 A(14,50,44,50,90,-90) 0,0', E: '0,0 0,100|0,100 46,100|0,52 40,52|0,0 46,0', F: '0,0 0,100|0,100 46,100|0,52 40,52',
  G: 'A(40,50,40,50,48,360)|48,50 80,50', H: '0,0 0,100|56,0 56,100|0,52 56,52', I: '0,0 0,100', J: '40,100 40,27 A(20,27,20,27,0,-175)', K: '0,0 0,100|52,100 0,42|18,59 54,0', L: '0,100 0,0|0,0 44,0', M: '0,0 3,100|3,100 40,34|40,34 77,100|77,100 80,0', N: '0,0 0,100|0,100 60,0|60,0 60,100', O: 'A(43,50,43,50,90,450)', P: '0,0 0,100|0,100 27,100 A(27,74,27,26,90,-90) 0,48',
  Q: 'A(43,50,43,50,90,450)|54,24 86,-4', R: '0,0 0,100|0,100 27,100 A(27,74,27,26,90,-90) 0,48|24,48 54,0', S: 'A(29,75,27,25,35,270) A(29,25,29,25,90,-145)', T: '0,100 62,100|31,100 31,0', U: '0,100 0,31 A(30,31,30,31,180,360) 60,100', V: '0,100 31,0|31,0 62,100', W: '0,100 23,0|23,0 47,74|47,74 71,0|71,0 94,100', X: '0,100 58,0|0,0 58,100', Y: '0,100 29,50|58,100 29,50|29,50 29,0', Z: '2,100 56,100|56,100 0,0|0,0 58,0',
  a: 'A(28,35,28,35,0,360)|56,70 56,0', b: '0,100 0,0|A(29,35,29,35,180,-180)', c: 'A(31,35,31,35,44,316)', d: 'A(29,35,29,35,0,360)|58,100 58,0', e: '1,36 61,36|A(31,35,31,35,2,318)', f: '18,0 18,80 A(38,80,20,20,180,62)|0,66 40,66', g: 'A(29,35,29,35,0,360)|58,70 58,-6 A(31,-6,27,28,0,-148)',
  h: '0,100 0,0|0,42 A(27,42,27,28,180,0) 54,0', i: '0,70 0,0|0,95 0,96', j: '22,70 22,-12 A(3,-12,19,20,0,-125)|22,95 22,96', k: '0,100 0,0|44,70 0,28|15,42 48,0', l: '0,100 0,0', m: '0,70 0,0|0,44 A(22,44,22,26,180,0) 44,0|44,44 A(66,44,22,26,180,0) 88,0', n: '0,70 0,0|0,42 A(27,42,27,28,180,0) 54,0', o: 'A(32,35,32,35,90,450)',
  p: '0,70 0,-30|A(29,35,29,35,180,-180)', q: 'A(29,35,29,35,0,360)|58,70 58,-30', r: '0,70 0,0|0,40 A(30,40,30,30,180,62)', s: 'A(23,52,21,18,35,270) A(23,17,23,17,90,-145)', t: '16,90 16,20 A(35,20,19,20,180,292)|0,68 38,68', u: '0,70 0,28 A(27,28,27,28,180,360) 54,70|54,70 54,0', v: '0,70 27,0|27,0 54,70', w: '0,70 19,0|19,0 39,52|39,52 59,0|59,0 78,70', x: '0,70 50,0|0,0 50,70', y: '0,70 28,3|56,70 17,-30', z: '2,70 48,70|48,70 0,0|0,0 50,0',
  0: 'A(30,50,30,50,90,450)', 1: '3,79 26,100|26,100 26,0', 2: 'A(29,72,28,28,162,-38) 0,0|0,0 58,0', 3: 'A(27,75,26,25,152,-90)|A(27,26,29,26,90,-152)', 4: '42,0 42,100|42,100 0,30|0,30 60,30', 5: '52,100 9,100|9,100 5,55|5,55 A(28,32,30,32,128,-142)', 6: 'A(30,31,30,31,0,360)|A(47,36,47,64,94,176)', 7: '0,100 58,100|58,100 18,0', 8: 'A(30,76,23,24,-90,270)|A(30,27,29,27,90,450)', 9: 'A(29,69,30,31,0,360)|A(12,64,47,64,0,-86)',
  '.': '0,3 0,4', ',': '4,5 -4,-15', '!': '0,100 0,34|0,3 0,4', '?': 'A(25,76,24,24,165,-90) 25,32|25,3 25,4', "'": '0,100 0,76', '’': '0,100 0,76', '-': '0,40 30,40', ':': '0,52 0,53|0,4 0,5', '&': '60,0 17,62 A(31,80,17,20,222,-42) 12,38 A(29,26,27,26,135,320) 62,46', '+': '0,44 46,44|23,21 23,67', '/': '0,-6 40,106',
};
const ACCENTS = { '́': '-7,0 8,15', '̀': '-8,15 7,0', '̂': '-14,0 0,13|0,13 14,0', '̈': '-13,6 -12,6|12,6 13,6', '̃': '-15,1 -7,10 6,2 15,11', '̊': 'A(0,9,8,8,0,360)' };
const STROKE = 20, SPACE = 30, GAP = 13;

/** Strokes of one glyph as lists of points. */
function strokes(spec) {
  return spec.split('|').map(part => { const pts = []; for (const [, arc, x, y] of part.matchAll(/A\(([^)]*)\)|(-?[\d.]+),(-?[\d.]+)/g)) {
    if (arc == null) { pts.push([+x, +y]); continue; }
    const [cx, cy, rx, ry, a, b] = arc.split(',').map(Number), n = Math.max(2, Math.ceil(Math.abs(b - a) / 4)); for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } }
    return pts; });
}
/** One character as { strokes, left, width } in font units, or null if the lettering has no such character. */
function glyph(ch) {
  const [base, ...marks] = [...ch.normalize('NFD')], spec = GLYPHS[base]; if (!spec || marks.some(m => !ACCENTS[m])) return null;
  const list = strokes(spec), xs = list.flat().map(p => p[0]), left = Math.min(...xs), width = Math.max(...xs) - left, top = Math.max(...list.flat().map(p => p[1]));
  if (marks.length) { if (base === 'i' && list.length > 1) list.pop(); const mx = left + width / 2; let y = (base === 'i' ? 70 : top) + 20; for (const m of marks) { list.push(...strokes(ACCENTS[m]).map(s => s.map(([a, b]) => [a + mx, b + y]))); y += 20; } }
  return { list, left, width };
}
export const canSew = text => [...String(text)].every(c => /\s/.test(c) || glyph(c));

/** Lay the words in the middle of a W by H box, as large as they go. Returns strokes in css pixels and the scale. */
function typeset(text, W, H) {
  const words = String(text).split(/\s+/).filter(Boolean), forced = String(text).includes('\n') && !(H > W * 1.3) ? String(text).split('\n').map(l => l.trim()) : null;
  const measure = line => [...line].reduce((w, c, i) => w + (c === ' ' ? SPACE + GAP : glyph(c).width + STROKE + GAP), 0) - GAP;
  const room = { w: W * (W < 600 ? .84 : .78), h: H * .62 }; let best = { k: 0, lines: [''] };
  for (let n = 1; n <= Math.min(5, words.length || 1); n++) {
    let lines = forced;
    if (!lines) { const want = words.join(' ').length / n; lines = ['']; for (const w of words) { const at = lines.length - 1; if (lines[at] && lines.length < n && lines[at].length + w.length / 2 >= want) lines.push(w); else lines[at] += (lines[at] ? ' ' : '') + w; } }
    const k = Math.min(room.w / Math.max(1, ...lines.map(measure)), room.h / (lines.length * 152 - 26), 2.6);
    if (k > best.k * 1.08) best = { k, lines };
    if (forced) break;
  }
  const { k, lines } = best, block = (lines.length * 152 - 52) * k, out = [];
  lines.forEach((line, n) => { let x = (W - measure(line) * k) / 2; const y = (H - block) / 2 + (100 + n * 152) * k;
    for (const c of line) { if (c === ' ') { x += (SPACE + GAP) * k; continue; } const g = glyph(c); for (const s of g.list) out.push(s.map(([a, b]) => [x + (a - g.left + STROKE / 2) * k, y - b * k])); x += (g.width + STROKE + GAP) * k; } });
  return { list: out, k };
}

/**
 * Turn strokes into satin columns. Each is a ribbon whose threads lie square to its path, edge to edge, packed
 * with no gap, fanning round curves. Wide columns are split into two rows, as a machine does. Returns triangles
 * [x, y, along the thread tangent x, y, across -1..1, distance along in threads, half width, seed] and the path.
 */
function columns(list, k) {
  const pitch = clamp(k * 2.1, 2.7, 4.2), full = STROKE * k, rows = full > 46 ? 2 : 1, half = full / rows / 2, data = [], path = []; let threads = 0, seed = .17;
  for (const pts of list) for (let row = 0; row < rows; row++) {
    const off = rows > 1 ? (row ? 1 : -1) * half * .96 : 0, closed = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < .5;
    const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = run.at(-1) || 1e-3, cap = closed ? 0 : full * .5;
    let j = 1; const at = s => { while (j < pts.length - 1 && run[j] < s) j++; while (j > 1 && run[j - 1] > s) j--; const a = pts[j - 1], b = pts[j], l = run[j] - run[j - 1] || 1e-3, t = (s - run[j - 1]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const tangent = s => { const e = Math.min(full * .3, L / 2), wrap = v => closed ? (v + L) % L : clamp(v, 0, L), a = at(wrap(s - e)), b = at(wrap(s + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const steps = Math.max(2, Math.ceil((L + cap * 2) / 1.6)), rowSeed = seed = (seed + .618) % 1; let prev = null, mark = -1;
    for (let i = 0; i <= steps; i++) {
      const s = -cap + (L + cap * 2) * i / steps, t = tangent(clamp(s, 0, L)), c = at(clamp(s, 0, L)), beyond = s < 0 ? s : s > L ? s - L : 0, x = c[0] + t[0] * beyond, y = c[1] + t[1] * beyond, n = [-t[1], t[0]];
      // a blunt round end: the threads shorten as the column finishes
      const e = cap ? Math.abs(beyond) / cap : 0, round = e > 0 ? Math.pow(Math.max(0, 1 - e * e * e), 1 / 2.2) : 1, centre = off * round, r = half * round, u = (s + cap) / pitch + threads;
      const a = [x + n[0] * (centre - r), y + n[1] * (centre - r)], b = [x + n[0] * (centre + r), y + n[1] * (centre + r)], va = [a[0], a[1], t[0], t[1], -1, u, r, rowSeed], vb = [b[0], b[1], t[0], t[1], 1, u, r, rowSeed];
      if (prev) data.push(...prev[0], ...prev[1], ...va, ...va, ...prev[1], ...vb);
      prev = [va, vb]; while (mark < Math.floor(u - threads)) { mark++; path.push(a[0], a[1], b[0], b[1]); }
    }
    threads += mark + 1;
  }
  return { data, path, count: threads, pitch };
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
 * options: { text, thread='#cf9130', hem='#dccfae', cloth='#33547c', level=2, sew=true, label='Sew the words again' }
 * events:  embroidered-title:sewn   when the last stitch is in
 */
export function mount(element, options = {}) {
  const o = { text: 'Made\nby hand', thread: '#cf9130', hem: '#dccfae', cloth: '#33547c', level: 2, sew: true, label: 'Sew the words again. Arrow keys move the light', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  element.classList.add('em'); element.style.setProperty('--em-thread', o.thread); element.style.setProperty('--em-edge', o.hem);
  const css = make('style'); css.textContent = CSS; const title = make(`h${clamp(o.level | 0, 1, 6)}`, 'em-sr'), hit = make('button', 'em-hit'); hit.type = 'button'; hit.setAttribute('aria-label', o.label); title.textContent = o.text; element.append(css, title, hit);
  let dead = false, stage = null;
  const flat = () => { element.classList.add('flat'); hit.textContent = o.text; hit.tabIndex = -1; hit.setAttribute('aria-hidden', 'true'); title.className = 'em-sr'; element.dataset.ready = ''; };
  const api = {
    sew: () => stage?.sew(),
    setText(t) { o.text = String(t); title.textContent = o.text; if (stage && !canSew(o.text)) { const s = stage; stage = null; s.destroy(); flat(); } if (element.classList.contains('flat')) hit.textContent = o.text; stage?.retype(); },
    destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); [css, title, hit].forEach(n => n.remove()); element.classList.remove('em', 'flat'); ['--em-thread', '--em-edge'].forEach(k => element.style.removeProperty(k)); delete element.dataset.ready; },
  };
  const ro = new ResizeObserver(() => { if (!dead) stage?.resize(); });
  try { if (!canSew(o.text)) throw Error('the lettering has no such character'); stage = build(); } catch (e) { console.warn('embroidered-title: no WebGL, drawing it flat', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
      (vs === SATIN_VS ? ['p', 'tan_', 'b'] : ['corner', 'a', 'b']).forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const thread = program(THREAD_VS, THREAD_FS), satin = program(SATIN_VS, SATIN_FS), cloth = program(FULL_VS, CLOTH_FS), needle = program(NEEDLE_VS, NEEDLE_FS);
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const full = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const plain = b => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    const fullVao = plain(full), quadVao = plain(quad);
    const instanced = () => { const vao = plain(quad), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 1; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } return { vao, buf, n: 0 }; };
    const hem = instanced(), tail = instanced(), words = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(words.vao); gl.bindBuffer(gl.ARRAY_BUFFER, words.buf); [[0, 2, 0], [1, 2, 8], [2, 4, 16]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at); });
    const texture = (wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const tCloth = texture(gl.REPEAT), tShade = texture(gl.CLAMP_TO_EDGE), fShade = gl.createFramebuffer();
    const linear = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

    const pace = pacer(20); let vw = 1, vh = 1, sw = 1, sh = 1, size = 100, gap = 3, raf = 0, last = 0, seen = true, manual = false, ready = false, live = true, time = 0, T = 3.6, t = 0, done = false, list = null, made = '', soon = 0;
    let lx = -.55, ly = -.62, vx = 0, vy = 0, stirred = 0; const goal = [-.55, -.62], nd = { x: 0, y: 0 };

    function upload(m, data) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); m.n = data.length / 8; }
    function retype() {
      made = `${vw}x${vh}|${o.text}`; const set = typeset(o.text, vw, vh), got = columns(set.list, set.k); size = set.k * 132; gap = got.pitch; list = got; T = clamp(got.count * .004, 2.4, 4.4);
      gl.bindBuffer(gl.ARRAY_BUFFER, words.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(got.data), gl.STATIC_DRAW); words.n = got.data.length / 8;
      // a double row of running stitch round the edge, already sewn
      const edge = [], inset = clamp(Math.min(vw, vh) * .045, 14, 40); let seed = .1;
      for (const [m, col] of [[inset, 2], [inset + 9, 2]]) for (const [x0, y0, x1, y1] of [[m, m, vw - m, m], [vw - m, m, vw - m, vh - m], [vw - m, vh - m, m, vh - m], [m, vh - m, m, m]]) { const L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(L / 17)); for (let i = 0; i < k; i++) { const a = (i + .14) / k, b = (i + .80) / k; seed = (seed + .618) % 1; edge.push(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, 3.2, -1, col, seed); } }
      upload(hem, edge);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of set.list.flat()) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const pad = set.k * STROKE / 2 + 8; if (x1 < x0) { x0 = vw * .3; x1 = vw * .7; y0 = vh * .4; y1 = vh * .6; } Object.assign(hit.style, { left: `${x0 - pad}px`, top: `${y0 - pad}px`, width: `${x1 - x0 + pad * 2}px`, height: `${y1 - y0 + pad * 2}px` });
    }
    function sizes() {
      const r = pace.ratio(vw, vh); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r));
      const w = Math.max(8, Math.round(vw / 2)), h = Math.max(8, Math.round(vh / 2)); if (w !== sw || h !== sh) { sw = w; sh = h; gl.bindTexture(gl.TEXTURE_2D, tShade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fShade); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tShade, 0); }
    }
    const prog = () => { if (!list) return 0; const k = clamp(t / T); return k >= 1 ? list.count + 1 : list.count * (k * k * (3 - 2 * k) * .35 + k * .65); };
    function columns_(shadow, p, off) { gl.useProgram(satin.p); gl.uniform2f(satin.u('uRes'), vw, vh); gl.uniform2f(satin.u('uOff'), off[0], off[1]); gl.uniform1f(satin.u('uProg'), p); gl.uniform1f(satin.u('uShadow'), shadow); gl.bindVertexArray(words.vao); gl.drawArrays(gl.TRIANGLES, 0, words.n); }
    function threads(shadow, m, p, grow, off) { gl.uniform1f(thread.u('uProg'), p); gl.uniform1f(thread.u('uShadow'), shadow); gl.uniform1f(thread.u('uGrow'), grow); gl.uniform2f(thread.u('uOff'), off[0], off[1]); gl.bindVertexArray(m.vao); if (m.n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); }
    function render() {
      const L = (() => { const v = [lx, ly, .78], l = Math.hypot(...v); return v.map(x => x / l); })(), p = prog(), cast = [-L[0] / L[2] * 3.2, -L[1] / L[2] * 3.2], k = vw / canvas.width;
      const sewing = list && p <= list.count && p > 0; let tip = null;
      if (sewing) { const i = Math.min(list.count - 1, Math.floor(p)) * 4, f = p - Math.floor(p), D = list.path, x = D[i] + (D[i + 2] - D[i]) * f, y = D[i + 1] + (D[i + 3] - D[i + 1]) * f; if (!nd.x) { nd.x = x; nd.y = y; } tip = [x, y]; }
      gl.useProgram(thread.p); gl.uniform2f(thread.u('uRes'), vw, vh); gl.uniform3fv(thread.u('uL'), L); gl.uniform3fv(thread.u('uC0'), linear(o.thread)); gl.uniform3fv(thread.u('uC1'), linear(o.hem)); gl.uniform3fv(thread.u('uC2'), linear(o.hem));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fShade); gl.viewport(0, 0, sw, sh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); threads(1, hem, p, 1.2, [cast[0] * .3, cast[1] * .3]); columns_(1, p, cast); gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(cloth.p);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tShade); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCloth); gl.uniform1i(cloth.u('tCloth'), 0); gl.uniform1i(cloth.u('tShade'), 1); gl.uniform2f(cloth.u('uRes'), vw, vh); gl.uniform2f(cloth.u('uLamp'), vw * (.5 + lx * .55), vh * (.5 + ly * .55)); gl.uniform3fv(cloth.u('uL'), L); gl.uniform3fv(cloth.u('uCloth'), linear(o.cloth)); gl.uniform1f(cloth.u('uTile'), clamp(Math.max(vw, vh) * .13, 120, 170)); gl.uniform1f(cloth.u('uThick'), gap * 2); gl.bindVertexArray(fullVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(thread.p); gl.uniform1f(thread.u('uPx'), k); gl.uniform3fv(thread.u('uC2'), linear(o.hem)); threads(0, hem, p, 1, [0, 0]); gl.useProgram(satin.p); gl.uniform3fv(satin.u('uL'), L); gl.uniform3fv(satin.u('uC'), linear(o.thread)); columns_(0, p, [0, 0]);
      if (tip) {
        // the needle keeps just ahead of the thread, dipping as it goes; the loose thread hangs from its eye
        const dip = Math.sin(t * 34) * .5 + .5, len = clamp(size * .5, 60, 170), ax = .62 + .06 * Math.sin(t * 9), ay = -.78, al = Math.hypot(ax, ay), axis = [ax / al, ay / al], at = [nd.x + axis[0] * dip * 9, nd.y + axis[1] * dip * 9], eye = [at[0] + axis[0] * len * .875, at[1] + axis[1] * len * .875];
        const loop = [], c = [(tip[0] + eye[0]) / 2 + len * .34, (tip[1] + eye[1]) / 2 + len * .42]; let px = tip[0], py = tip[1];
        for (let i = 1; i <= 24; i++) { const u = i / 24, a = (1 - u) ** 2, b = 2 * u * (1 - u), qx = a * tip[0] + b * c[0] + u * u * eye[0], qy = a * tip[1] + b * c[1] + u * u * eye[1]; loop.push(px, py, qx, qy, gap * 1.2, -1, 0, (i * .11) % 1); px = qx; py = qy; }
        upload(tail, loop); gl.useProgram(needle.p); gl.bindVertexArray(quadVao); gl.uniform2f(needle.u('uRes'), vw, vh); gl.uniform2f(needle.u('uAxis'), ...axis); gl.uniform1f(needle.u('uLen'), len); gl.uniform1f(needle.u('uPx'), k); gl.uniform3fv(needle.u('uL'), L);
        gl.uniform1f(needle.u('uShadow'), 1); gl.uniform2f(needle.u('uTip'), at[0] + 14 + dip * 3, at[1] + 20 + dip * 4); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.useProgram(thread.p); gl.uniform1f(thread.u('uPx'), k); threads(0, tail, p, 1, [0, 0]);
        gl.useProgram(needle.p); gl.bindVertexArray(quadVao); gl.uniform1f(needle.u('uShadow'), 0); gl.uniform2f(needle.u('uTip'), ...at); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
    }
    function step(dt) {
      time += dt; const quiet = calm.matches; let busy = stirred > 0; stirred -= dt;   // a hand that is moving counts as movement, however small
      if (list && t < T) { t = Math.min(T, t + dt); busy = true; const p = prog(), i = Math.min(list.count - 1, Math.floor(p)) * 4; if (i >= 0 && list.count) { const k = Math.min(1, dt * 9); nd.x += (list.path[i + 2] - nd.x) * k; nd.y += (list.path[i + 3] - nd.y) * k; } }
      if (list && t >= T && !done) { done = true; element.dispatchEvent(new CustomEvent('embroidered-title:sewn', { bubbles: true })); }
      const idle = quiet ? [0, 0] : [Math.sin(time * .43) * .07, Math.sin(time * .31 + 1) * .05], wx = goal[0] + idle[0], wy = goal[1] + idle[1];
      if (quiet) { const k = Math.min(1, dt * 12); if (Math.abs(wx - lx) + Math.abs(wy - ly) > .004) busy = true; lx += (wx - lx) * k; ly += (wy - ly) * k; }
      else { vx += ((wx - lx) * 48 - vx * 10) * dt; vy += ((wy - ly) * 48 - vy * 10) * dt; lx += vx * dt; ly += vy * dt; if (Math.abs(goal[0] - lx) > .11 || Math.abs(goal[1] - ly) > .11 || Math.abs(vx) + Math.abs(vy) > .25) busy = true; }
      return busy;
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live)) sizes(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 60); live = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live = true; wake(); };
    function sew() { if (calm.matches || !o.sew) t = T; else { t = 0; nd.x = nd.y = 0; done = false; } if (ready) render(); poke(); }

    const move = (x, y) => { goal[0] = clamp(x, -1, 1); goal[1] = clamp(y, -1, 1); stirred = .25; poke(); };
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); move((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }, { passive: true });
    on(element, 'pointerleave', () => move(-.55, -.62));
    on(hit, 'click', sew);
    on(hit, 'keydown', e => { const k = { ArrowLeft: [-.35, 0], ArrowRight: [.35, 0], ArrowUp: [0, -.35], ArrowDown: [0, .35] }[e.key]; if (!k) return; e.preventDefault(); move(goal[0] + k[0], goal[1] + k[1]); });

    function measure() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); sizes(); }
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(document, 'visibilitychange', wake); on(calm, 'change', () => { if (calm.matches) t = T; poke(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); measure();
    const img = new Image(), font = new FontFace('Stitch Serif', `url("${url('gabarito.woff2')}")`, { weight: '400 900' }); document.fonts.add(font);
    const weave = new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url('twill.webp'); });
    Promise.all([weave, font.load().catch(() => {})]).then(() => {
      if (dead || !stage) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCloth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      retype(); ready = true; sew(); element.dataset.ready = '';
    }).catch(e => { console.warn('embroidered-title: a file did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; poke(); };
    return {
      sew,
      retype() { if (!ready) return; retype(); t = T; done = true; render(); poke(); },
      resize() { measure(); if (!ready) return; if (made !== `${vw}x${vh}|${o.text}`) { clearTimeout(soon); soon = setTimeout(() => { if (!dead && made !== `${vw}x${vh}|${o.text}`) { retype(); render(); poke(); } }, 140); } render(); poke(); },
      destroy() { cancelAnimationFrame(raf); raf = 0; clearTimeout(soon); io.disconnect(); img.onload = img.onerror = null; document.fonts.delete(font); [thread, satin, cloth, needle].forEach(x => gl.deleteProgram(x.p)); [words, hem, tail].forEach(m => { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); }); gl.deleteVertexArray(fullVao); gl.deleteVertexArray(quadVao); gl.deleteBuffer(full); gl.deleteBuffer(quad); gl.deleteTexture(tCloth); gl.deleteTexture(tShade); gl.deleteFramebuffer(fShade); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
    };
  }
}

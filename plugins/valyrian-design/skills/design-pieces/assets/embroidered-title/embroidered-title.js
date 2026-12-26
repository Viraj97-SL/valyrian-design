/**
 * Embroidered title: any words sewn in satin stitch on heavy twill. The needle sews them in when they
 * appear, and the sheen of each thread changes with the light and with the way the stitch runs.
 *
 *   const title = mount(element, { text: 'Made\nby hand', thread: '#f1e6cc', edge: '#d06a3c', cloth: '#35557a' });
 *   element.addEventListener('embroidered-title:sewn', () => {});
 *   title.sew(); title.setText('New words'); title.destroy();
 *
 * How it works, the parts that matter:
 *  1. The words are drawn on a hidden canvas and measured. At every point the threads should run across the
 *     stroke, from edge to edge, so the direction is read from the slope of the distance to the edge.
 *  2. Straight stitches are laid along that direction until the letter is covered, long ones split, and a
 *     line of stem stitch is run round the outline. Then they are put in the order a needle would take.
 *  3. A thread is shaded as a bundle of fibres: it shines where the light meets it across its length, so
 *     turning stitches catch the light one after another.
 *  4. The twill is woven thread by thread in Blender.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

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
  vec3 col=alb*(vec3(1.18,1.08,.95)*nl*(1.-.66*sh)*fall+vec3(.30,.36,.48)*(1.-.45*ao));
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

/** Squared distances to the nearest zero, along one line (Felzenszwalb and Huttenlocher). */
function line(f, n, v, z, d) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; d[q] = (q - r) * (q - r) + f[r]; }
}
function distances(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; line(f, h, v, z, d); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(f, w, v, z, d); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
}
function blur(a, w, h, r) {
  const t = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += a[y * w + x + r]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = s / (2 * r + 1); } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) a[y * w + x] = s / (2 * r + 1); } }
  return a;
}
/** Draw the words as large as they will go in the middle of a W by H sheet. */
function typeset(g, text, W, H) {
  g.clearRect(0, 0, W, H); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const face = px => `900 ${px}px "Stitch Serif", Georgia, serif`, words = String(text).split(/\s+/).filter(Boolean), forced = String(text).includes('\n') ? String(text).split('\n') : null, room = { w: W * (W < 600 ? .84 : .78), h: H * .62 };
  let best = { size: 0, lines: [''] };
  for (let n = 1; n <= Math.min(4, words.length || 1); n++) {
    let lines = forced;
    if (!lines) { const want = words.join(' ').length / n; lines = ['']; for (const w of words) { const at = lines.length - 1; if (lines[at] && lines.length < n && lines[at].length + w.length / 2 >= want) lines.push(w); else lines[at] += (lines[at] ? ' ' : '') + w; } }
    g.font = face(100); const size = Math.min(100 * room.w / Math.max(1, ...lines.map(l => g.measureText(l).width)), room.h / (lines.length * 1.05), 420);
    if (size > best.size * 1.08) best = { size, lines };
    if (forced) break;
  }
  const { size, lines } = best; g.font = face(size); const cap = g.measureText('H').actualBoundingBoxAscent || size * .7, lead = size * 1.02, top = H / 2 - (cap + (lines.length - 1) * lead) / 2;
  lines.forEach((l, i) => g.fillText(l, W / 2, top + cap + i * lead));
  return size;
}

/** Turn a picture of the words into stitches: [x0, y0, x1, y1, width, order, colour, seed] each, in CSS pixels. */
function digitise(g, W, H, size) {
  const data = g.getImageData(0, 0, W, H).data, n = W * H, inside = new Uint8Array(n), dist = new Float64Array(n);
  for (let i = 0; i < n; i++) { inside[i] = data[i * 4 + 3] > 127 ? 1 : 0; dist[i] = inside[i] ? 1e20 : 0; }
  distances(dist, W, H); const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = Math.sqrt(dist[i]);
  // which way each thread should run: the steady direction of the slope of d, across the stroke
  const sm = blur(Float32Array.from(d), W, H, 2), jxx = new Float32Array(n), jyy = new Float32Array(n), jxy = new Float32Array(n);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, gx = sm[i + 1] - sm[i - 1], gy = sm[i + W] - sm[i - W]; jxx[i] = gx * gx; jyy[i] = gy * gy; jxy[i] = gx * gy; }
  const R = Math.max(3, Math.round(size * .045)); for (const j of [jxx, jyy, jxy]) { blur(j, W, H, R); blur(j, W, H, R); }
  const angle = i => .5 * Math.atan2(2 * jxy[i], jxx[i] - jyy[i]);
  const gap = clamp(size * .0155, 1.7, 5.4), wide = gap * 1.42, longest = clamp(size * .17, 14, 56);
  // one letter (or dot) at a time, so the needle finishes what it starts
  const label = new Int32Array(n), parts = [], stack = [];
  for (let i = 0; i < n; i++) if (inside[i] && !label[i]) { const k = parts.length + 1, part = { x: W, y: 0, px: [] }; label[i] = k; stack.push(i); while (stack.length) { const c = stack.pop(); part.px.push(c); const x = c % W; if (x < part.x) part.x = x; part.y = Math.max(part.y, c / W | 0); for (const nb of [c - 1, c + 1, c - W, c + W]) if (nb >= 0 && nb < n && inside[nb] && !label[nb]) { label[nb] = k; stack.push(nb); } } if (part.px.length > 12) parts.push(part); else part.px.forEach(c => inside[c] = 0); }
  parts.sort((a, b) => Math.abs(a.y - b.y) > size * .5 ? a.y - b.y : a.x - b.x);
  const cover = new Uint8Array(n), at = (x, y) => (y | 0) * W + (x | 0), within = (x, y) => x >= 0 && y >= 0 && x < W && y < H && inside[at(x, y)];
  const paint = (x0, y0, x1, y1, r) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1; for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y <= Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r)); x++) { const t = clamp(((x - x0) * dx + (y - y0) * dy) / L), ex = x - x0 - dx * t, ey = y - y0 - dy * t; if (ex * ex + ey * ey <= r * r) cover[y * W + x] = 1; } };
  /** Walk from (x,y) both ways across the stroke until the edge, a stitch already there, or the longest stitch. */
  function cross(x, y, patience) {
    const ends = [];
    for (const sign of [1, -1]) { let a = angle(at(x, y)), ux = Math.cos(a) * sign, uy = Math.sin(a) * sign, px = x, py = y, hit = 0, len = 0;
      while (len < longest / 2) { const qx = px + ux, qy = py + uy; if (!within(qx, qy)) break; if (cover[at(qx, qy)]) { if (++hit > patience) break; } else hit = 0; px = qx; py = qy; len++; a = angle(at(px, py)); let vx = Math.cos(a), vy = Math.sin(a); if (vx * ux + vy * uy < 0) { vx = -vx; vy = -vy; } ux = vx; uy = vy; }
      ends.push([px + ux * .7, py + uy * .7]); }
    return [ends[1][0], ends[1][1], ends[0][0], ends[0][1]];
  }
  const out = [], path = []; let order = 0;
  for (const part of parts) {
    const fill = [], under = [], seeds = part.px.filter(i => (i % W) % 2 === 0 && (i / W | 0) % 2 === 0).sort((a, b) => d[b] - d[a]);
    for (const [list, patience] of [[seeds, 1], [part.px, 3]]) for (const i of list) { if (cover[i]) continue; const x = i % W + .5, y = (i / W | 0) + .5; let s = cross(x, y, patience), len = Math.hypot(s[2] - s[0], s[3] - s[1]);
      if (patience === 1) { if (len < wide * 2.2) continue; }                       // too short to lie flat: leave the hole to the underlay
      else { const t = angle(i), ux = Math.cos(t), uy = Math.sin(t); if (len < wide * 2.4) { let half = wide * 1.2; while (half > 1 && !(within(x - ux * half, y - uy * half) && within(x + ux * half, y + uy * half))) half *= .7; if (half > len / 2) s = [x - ux * half, y - uy * half, x + ux * half, y + uy * half]; } }
      paint(...s, gap * .56); cover[i] = 1; (patience > 1 ? under : fill).push([...s, wide, 0]); }
    // the outline, in stem stitch: short overlapping stitches that keep just inside the edge
    const done = new Uint8Array(n), stem = [], rim = part.px.filter(i => d[i] < 1.5), step = gap * 3.4;
    for (const i of rim) { if (done[i]) continue; let x = i % W + .5, y = (i / W | 0) + .5, ux = 0, uy = 0; const x0 = x, y0 = y; let len = 0;
      while (len < step) { const c = at(x, y), gx = sm[c + 1] - sm[c - 1], gy = sm[c + W] - sm[c - W], gl = Math.hypot(gx, gy); if (gl < .05) break; let vx = -gy / gl, vy = gx / gl; if (len && vx * ux + vy * uy < 0) { vx = -vx; vy = -vy; } ux = vx; uy = vy;
        let nx = x + ux * 1.2, ny = y + uy * 1.2; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) break; const off = .9 - d[at(nx, ny)]; nx += gx / gl * off * .7; ny += gy / gl * off * .7; x = nx; y = ny; len += 1.2; }
      const r = Math.ceil(gap * 1.25); for (let k = 0; k <= 8; k++) { const cx = x0 + (x - x0) * k / 8 | 0, cy = y0 + (y - y0) * k / 8 | 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const q = (cy + a) * W + cx + b; if (a * a + b * b <= r * r && q >= 0 && q < n) done[q] = 1; } }
      done[i] = 1; const L = Math.hypot(x - x0, y - y0); if (L > gap) stem.push([x0 - (x - x0) / L * gap * .4, y0 - (y - y0) / L * gap * .4, x + (x - x0) / L * gap * .4, y + (y - y0) / L * gap * .4, gap * 1.25, 1]); }
    // sewing order: always the nearest next hole
    const sewn = [];
    for (const group of [fill, stem]) { let px = part.x, py = part.y; const to = []; while (group.length) { let bi = 0, bd = 1e20, flip = false; for (let k = 0; k < group.length; k++) { const s = group[k], a = (s[0] - px) ** 2 + (s[1] - py) ** 2, b = (s[2] - px) ** 2 + (s[3] - py) ** 2; if (a < bd) { bd = a; bi = k; flip = false; } if (b < bd) { bd = b; bi = k; flip = true; } } let s = group[bi]; group[bi] = group[group.length - 1]; group.pop(); if (flip) s = [s[2], s[3], s[0], s[1], s[4], s[5]]; px = s[2]; py = s[3]; path.push(s[0], s[1], s[2], s[3]); to.push([s[0], s[1], s[2], s[3], s[4], order++, s[5], (order * .6180339) % 1]); } sewn.push(to); }
    // the underlay is painted first, so it lies beneath, and each piece of it goes in with the long stitch beside it
    for (const s of under) { let best = order - 1, bd = 1e20; for (const f of sewn[0]) { const q = (f[0] + f[2] - s[0] - s[2]) ** 2 + (f[1] + f[3] - s[1] - s[3]) ** 2; if (q < bd) { bd = q; best = f[5]; } } out.push(s[0], s[1], s[2], s[3], s[4], best, s[5], (best * .37) % 1); }
    for (const g of sewn) for (const s of g) out.push(...s);
  }
  return { data: out, path, count: order };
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
 * options: { text, thread='#f1e6cc', edge='#d9713f', cloth='#33547c', level=2, sew=true, label='Sew the words again' }
 * events:  embroidered-title:sewn   when the last stitch is in
 */
export function mount(element, options = {}) {
  const o = { text: 'Made\nby hand', thread: '#f1e6cc', edge: '#d9713f', cloth: '#33547c', level: 2, sew: true, label: 'Sew the words again. Arrow keys move the light', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  element.classList.add('em'); element.style.setProperty('--em-thread', o.thread); element.style.setProperty('--em-edge', o.edge);
  const css = make('style'); css.textContent = CSS; const title = make(`h${clamp(o.level | 0, 1, 6)}`, 'em-sr'), hit = make('button', 'em-hit'); hit.type = 'button'; hit.setAttribute('aria-label', o.label); title.textContent = o.text; element.append(css, title, hit);
  let dead = false, stage = null;
  const flat = () => { element.classList.add('flat'); hit.textContent = o.text; hit.tabIndex = -1; hit.setAttribute('aria-hidden', 'true'); title.className = 'em-sr'; element.dataset.ready = ''; };
  const api = {
    sew: () => stage?.sew(),
    setText(t) { o.text = String(t); title.textContent = o.text; if (element.classList.contains('flat')) hit.textContent = o.text; stage?.retype(); },
    destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); [css, title, hit].forEach(n => n.remove()); element.classList.remove('em', 'flat'); ['--em-thread', '--em-edge'].forEach(k => element.style.removeProperty(k)); delete element.dataset.ready; },
  };
  const ro = new ResizeObserver(() => { if (!dead) stage?.resize(); });
  try { stage = build(); } catch (e) { console.warn('embroidered-title: no WebGL, drawing it flat', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
      ['corner', 'a', 'b'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const thread = program(THREAD_VS, THREAD_FS), cloth = program(FULL_VS, CLOTH_FS), needle = program(NEEDLE_VS, NEEDLE_FS);
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const full = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const plain = b => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    const fullVao = plain(full), quadVao = plain(quad);
    const instanced = () => { const vao = plain(quad), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 1; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } return { vao, buf, n: 0 }; };
    const words = instanced(), hem = instanced(), tail = instanced();
    const texture = (wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const tCloth = texture(gl.REPEAT), tShade = texture(gl.CLAMP_TO_EDGE), fShade = gl.createFramebuffer();
    const linear = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

    const pace = pacer(20); let vw = 1, vh = 1, sw = 1, sh = 1, size = 100, gap = 3, raf = 0, last = 0, seen = true, manual = false, ready = false, live = true, time = 0, T = 3.6, t = 0, done = false, list = null, made = '', soon = 0;
    let lx = -.55, ly = -.62, vx = 0, vy = 0, stirred = 0; const goal = [-.55, -.62], nd = { x: 0, y: 0 };

    function upload(m, data) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); m.n = data.length / 8; }
    function retype() {
      made = `${vw}x${vh}|${o.text}`; const c = make('canvas'); const s = Math.min(1, 1400 / vw); c.width = Math.max(8, Math.round(vw * s)); c.height = Math.max(8, Math.round(vh * s)); const g = c.getContext('2d', { willReadFrequently: true }); const fs = typeset(g, c.height > c.width * 1.3 ? o.text.replace(/\n/g, ' ') : o.text, c.width, c.height), got = digitise(g, c.width, c.height, fs);
      const data = got.data; for (let i = 0; i < data.length; i += 8) for (let k = 0; k < 5; k++) data[i + k] /= s; for (let i = 0; i < got.path.length; i++) got.path[i] /= s; size = fs / s; gap = clamp(fs * .0155, 1.7, 5.4) / s; list = got; T = clamp(got.count * .006, 2.4, 4.2); upload(words, data);
      // a double row of running stitch round the edge, already sewn
      const edge = [], inset = clamp(Math.min(vw, vh) * .045, 14, 40); let seed = .1;
      for (const [m, col] of [[inset, 2], [inset + 9, 2]]) for (const [x0, y0, x1, y1] of [[m, m, vw - m, m], [vw - m, m, vw - m, vh - m], [vw - m, vh - m, m, vh - m], [m, vh - m, m, m]]) { const L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(L / 17)); for (let i = 0; i < k; i++) { const a = (i + .14) / k, b = (i + .80) / k; seed = (seed + .618) % 1; edge.push(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, 3.2, -1, col, seed); } }
      upload(hem, edge);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < data.length; i += 8) { x0 = Math.min(x0, data[i], data[i + 2]); x1 = Math.max(x1, data[i], data[i + 2]); y0 = Math.min(y0, data[i + 1], data[i + 3]); y1 = Math.max(y1, data[i + 1], data[i + 3]); }
      if (x1 < x0) { x0 = vw * .3; x1 = vw * .7; y0 = vh * .4; y1 = vh * .6; } Object.assign(hit.style, { left: `${x0 - 10}px`, top: `${y0 - 10}px`, width: `${x1 - x0 + 20}px`, height: `${y1 - y0 + 20}px` });
    }
    function sizes() {
      const r = pace.ratio(vw, vh); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r));
      const w = Math.max(8, Math.round(vw / 2)), h = Math.max(8, Math.round(vh / 2)); if (w !== sw || h !== sh) { sw = w; sh = h; gl.bindTexture(gl.TEXTURE_2D, tShade); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fShade); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tShade, 0); }
    }
    const prog = () => { if (!list) return 0; const k = clamp(t / T); return k >= 1 ? list.count + 1 : list.count * (k * k * (3 - 2 * k) * .35 + k * .65); };
    function threads(shadow, m, p, grow, off) { gl.uniform1f(thread.u('uProg'), p); gl.uniform1f(thread.u('uShadow'), shadow); gl.uniform1f(thread.u('uGrow'), grow); gl.uniform2f(thread.u('uOff'), off[0], off[1]); gl.bindVertexArray(m.vao); if (m.n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); }
    function render() {
      const L = (() => { const v = [lx, ly, .78], l = Math.hypot(...v); return v.map(x => x / l); })(), p = prog(), cast = [-L[0] / L[2] * .9, -L[1] / L[2] * .9], k = vw / canvas.width;
      const sewing = list && p <= list.count && p > 0; let tip = null;
      if (sewing) { const i = Math.min(list.count - 1, Math.floor(p)) * 4, f = p - Math.floor(p), D = list.path, x = D[i] + (D[i + 2] - D[i]) * f, y = D[i + 1] + (D[i + 3] - D[i + 1]) * f; if (!nd.x) { nd.x = x; nd.y = y; } tip = [x, y]; }
      gl.useProgram(thread.p); gl.uniform2f(thread.u('uRes'), vw, vh); gl.uniform3fv(thread.u('uL'), L); gl.uniform3fv(thread.u('uC0'), linear(o.thread)); gl.uniform3fv(thread.u('uC1'), linear(o.edge)); gl.uniform3fv(thread.u('uC2'), linear(o.edge));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fShade); gl.viewport(0, 0, sw, sh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); threads(1, words, p, 1.35, cast); threads(1, hem, p, 1.2, cast); gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(cloth.p);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tShade); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCloth); gl.uniform1i(cloth.u('tCloth'), 0); gl.uniform1i(cloth.u('tShade'), 1); gl.uniform2f(cloth.u('uRes'), vw, vh); gl.uniform2f(cloth.u('uLamp'), vw * (.5 + lx * .55), vh * (.5 + ly * .55)); gl.uniform3fv(cloth.u('uL'), L); gl.uniform3fv(cloth.u('uCloth'), linear(o.cloth)); gl.uniform1f(cloth.u('uTile'), clamp(Math.max(vw, vh) * .13, 120, 170)); gl.uniform1f(cloth.u('uThick'), gap * 2); gl.bindVertexArray(fullVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(thread.p); gl.uniform1f(thread.u('uPx'), k); threads(0, hem, p, 1, [0, 0]); threads(0, words, p, 1, [0, 0]);
      if (tip) {
        // the needle keeps just ahead of the thread, dipping as it goes; the loose thread hangs from its eye
        const dip = Math.sin(t * 34) * .5 + .5, len = clamp(size * .5, 60, 170), ax = .62 + .06 * Math.sin(t * 9), ay = -.78, al = Math.hypot(ax, ay), axis = [ax / al, ay / al], at = [nd.x + axis[0] * dip * 9, nd.y + axis[1] * dip * 9], eye = [at[0] + axis[0] * len * .875, at[1] + axis[1] * len * .875];
        const loop = [], c = [(tip[0] + eye[0]) / 2 + len * .34, (tip[1] + eye[1]) / 2 + len * .42]; let px = tip[0], py = tip[1];
        for (let i = 1; i <= 24; i++) { const u = i / 24, a = (1 - u) ** 2, b = 2 * u * (1 - u), qx = a * tip[0] + b * c[0] + u * u * eye[0], qy = a * tip[1] + b * c[1] + u * u * eye[1]; loop.push(px, py, qx, qy, gap * 1.2, -1, 0, (i * .11) % 1); px = qx; py = qy; }
        upload(tail, loop); gl.useProgram(needle.p); gl.bindVertexArray(quadVao); gl.uniform2f(needle.u('uRes'), vw, vh); gl.uniform2f(needle.u('uAxis'), ...axis); gl.uniform1f(needle.u('uLen'), len); gl.uniform1f(needle.u('uPx'), k); gl.uniform3fv(needle.u('uL'), L);
        gl.uniform1f(needle.u('uShadow'), 1); gl.uniform2f(needle.u('uTip'), at[0] + 14 + dip * 3, at[1] + 20 + dip * 4); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.useProgram(thread.p); threads(0, tail, p, 1, [0, 0]);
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
      destroy() { cancelAnimationFrame(raf); raf = 0; clearTimeout(soon); io.disconnect(); img.onload = img.onerror = null; document.fonts.delete(font); [thread, cloth, needle].forEach(x => gl.deleteProgram(x.p)); [words, hem, tail].forEach(m => { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); }); gl.deleteVertexArray(fullVao); gl.deleteVertexArray(quadVao); gl.deleteBuffer(full); gl.deleteBuffer(quad); gl.deleteTexture(tCloth); gl.deleteTexture(tShade); gl.deleteFramebuffer(fShade); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
    };
  }
}

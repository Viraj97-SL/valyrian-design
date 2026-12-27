/**
 * Leaf shadow: afternoon sun through a tree, moving slowly over a warm plaster wall, made to lie behind
 * real content. Move across it and a breeze goes with you: the branches bend, spring back and shiver.
 *
 *   const shade = mount(element, { wall: '#e3b48c', breeze: 1, speed: 1 });
 *   shade.gust(); shade.pause(); shade.play(); shade.destroy();
 *   element.addEventListener('leaf-shadow:pause', e => e.detail.paused);
 *
 * Children of the element stay on top, and the shadow is thinned behind them so text stays readable.
 * How it works, the parts that matter:
 *  1. The wall is real plaster relief, rendered in Blender by the low sun alone and by the sky alone.
 *     Shadow only takes the sun away, so the trowel marks fade inside it as they do outside.
 *  2. The leaves are drawn every frame as small shapes on twigs, in three depths. Each branch bends about
 *     its root and each leaf turns on its own stalk.
 *  3. The sun is a disc, not a point. So each depth is blurred by a disc whose width grows with its
 *     distance from the wall: near leaves stay sharp, and gaps in the far crown become round spots of light.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* one vertex shader for leaves and twigs: both ride the same branch, so nothing comes apart */
const SHAPE_VS = `#version 300 es
in vec2 corner; in vec4 a; in vec4 b; in vec4 c; uniform vec2 uWorld,uAt,uBend; uniform float uTime,uStir,uPx; out vec2 q; flat out vec2 size; flat out float twig;
/* how the wind moves a point that hangs from a branch rooted at r */
vec2 sway(vec2 p,vec4 br){ vec2 r=br.xy; float len=br.z, ph=br.w; vec2 d=p-r; float k=clamp(length(d)/len,0.,1.4); k*=k;
  vec2 w=p-uAt; float near=exp(-dot(w,w)/7.);
  float th=k*(.030*sin(uTime*.62+ph)+.016*sin(uTime*1.37+ph*2.1)+.006*sin(uTime*3.1+ph*5.)) + near*uStir*.022*k*sin(uTime*7.3+ph*3.+length(d)*1.7);
  float cs=cos(th), sn=sin(th); p=r+mat2(cs,sn,-sn,cs)*d; return p+uBend*near*(.35+.65*k); }
void main(){
  twig=c.z; vec2 pos;
  if(twig>.5){ vec2 p0=sway(a.xy,b), p1=sway(a.zw,b); vec2 ax=p1-p0; float L=length(ax)+1e-5; ax/=L; vec2 n=vec2(-ax.y,ax.x); float w=c.x, pad=uPx*2.;
    float u=corner.x*.5+.5; vec2 loc=vec2(u*(L+2.*pad)-pad, corner.y*(w+pad)); pos=p0+ax*loc.x+n*loc.y; q=loc; size=vec2(L,w); }
  else { vec2 base=sway(a.xy,b); float ph=c.x; vec2 w=base-uAt; float near=exp(-dot(w,w)/7.);
    float ang=a.z+ .11*sin(uTime*1.9+ph*6.3)*(.4+.6*sin(uTime*.23+ph)) + .05*sin(uTime*4.3+ph*11.) + near*uStir*.42*sin(uTime*(9.+ph*4.)+ph*20.);
    float L=a.w, W=L*c.y*(.80+.20*cos(uTime*1.3+ph*9.+near*uStir*sin(uTime*12.+ph*7.)*2.));       // a leaf that turns shows less of itself
    vec2 ax=vec2(cos(ang),sin(ang)), n=vec2(-ax.y,ax.x); float pad=uPx*2.; vec2 loc=vec2((corner.x*.5+.5)*(L+2.*pad)-pad, corner.y*(W*.5+pad)); pos=base+ax*loc.x+n*loc.y; q=loc; size=vec2(L,W); }
  gl_Position=vec4(pos.x/uWorld.x*2.-1., 1.-pos.y/uWorld.y*2., 0., 1.);
}`;
const SHAPE_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec2 size; flat in float twig; out vec4 o; uniform float uPx,uDense;
void main(){ float d;
  if(twig>.5){ float t=clamp(q.x/size.x,0.,1.); d=length(q-vec2(t*size.x,0.))-size.y*(1.-.45*t); }
  else { float L=size.x, W=size.y, st=.14*L, t=(q.x-st)/(L-st);                                        // a short stalk, then a blade that draws to a point
    float half_=t>0.&&t<1. ? W*.5*pow(sin(3.14159*pow(t,.78)),.92)*(1.-.18*t*t) : 0.; d=abs(q.y-W*.05*sin(t*3.14159))-half_; d=max(d,max(st*.85-q.x,q.x-L));
    d=min(d,max(abs(q.y)-L*.012,max(-q.x,q.x-st*1.4))); }
  float c=smoothstep(uPx,-uPx,d); if(c<=0.) discard; o=vec4(vec3(1.-c*uDense),1.); }`;
const FULL_VS = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
/* the sun's own disc: every point of it casts its own copy of the leaves */
const DISC_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 uR; uniform int uN;
void main(){ float s=0.; for(int i=0;i<uN;i++){ float r=sqrt((float(i)+.5)/float(uN)), a=float(i)*2.39996; s+=texture(t,u+vec2(cos(a),sin(a))*r*uR).r; } o=vec4(vec3(s/float(uN)),1.); }`;
const WALL_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D tFar,tMid,tNear,tWall; uniform vec2 uRes,uWorld; uniform vec3 uWallC; uniform vec4 uQuiet; uniform float uDepth,uSeed;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 w=vec2(u.x,1.-u.y)*uWorld;
  vec3 m=texture(tWall,w/9.4).rgb; float far=texture(tFar,u).r, mid=texture(tMid,u).r, near=texture(tNear,u).r;
  // behind the words the shade is thinned
  vec2 s=vec2(u.x,1.-u.y); vec2 dq=max(max(uQuiet.xy-s,s-uQuiet.zw),0.)*uWorld; float quiet=uQuiet.z>0.?exp(-dot(dq,dq)/2.2):0.;
  float T=mix(1.,far,.94*uDepth)*mix(1.,mid,.93*uDepth)*mix(1.,near,.93*uDepth); T=mix(T,1.,quiet*.46);
  float sunR=clamp(.5+(m.r-.477)*.74,0.,1.)*2.;
  vec3 alb=uWallC*(.93+.14*m.b)*(.96+.08*n2(w*.21+3.));
  float slope=1.10-.20*smoothstep(0.,1.3,u.x*.5+(1.-u.y)*.8);                                             // the sun rakes in from the upper left
  vec3 sun=vec3(1.30,1.04,.74)*sunR*T*slope*.93;
  vec3 sky=vec3(.27,.31,.43)*(m.g*1.18)*(1.-.18*(1.-far)) + vec3(.10,.056,.029);                            // cool from above, warm bounce from the ground
  // at the edge of a shadow a little warm light scatters in the plaster
  vec3 rim=vec3(.10,.030,.0)*T*(1.-T);
  vec3 col=alb*(sun+sky+rim);
  vec2 v=u-vec2(.42,.58); col*=1.-.22*dot(v,v);
  col=(col*(2.51*col*.86+.03))/(col*.86*(2.43*col*.86+.59)+.14)*.86; col=mix(col,col*col*(3.-2.*col),.12); col=pow(clamp(col,0.,1.),vec3(1./2.2));
  col+=(h2(gl_FragCoord.xy+uSeed)-.5)*.018; o=vec4(col,1.);
}`;

const CSS = `.ls{position:relative;isolation:isolate;overflow:hidden;background:var(--ls-base);color:#22140b}
.ls>canvas.ls-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1;pointer-events:none}
.ls.flat{background:var(--ls-base) url("${url('rest.webp')}") right top/cover}
.ls-pause{position:absolute;right:max(14px,1.6vw);bottom:max(14px,1.6vw);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#2b1a0ec4;color:#fff6ea;cursor:pointer;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.ls-pause:hover{background:#2b1a0e}.ls-pause:focus-visible{outline:2px solid #2b1a0e;outline-offset:3px;box-shadow:0 0 0 7px #fff6ea}.ls-pause svg{width:16px;height:16px;fill:currentColor;display:block}`;

/** The tree. Everything is placed by a seeded random, so it is the same tree on every visit. */
function grow(seed, W, H) {
  let s = seed >>> 0; const rnd = (a = 0, b = 1) => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (b - a); };
  const layer = () => ({ d: [] }); const push = (L, a, b, c) => L.d.push(...a, ...b, ...c);
  const leaf = (L, x, y, ang, len, br, wide = .46) => push(L, [x, y, ang, len], br, [rnd(), wide * rnd(.85, 1.15), 0, 0]);
  const stem = (L, x0, y0, x1, y1, w, br) => push(L, [x0, y0, x1, y1], br, [w, 0, 1, 0]);
  /** A branch from (x,y): it wanders, droops a little and carries twigs with leaves. */
  function branch(L, x, y, ang, len, leafLen, width, twigs = 1) {
    const br = [x, y, len, rnd(0, 6.28)], n = Math.max(4, Math.round(len / .42)), step = len / n; let px = x, py = y, a = ang;
    for (let i = 0; i < n; i++) {
      a += rnd(-.17, .17) + (Math.cos(a) * .025); const nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step, k = i / n;
      stem(L, px, py, nx, ny, width * (1 - .75 * k), br);
      if (i > 0) for (const side of [-1, 1]) {
        if (twigs && rnd() < .42) { let tx = nx, ty = ny, ta = a + side * rnd(.6, 1.2); const tn = 2 + (rnd(0, 3) | 0);
          for (let j = 0; j < tn; j++) { ta += rnd(-.22, .22); const ux = tx + Math.cos(ta) * leafLen * .62, uy = ty + Math.sin(ta) * leafLen * .62; stem(L, tx, ty, ux, uy, width * .24, br); tx = ux; ty = uy; for (const q of [-1, 1]) if (rnd() < .86) leaf(L, tx, ty, ta + q * rnd(.5, 1.15), leafLen * rnd(.7, 1.15), br); }
          leaf(L, tx, ty, ta + rnd(-.3, .3), leafLen * rnd(.8, 1.1), br); }
        else if (rnd() < .6) leaf(L, nx, ny, a + side * rnd(.5, 1.25), leafLen * rnd(.75, 1.15), br);
      }
      px = nx; py = ny;
    }
    for (let j = -1; j <= 1; j++) leaf(L, px, py, a + j * rnd(.3, .7), leafLen * rnd(.7, 1), br);
  }
  const near = layer(), mid = layer(), far = layer();
  // the near sprigs: from the top right corner and low on the right, clear of where words usually sit
  branch(near, W + .3, H * .10, Math.PI * .86, clamp(W * .30, 2.6, 5.2), .78, .060);
  branch(near, W + .4, H * .86, Math.PI * 1.13, clamp(W * .20, 2, 3.6), .70, .045);
  // the middle boughs
  branch(mid, W * .86, -.5, Math.PI * .66, H * .62, .60, .12);
  branch(mid, W * 1.02, -.4, Math.PI * .80, W * .42, .52, .10);
  branch(mid, W + .5, H * .42, Math.PI * .97, W * .38, .56, .09);
  branch(mid, W * .42, -.6, Math.PI * .40, H * .30, .50, .07);
  branch(mid, -.5, H * 1.02, -Math.PI * .24, clamp(W * .24, 2, 4), .50, .06);
  // the crown, far from the wall: clumps with sky between them
  const clumps = Math.round(W * H * 1.25);
  for (let i = 0; i < clumps; i++) {
    const cx = rnd(-1, W + 1), cy = rnd(-1, H + 1), k = cx / W * .9 + (1 - cy / H) * .85;                 // thick towards the upper right
    if (rnd() > clamp((k - .72) * 1.6, .03, .98)) continue;
    const r = rnd(.35, .95), br = [cx + rnd(-1, 1), cy - 2.2, 3.4, rnd(0, 6.28)], count = Math.round(r * r * rnd(70, 115));
    for (let j = 0; j < count; j++) { const a = rnd(0, 6.28), d = Math.sqrt(rnd()) * r; leaf(far, cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * .85, rnd(0, 6.28), rnd(.22, .42), br, .6); }
  }
  branch(far, W + .5, -.3, Math.PI * .80, W * .55, .4, .14, 1);
  return [far, mid, near];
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
 * options: { wall='#dca983', breeze=1, speed=1, depth=1, seed=7, interactive=true, control=true, labels={pause} }
 * events:  leaf-shadow:pause {paused}
 */
export function mount(element, options = {}) {
  const o = { wall: '#dca983', breeze: 1, speed: 1, depth: 1, seed: 7, interactive: true, control: true, labels: {}, ...options }, T = { pause: 'Pause the moving shade', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const css = document.createElement('style'), btn = document.createElement('button'); css.textContent = CSS; btn.type = 'button'; btn.className = 'ls-pause'; btn.setAttribute('aria-label', T.pause);
  element.classList.add('ls'); element.style.setProperty('--ls-base', o.wall); element.append(css); if (o.control) element.append(btn);
  let paused = calm.matches, dead = false, stage = null;
  const face = () => { btn.setAttribute('aria-pressed', String(paused)); btn.innerHTML = paused ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>'; };
  const setPaused = v => { if (paused === v) return; paused = v; face(); stage?.wake(); element.dispatchEvent(new CustomEvent('leaf-shadow:pause', { bubbles: true, detail: { paused } })); };
  face(); on(btn, 'click', () => setPaused(!paused)); on(calm, 'change', () => setPaused(calm.matches));
  const flat = () => { element.classList.add('flat'); btn.remove(); element.dataset.ready = ''; };
  const api = {
    get paused() { return paused; }, pause: () => setPaused(true), play: () => setPaused(false), gust: (strength = 1) => stage?.gust(strength),
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn.remove(); element.classList.remove('ls', 'flat'); element.style.removeProperty('--ls-base'); delete element.dataset.ready; },
  };
  try { stage = build(); } catch (e) { console.warn('leaf-shadow: showing a still picture', e); flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'ls-c'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const program = (vs, fs, attrs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
      attrs.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const shape = program(SHAPE_VS, SHAPE_FS, ['corner', 'a', 'b', 'c']), disc = program(FULL_VS, DISC_FS, ['p']), wall = program(FULL_VS, WALL_FS, ['p']);
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const full = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), corners = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const fullVao = gl.createVertexArray(); gl.bindVertexArray(fullVao); gl.bindBuffer(gl.ARRAY_BUFFER, full); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const trees = [0, 1, 2].map(() => { const vao = gl.createVertexArray(), inst = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } return { vao, inst, n: 0 }; });
    const texture = wrap => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = () => ({ t: texture(gl.CLAMP_TO_EDGE), f: gl.createFramebuffer(), w: 1, h: 1 });
    // per depth: css pixels per texel, width of the sun's disc on the wall (world units), samples across it
    const DEPTHS = [{ cell: 5.5, blur: .25, taps: 40 }, { cell: 2.8, blur: .085, taps: 24 }, { cell: 1.5, blur: .022, taps: 9 }];
    const raw = DEPTHS.map(target), soft = DEPTHS.map(target), tWall = texture(gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([122, 200, 128, 255]));
    const wallC = (() => { const n = parseInt(o.wall.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); })();

    const pace = pacer(26); let vw = 1, vh = 1, W = 10, H = 10, unit = 80, raf = 0, last = 0, seen = true, manual = false, time = 3.7, ready = false, quiet = [0, 0, 0, 0];
    const at = [-9, -9], bend = [0, 0], bv = [0, 0]; let stir = 0, was = null, grown = '';

    function plant() {
      const key = `${W.toFixed(1)}x${H.toFixed(1)}`; if (key === grown) return; grown = key;
      grow(o.seed, W, H).forEach((l, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, trees[i].inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.d), gl.STATIC_DRAW); trees[i].n = l.d.length / 12; });
    }
    function readQuiet() {
      const r = element.getBoundingClientRect(); let box = null;
      for (const c of element.children) { if (c === canvas || c === btn || c === css) continue; const b = c.getBoundingClientRect(); if (!b.width) continue; box = box ? [Math.min(box[0], b.left), Math.min(box[1], b.top), Math.max(box[2], b.right), Math.max(box[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]; }
      quiet = box && r.width ? [(box[0] - r.left) / r.width, (box[1] - r.top) / r.height, (box[2] - r.left) / r.width, (box[3] - r.top) / r.height] : [0, 0, 0, 0];
    }
    function size() {
      const r = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r));
      DEPTHS.forEach((d, i) => { const w = Math.max(16, Math.round(vw / d.cell)), h = Math.max(16, Math.round(vh / d.cell)); for (const q of [raw[i], soft[i]]) { if (q.w === w && q.h === h) continue; q.w = w; q.h = h; gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); } });
    }
    function measure() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); unit = Math.max(48, Math.min(vh, 1100, vw * 1.6) / 9, Math.min(vw, 1800) / 15); W = vw / unit; H = vh / unit; readQuiet(); plant(); size(); }
    function render() {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(shape.p); gl.uniform2f(shape.u('uWorld'), W, H); gl.uniform2f(shape.u('uAt'), at[0], at[1]); gl.uniform2f(shape.u('uBend'), bend[0], bend[1]); gl.uniform1f(shape.u('uTime'), time); gl.uniform1f(shape.u('uStir'), stir);
      DEPTHS.forEach((d, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, raw[i].f); gl.viewport(0, 0, raw[i].w, raw[i].h); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(shape.u('uPx'), d.cell / unit * .8); gl.uniform1f(shape.u('uDense'), i ? .97 : .93); gl.bindVertexArray(trees[i].vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, trees[i].n); });
      gl.disable(gl.BLEND); gl.bindVertexArray(fullVao); gl.useProgram(disc.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(disc.u('t'), 0);
      DEPTHS.forEach((d, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, soft[i].f); gl.viewport(0, 0, soft[i].w, soft[i].h); gl.bindTexture(gl.TEXTURE_2D, raw[i].t); gl.uniform2f(disc.u('uR'), d.blur / W, d.blur / H); gl.uniform1i(disc.u('uN'), d.taps); gl.drawArrays(gl.TRIANGLES, 0, 3); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(wall.p);
      [soft[0].t, soft[1].t, soft[2].t, tWall].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE0);
      ['tFar', 'tMid', 'tNear', 'tWall'].forEach((n, i) => gl.uniform1i(wall.u(n), i)); gl.uniform2f(wall.u('uRes'), canvas.width, canvas.height); gl.uniform2f(wall.u('uWorld'), W, H); gl.uniform3fv(wall.u('uWallC'), wallC); gl.uniform4fv(wall.u('uQuiet'), quiet); gl.uniform1f(wall.u('uDepth'), o.depth); gl.uniform1f(wall.u('uSeed'), time % 1 * 31); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* the breeze is a spring: a push bends the boughs, they swing back past rest and settle */
    function step(dt) {
      time += dt * o.speed;
      for (let i = 0; i < 2; i++) { bv[i] += (-bend[i] * 13 - bv[i] * 1.9) * dt; bend[i] += bv[i] * dt; }
      stir *= Math.exp(-dt * 1.5);
      return stir > .09 || Math.hypot(bv[0], bv[1]) > .09;
    }
    const busy = () => stir > .09 || Math.hypot(bv[0], bv[1]) > .09;
    function frame(now) { raf = 0; const moving = busy(); if (!moving && !pace.due(now)) { loop(); return; } const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(dt, moving)) size(); let left = Math.min(dt, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 60); step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual && !paused;
    function loop() { if (!raf && able()) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const still = () => { if (!raf && ready && !dead) render(); };

    function push(x, y, vx, vy, s) { at[0] = x; at[1] = y; bv[0] = clamp(bv[0] + vx * o.breeze, -1.6, 1.6); bv[1] = clamp(bv[1] + vy * o.breeze, -1.6, 1.6); stir = Math.min(1.4, stir + s * o.breeze); wake(); }
    if (o.interactive) {
      const hand = e => { if (paused) return; const r = element.getBoundingClientRect(), x = (e.clientX - r.left) / unit, y = (e.clientY - r.top) / unit; const dx = was ? x - was[0] : 0, dy = was ? y - was[1] : 0, d = Math.hypot(dx, dy); was = [x, y]; if (e.type === 'pointerdown') push(x, y, .35, .1, .9); else if (d < 3) push(x, y, dx * .22, dy * .22, d * .25); };
      on(element, 'pointermove', hand, { passive: true }); on(element, 'pointerdown', hand, { passive: true }); on(element, 'pointerleave', () => { was = null; });
    }
    const ro = new ResizeObserver(() => { measure(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); on(document, 'visibilitychange', wake);
    element.prepend(canvas); measure();
    const img = new Image(); img.onload = () => { if (dead || !stage) return; gl.bindTexture(gl.TEXTURE_2D, tWall); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); ready = true; readQuiet(); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); wake(); };
    img.onerror = () => { if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }; img.src = url('plaster.webp');
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { wake, gust: (s = 1) => { push(W * .72, H * .35, -1.1 * s, .25 * s, 1.1 * s); },
      destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); img.onload = img.onerror = null; [shape, disc, wall].forEach(x => gl.deleteProgram(x.p)); [...raw, ...soft].forEach(q => { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }); gl.deleteTexture(tWall); trees.forEach(t => { gl.deleteBuffer(t.inst); gl.deleteVertexArray(t.vao); }); gl.deleteVertexArray(fullVao); gl.deleteBuffer(full); gl.deleteBuffer(corners); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

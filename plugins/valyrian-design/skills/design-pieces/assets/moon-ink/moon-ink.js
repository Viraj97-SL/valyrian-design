/**
 * Moon ink: a line of writing that only moonlight can show.
 *
 * The trick: the text is drawn once to a canvas, turned into a distance field, and
 * that field is read as the depth of a V-shaped chisel cut. Slate relief and cut are
 * baked together into one normal map plus a material map. After that a single
 * full-screen shader does the rest: a slab with real thickness, a moon beam that can
 * be steered, and silver that is as dark as the slate until the beam finds it.
 */

const VERT = `#version 300 es
in vec2 a; out vec2 vUv; void main(){ vUv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

const NOISE = `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.7; a *= .5; } return s; }`;

// ---- bake 1: height of the stone. r = height, g = signed distance to the outline, b = silver mask, a = cut depth
const HEIGHT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uText; uniform vec2 uHalf, uPad; uniform float uTexel;
${NOISE}
float outline(vec2 p){ vec2 q = abs(p)-uHalf+.03; float d = length(max(q,0.))+min(max(q.x,q.y),0.)-.03;
  float chip = pow(vn(p*5.3+2.),3.)*.055+pow(vn(p*13.+8.),4.)*.035; return d+chip+(fbm(p*7.)-.5)*.022+(vn(p*44.)-.5)*.007; }
void main(){
  vec2 p = (vUv*2.-1.)*(uHalf+uPad);
  // riven slate: broad swell, a few split layers with sharp steps, then grain
  vec2 w = p+.22*vec2(fbm(p*1.3+4.),fbm(p*1.3+9.)); float base = fbm(w*vec2(.9,1.5)+1.);
  float lv = base*9., st = floor(lv)+smoothstep(.0,.13,fract(lv)+(fbm(p*16.)-.5)*.10);
  float h = base*.055 + st*.0052 + fbm(p*vec2(9.,15.)+3.)*.011 + fbm(p*46.)*.0032 + vn(p*190.)*.0009;
  // long scratches from handling
  float sc = vn(vec2(dot(p,vec2(.93,.37))*2.,dot(p,vec2(-.37,.93))*150.)); h -= smoothstep(.93,.99,sc)*.0012;
  float d = outline(p); float bev = max(0.,d+.030); h -= bev*bev*16.+max(0.,d+.012)*.8;
  float t = texture(uText,vUv).r;                                  // distance inside the letter, in slab units
  float cut = min(t,.030)*1.05; float inside = smoothstep(-uTexel*.6,uTexel*.6,t);
  h = mix(h, base*.055+st*.0052*.4, inside*.85)-max(cut,0.);
  o = vec4(h,d,inside,max(cut,0.)); }`;

// ---- bake 2: normal map and material map
const NORMAL = `#version 300 es
precision highp float; in vec2 vUv; layout(location=0) out vec4 n; layout(location=1) out vec4 m; uniform sampler2D uH; uniform vec2 uSize; uniform vec2 uHalf, uPad;
${NOISE}
void main(){ vec2 px = 1./vec2(textureSize(uH,0)); vec4 c = texture(uH,vUv);
  float l=texture(uH,vUv-vec2(px.x,0)).r, r=texture(uH,vUv+vec2(px.x,0)).r, b=texture(uH,vUv-vec2(0,px.y)).r, t=texture(uH,vUv+vec2(0,px.y)).r;
  vec2 g = vec2(r-l,t-b)/(2.*px*uSize); vec3 N = normalize(vec3(-g,1.));
  // cavity: height against its neighbourhood
  float av = 0.; for(int i=0;i<12;i++){ float a = float(i)*2.4, q = 2.+float(i)*1.6; av += texture(uH,vUv+vec2(cos(a),sin(a))*q*px).r; } float ao = clamp(1.-(av/12.-c.r)*38.,.25,1.25)/1.25;
  vec2 p = (vUv*2.-1.)*(uHalf+uPad); float wear = smoothstep(.60,.80,fbm(p*6.+20.)+.10*vn(p*60.));
  n = vec4(N.xy*.5+.5, c.b*(1.-wear*.55), c.b); m = vec4(ao, .5+.5*fbm(p*3.+12.)-.25, clamp(c.g*4.+.5,0.,1.), wear); }`;

const MAIN = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uN, uM; uniform vec2 uRes, uHalf, uPad; uniform vec2 uView; uniform mat3 uRot; uniform vec3 uMoon, uAim; uniform float uPool, uPower, uTime, uGlowLod;
${NOISE}
const float TH = .15; const vec3 MOON = vec3(.80,.89,1.);
vec2 toUv(vec2 p){ return p/(uHalf+uPad)*.5+.5; }
float outl(vec2 p){ vec2 q = abs(p)-uHalf-uPad*.96; if(max(q.x,q.y)>0.) return .11+max(q.x,q.y); return (textureLod(uM,toUv(p),0.).b-.5)*.25; }
// the beam: a soft disc carried along the line from the moon to where it is aimed, with thin cloud across it
float beam(vec3 P){ vec3 A = normalize(uAim-uMoon), d = P-uMoon; vec3 q = uMoon+d*(dot(uAim-uMoon,A)/max(dot(d,A),.01))-uAim; float r = length(q);
  float cl = fbm(q.xy*2.6+vec2(uTime*.05,uTime*.02))-.5; r += cl*.30*uPool; float s = smoothstep(uPool*1.25,uPool*.22,r); return s*(.86+.5*cl); }
float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
float vis(float nl, float nv, float a){ float k = a*.5; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 plaster(vec3 P, vec3 N, vec2 t, vec3 V, float shade){
  float n = fbm(t*1.7+3.), f = fbm(t*11.), e = .012; vec2 g = vec2(fbm((t+vec2(e,0))*11.)-f,fbm((t+vec2(0,e))*11.)-f)/e*.030;
  vec3 X = abs(N.y)>.5 ? vec3(1,0,0) : vec3(1,0,0), Y = cross(N,X); vec3 M = normalize(N-X*g.x-Y*g.y);
  vec3 L = normalize(uMoon-P); float nl = max(dot(M,L),0.); vec3 H = normalize(L+V);
  vec3 alb = mix(vec3(.055,.062,.078),vec3(.105,.112,.130),n)*(.8+.4*f);
  float B = beam(P)*uPower*shade; vec3 c = alb*nl*B*MOON*1.15 + ggx(max(dot(M,H),0.),.42)*.010*nl*B*MOON;
  return c + alb*(vec3(.06,.070,.09)+vec3(.105,.122,.158)*max(M.y*.5+.5,0.)); }
// shadow of the slab on whatever is behind or below it
float slabShadow(vec3 P){ vec3 a = P*uRot, l = normalize(uMoon-P)*uRot; if(a.z>.0||l.z<.02) return 1.; float t = -a.z/l.z; float d = outl(a.xy+l.xy*t); float s = .018+t*.10; return smoothstep(-s,s,d); }
void main(){
  vec2 s = (vUv*2.-1.)*uView; vec3 ro = vec3(0.,.42,7.), f = normalize(-ro+vec3(0,-.02,0)), rt = normalize(cross(f,vec3(0,1,0))), up = cross(rt,f);
  vec3 rd = normalize(f*7.+rt*s.x+up*s.y); vec3 col; vec3 so = ro*uRot, sd = rd*uRot;      // slab space
  float base = -uHalf.y*uRot[1][1]-.02; bool hit = false; float lod = 0.;
  // walk through the thickness of the slab
  vec2 p; float z = TH*.5; const int NS = 18; float t0 = (TH*.5-so.z)/sd.z; float edgeA = 0.;
  { vec2 q = so.xy+sd.xy*t0; float d = outl(q); float aa = 1.1*uView.y/uRes.y; edgeA = smoothstep(aa,-aa,d); p = q; }
  vec3 P; 
  if(edgeA<1.){
    float tw = (-.62-ro.z)/rd.z, tf = rd.y<0. ? (base-ro.y)/rd.y : 1e5; vec3 bg;
    if(tw<tf){ P = ro+rd*tw; bg = plaster(P,vec3(0,0,1),P.xy,-rd,slabShadow(P)); bg *= mix(.35,1.,smoothstep(0.,.55,P.y-base)); }
    else { P = ro+rd*tf; bg = plaster(P,vec3(0,1,0),P.xz*vec2(1.,1.4)+9.,-rd,slabShadow(P)); vec3 l = P*uRot; float dx = max(abs(P.x)-uHalf.x,0.), dz = P.z>0. ? max(P.z-TH*.5,0.) : max(-P.z-TH*.5,0.);
      bg *= mix(.12,1.,smoothstep(0.,.30,length(vec2(dx,dz)))); bg *= mix(.5,1.,smoothstep(-.62,-.25,P.z)); }
    // broken side of the slab
    for(int i=1;i<=NS;i++){ float zz = TH*.5-TH*float(i)/float(NS); vec2 q = so.xy+sd.xy*((zz-so.z)/sd.z); float rag = (vn(vec2(q.x*7.+q.y*7.,zz*120.))-.5)*.016+(vn(q*30.+zz*40.)-.5)*.01;
      float d = outl(q)+rag; if(d<0.){ vec2 e = vec2(.012,0.); vec2 g = normalize(vec2(outl(q+e)-outl(q-e),outl(q+e.yx)-outl(q-e.yx))+1e-5); float ly = vn(vec2((q.x+q.y)*9.,zz*150.));
        vec3 n = uRot*normalize(vec3(g,(ly-.5)*1.4)); vec3 W = ro+rd*((zz-so.z)/sd.z); vec3 L = normalize(uMoon-W); float nl = max(dot(n,L),0.);
        bg = vec3(.050,.058,.070)*(.55+.8*ly)*(nl*beam(W)*uPower*MOON+vec3(.12,.16,.24)*(.6+.8*max(n.y,0.))+vec3(.10,.12,.15)*pow(max(n.x*.7+n.y*.5,0.),2.)); hit = true; break; } }
    col = bg; }
  if(edgeA>0.){
    vec2 uv = toUv(p); vec4 nm = texture(uN,uv), mt = texture(uM,uv);
    // where a letter is smaller than its detail, normals average out; put the lost slope back as roughness
    vec2 g = nm.xy*2.-1.; vec3 n = vec3(g,sqrt(max(1.-dot(g,g),.02))); float lost = 1.-clamp(length(vec3(g,n.z)),0.,1.);
    P = ro+rd*t0; vec3 N = normalize(uRot*n), V = -rd, L = normalize(uMoon-P), H = normalize(L+V);
    float nl = max(dot(N,L),0.), nv = max(dot(N,V),.05), nh = max(dot(N,H),0.), vh = max(dot(V,H),0.); float ao = mt.r*1.25, silver = nm.b, inside = nm.a, var = mt.g;
    float B = beam(P)*uPower; float far = 1./(1.+.03*dot(uMoon-P,uMoon-P));
    vec3 alb = mix(vec3(.017,.020,.026),vec3(.040,.044,.050),var)*(.86+.28*vn(p*150.)); alb = mix(alb,vec3(.072,.066,.064),smoothstep(.62,.8,fbm(p*1.4+30.))*.35);
    // slate: dull, with a satin sheen on the layers
    vec3 stone = alb*nl*B*MOON*1.1 + ggx(nh,.34)*vis(nl,nv,.34)*.045*nl*B*MOON;
    // silver leaf: bright only where the beam is. Two lobes: the moon itself and the lit haze around it
    vec3 F = vec3(.93,.94,.96)+.05*pow(1.-vh,5.); float grain = vn(p*260.);
    vec3 leaf = F*(ggx(nh,.30+.10*grain)*vis(nl,nv,.3)*nl*1.6+ggx(nh,.62)*vis(nl,nv,.6)*nl*1.3+.105*(.55+.45*N.y)+.12*nl)*vec3(.92,.95,1.)*B*1.9;
    float gl = h21(floor(p*330.)); vec3 fn = normalize(n+(vec3(h21(floor(p*330.)+3.),h21(floor(p*330.)+7.),.5)-.5)*.9); leaf += step(.90,gl)*pow(max(dot(uRot*fn,H),0.),70.)*B*MOON*3.5;
    vec3 amb = (vec3(.12,.137,.175)+vec3(.24,.275,.35)*mix(N.y*.5+.5,.5,inside*.94))*mix(ao,1.,inside);
    vec3 lit = mix(stone,leaf,silver)*mix(1.,clamp(ao,.35,1.),.8);
    vec3 c = lit+alb*amb*1.15;                                    // silver borrows the stone's darkness when unlit
    // bloom without a blur pass: the silver mask at a coarse mip, where the beam is
    float halo = textureLod(uN,uv,uGlowLod).a*.5+textureLod(uN,uv,uGlowLod+1.3).a*.5; c += halo*B*MOON*.050;
    // faint rim from a cold window far right, so the slab always has an edge
    float d = outl(p); c += alb*vec3(.55,.68,.9)*2.2*pow(max(dot(N,normalize(vec3(.8,.45,-.05))),0.),1.5)*smoothstep(-.10,0.,d);
    col = mix(col,c,edgeA); }
  // the beam in the air: how close this view ray passes to the axis of light
  { vec3 A = normalize(uAim-uMoon), w = ro-uMoon; float b = dot(rd,A), d = dot(rd,w), e = dot(A,w), den = 1.-b*b; float s1 = (b*e-d)/den, s2 = (e-b*d)/den;
    vec3 c = ro+rd*s1-(uMoon+A*s2); float r = length(c)/uPool, end = smoothstep(.15,-.5,s2-length(uAim-uMoon)); float dust = .75+.5*fbm(vec2(s2*1.3-uTime*.03,dot(c,rt)*3.+uTime*.02));
    col += MOON*.0065*uPower*exp(-r*r*1.6)*end*dust*min(1.,.6/uPool); }
  vec2 v = vUv-.5; col *= 1.-.55*smoothstep(.15,.62,dot(v,v)*1.7);
  // ACES fit, sRGB, grain
  col *= 1.05; col = clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.); col = mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(.0031308,col));
  o = vec4(col+(h21(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.020,1.);
}`;

const CSS = `
.mi{position:relative;overflow:hidden;touch-action:pan-y;background:#07090d center/cover no-repeat;color:#c9d6ea}
.mi>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mi-text{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mi-show{position:absolute;left:50%;bottom:clamp(16px,4.4%,40px);transform:translateX(-50%);min-height:44px;padding:0 18px;border:0;background:none;color:inherit;font:inherit;font-size:17px;cursor:pointer;opacity:.78;text-decoration:underline;text-decoration-color:#c9d6ea55;text-underline-offset:6px;text-decoration-thickness:1px}
.mi-show[aria-pressed=true]{opacity:1;background:#07090de0;border-radius:2px}
.mi-show:hover{opacity:1;text-decoration-color:currentColor}
.mi-show:focus-visible{opacity:1;outline:1px solid #dfe9fa;outline-offset:2px;border-radius:2px;text-decoration:none}
.mi.flat .mi-text{position:absolute;inset:16% 10%;width:auto;height:auto;clip-path:none;white-space:normal;display:grid;place-items:center;text-align:center;font-size:clamp(28px,6vw,64px);line-height:1.15;color:#dfe8f6}`;

/** Exact distance transform of a 1D line of samples (Felzenszwalb and Huttenlocher). */
function edt1d(f, d, v, z, n) {
  v[0] = 0; z[0] = -1e20; z[1] = 1e20; let k = 0;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; const r = v[i]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt(grid, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, d, v, z, h); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, d, v, z, w); for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]); }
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
 * Moon ink.
 * options: { text, font='700 1em Georgia, serif', letterSpacing=0.01 (em), tag='p', radius=.62, showText='Light the whole line', hideText='Let it go dark', fallback }
 * api:     reveal(on), revealed, setText(text), aim(x, y) in 0..1 of the element, destroy()
 * events:  reveal {revealed}
 */
export function mount(element, options = {}) {
  const o = { text: 'What the dark keeps, the moon gives back', font: '700 1em Georgia, serif', letterSpacing: .01, tag: 'p', radius: .62, showText: 'Light the whole line', hideText: 'Let it go dark', fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  element.classList.add('mi');
  const css = document.createElement('style'); css.textContent = CSS;
  const para = document.createElement(o.tag); para.className = 'mi-text'; para.textContent = o.text;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mi-show'; btn.textContent = o.showText; btn.setAttribute('aria-pressed', 'false');
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  element.append(css, canvas, para, btn);

  let shown = false, byFocus = false, dead = false, engine = null;
  function reveal(on) { on = !!on; if (on === shown) return; shown = on; btn.setAttribute('aria-pressed', on); btn.textContent = on ? o.hideText : o.showText; element.dispatchEvent(new CustomEvent('reveal', { detail: { revealed: on }, bubbles: true })); }
  let pressing = false;
  btn.addEventListener('pointerdown', () => { pressing = true; });
  btn.addEventListener('focus', () => { if (!pressing && btn.matches(':focus-visible')) { byFocus = true; reveal(true); } });
  btn.addEventListener('blur', () => { pressing = false; if (byFocus) { byFocus = false; reveal(false); } });
  btn.addEventListener('click', () => { pressing = false; byFocus = false; reveal(!shown); });

  const api = {
    reveal, get revealed() { return shown; }, setText(t) { o.text = t; para.textContent = t; engine?.bake(); }, aim(x, y) { engine?.aim(x, y); },
    destroy() { dead = true; engine?.destroy(); [css, canvas, para, btn].forEach(n => n.remove()); element.classList.remove('mi', 'flat'); element.style.backgroundImage = ''; },
  };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { canvas.remove(); btn.hidden = true; element.classList.add('flat'); return api; }
  engine = start(); return api;

  function start() {
    let P, vao, tex = {}, half = [1, 1]; const pad = [.12, .12];
    const link = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); gl.deleteShader(h); }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    const mkTex = (w, h, ifmt, fmt, type, data, filter = gl.LINEAR, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const bind = (u, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unit); };
    function setup() { P = { height: link(HEIGHT), normal: link(NORMAL), main: link(MAIN) }; vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tex = {}; }
    setup();

    const pace = pacer(); let W = 1, H = 1, view = [1, 1], dprNow = 1, bakedFor = '';
    function layout() {
      W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); dprNow = Math.min(window.devicePixelRatio || 1, 2);
      const r = pace.ratio(W, H); canvas.width = Math.max(1, Math.round(W * r)); canvas.height = Math.max(1, Math.round(H * r));
      const a = W / H; const hv = a < .8 ? 1.75 : 1.42; view = [hv * a, hv]; const hw = Math.min(1.72, view[0] * (a < .8 ? .86 : .80)); half = [hw, a < .8 ? 1.02 : Math.min(.90, hw * .95)];
    }
    // text -> coverage -> signed distance -> depth of cut
    function carve(w, h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
      const unit = w / (2 * (half[0] + pad[0])), bw = half[0] * 2 * .80 * unit, bh = half[1] * 2 * .66 * unit; const words = o.text.trim().split(/\s+/);
      const face = s => { x.font = o.font.replace(/1em/, `${s}px`); if ('letterSpacing' in x) x.letterSpacing = `${o.letterSpacing * s}px`; };
      const wrapAt = s => { face(s); const lines = []; let line = ''; for (const word of words) { const t = line ? `${line} ${word}` : word; if (line && x.measureText(t).width > bw) { lines.push(line); line = word; } else line = t; } lines.push(line); return lines; };
      const fits = s => { const l = wrapAt(s); return l.length * s * 1.06 <= bh && l.every(t => x.measureText(t).width <= bw); };
      let lo = 6, hi = h; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
      const size = lo; let lines = wrapAt(size); face(size);
      // even out the lines: narrow the measure while the line count stays the same
      { let a = bw * .4, b = bw; const n = lines.length; const wr = m => { const L = []; let line = ''; for (const word of words) { const t = line ? `${line} ${word}` : word; if (line && x.measureText(t).width > m) { L.push(line); line = word; } else line = t; } L.push(line); return L; };
        for (let i = 0; i < 12; i++) { const m = (a + b) / 2, L = wr(m); if (L.length <= n && L.every(t => x.measureText(t).width <= bw)) { b = m; lines = L; } else a = m; } }
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const lead = size * 1.06, m0 = x.measureText('Hx'), asc = m0.actualBoundingBoxAscent; const y0 = h / 2 - ((lines.length - 1) * lead) / 2 + asc * .46; lines.forEach((t, i) => x.fillText(t, w / 2, y0 + i * lead));
      const px = x.getImageData(0, 0, w, h).data, inn = new Float32Array(w * h), out = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) { const a = px[i * 4] / 255; inn[i] = a <= 0 ? 0 : a >= 1 ? 1e10 : Math.max(0, a - .5) ** 2; out[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, .5 - a) ** 2; }
      edt(inn, w, h); edt(out, w, h); for (let i = 0; i < w * h; i++) inn[i] = (inn[i] - Math.min(out[i], 40)) / unit;
      return { data: inn, unit };
    }
    function bake() {
      if (dead || gl.isContextLost()) return;
      const scale = Math.min(1, 2048 / (canvas.width / pace.scale * (half[0] + pad[0]) / view[0])); const w = Math.max(64, Math.round(W * dprNow * (half[0] + pad[0]) / view[0] * scale)), h = Math.max(64, Math.round(H * dprNow * (half[1] + pad[1]) / view[1] * scale));
      const cut = carve(w, h); bakedFor = `${W}x${H}x${dprNow}`; Object.values(tex).forEach(t => gl.deleteTexture(t)); gl.bindVertexArray(vao);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const text = mkTex(w, h, gl.R16F, gl.RED, gl.FLOAT, cut.data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const height = mkTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, height, 0); gl.useProgram(P.height.p); bind(P.height.u.uText, 0, text); gl.uniform2fv(P.height.u.uHalf, half); gl.uniform2fv(P.height.u.uPad, pad); gl.uniform1f(P.height.u.uTexel, 1 / cut.unit); gl.drawArrays(gl.TRIANGLES, 0, 3);
      tex = { n: mkTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, true), m: mkTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, true) };
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.n, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tex.m, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.useProgram(P.normal.p); bind(P.normal.u.uH, 0, height); gl.uniform2f(P.normal.u.uSize, 2 * (half[0] + pad[0]), 2 * (half[1] + pad[1])); gl.uniform2fv(P.normal.u.uHalf, half); gl.uniform2fv(P.normal.u.uPad, pad); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const t of [tex.n, tex.m]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(text); gl.deleteTexture(height); tex.lod = undefined; delete tex.lod; glowLod = Math.log2(w / 95);
    }

    // ---- motion. The moon lags the hand, so light slides over the stone instead of snapping to it.
    let glowLod = 4, time = 3, mx = -.5, my = .1, vx = 0, vy = 0, gx = -.5, gy = .1, away = 1, open = 0, ov = 0, rx = 0, ry = 0, last = 0, raf = 0, seen = true, hold = false;
    function step(dt) {
      time += dt * (calm.matches ? .25 : 1);
      if (away) { const t = calm.matches ? 1.9 : time * .34; gx = Math.sin(t) * half[0] * .62; gy = Math.sin(t * 1.63 + 1) * half[1] * .34; }
      const k = away ? 9 : 58, c = away ? 6 : 11.5; vx += (k * (gx - mx) - c * vx) * dt; vy += (k * (gy - my) - c * vy) * dt; mx += vx * dt; my += vy * dt;
      ov += ((calm.matches ? 60 : 16) * ((shown ? 1 : 0) - open) - (calm.matches ? 16 : 7) * ov) * dt; open += ov * dt;
      const q = 1 - Math.exp(-dt * 5), sw = calm.matches ? 0 : 1; rx += (-my * .035 * sw - rx) * q; ry += (mx * .040 * sw - ry) * q;
    }
    function draw() {
      if (!tex.n || gl.isContextLost()) return; const u = P.main.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.bindVertexArray(vao); gl.useProgram(P.main.p); bind(u.uN, 0, tex.n); bind(u.uM, 1, tex.m);
      const a = -.045 + rx, b = ry, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); gl.uniformMatrix3fv(u.uRot, false, [cb, 0, -sb, sa * sb, ca, sa * cb, ca * sb, -sa, ca * cb]);
      const e = Math.max(0, Math.min(1.1, open)), ax = mx * (1 - .75 * e), ay = my * (1 - .75 * e) + .0;
      gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2fv(u.uHalf, half); gl.uniform2fv(u.uPad, pad); gl.uniform2fv(u.uView, view); gl.uniform3f(u.uAim, ax, ay, .07); gl.uniform3f(u.uMoon, ax * .35 - 2.1, ay * .35 + 3.1, 3.0);
      gl.uniform1f(u.uPool, o.radius * Math.min(1, view[0] / 1.4) + e * (Math.max(half[0], half[1]) * .72)); gl.uniform1f(u.uPower, 6.4 * (1 - .10 * e)); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uGlowLod, glowLod); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const moving = () => Math.abs(ov) > .02 || !away && Math.hypot(gx - mx, gy - my) > .02;
    function frame(now) { raf = requestAnimationFrame(frame); const go = moving(); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) layout(); const d = Math.min(raw, .05); step(d / 2); step(d / 2); draw(); }
    function wake() { const on = seen && !document.hidden && !dead && !hold && !gl.isContextLost(); if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const aim = (x, y) => { away = 0; gx = (x * 2 - 1) * view[0]; gy = (1 - y * 2) * view[1]; };
    const onMove = e => { const r = element.getBoundingClientRect(); aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }, onLeave = () => { away = 1; };
    element.addEventListener('pointermove', onMove); element.addEventListener('pointerdown', onMove); element.addEventListener('pointerleave', onLeave);
    let wait = 0; const ro = new ResizeObserver(() => { layout(); if (`${W}x${H}x${dprNow}` !== bakedFor) { clearTimeout(wait); wait = setTimeout(() => { bake(); if (!raf) draw(); }, tex.n ? 160 : 0); } });
    const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }); const vis = () => wake();
    const lost = e => { e.preventDefault(); wake(); canvas.style.visibility = 'hidden'; element.style.backgroundImage = `url("${o.fallback}")`; }, back = () => { for (const x of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic']) gl.getExtension(x); canvas.style.visibility = ''; element.style.backgroundImage = ''; setup(); bake(); wake(); };
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', vis);
    layout(); bake(); ro.observe(element); io.observe(element); wake();
    // a web font may arrive later than the first cut
    const em = o.font.replace(/1em/, '40px'); document.fonts?.load(em, o.text).then(f => { if (f.length && !dead) { bake(); if (!raf) draw(); } }).catch(() => {});
    api.advance = s => { hold = true; wake(); const n = Math.max(1, Math.round(s * 120)); for (let i = 0; i < n; i++) step(s / n); draw(); }; api.resume = () => { hold = false; wake(); };
    return { bake, aim, destroy() { cancelAnimationFrame(raf); clearTimeout(wait); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); element.removeEventListener('pointermove', onMove); element.removeEventListener('pointerdown', onMove); element.removeEventListener('pointerleave', onLeave); canvas.removeEventListener('webglcontextlost', lost); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}

/**
 * Water light: sunlight thrown off moving water onto a limewashed wall, made to lie behind real content.
 * Soft and wide high up, sharp and quick near the water below the sill. Touch it and rings cross the light.
 *
 *   const light = mount(element, { wall: '#d3d6d4', speed: 1 });
 *   light.drop(0.7, 0.6); light.pause(); light.play(); light.destroy();
 *   element.addEventListener('water-light:pause', e => e.detail.paused);
 *
 * Children of the element stay on top, and the light is calmed behind them. How it works:
 *  1. A water surface (a slow swell, and rings where you touch) is drawn small each frame.
 *  2. A fine net of rays is thrown off it on to the wall. Where the net is squeezed the light is brighter, by
 *     exactly how much smaller each mesh became.
 *  3. The farther the light has flown up the wall, the softer and longer it is drawn.
 *  4. The wall is plaster and the sill limestone, both rendered in Blender, lit here.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const DROPS = 6;
const FULL_VS = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
/* the water, in its own plane: height and slope. rings: x, y, age, strength */
const SURF_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform float uTime,uAsp; uniform vec4 uRing[${DROPS}];
vec2 g2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); float a=fract(sin(p.x+p.y*.13)*43758.5453)*6.2831; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 w=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),w.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+vec2(1,1)),f-vec2(1,1)),w.x),w.y); }
float H(vec2 p){ float t=uTime; vec2 q=p+vec2(gn(p*1.3+vec2(t*.07,0.)),gn(p*1.3+vec2(5.,-t*.06)))*.35; q*=1.55;
  float h=gn(q*3.1+vec2(t*.20,t*.11))*.62+gn(mat2(.8,.6,-.6,.8)*q*5.3+vec2(-t*.29,t*.15))*.24+gn(q*10.5+vec2(t*.40,-t*.33))*.035;
  for(int i=0;i<${DROPS};i++){ vec4 r=uRing[i]; if(r.w<=0.) continue; float x=length(p-r.xy)-r.z*.42; h+=r.w*exp(-r.z*1.1)*exp(-x*x/(.010+r.z*.012))*sin(x*46.)*.07; }
  return h*.034; }
void main(){ vec2 p=u*vec2(uAsp,1.); float e=.006; float h=H(p); o=vec4(h,(H(p+vec2(e,0.))-h)/e,(H(p+vec2(0.,e))-h)/e,1.); }`;
const NET_VS = `#version 300 es
precision highp float; in vec2 p; uniform sampler2D tW; uniform float uAsp; out vec2 was,now;
void main(){ vec2 s=textureLod(tW,p,0.).gb; was=p*vec2(uAsp,1.); now=was+s*.20; gl_Position=vec4(now/vec2(uAsp,1.)*2.-1.,0.,1.); }`;
const NET_FS = `#version 300 es
precision highp float; in vec2 was,now; out vec4 o;
void main(){ vec2 a=dFdx(was),b=dFdy(was),c=dFdx(now),d=dFdy(now); float A=abs(a.x*b.y-a.y*b.x), B=abs(c.x*d.y-c.y*d.x); o=vec4(min(A/max(B,A*.14),7.),0.,0.,1.); }`;
const WALL_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D tC,tPlaster,tStone; uniform vec2 uRes; uniform float uCss,uAsp,uCalm; uniform vec3 uWall; uniform vec4 uQuiet;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
const float SILL=.885;
/* where on the water the light at this point of the wall came from, and how long it has flown */
vec2 from(vec2 p){ float up=clamp((SILL-p.y)/SILL,0.,1.); float lean=(p.x-uAsp*.62)*up*.10; return vec2(fract((p.x-lean)/(uAsp*(.92+.55*up))*.5+.27)*1.7-.35, pow(up,.72)*.86+.04); }
void main(){
  vec2 s=vec2(u.x,1.-u.y); vec2 p=vec2(s.x*uAsp,s.y); vec2 css=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uCss;
  vec2 qd=max(max(uQuiet.xy-s,s-uQuiet.zw),0.)*vec2(uAsp,1.); float hush=uQuiet.z>0.?uCalm*exp(-dot(qd,qd)*14.):0.;
  vec3 m=texture(tPlaster,css/900.).rgb; float up=clamp((SILL-s.y)/SILL,0.,1.);
  // ---- the light off the water ----
  float lod=.35+up*2.9+hush*1.6; vec2 w=from(p); vec2 cu=vec2(w.x,w.y);
  float r=textureLod(tC,cu+vec2(.0009,.0006),lod).r, g=textureLod(tC,cu,lod).r, b=textureLod(tC,cu-vec2(.0009,.0006),lod).r; vec3 c=vec3(r,g,b);
  c=mix(c,(c+textureLod(tC,cu+vec2(.0,.012)*up,lod+.6).r+textureLod(tC,cu-vec2(0.,.012)*up,lod+.6).r)/3.,up);
  vec3 net=pow(c,vec3(2.3));
  // the patch it falls in: the shape of the opening the sun comes through, softer higher up
  float soft_=.03+.16*up; float left=uAsp*.30+(1.-s.y)*.30, right=uAsp*1.02-(1.-s.y)*.06;
  float patch_=smoothstep(left-soft_*2.,left+soft_*2.,p.x)*smoothstep(right+soft_,right-soft_,p.x)*smoothstep(.02-soft_,.20+soft_,s.y);
  float amount=patch_*mix(1.,.46,up)*(1.-.62*hush);
  vec3 alb=uWall*vec3(1.035,1.,.945)*(.93+.14*m.b); float relief=clamp(.5+(m.r-.477)*.8,0.,1.)*2.;
  vec3 sky=vec3(.62,.66,.74)*(.80+.25*m.g)*(1.02-.16*s.y)+vec3(.09,.07,.05);
  vec3 sun=vec3(1.04,.87,.62)*amount*(.15+min(net,vec3(2.2))*.38)*relief;
  vec3 col=alb*(sky*.86+sun*.90);
  // ---- the sill: honed stone, its top catching the water light, its face in shade ----
  if(s.y>SILL){ float top=smoothstep(SILL+.035,SILL+.031,s.y); vec2 uv=vec2(css.x/520.,(s.y-SILL)*(top>.5?5.:1.4));
    vec3 st=lin(texture(tStone,uv).rgb); vec3 net2=vec3(pow(textureLod(tC,vec2(from(p).x,.05+(s.y-SILL)*2.),1.).r,2.));
    vec3 face=st*vec3(.50,.51,.55)*(1.-.45*smoothstep(SILL+.035,1.,s.y));
    vec3 lip=st*(vec3(.78,.80,.84)+vec3(1.,.90,.70)*patch_*(.18+.16*min(net2,vec3(1.3))));
    col=mix(face,lip,top); col+=vec3(.10,.09,.07)*smoothstep(.0035,0.,abs(s.y-(SILL+.033))); }
  else col*=1.-.30*exp(-(SILL-s.y)*70.);                                                              // where the wall meets the sill
  vec2 v=s-vec2(.55,.45); col*=1.-.16*dot(v,v); col=col/(1.+max(col-.72,0.)*.75); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)*.010; o=vec4(col,1.);
}`;
const CSS = `.wl{position:relative;isolation:isolate;overflow:hidden;background:#c9ccca;color:#17222a}
.wl>canvas.wl-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1;pointer-events:none}
.wl.flat{background:#c9ccca url("${url('rest.webp')}") right bottom/cover}
.wl-pause{position:absolute;right:max(14px,1.6vw);bottom:max(14px,1.6vw);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#14212ad9;color:#f2f7f8;cursor:pointer;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.wl-pause:hover{background:#14212a}.wl-pause:focus-visible{outline:2px solid #14212a;outline-offset:3px;box-shadow:0 0 0 7px #f2f7f8}.wl-pause svg{width:16px;height:16px;fill:currentColor;display:block}`;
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
 * options: { wall='#d6d8d4', speed=1, calm=.9 (0 to 1: how quiet the light is behind the children), interactive=true, control=true, labels={pause} }
 * events:  water-light:pause {paused}
 */
export function mount(element, options = {}) {
  const o = { wall: '#d6d8d4', speed: 1, calm: .9, interactive: true, control: true, labels: {}, ...options }, T = { pause: 'Pause the water light', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const css = document.createElement('style'), btn = document.createElement('button'); css.textContent = CSS; btn.type = 'button'; btn.className = 'wl-pause'; btn.setAttribute('aria-label', T.pause);
  element.classList.add('wl'); element.append(css); if (o.control) element.append(btn);
  let paused = calm.matches, dead = false, stage = null;
  const face = () => { btn.setAttribute('aria-pressed', String(paused)); btn.innerHTML = paused ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>'; };
  const setPaused = v => { if (paused === v) return; paused = v; face(); stage?.wake(); element.dispatchEvent(new CustomEvent('water-light:pause', { bubbles: true, detail: { paused } })); };
  face(); on(btn, 'click', () => setPaused(!paused)); on(calm, 'change', () => setPaused(calm.matches));
  const flat = () => { element.classList.add('flat'); btn.remove(); element.dataset.ready = ''; };
  const api = { get paused() { return paused; }, pause: () => setPaused(true), play: () => setPaused(false),
    /** x and y from 0 to 1 across the box, from its top left corner. */
    drop: (x = .65, y = .6, strength = 1) => stage?.drop(x, y, strength),
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn.remove(); element.classList.remove('wl', 'flat'); delete element.dataset.ready; } };
  try { stage = build(); } catch (e) { console.warn('water-light: showing a still picture', e); flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'wl-c'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('no float targets');
    const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const surf = program(FULL_VS, SURF_FS), net = program(NET_VS, NET_FS), wall = program(FULL_VS, WALL_FS);
    const mesh = (verts, index) => { const vao = gl.createVertexArray(), b = gl.createBuffer(), e = index && gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (e) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } return { vao, b, e, n: index ? index.length : 3 }; };
    const full = mesh(new Float32Array([-1, -1, 3, -1, -1, 3]));
    const GX = 260, GY = 150, verts = new Float32Array((GX + 1) * (GY + 1) * 2), idx = new Uint32Array(GX * GY * 6); for (let j = 0, k = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { verts[k++] = i / GX * 1.08 - .04; verts[k++] = j / GY * 1.08 - .04; } for (let j = 0, k = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + GX + 1; idx.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
    const grid = mesh(verts, idx);
    const texture = (wrap, min = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = (w, h, min) => { const t = texture(gl.MIRRORED_REPEAT, min), f = gl.createFramebuffer(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('no float targets'); return { t, f, w, h }; };
    const water = target(512, 320, gl.LINEAR), light = target(1024, 640, gl.LINEAR_MIPMAP_LINEAR), tPlaster = texture(gl.REPEAT), tStone = texture(gl.REPEAT), ASP = 1.6;
    const n = parseInt(o.wall.slice(1), 16), lin = v => (v / 255) ** 2.2, wallC = [lin(n >> 16), lin(n >> 8 & 255), lin(n & 255)];

    const pace = pacer(24); let vw = 1, vh = 1, raf = 0, last = 0, seen = true, manual = false, ready = false, time = 3.3, newest = 9, was = null, quiet = [0, 0, 0, 0], next = 0;
    const rings = new Float32Array(DROPS * 4);
    function readQuiet() {
      const r = element.getBoundingClientRect(); let box = null;
      for (const c of element.children) { if (c === canvas || c === btn || c === css) continue; const b = c.getBoundingClientRect(); if (!b.width) continue; box = box ? [Math.min(box[0], b.left), Math.min(box[1], b.top), Math.max(box[2], b.right), Math.max(box[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]; }
      quiet = box && r.width ? [(box[0] - r.left) / r.width, (box[1] - r.top) / r.height, (box[2] - r.left) / r.width, (box[3] - r.top) / r.height] : [0, 0, 0, 0];
    }
    function size() { const r = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function measure() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); readQuiet(); size(); }
    function draw(q, m) { gl.bindFramebuffer(gl.FRAMEBUFFER, q?.f ?? null); gl.viewport(0, 0, q ? q.w : canvas.width, q ? q.h : canvas.height); gl.bindVertexArray(m.vao); if (m.e) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const bind = (prog, list) => list.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(name), i); });
    function render() {
      gl.disable(gl.BLEND); gl.useProgram(surf.p); gl.uniform1f(surf.u('uTime'), time); gl.uniform1f(surf.u('uAsp'), ASP); gl.uniform4fv(surf.u('uRing'), rings); draw(water, full);
      gl.useProgram(net.p); bind(net, [['tW', water.t]]); gl.uniform1f(net.u('uAsp'), ASP); gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); draw(light, grid); gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, light.t); gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(wall.p); bind(wall, [['tC', light.t], ['tPlaster', tPlaster], ['tStone', tStone]]); gl.uniform2f(wall.u('uRes'), canvas.width, canvas.height); gl.uniform1f(wall.u('uCss'), canvas.width / vw); gl.uniform1f(wall.u('uAsp'), vw / vh); gl.uniform1f(wall.u('uCalm'), clamp(o.calm)); gl.uniform3fv(wall.u('uWall'), wallC); gl.uniform4fv(wall.u('uQuiet'), quiet); draw(null, full);
    }
    function step(dt) { time += dt * o.speed; newest += dt; for (let i = 0; i < DROPS; i++) { if (rings[i * 4 + 3] <= 0) continue; rings[i * 4 + 2] += dt; if (rings[i * 4 + 2] > 3.5) rings[i * 4 + 3] = 0; } }
    const busy = () => newest < 1.2;
    function frame(now) { raf = 0; const moving = busy(); if (!moving && !pace.due(now)) { loop(); return; } const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(dt, moving)) size(); step(Math.min(dt, .08)); render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual && !paused;
    function loop() { if (!raf && able()) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const still = () => { if (!raf && ready && !dead) render(); };
    /* the same sum the wall makes, to find the water under the pointer */
    function drop(x, y, strength) {
      const A = vw / vh, px = x * A, up = clamp((.885 - y) / .885), lean = (px - A * .62) * up * .10, wx = ((((px - lean) / (A * (.92 + .55 * up)) * .5 + .27) % 1 + 1) % 1) * 1.7 - .35, wy = up ** .72 * .86 + .04;
      rings.set([clamp(wx) * ASP, wy, 0, strength], next * 4); next = (next + 1) % DROPS; newest = 0; wake();
    }
    if (o.interactive) {
      const at = e => { const r = element.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
      on(element, 'pointermove', e => { if (paused) return; const [x, y] = at(e); if (was && Math.hypot(x - was[0], y - was[1]) < .09) return; if (was) drop(x, y, .55); was = [x, y]; }, { passive: true });
      on(element, 'pointerdown', e => { if (paused || e.target.closest('a,button,input,select,textarea,label')) return; drop(...at(e), 1.4); }, { passive: true }); on(element, 'pointerleave', () => { was = null; });
    }
    const ro = new ResizeObserver(() => { measure(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); on(document, 'visibilitychange', wake);
    element.prepend(canvas); measure();
    const load = (t, f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } ok(); }; i.onerror = no; i.src = url(f); });
    Promise.all([load(tPlaster, 'plaster.webp'), load(tStone, 'lime.webp')]).then(() => { if (dead || !stage) return; ready = true; readQuiet(); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); wake(); })
      .catch(e => { console.warn('water-light: a file did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 60)); k--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { wake, drop, destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); [surf, net, wall].forEach(x => gl.deleteProgram(x.p)); [water, light].forEach(q => { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }); gl.deleteTexture(tPlaster); gl.deleteTexture(tStone); [full, grid].forEach(m => { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); }); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

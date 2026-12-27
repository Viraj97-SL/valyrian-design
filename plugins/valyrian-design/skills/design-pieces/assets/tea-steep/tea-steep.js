/**
 * Tea steep: a glass teapot where colour ribbons out of the leaves as progress rises, as a loader.
 *
 *   const pot = mount(element, { label: 'Steeping', value: 0 });
 *   pot.set(0.4);                                                // 0 to 1
 *   element.addEventListener('tea-steep:done', () => show());
 *   pot.value; pot.destroy();
 *
 * How it works, the parts that matter:
 *  1. The pot is path traced twice, under the same light: once full of clear water, once fully brewed.
 *  2. Tea takes light out of what passes through it. So the live picture is the clear one multiplied by
 *     (brewed / clear) raised to the strength of the tea at that place: nothing outside the liquid changes,
 *     and glints on the glass stay white.
 *  3. The strength is a field in the shader: threads that fall and curl from the leaves, a darker layer that
 *     gathers at the foot and climbs, then one even amber. The pointer stirs it.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Numbers from the bake, in parts of its square picture, up from the foot: 22 cm across. */
const FRAME = 22, MIDX = .5045, FOOT = .2637, CM = (.5741 - .2637) / 7.04, SPOUT = [.1229, .6096];

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tClear,tBrew;
uniform float uProg,uTime,uStir,uStirX,uAir;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .55*n2(p)+.3*n2(p*2.13+7.)+.15*n2(p*4.41+3.); }
/* threads: the thin ridges of a slowly folding noise */
float threads(vec2 p,float k){ float v=1.-abs(fbm(p)*2.-1.); return pow(clamp(v,0.,1.),k); }
/* how strong the tea is, 0 to 1, at x centimetres from the middle and z above the foot */
float strength(vec2 q){
  float p=uProg; if(p<=0.) return 0.; if(p>=1.) return 1.;
  float t=uTime;
  // the hand's swirl turns the whole field about the middle of the pot
  float sw=uStir*exp(-dot(q-vec2(uStirX,3.2),q-vec2(uStirX,3.2))*.09); q.x+=sw*1.7*sin(q.y*1.5+t*4.); q.y+=sw*.8*cos(q.x*1.3+t*3.);
  // soft ribbons fall from under the leaves; the water itself is folded, more the further they have dropped
  float below=max(0.,4.45-q.y); float reach=4.6*smoothstep(0.,.28,p);
  vec2 fold=vec2(fbm(q*.75+vec2(t*.05,t*.22)),fbm(q*.75+vec2(8.3-t*.04,t*.19)))-.5;
  vec2 r=q+fold*(.35+below*.55); fold=vec2(fbm(r*1.6+vec2(3.,t*.33)),fbm(r*1.6+vec2(t*.05+1.,t*.27)))-.5; r+=fold*(.15+below*.22);
  float ribbons=0.;
  for(int i=0;i<5;i++){ float k=float(i), seed=h2(vec2(k,3.1));
    float x=(-1.3+k*.65+(seed-.5)*.4)*(1.+below*.20); float wd=.10+below*(.11+.07*seed);
    float d=(r.x-x)/wd; float len=reach*(.55+.55*seed); float tail=smoothstep(len+.8,len-1.1,below+(q.y-r.y)*.5);
    ribbons+=exp(-d*d)*tail*(.62-.07*below); }
  float wisp=fbm(vec2(r.x*2.6,r.y*1.1+t*.45));
  ribbons*=.30+1.35*smoothstep(.28,.72,wisp);
  ribbons+=.22*smoothstep(2.6,.4,abs(r.x))*smoothstep(reach+.6,0.,below)*smoothstep(.45,.8,fbm(r*1.3+vec2(0.,t*.25)));   // thin clouds between them
  ribbons*=step(q.y,4.55)*smoothstep(0.,.06,p)*(1.-.6*p);
  float leaves=smoothstep(2.0,1.0,abs(q.x))*smoothstep(.9,.2,abs(q.y-4.6))*smoothstep(0.,.15,p)*.7;
  // what has sunk and settled
  float level=.1+7.4*smoothstep(.06,.92,p); float wave=(fbm(vec2(q.x*.55+t*.12,q.y*.4-t*.09))-.5)*2.6;
  float pool=smoothstep(level+1.1,level-1.1,q.y+wave)*(.12+.70*p)*smoothstep(.06,.25,p);
  float all=smoothstep(.70,1.,p);
  float c=1.-(1.-clamp(ribbons,0.,1.))*(1.-pool)*(1.-leaves);
  return mix(clamp(c,0.,1.),1.,all); }
void main(){
  // on a tall stage the picture runs out: the table below and the wall above are drawn out and fall out of focus
  vec2 m=vUv; float past=max(.10-m.y,0.)+max(m.y-.90,0.);
  if(m.y<.10) m.y=.10-.085*(1.-exp(-(.10-m.y)/.30));
  if(m.y>.90) m.y=.90+.085*(1.-exp(-(m.y-.90)/.30));
  float lod=min(6.,past*22.);
  vec3 a=past>0.?textureLod(tClear,m,lod).rgb:texture(tClear,m).rgb, b=past>0.?textureLod(tBrew,m,lod).rgb:texture(tBrew,m).rgb;
  vec2 q=vec2((m.x-${MIDX.toFixed(4)})*${FRAME.toFixed(1)},(m.y-${FOOT.toFixed(4)})/${CM.toFixed(5)}+.22);
  // the light thrown on the table and the tea in the pot hand over gradually, so that no line shows where they meet
  float k=smoothstep(-.4,2.2,q.y+(fbm(vec2(q.x*.7,uTime*.08))-.5)*1.1); float c=mix(smoothstep(.1,.85,uProg),k>0.?strength(vec2(q.x,max(q.y,.1))):0.,k);
  vec3 col=a*exp(c*log((b+.012)/(a+.012)));
  // ---- steam from the spout ----
  if(uAir>0.){ vec2 s=(vUv-vec2(${SPOUT[0].toFixed(4)},${SPOUT[1].toFixed(4)}))*${FRAME.toFixed(1)}; if(s.y>0.&&s.y<8.&&abs(s.x)<3.){ float y=s.y; float x=s.x+(n2(vec2(y*.8-uTime*1.1,2.))-.5)*y*.55-y*.12; float wd=.16+.17*y; float k=exp(-x*x/(wd*wd))*smoothstep(0.,.35,y)*exp(-y*.45)*smoothstep(.25,.8,fbm(vec2(x*2.2,y*1.3-uTime*1.7))); col=mix(col,vec3(.97,.96,.94),k*.55*uAir); } }
  vec2 v=vUv-vec2(.47,.52); col*=1.-.20*smoothstep(.28,.72,length(v));
  col+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.013; frag=vec4(col,1.);
}`;
const CSS = `
@font-face{font-family:"Tea Steep";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:swap}
.ts{position:relative;overflow:hidden;background:#b9ad9b}
.ts canvas,.ts>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.ts-bar{position:absolute;pointer-events:none}
.ts-note{position:absolute;left:50%;bottom:2.5%;transform:translateX(-50%);max-width:88%;color:#2b2016;font:500 16px/1.4 "Tea Steep",Georgia,serif;letter-spacing:.02em;text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums;padding:.4em 1em;border-radius:99px;background:#f7f1e6ee;box-shadow:0 6px 18px #3a281933}
.ts-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

function pacer(fps = 30) {
  let age = 0, still = 0, low = 1, n = 0, sum = 0, shown = 0;
  const P = {
    scale: 1,
    ratio(w, h) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    due(now) { if (now - shown < 1000 / fps - 4) return false; shown = now; return true; },
    tick(raw, moving) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw;
      if (moving && age > 1) { n++; sum += raw; if (n === 30 || sum > 1.2) { const m = sum / n; if (m > 1 / 42 && low > .55) low = Math.max(.55, low * Math.max(.6, Math.sqrt(1 / 55 / m))); n = sum = 0; } } else n = sum = 0;
      const want = moving ? low : still > .14 ? 1 : P.scale; if (want === P.scale) return false; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { label='Steeping', done='Ready', value=0, showValue=true }
 * api:     set(0..1), value, destroy()
 * events:  tea-steep:done once, when the value reaches 1
 */
export function mount(element, options = {}) {
  const o = { label: 'Steeping', done: 'Ready', value: 0, showValue: true, ...options };
  const num = v => Number.isFinite(+v) ? clamp(+v) : null;
  let value = num(o.value) ?? 0, dead = false, stage = null, finished = false, said = -1, changed = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('ts');
  const css = make('style', ''); css.textContent = CSS; const bar = make('div', 'ts-bar'), note = make('div', 'ts-note'), live = make('div', 'ts-sr');
  Object.entries({ role: 'progressbar', 'aria-label': o.label, 'aria-valuemin': '0', 'aria-valuemax': '100' }).forEach(a => bar.setAttribute(...a)); live.setAttribute('role', 'status'); note.setAttribute('aria-hidden', 'true');
  element.append(css, bar, note, live);
  function words() {
    const pct = Math.floor(value * 100), text = value >= 1 ? o.done : o.showValue ? `${o.label} ${pct}%` : o.label;
    note.textContent = text; bar.setAttribute('aria-valuenow', pct); bar.setAttribute('aria-valuetext', text);
    const step = value >= 1 ? 4 : Math.floor(value * 4); if (step !== said) { said = step; live.textContent = text; }        // spoken at each quarter, not at every per cent
    if (value >= 1 && !finished) { finished = true; queueMicrotask(() => { if (!dead) element.dispatchEvent(new CustomEvent('tea-steep:done', { bubbles: true })); }); }
    if (value < 1) finished = false;
  }
  const api = {
    set(v) { const n = num(v); if (n === null || dead || n === value) return; value = n; words(); changed(); }, get value() { return value; },
    destroy() { if (dead) return; dead = true; ac.abort(); stage?.destroy(); [css, bar, note, live].forEach(n => n.remove()); element.classList.remove('ts'); delete element.dataset.ready; },
  };
  words();

  function flat() { const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, bar); changed = () => {}; return { destroy() { img.remove(); } }; }
  try { stage = build(); } catch (e) { console.warn('tea-steep: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, bar);
    let prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false, loaded = 0;
    const FILES = ['clear.webp', 'brew.webp'], imgs = [];
    const at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };
    const tex = (i, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); };
    function setup() {
      prog = gl.createProgram(); loc = {};
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); gl.uniform1i(at('tClear'), 0); gl.uniform1i(at('tBrew'), 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (loaded === FILES.length) imgs.forEach((m, i) => tex(i, m));
    }
    setup();
    FILES.forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; if (++loaded < FILES.length || dead) return; imgs.forEach((x, k) => tex(k, x)); up = true; resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });

    const pace = pacer(); let view = [0, 0, 1, 1], vw = 1, vh = 1;
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh; let h = Math.max(.80, .83 / a), w = h * a; const fit = Math.min(1, 1.6 / w); w *= fit; h *= fit; const cy = .465; view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2];
      place();
    }
    function place() {
      const w = view[2] - view[0], h = view[3] - view[1], X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh, top = Y(FOOT + 7.04 * CM), foot = Y(FOOT);
      Object.assign(bar.style, { left: `${X(MIDX - 5.6 / FRAME)}px`, width: `${X(MIDX + 5.6 / FRAME) - X(MIDX - 5.6 / FRAME)}px`, top: `${top}px`, height: `${foot - top}px` });
    }

    /* ---- the movement: the brew follows the value gently; a stir dies away ---- */
    let brewed = value, stir = 0, stirX = 0, time = 3;
    changed = () => { if (calm.matches) { brewed = value; if (up) draw(); } wake(); };
    function step(dt) {
      if (!calm.matches) time += dt;
      brewed += (value - brewed) * (calm.matches ? 1 : Math.min(1, dt * 2.4)); if (Math.abs(value - brewed) < .002) brewed = value;
      stir *= Math.exp(-dt * 1.3); if (Math.abs(stir) < .01 || calm.matches) stir = 0;
    }
    function draw() { U('uView', ...view); U('uProg', brewed); U('uTime', calm.matches ? 3 : time); U('uStir', stir); U('uStirX', stirX); U('uAir', calm.matches ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const moving = () => brewed !== value || stir !== 0;

    /* ---- the hand stirs ---- */
    let px = null, pt = 0;
    on(element, 'pointermove', e => {
      if (calm.matches) return; const r = element.getBoundingClientRect(), x = view[0] + (e.clientX - r.left) / r.width * (view[2] - view[0]), y = view[3] - (e.clientY - r.top) / r.height * (view[3] - view[1]);
      const cx = (x - MIDX) * FRAME, z = (y - FOOT) / CM, now = performance.now(), vx = px === null || now - pt > 120 ? 0 : clamp((x - px) * FRAME / Math.max(8, now - pt) * 1000, -40, 40); px = x; pt = now;
      if (Math.abs(cx) < 6 && z > -.5 && z < 8) { stirX = cx; stir = clamp(stir + vx * .012, -1.1, 1.1); wake(); }
    });
    on(element, 'pointerleave', () => { px = null; });

    function frame(now) {
      raf = 0; const busy = moving();
      if (busy || (!calm.matches && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); draw(); }
      if (!raf && (moving() || !calm.matches || pace.scale < 1)) wake();
    }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) raf = requestAnimationFrame(frame); else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); draw(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element);
    on(document, 'visibilitychange', () => { lastT = 0; wake(); }); on(calm, 'change', () => changed());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); });
    on(canvas, 'webglcontextrestored', () => { setup(); up = true; element.style.background = ''; resize(); draw(); canvas.style.opacity = 1; wake(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); draw(); }; api.resume = () => { manual = false; lastT = 0; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); bar.removeAttribute('style'); } };
  }
}

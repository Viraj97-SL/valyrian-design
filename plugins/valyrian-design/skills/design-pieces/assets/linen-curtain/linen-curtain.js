/**
 * Linen curtain: a sheer linen curtain over a tall window in morning light, made to lie behind real content.
 * It breathes slowly; move across it and a draught goes with you, the folds swell and swing back.
 *
 *   const curtain = mount(element, { linen: '#f3ecdc', breeze: 1 });
 *   curtain.gust(); curtain.pause(); curtain.play(); curtain.destroy();
 *   element.addEventListener('linen-curtain:pause', e => e.detail.paused);
 *
 * Children of the element stay on top, and the folds lie flatter behind them. How it works:
 *  1. Behind are the sky, a garden too bright to focus on and the window frame, all drawn soft, as they look
 *     through cloth.
 *  2. The curtain is a surface of hanging folds. Where it turns edge-on there is more cloth in the way, so
 *     less light comes through: that alone draws every fold.
 *  3. The weave is real threads with slubs and gaps, rendered in Blender.
 *  4. Below the hem the sun lies on an oak floor.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tWeave; uniform vec2 uRes,uGust; uniform float uCss,uTime,uWind,uCalm; uniform vec3 uLinen; uniform vec4 uQuiet;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n2(p)*.55+n2(p*2.1+3.)*.3+n2(p*4.3+7.)*.15; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float soft(float x,float a,float b,float w){ return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x); }
/* x in heights of the box, y 0 at the top */
float depth(vec2 p,float h,float hush){
  float sway=uWind*h*h*.11*exp(-pow((p.x-uGust.x)*1.3,2.)) + .016*h*sin(uTime*.41+p.x*2.3) + .010*h*sin(uTime*.67+p.x*5.1+2.);
  float x=p.x+sway;
  // pleats from the rod, loosening as they fall into broad uneven folds
  float u=x*5.2+1.5*fbm(vec2(x*2.1,1.3))+.45*fbm(vec2(x*3.+7.,h*1.6-uTime*.03));
  float broad=sin(u*6.2831*.62)+.22*sin(u*6.2831*1.27+1.7);
  float pleat=sin(x*6.2831*15.+1.3*n2(vec2(x*9.,2.)));
  float amp=(.022+.026*h)*(.55+.9*n2(vec2(x*3.3+11.,3.)))*(1.-.55*hush);
  return broad*amp*smoothstep(.02,.4,h) + pleat*.0075*(1.-smoothstep(.0,.34,h)) + uWind*h*h*.05*exp(-pow((p.x-uGust.x)*2.2,2.)); }
void main(){
  vec2 frag=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); vec2 s=frag/uRes; float A=uRes.x/uRes.y; vec2 p=vec2(s.x*A,s.y);
  vec2 qd=max(max(uQuiet.xy-s,s-uQuiet.zw),0.)*vec2(A,1.); float hush=uQuiet.z>0.?uCalm*exp(-dot(qd,qd)*18.):0.;
  const float ROD=.052, HEM=.885; float h=clamp((s.y-ROD)/(HEM-ROD),0.,1.);
  float e=.0022; float z=depth(p,h,hush), zx=(depth(p+vec2(e,0.),h,hush)-depth(p-vec2(e,0.),h,hush))/(2.*e); float obl=sqrt(1.+zx*zx);
  // ---- the window, as soft as the cloth makes it ----
  float W=A; vec2 g=vec2(p.x+z*.30, s.y); float w=.014+.012*hush;
  float frame=0.; float n=max(2.,floor(W*2.1+.5)); float pane=W/n; float fx=abs(fract(g.x/pane+.5)-.5)*pane; frame=max(frame,smoothstep(.020+w,.020-w,fx)); frame=max(frame,smoothstep(.015+w,.015-w,abs(g.y-.31))); frame=max(frame,smoothstep(.02+w,.02-w,abs(g.y-.845)));
  float leaves=smoothstep(.38,.72,fbm(vec2(g.x*6.+uTime*.05,g.y*7.))+ (g.y-.62)*1.5);
  vec3 sky=mix(vec3(1.62,1.66,1.70),vec3(1.75,1.62,1.36),smoothstep(.0,.75,g.y));
  vec3 behind=mix(sky,vec3(.50,.62,.36),leaves*smoothstep(.45,.7,g.y)*.8);
  behind=mix(behind,vec3(.42,.36,.29),frame*(.92-.5*hush));
  // ---- the cloth ----
  vec2 wuv=vec2(p.x+z*.9+uWind*h*h*.05,s.y+.006*sin(p.x*9.))*uRes.y/uCss/230.;
  float open_=texture(tWeave,wuv).r*.75+texture(tWeave,wuv*.47+.31).r*.25;
  float slub=n2(vec2(p.x*260.+z*80.,s.y*5.))*.6+n2(vec2(p.x*6.,s.y*310.))*.4;
  float layers=obl*(1.+.75*smoothstep(HEM-.034,HEM-.022,s.y))*(1.+.40*smoothstep(ROD+.052,ROD+.030,s.y));   // the hem and the heading are doubled
  float T=(.40+.36*open_)*exp(-(layers-1.)*.82)*(.90+.20*slub);
  vec3 cloth=lin(uLinen);
  vec3 N=normalize(vec3(-zx,0.,1.)); float front=.5+.5*dot(N,normalize(vec3(-.75,.1,.55)));
  vec3 col=behind*cloth*T*.80 + cloth*(vec3(.15,.14,.13)*(.25+1.45*front)+behind*.20*exp(-(layers-1.)*.8))*(.92+.16*open_);
  // thread gaps let bright points straight through
  col+=behind*smoothstep(.62,.95,open_)*.10*(1.-hush)/obl;
  // ---- the rod and its rings ----
  float ry=s.y-ROD*.55; float rod=smoothstep(.0095,.0080,abs(ry)); if(rod>0.){ float v=ry/.0095; vec3 Nr=vec3(0.,-v,sqrt(max(0.,1.-v*v))); col=mix(col,lin(vec3(.62,.47,.24))*(.25+.8*max(0.,dot(Nr,normalize(vec3(-.3,.6,.7))))) + vec3(1.,.9,.7)*pow(max(0.,dot(Nr,normalize(vec3(-.2,.5,.85)))),30.)*.6,rod); }
  float rx=abs(fract(p.x*7.5+.3)-.5)/7.5; float ring=smoothstep(.0030,.0012,abs(length(vec2(rx*1.8,s.y-ROD*.70))-.015)); col=mix(col,lin(vec3(.55,.42,.22))*(1.+1.2*smoothstep(ROD*.6,ROD*.3,s.y)),ring);
  // ---- below the hem: oak, with the sun on it ----
  float hem=HEM+z*.22+.006*sin(p.x*11.+uTime*.6)*uWind;
  float under=smoothstep(-1.5/uRes.y,1.5/uRes.y,s.y-hem);
  if(under>0.){ float d=(s.y-HEM)/(1.-HEM); float persp=1./(.35+d*.8); vec2 f=vec2((p.x-A*.5)*persp*1.4+A*.5,persp*.30);
    float plank=floor(f.x*4.2); float grain=fbm(vec2(f.x*70.+plank*13.,f.y*9.+h2(vec2(plank,1.))*30.)); float seam=smoothstep(.1135,.1180,abs(fract(f.x*4.2)-.5)/4.2);
    vec3 oak=lin(vec3(.62,.46,.31))*(.82+.36*grain)*(.86+.28*h2(vec2(plank,4.)))*(1.-.60*seam)*.86;
    float sunx=(p.x-d*.30); float pn=abs(fract(sunx/pane+.5)-.5)*pane; float lit=smoothstep(.015,.075,pn)*smoothstep(.02,.45,d+.12);
    vec3 fl=oak*(vec3(.40,.38,.36)+vec3(1.7,1.42,1.02)*lit*.8)*(1.-.55*exp(-(s.y-hem)*55.));
    col=mix(col,fl,under); }
  vec2 v=s-vec2(.45,.42); col*=1.-.16*dot(v,v); col=col/(1.+max(col-.70,0.)*.80); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy+fract(uTime)*29.)-.5)*.010; o=vec4(col,1.);
}`;
const CSS = `.lc{position:relative;isolation:isolate;overflow:hidden;background:#e7dfcd;color:#2b1e10}
.lc>canvas.lc-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1;pointer-events:none}
.lc.flat{background:#e7dfcd url("${url('rest.webp')}") center bottom/cover}
.lc-pause{position:absolute;right:max(14px,1.6vw);bottom:max(14px,1.6vw);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#2b1a0ed1;color:#fff8ea;cursor:pointer;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.lc-pause:hover{background:#2b1a0e}.lc-pause:focus-visible{outline:2px solid #2b1a0e;outline-offset:3px;box-shadow:0 0 0 7px #fff8ea}.lc-pause svg{width:16px;height:16px;fill:currentColor;display:block}`;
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
 * options: { linen='#f3ecdc', breeze=1, speed=1, calm=.85 (0 to 1: how flat the folds lie behind the children), interactive=true, control=true, labels={pause} }
 * events:  linen-curtain:pause {paused}
 */
export function mount(element, options = {}) {
  const o = { linen: '#f3ecdc', breeze: 1, speed: 1, calm: .85, interactive: true, control: true, labels: {}, ...options }, T = { pause: 'Pause the curtain', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const css = document.createElement('style'), btn = document.createElement('button'); css.textContent = CSS; btn.type = 'button'; btn.className = 'lc-pause'; btn.setAttribute('aria-label', T.pause);
  element.classList.add('lc'); element.append(css); if (o.control) element.append(btn);
  let paused = calm.matches, dead = false, stage = null;
  const face = () => { btn.setAttribute('aria-pressed', String(paused)); btn.innerHTML = paused ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>'; };
  const setPaused = v => { if (paused === v) return; paused = v; face(); stage?.wake(); element.dispatchEvent(new CustomEvent('linen-curtain:pause', { bubbles: true, detail: { paused } })); };
  face(); on(btn, 'click', () => setPaused(!paused)); on(calm, 'change', () => setPaused(calm.matches));
  const flat = () => { element.classList.add('flat'); btn.remove(); element.dataset.ready = ''; };
  const api = { get paused() { return paused; }, pause: () => setPaused(true), play: () => setPaused(false), gust: (k = 1) => stage?.gust(k),
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn.remove(); element.classList.remove('lc', 'flat'); delete element.dataset.ready; } };
  try { stage = build(); } catch (e) { console.warn('linen-curtain: showing a still picture', e); flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'lc-c'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tWeave', 'uRes', 'uGust', 'uCss', 'uTime', 'uWind', 'uCalm', 'uLinen', 'uQuiet'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    const n = parseInt(o.linen.slice(1), 16); gl.uniform3f(U.uLinen, (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); gl.uniform1i(U.tWeave, 0);

    const pace = pacer(24); let vw = 1, vh = 1, raf = 0, last = 0, seen = true, manual = false, ready = false, time = 6.1, wind = 0, vel = 0, stir = 0, was = null, quiet = [0, 0, 0, 0]; const gustAt = [.6, .5];
    function readQuiet() {
      const r = element.getBoundingClientRect(); let box = null;
      for (const c of element.children) { if (c === canvas || c === btn || c === css) continue; const b = c.getBoundingClientRect(); if (!b.width) continue; box = box ? [Math.min(box[0], b.left), Math.min(box[1], b.top), Math.max(box[2], b.right), Math.max(box[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]; }
      quiet = box && r.width ? [(box[0] - r.left) / r.width, (box[1] - r.top) / r.height, (box[2] - r.left) / r.width, (box[3] - r.top) / r.height] : [0, 0, 0, 0];
    }
    function size() { const r = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function measure() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); readQuiet(); size(); }
    function render() { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uCss, canvas.width / vw); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uWind, wind); gl.uniform2f(U.uGust, gustAt[0] * vw / vh, gustAt[1]); gl.uniform1f(U.uCalm, clamp(o.calm)); gl.uniform4fv(U.uQuiet, quiet); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    /* the draught is a spring: cloth swells, swings back past rest and settles */
    function step(dt) { time += dt * o.speed; vel += (-wind * 6.5 - vel * 1.7) * dt; wind += vel * dt; stir -= dt; }
    const busy = () => stir > 0 || Math.abs(vel) > .12;
    function frame(now) { raf = 0; const moving = busy(); if (!moving && !pace.due(now)) { loop(); return; } const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(dt, moving)) size(); let left = Math.min(dt, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 60); step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual && !paused;
    function loop() { if (!raf && able()) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const still = () => { if (!raf && ready && !dead) render(); };
    function push(x, y, v) { gustAt[0] += (x - gustAt[0]) * .5; gustAt[1] = y; vel = clamp(vel + v * o.breeze, -2.6, 2.6); stir = .3; wake(); }
    if (o.interactive) {
      const hand = e => { if (paused) return; const r = element.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (e.type === 'pointerdown') push(x, y, 1.6); else if (was != null) { const d = x - was; if (Math.abs(d) < .25) push(x, y, d * 9); } was = x; };
      on(element, 'pointermove', hand, { passive: true }); on(element, 'pointerdown', hand, { passive: true }); on(element, 'pointerleave', () => { was = null; });
    }
    const ro = new ResizeObserver(() => { measure(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); on(document, 'visibilitychange', wake);
    element.prepend(canvas); measure();
    const img = new Image(); img.onload = () => { if (dead || !stage) return; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val); gl.generateMipmap(gl.TEXTURE_2D); ready = true; readQuiet(); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); wake(); };
    img.onerror = () => { if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }; img.src = url('linen.webp');
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 60)); k--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { wake, gust: (k = 1) => push(.66, .6, 2.2 * k), destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); img.onload = img.onerror = null; gl.deleteTexture(tex); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

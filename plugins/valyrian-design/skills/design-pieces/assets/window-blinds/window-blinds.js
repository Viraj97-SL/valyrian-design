/**
 * Window blinds: low sun through wooden venetian blinds onto a wall and a table. Drag to tilt the slats:
 * the bars of light widen and slide, over the wall, the books, the vase and its stems. Made to lie behind
 * content, and it can drive a brightness or theme value.
 *
 *   const blinds = mount(element, { value: 0.6 });
 *   element.addEventListener('window-blinds:change', e => e.detail.value);   // 0 closed, 1 wide open
 *   element.style.getPropertyValue('--blinds-open');                          // the same, for CSS
 *   blinds.set(0.2); blinds.value; blinds.destroy();
 *
 * How it works, the parts that matter:
 *  1. The room is path traced in Blender twice, by the sun alone and by the daylight alone, with a third
 *     small picture holding how far away each object is.
 *  2. For every pixel the point in the room is known, so a ray can be sent from it to the sun. Where it
 *     crosses the window it meets the frame, the cords and the slats, worked out exactly. So the bars bend
 *     over the vase and step across the books, and are softer the farther they have travelled.
 *  3. Tilting the slats changes how much of each gap they cover from where the sun stands.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tSun,tSky,tGeo; uniform vec2 uRes; uniform float uOpen,uTilt,uCss,uTop;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
const vec3 C=vec3(0.,-6.4,1.72), S=vec3(-.554,-.705,.443); const vec3 F=normalize(vec3(0.,6.4,-.70)), R=vec3(1.,0.,0.), U=cross(R,F);
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float band(float x,float c,float half_,float w){ return smoothstep(half_+w,half_-w,abs(x-c)); }
/* how much of the sun reaches point P through the window */
float window(vec3 P){
  float t=(-4.-P.y)/S.y; vec2 q=P.xz+S.xz*t; float w=.004+.0062*t;
  float inside=smoothstep(-5.25-w,-5.25+w,q.x)*smoothstep(-.98+w,-.98-w,q.x)*smoothstep(1.62-w,1.62+w,q.y)*smoothstep(uTop+w,uTop-w,q.y);
  if(inside<=0.) return 0.;
  const float P_=.2; float half_=.125*sin((1.-uOpen)*.98)*1.18+.006; float z=q.y+uOpen*.085+.004*sin(floor(q.y/P_)*7.3)*sin(q.x*1.7);   // no two slats hang quite true
  float f=abs(fract(z/P_)-.5)*P_; float slat=smoothstep(half_-w,half_+w,f); 
  slat=mix(slat,0.,smoothstep(.088,.11,half_));
  float frame=1.-max(band(q.x,-3.02,.055,w),max(band(q.x,-4.5,.016,w),band(q.x,-1.72,.016,w)));
  return inside*slat*frame; }
void main(){
  vec2 s=gl_FragCoord.xy/uRes; float A=uRes.x/uRes.y; vec2 uv;                       // lay the picture over the box, table at the foot
  if(A>1.6) uv=vec2(s.x,s.y*1.6/A);
  else { float k=max(.86/A,mix(1.,1.38,smoothstep(1.28,1.,A))), wide=A*k/1.6; float fx=mix(.5,.745,smoothstep(1.6,.6,A)); fx=clamp(fx,wide*.5,1.-wide*.5); uv=vec2(fx+(s.x-.5)*wide,s.y*k); }
  vec2 tuv=uv; if(tuv.y>.985) tuv.y=.985-.05*(1.-abs(fract((tuv.y-.985)/.1)*2.-1.));      // more wall above, for tall boxes
  vec3 d=F+R*(uv.x*2.-1.)*.36+U*(uv.y*2.-1.)*.225; d=normalize(d);
  vec3 sun=lin(texture(tSun,tuv).rgb), sky=lin(texture(tSky,tuv).rgb); vec3 geo=texture(tGeo,tuv).rgb;
  float tw=-C.y/d.y; float tt=d.z<0.?-C.z/d.z:1e9; vec3 Pbg=C+d*min(tw,tt); float vis=window(Pbg);
  if(geo.g>.01){ float dist=4.5+3.*geo.r; vis=mix(vis,window(C+d*dist),geo.g); }
  // the slats send a little warm light back into the room as they open
  vec3 col=sky*(.90+.28*uOpen)*vec3(.96,.98,1.04)+sun*vis*.93+sun*(.028+.05*uOpen);
  vec2 v=s-vec2(.45,.55); col*=1.-.24*dot(v,v);
  // ---- the tilt wand, hanging in front ----
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uCss, css=uRes/uCss;
  float wx=css.x-clamp(css.x*.055,30.,74.), end=css.y*.46; float sway=(uTilt)*9.*clamp(px.y/end,0.,1.);
  vec2 q=vec2(px.x-wx-sway,px.y); float r=5.5;
  float dsh=length(q-vec2(34.,clamp(q.y-22.,-20.,end+6.)+22.)); col*=1.-.30*smoothstep(r+7.,r-5.,dsh);
  float knob=length(q-vec2(0.,end+13.))-11.;
  float brass=step(end-16.,q.y)+step(q.y,26.)*step(14.,q.y);
  float rr=brass>0.?r+1.4:r; float dr=length(vec2(q.x,q.y-clamp(q.y,-20.,end)))-rr;
  if(dr<1.||knob<1.){ bool isKnob=knob<dr; float rad=isKnob?11.:rr; vec2 rel=isKnob?(q-vec2(0.,end+13.))/rad:vec2(q.x/rad,0.); float z=sqrt(max(0.,1.-dot(rel,rel))); vec3 N=vec3(rel.x,-rel.y,z), L=normalize(vec3(-.55,.45,.7));
    float ang=asin(clamp(q.x/rad,-1.,1.))+uOpen*5.; float grain=h2(vec2(floor(ang*7.),1.))*.5+h2(vec2(floor(ang*19.),floor(q.y/23.+h2(vec2(floor(ang*19.),2.))*5.)))*.5;
    vec3 wood=lin(vec3(.62,.42,.25))*(.66+.7*grain); vec3 gold=lin(vec3(.80,.63,.36));
    bool metal=isKnob||brass>0.; vec3 H=normalize(L+vec3(0.,0.,1.)); vec3 c=metal?gold*(.20+.55*max(0.,dot(N,L))+.9*smoothstep(.55,.95,.5+.5*N.y-.4*N.x))+vec3(1.,.9,.7)*pow(max(0.,dot(N,H)),50.)*1.1
                          :wood*(.30+.95*max(0.,dot(N,L)))+pow(max(0.,dot(N,H)),22.)*.14;
    col=mix(col,c,smoothstep(.8,-.8,isKnob?knob:dr)); }
  col=col/(1.+max(col-.74,0.)*.75); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)*.010; o=vec4(col,1.);
}`;

const CSS = `.wb{position:relative;isolation:isolate;overflow:hidden;background:#d9bd98;color:#1f130a;cursor:ns-resize;touch-action:pan-y;--blinds-open:.62}
.wb>canvas.wb-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1;pointer-events:none}
.wb.flat{background:#d9bd98 url("${url('sun.webp')}") 74% bottom/cover;cursor:auto}
.wb.flat::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:repeating-linear-gradient(172deg,#3a241200 0 26px,#3a2412 30px 44px,#3a241200 48px 52px);opacity:calc(.42 - .34 * var(--blinds-open))}
.wb-wand{position:absolute;top:0;height:calc(46% + 34px);width:48px;margin:0;border-radius:24px;outline:0;cursor:ns-resize;touch-action:none;-webkit-tap-highlight-color:transparent}
.wb-wand:focus-visible{outline:3px solid #1f130a;outline-offset:1px;box-shadow:0 0 0 7px #fff4e2}
.wb.flat .wb-wand{top:12px;height:44px;width:auto;right:12px;left:auto!important;padding:0 16px;display:grid;place-items:center;background:#2b1a0e;color:#fff4e2;font:600 14px/1 system-ui,sans-serif;cursor:pointer}`;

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
 * options: { value=0.62, interactive=true, label='Blinds' }
 * events:  window-blinds:change {value}   while it is moved by hand, by key or by set()
 */
export function mount(element, options = {}) {
  const o = { value: .62, interactive: true, label: 'Blinds', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const css = document.createElement('style'), wand = document.createElement('div'); css.textContent = CSS; wand.className = 'wb-wand'; wand.tabIndex = 0; wand.setAttribute('role', 'slider'); wand.setAttribute('aria-label', o.label); wand.setAttribute('aria-orientation', 'vertical'); wand.setAttribute('aria-valuemin', '0'); wand.setAttribute('aria-valuemax', '100');
  element.classList.add('wb'); element.append(css, wand);
  let goal = clamp(o.value), dead = false, stage = null;
  function place() { const w = element.clientWidth; wand.style.left = `${w - clamp(w * .055, 30, 74) - 24}px`; }
  function show() { const n = Math.round(goal * 100); wand.setAttribute('aria-valuenow', String(n)); wand.setAttribute('aria-valuetext', n <= 2 ? 'Closed' : `${n} per cent open`); element.style.setProperty('--blinds-open', goal.toFixed(3)); if (element.classList.contains('flat')) wand.textContent = `${o.label} ${n}%`; }
  function set(v, tell = true) { v = clamp(v); if (v === goal) return; goal = v; show(); stage?.poke(); if (tell) element.dispatchEvent(new CustomEvent('window-blinds:change', { bubbles: true, detail: { value: +goal.toFixed(3) } })); }
  const flat = () => { element.classList.add('flat'); element.dataset.ready = ''; show(); };
  const api = { set: v => set(v), get value() { return goal; },
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); wand.remove(); element.classList.remove('wb', 'flat'); element.style.removeProperty('--blinds-open'); delete element.dataset.ready; } };
  show(); place();
  on(wand, 'keydown', e => { const k = { ArrowUp: goal + .08, ArrowRight: goal + .08, ArrowDown: goal - .08, ArrowLeft: goal - .08, PageUp: goal + .25, PageDown: goal - .25, Home: 0, End: 1 }[e.key]; if (k == null) return; e.preventDefault(); set(k); });
  on(wand, 'click', () => { if (element.classList.contains('flat')) set(goal > .9 ? 0 : goal + .25); });
  if (o.interactive) {
    // a mouse drags up and down; a finger drags sideways on the picture, so that the page still scrolls, or any way on the wand
    let grab = null;
    on(element, 'pointerdown', e => { if (e.button > 0 || e.target.closest('a,button,input,select,textarea,label')) return; grab = { id: e.pointerId, x: e.clientX, y: e.clientY, from: goal, wand: e.target === wand, touch: e.pointerType === 'touch' }; if (!grab.touch) e.preventDefault(); if (grab.wand) wand.focus({ preventScroll: true }); try { element.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ } stage?.poke(); });
    on(element, 'pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const dy = (grab.y - e.clientY) / Math.max(240, element.clientHeight * .6), dx = (e.clientX - grab.x) / Math.max(240, element.clientWidth * .7); set(grab.from + (!grab.touch ? dy : grab.wand ? dy + dx : dx)); });
    for (const n of ['pointerup', 'pointercancel']) on(element, n, () => { grab = null; });
  }
  const ro = new ResizeObserver(() => { if (dead) return; place(); stage?.resize(); });
  try { stage = build(); } catch (e) { console.warn('window-blinds: no WebGL, showing a still picture', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'wb-c'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tSun', 'tSky', 'tGeo', 'uRes', 'uOpen', 'uTilt', 'uCss', 'uTop'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const textures = ['sun', 'sky', 'geo'].map((n, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(U[`t${n[0].toUpperCase()}${n.slice(1)}`], i); return { t, n, i }; });

    const pace = pacer(20); let vw = 1, vh = 1, raf = 0, last = 0, seen = true, manual = false, ready = false, live = true, at = calm.matches ? goal : .1, v = 0;
    function size() { const r = pace.ratio(vw, vh); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function measure() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); size(); }
    /** How much smaller than the box the picture is laid, as in the shader: the still life stays under the words. */
    const tall = a => { if (a > 1.6) return 1; const t = clamp((1.28 - a) / .28); return Math.max(.86 / a, 1 + .38 * t * t * (3 - 2 * t)); };
    function render() { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uCss, canvas.width / vw); gl.uniform1f(U.uTop, 4.93 + (tall(vw / vh) - 1) * 2.1); gl.uniform1f(U.uOpen, clamp(at, -.02, 1.04)); gl.uniform1f(U.uTilt, clamp(v * .35, -1, 1)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function step(dt) {
      if (calm.matches) { at = goal; v = 0; return false; }
      v += ((goal - at) * 110 - v * 13) * dt; at += v * dt;                                     // slats have a little weight: they pass the mark and come back
      if (Math.abs(goal - at) < .0015 && Math.abs(v) < .012) { at = goal; v = 0; return false; } return true;
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live || !pace.calm)) raf = requestAnimationFrame(frame); }   // at rest nothing is drawn
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live = true; wake(); };
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(document, 'visibilitychange', wake); on(calm, 'change', poke);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); measure();
    const images = [];
    Promise.all(textures.map(({ t, n, i }) => new Promise((ok, no) => { const img = new Image(); images.push(img); img.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } ok(); }; img.onerror = no; img.src = url(`${n}.webp`); })))
      .then(() => { if (dead || !stage) return; ready = true; render(); element.dataset.ready = ''; poke(); })
      .catch(e => { console.warn('window-blinds: a picture did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { poke, resize() { measure(); if (ready) render(); poke(); },
      destroy() { cancelAnimationFrame(raf); raf = 0; io.disconnect(); images.forEach(i => { i.onload = i.onerror = null; }); textures.forEach(x => gl.deleteTexture(x.t)); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

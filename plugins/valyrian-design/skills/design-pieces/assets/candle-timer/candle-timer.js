/**
 * Candle timer: a beeswax pillar that burns down as progress rises, as a loader.
 *
 *   const candle = mount(element, { label: 'Preparing', value: 0 });
 *   candle.set(0.4);                                             // 0 to 1
 *   element.addEventListener('candle-timer:done', () => show());
 *   candle.value; candle.destroy();
 *
 * How it works, the parts that matter:
 *  1. The candle is path traced twice: once in dusk light, once lit only by its own flame, so the light that
 *     soaks into the wax and comes out again is real. The two are added live, and the flame picture flickers.
 *  2. Burning moves the top of the candle down its own side: rim, pool, wick and glow travel together, and
 *     the wax below is simply what was already there.
 *  3. The flame is drawn by the shader. It leans on a loose spring away from the pointer, as if from the air
 *     the hand pushes, and at the end it gutters into a thread of smoke.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Numbers from the bake, in parts of its square picture, up from the foot: 18 cm across. */
const FRAME = 18, WICK = [.51298, .76638], RIM = .70901, FOOT = .11258, CM = (RIM - FOOT) / 11, BURN = 6.5 * CM, CUT = RIM - 1.7 * CM;
const CROP = [559, 165, 1041, 1301];                                   // the candle's own pictures, in pixels of a 1600 frame

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tRoom,tCandle,tGlow,tHi,tLo;
uniform float uBurn,uProg,uLit,uFlare,uLean,uStir,uTime,uSmoke,uEmber,uPx;
const vec4 CROP=vec4(CROPV);
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 screen(vec3 a,vec3 b){ return 1.-(1.-a)*(1.-clamp(b,0.,1.)); }
vec4 cut(sampler2D t,vec2 u){ vec2 k=(u-CROP.xy)/(CROP.zw-CROP.xy); if(k.x<0.||k.x>1.||k.y<0.||k.y>1.) return vec4(0.); return textureLod(t,k,0.); }
void main(){
  // ---- the room, and the flame's light on it: from high up, then from low down ----
  vec3 col=texture(tRoom,vUv).rgb;
  vec2 lean=vec2(uLean*.004,0.);
  col=screen(col,mix(texture(tHi,vUv-lean).rgb,texture(tLo,vUv-lean).rgb,uProg)*uLit*1.5);
  // ---- the candle: its top slid down its side by what has burned ----
  float vt=vUv.y+uBurn; float top=smoothstep(${(CUT - .016).toFixed(5)},${(CUT + .016).toFixed(5)},vt);
  vec4 a=cut(tCandle,vec2(vUv.x,vUv.y)), b=cut(tCandle,vec2(vUv.x,vt)); vec4 wax=mix(a,b,top);
  if(wax.a>0.){
    vec3 g=cut(tGlow,vec2(vUv.x-uLean*.006*smoothstep(${(RIM - .12).toFixed(5)},${RIM.toFixed(5)},vt),min(vt,${(RIM + .04).toFixed(5)}))).rgb;
    vec3 c=screen(wax.rgb,g*uLit*1.02); col=mix(col,c,wax.a); }
  // ---- the flame, in centimetres from the tip of the wick ----
  vec2 base=vec2(${WICK[0].toFixed(5)},${WICK[1].toFixed(5)}-uBurn); vec2 p=(vUv-base)*${FRAME.toFixed(1)}; float px=uPx*${FRAME.toFixed(1)};
  if(uFlare>.001){
    float H=2.35*uFlare*(1.-.16*abs(uLean))*(1.+.07*(n2(vec2(uTime*7.,1.))-.5)+.20*uStir*(n2(vec2(uTime*17.,4.))-.5));
    vec2 q=p+vec2(0.,.22); float t=q.y/H;
    float bend=uLean*t*t*1.5+(n2(vec2(t*2.2-uTime*3.6,uTime*.7))-.5)*(.09+.55*uStir)*t*t;
    float x=q.x-bend;
    float w=1.12*sqrt(max(t,0.))*max(1.-t,0.)*mix(.55,1.,uFlare);
    float d=abs(x)-w;
    float soft=.035+.09*t+px;
    float body=smoothstep(soft,-soft*1.6,d)*smoothstep(-.02,.06,t)*smoothstep(1.04,.86,t);
    float inner=smoothstep(.10,-.20,abs(x)-w*.55)*smoothstep(.10,.30,t)*smoothstep(.88,.42,t);
    vec3 f=mix(vec3(1.,.42,.06),vec3(1.,.80,.32),smoothstep(.0,-.22,d));
    f=mix(f,vec3(1.,.985,.90),inner);
    f=mix(f,vec3(1.,.34,.04),smoothstep(.55,1.,t));
    float blue=smoothstep(.24,.02,t); f=mix(f,vec3(.16,.30,1.),blue*.85);
    float alpha=body*mix(1.,.62,blue)*mix(1.,.55,smoothstep(.65,1.,t));
    // the dim heart round the wick
    float heart=smoothstep(.17,.0,length(vec2(x*1.25,(q.y-.36*uFlare)*.62))-.05); f=mix(f,vec3(.55,.20,.05),heart*.75);
    col=mix(col,f,alpha*min(1.,uFlare*3.));
    vec2 hp=p-vec2(uLean*.45,.75*uFlare); float r=length(hp*vec2(1.,.72));
    col=screen(col,vec3(1.,.56,.16)*(exp(-r*r*1.5)*.34+exp(-r*.62)*.12)*uFlare*uLit);
  }
  // ---- the ember left on the wick, and its smoke ----
  col*=mix(1.,mix(.10,1.,min(1.,uFlare*2.)),smoothstep(.17,.09,length(p)));      // the tip chars as the flame leaves it
  if(uEmber>.001){ float r=length(p-vec2(0.,-.02)); col=screen(col,vec3(1.,.36,.06)*uEmber*(smoothstep(.09,.03,r)+exp(-r*9.)*.45)); }
  if(uSmoke>.001&&p.y>0.){ float y=p.y; float sway=sin(y*1.3-uTime*2.1)*.05*y+(n2(vec2(y*.9-uTime*1.3,3.))-.5)*.60*y+(n2(vec2(y*2.6-uTime*2.4,9.))-.5)*.16*y+uLean*y*.5; float wd=.035+.055*y; float s=exp(-pow((p.x-sway)/wd,2.))*exp(-y*.33)*(.45+.55*n2(vec2(p.x*5.,y*2.4-uTime*2.6)));
    col=mix(col,vec3(.62,.66,.74),clamp(s*uSmoke*.55,0.,1.)); }
  vec2 v=(vUv-vec2(.5,.52))*vec2(1.,1.15); col*=1.-.36*smoothstep(.22,.66,length(v));
  col+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Candle Timer";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:swap}
.ct{position:relative;overflow:hidden;background:#171b24}
.ct canvas,.ct>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.ct-bar{position:absolute;pointer-events:none}
.ct-note{position:absolute;left:50%;bottom:2.5%;transform:translateX(-50%);max-width:88%;color:#f4e9d8;font:500 16px/1.4 "Candle Timer",Georgia,serif;letter-spacing:.02em;text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums;padding:.4em 1em;border-radius:99px;background:#10131ab8}
.ct-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { label='Preparing', done='Ready', value=0, showValue=true }
 * api:     set(0..1), value, destroy()
 * events:  candle-timer:done once, when the value reaches 1
 */
export function mount(element, options = {}) {
  const o = { label: 'Preparing', done: 'Ready', value: 0, showValue: true, ...options };
  const num = v => Number.isFinite(+v) ? clamp(+v) : null;
  let value = num(o.value) ?? 0, dead = false, stage = null, finished = false, said = -1, changed = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('ct');
  const css = make('style', ''); css.textContent = CSS; const bar = make('div', 'ct-bar'), note = make('div', 'ct-note'), live = make('div', 'ct-sr');
  Object.entries({ role: 'progressbar', 'aria-label': o.label, 'aria-valuemin': '0', 'aria-valuemax': '100' }).forEach(a => bar.setAttribute(...a)); live.setAttribute('role', 'status'); note.setAttribute('aria-hidden', 'true');
  element.append(css, bar, note, live);
  function words() {
    const pct = Math.floor(value * 100), text = value >= 1 ? o.done : o.showValue ? `${o.label} ${pct}%` : o.label;
    note.textContent = text; bar.setAttribute('aria-valuenow', pct); bar.setAttribute('aria-valuetext', text);
    const step = value >= 1 ? 4 : Math.floor(value * 4); if (step !== said) { said = step; live.textContent = text; }        // spoken at each quarter, not at every per cent
    if (value >= 1 && !finished) { finished = true; queueMicrotask(() => { if (!dead) element.dispatchEvent(new CustomEvent('candle-timer:done', { bubbles: true })); }); }
    if (value < 1) finished = false;
  }
  const api = {
    set(v) { const n = num(v); if (n === null || dead || n === value) return; value = n; words(); changed(); }, get value() { return value; },
    destroy() { if (dead) return; dead = true; ac.abort(); stage?.destroy(); [css, bar, note, live].forEach(n => n.remove()); element.classList.remove('ct'); delete element.dataset.ready; },
  };
  words();

  function flat() { const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, bar); changed = () => {}; return { destroy() { img.remove(); } }; }
  try { stage = build(); } catch (e) { console.warn('candle-timer: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .5s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, bar);
    let prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false, loaded = 0;
    const FILES = ['room.webp', 'candle.webp', 'glow.webp', 'roomhi.webp', 'roomlo.webp'], imgs = [];
    const at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };
    const tex = (i, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      const crop = i === 1 || i === 2; if (!crop) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, crop ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, crop ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, crop ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); };     // a wide stage runs past the picture: stone and wall mirror well
    function setup() {
      prog = gl.createProgram(); loc = {};
      const frag = FRAG.replace('CROPV', CROP.map(x => (x / 1600).toFixed(6)).join(','));
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); ['tRoom', 'tCandle', 'tGlow', 'tHi', 'tLo'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (loaded === FILES.length) imgs.forEach((m, i) => tex(i, m));
    }
    setup();
    FILES.forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; if (++loaded < FILES.length || dead) return; imgs.forEach((x, k) => tex(k, x)); up = true; resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });

    const pace = pacer(); let view = [0, 0, 1, 1], vw = 1, vh = 1;
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh, h = clamp(Math.max(15.6, 9.4 / a) / FRAME), w = h * a, cy = clamp(.458, h / 2, 1 - h / 2); view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2];
      U('uPx', h / canvas.height);
      place();
    }
    function place() {
      const w = view[2] - view[0], h = view[3] - view[1], X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh, top = Y(WICK[1] - burned * BURN), foot = Y(FOOT);
      Object.assign(bar.style, { left: `${X(.5 - 2.3 / FRAME)}px`, width: `${X(.5 + 2.3 / FRAME) - X(.5 - 2.3 / FRAME)}px`, top: `${top}px`, height: `${foot - top}px` });
    }

    /* ---- the movement: burning eases, the flame leans on a loose spring ---- */
    let burned = value, lean = 0, lv = 0, push = 0, stir = 0, time = 0, flare = value >= 1 ? 0 : 1, smoke = 0, ember = 0, since = value >= 1 ? 9 : 0;
    changed = () => { if (calm.matches) { burned = value; flare = value >= 1 ? 0 : 1; since = value >= 1 ? 9 : 0; smoke = ember = 0; step(0); if (up) { draw(); place(); } } wake(); };
    function step(dt) {
      const slow = calm.matches; if (!slow) time += dt;
      const was = burned; burned += (value - burned) * (slow ? 1 : Math.min(1, dt * 3.2)); if (Math.abs(value - burned) < .002) burned = value;
      const out = burned >= .999;
      if (out) { since += dt; flare = slow ? 0 : Math.max(0, flare - dt * (1.1 + 2.5 * Math.max(0, .5 - flare))); ember = slow ? 0 : clamp(1 - (since - .5) / 2.8) * (flare < .2 ? 1 : 0); smoke = slow ? 0 : clamp((since - .7) * 2) * clamp((6.5 - since) / 3); }
      else { since = 0; smoke = ember = 0; flare = slow ? 1 : Math.min(1, flare + dt * 2.2); }
      for (let i = 0, d = dt / 6; i < 6; i++) { lv += (70 * (push - lean) - 6.5 * lv) * d; lean += lv * d; }
      push *= Math.exp(-dt * 3.2); stir *= Math.exp(-dt * 2.2);
      if (Math.abs(lean) < .004 && Math.abs(lv) < .03 && Math.abs(push) < .004) lean = lv = push = 0; if (stir < .01) stir = 0;
      if (slow) lean = lv = push = stir = 0;
      return was !== burned;
    }
    const flicker = () => calm.matches ? 0 : (Math.sin(time * 11.3) * .35 + Math.sin(time * 17.9 + 1.7) * .25 + Math.sin(time * 4.1) * .4) * (.045 + .10 * stir);
    function draw() {
      const lit = Math.min(1, flare * 1.15) * (1 - .06 * Math.abs(lean)) + flicker() * flare;
      U('uView', ...view); U('uBurn', burned * BURN); U('uProg', burned); U('uLit', lit); U('uFlare', flare); U('uLean', lean); U('uStir', stir); U('uTime', time); U('uSmoke', smoke); U('uEmber', ember);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const dying = () => !calm.matches && burned >= .999 && since < 7;
    const moving = () => burned !== value || lean !== 0 || lv !== 0 || stir > 0;

    /* ---- the hand: its air pushes the flame away ---- */
    let px = null, pt = 0;
    on(element, 'pointermove', e => {
      if (calm.matches) return; const r = element.getBoundingClientRect(), x = view[0] + (e.clientX - r.left) / r.width * (view[2] - view[0]), y = view[3] - (e.clientY - r.top) / r.height * (view[3] - view[1]);
      const dx = (x - WICK[0]) * FRAME, dy = (y - (WICK[1] - burned * BURN)) * FRAME - 1, near = Math.exp(-(dx * dx + dy * dy) / 14), now = performance.now(), vx = px === null || now - pt > 120 ? 0 : clamp((x - px) * FRAME / Math.max(8, now - pt) * 1000, -40, 40); px = x; pt = now;
      push = clamp(-Math.sign(dx) * near * (1 - Math.exp(-Math.abs(dx) * 1.6)) * 1.3 + vx * near * .03, -1.1, 1.1); stir = clamp(stir + near * (.05 + Math.abs(vx) * .02)); if (near > .01) wake();
    });
    on(element, 'pointerleave', () => { px = null; });

    function frame(now) {
      raf = 0; const busy = moving();
      if (busy || (!calm.matches && (flare > 0 || dying()) && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy)) resize(); if (step(Math.min(raw, 1 / 20))) place(); draw(); }
      if (!raf && (moving() || (!calm.matches && (flare > 0 || dying())) || pace.scale < 1)) wake();
    }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) raf = requestAnimationFrame(frame); else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); draw(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element);
    on(document, 'visibilitychange', () => { lastT = 0; wake(); }); on(calm, 'change', () => changed());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); });
    on(canvas, 'webglcontextrestored', () => { setup(); up = true; element.style.background = ''; resize(); draw(); canvas.style.opacity = 1; wake(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); draw(); place(); }; api.resume = () => { manual = false; lastT = 0; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); bar.removeAttribute('style'); } };
  }
}

/**
 * Brass bell: a hotel reception bell as a button. Press it and the plunger dips, the bell is struck, the dome
 * shivers and the room reflected in it ripples. It sends one request or notification.
 *
 *   const bell = mount(element, { label: 'Ring for service', sent: 'Request sent' });
 *   element.addEventListener('brass-bell:ring', e => fetch('/ring', { method: 'POST' }).then(() => bell.reply('Someone is on the way')));
 *   bell.ring(); bell.reply(text); bell.reset(); bell.destroy();
 *
 * How it works, the parts that matter:
 *  1. The bell is path traced in a built room, twice: once without its plunger, once the plunger alone. The
 *     plunger then really moves, and slides into its collar.
 *  2. A struck bell does not bend evenly: it rings as an oval that swaps its long side many times a second.
 *     Here the picture of the dome is squeezed that way, slowed down to where an eye can follow, while finer
 *     waves run down it and drag the reflected window with them. The waves die away as the note would.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Shared with the bake, in centimetres. z is up, the counter is z = 0. */
const DIST = 80, T = 7 / DIST, TILT = 17 * Math.PI / 180, AIM = [0, 0, 3.5], N = 1600;
const EYE = [0, -Math.cos(TILT) * DIST, AIM[2] + Math.sin(TILT) * DIST], UP = [0, Math.sin(TILT), Math.cos(TILT)], FWD = [0, Math.cos(TILT), -Math.sin(TILT)];
const CROP = [673, 860, 927, 1139];                                              // where the plunger's picture sits, in pixels of the 1600 frame, from its lower left
function project(p) { const d = p.map((v, i) => v - EYE[i]), z = d[1] * FWD[1] + d[2] * FWD[2]; return [d[0] / z / T * .5 + .5, (d[1] * UP[1] + d[2] * UP[2]) / z / T * .5 + .5]; }

const TRAVEL = .40, COLLAR = project([0, -.44, 4.87]), RX = (project([.44, 0, 4.87])[0] - .5);
const DOME_TOP = project([0, 0, 4.66])[1], DOME_LIP = project([0, -4.1, 1.03])[1], DOME_HALF = project([4.1, 0, 1.2])[0] - .5;

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tPlate,tPlunger; uniform float uDown,uRing,uPhase,uTime,uFocus,uPx;
const vec4 CROP=vec4(CROPV); const vec3 EYE=vec3(${EYE.map(x => x.toFixed(5))}), UP=vec3(${UP.map(x => x.toFixed(5))}), FWD=vec3(${FWD.map(x => x.toFixed(5))});
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  // ---- where on the dome: 0 at the lip, 1 at the crown ----
  vec2 q=vec2((vUv.x-.5)/${DOME_HALF.toFixed(5)},(vUv.y-${DOME_LIP.toFixed(5)})/${(DOME_TOP - DOME_LIP).toFixed(5)});
  float w=smoothstep(1.10,.86,length(vec2(q.x,max(q.y,0.))))*smoothstep(-.10,.10,q.y)*uRing;
  float low=1.-clamp(q.y,0.,1.);
  vec2 off=vec2(q.x*cos(uPhase*21.)*.0075*(.35+.65*low), sin(uPhase*21.)*.0022*(q.x*q.x*2.-1.));                 // the oval
  off+=vec2(sin(q.y*19.+q.x*7.-uPhase*33.)*.0030, sin(q.y*31.-uPhase*44.+q.x*q.x*9.)*.0028);                    // waves running down
  // on a tall stage the picture runs out: below, only the bare stone in front of the bell is folded back and forth
  vec2 m=vUv+off*w; if(m.y<.135) m.y=.135-abs(mod(.135-m.y+.135,.27)-.135);
  vec3 col=textureGrad(tPlate,m,dFdx(vUv),dFdy(vUv)).rgb;
  col*=1.+w*.16*sin(q.y*31.-uPhase*44.+q.x*q.x*9.);
  // ---- the plunger, moved, and swallowed by its collar ----
  float fall=uDown*${(TRAVEL / 14 * Math.cos(TILT)).toFixed(6)};
  vec2 v=vUv+vec2(cos(uPhase*47.)*.0012*uRing,fall); vec2 k=(v-CROP.xy)/(CROP.zw-CROP.xy);
  if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ vec4 s=texture(tPlunger,k); float dx=clamp((vUv.x-.5)/${RX.toFixed(5)},-1.,1.);
    float rim=${(COLLAR[1] + RX * Math.sin(TILT)).toFixed(6)}-sqrt(1.-dx*dx)*${(RX * Math.sin(TILT)).toFixed(6)};
    col=mix(col,s.rgb,s.a*smoothstep(rim-uPx*.6,rim+uPx*.6,vUv.y)); }
  // ---- focus: a blue line on the counter round the base ----
  if(uFocus>.001){ vec2 s=(vUv*2.-1.)*${T.toFixed(5)}; vec3 d=vec3(s.x,0.,0.)+FWD+UP*s.y; vec3 p=EYE+d*((.02-EYE.z)/d.z); float r=length(p.xy)-4.98; if(d.z<0.){
    float aa=fwidth(r); float hid=step(0.,p.y)*smoothstep(1.02,.98,length(vec2(p.x/4.64,(p.y*.292-.8)/1.35)));      // the bell stands in front of the far side
    float a=uFocus*(1.-hid); col=mix(col,vec3(.97,.95,.90),a*smoothstep(.17+aa,.17,abs(r))*.85); col=mix(col,vec3(.04,.17,.34),a*smoothstep(.08+aa,.08,abs(r))); } }
  // ---- the daylight breathes ----
  vec2 g=vUv*vec2(5.,4.); float leaf=n2(g+vec2(uTime*.12,uTime*.05))*.65+n2(g*2.2-vec2(uTime*.08,0.))*.35; col*=.955+.09*smoothstep(.25,.8,leaf);
  col+=(h2(gl_FragCoord.xy)-.5)*.014; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Brass Bell";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:swap}
.bb{position:relative;overflow:hidden;background:#8d8578;-webkit-user-select:none;user-select:none}
.bb canvas,.bb>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.bb-hit{position:absolute;margin:0;padding:0;border:0;background:none;outline:0;cursor:pointer;touch-action:manipulation;border-radius:45% 45% 20% 20%;-webkit-tap-highlight-color:transparent}
.bb-note{position:absolute;left:50%;bottom:5%;transform:translateX(-50%);max-width:86%;box-sizing:border-box;padding:.55em 1.15em;border-radius:3px;background:#f7f1e6;color:#2a1d10;font:500 16px/1.4 "Brass Bell",Georgia,serif;text-align:center;white-space:nowrap;box-shadow:0 1px 0 #fffc inset,0 2px 3px #3a281955,0 10px 24px #3a281940;pointer-events:none}
.bb.flat .bb-hit{inset:0;width:100%;height:100%;border-radius:0}.bb.flat .bb-hit:focus-visible{outline:4px solid #0a2b57;outline-offset:-10px}`;

/** Sharp at rest. A ring is over in a second or two, so only a machine that stays slow longer than that gets fewer pixels. */
function pacer(fps = 30) {
  let age = 0, still = 0, low = 1, n = 0, sum = 0, shown = 0;
  const P = {
    scale: 1,
    ratio(w, h) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    due(now) { if (now - shown < 1000 / fps - 4) return false; shown = now; return true; },
    tick(raw, moving) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw;
      if (moving && age > 1) { n++; sum += raw; if (n === 90 || sum > 2.4) { const m = sum / n; if (m > 1 / 42 && low > .55) low = Math.max(.55, low * Math.max(.6, Math.sqrt(1 / 55 / m))); n = sum = 0; } } else n = sum = 0;
      const want = moving ? low : still > .14 ? 1 : P.scale; if (want === P.scale) return false; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { label='Ring for service', sent='Request sent', hold=4000 (ms before the note goes back), sound=false }
 * events:  brass-bell:ring {count} each time the bell is struck
 */
export function mount(element, options = {}) {
  const o = { label: 'Ring for service', sent: 'Request sent', hold: 4000, sound: false, ...options };
  let dead = false, stage = null, count = 0, back = 0, struck = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('bb');
  const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'bb-hit'); btn.type = 'button'; btn.setAttribute('aria-label', o.label);
  const note = make('div', 'bb-note'); note.setAttribute('role', 'status'); note.textContent = o.label; element.append(css, btn, note);

  let audio = null;
  function chime() {
    if (!o.sound) return;
    try {
      audio ??= new AudioContext(); audio.resume(); const t = audio.currentTime;
      // a small bell: partials that do not fit a harmonic series, the higher ones dying first
      for (const [f, a, d] of [[2093, .22, 2.4], [2101, .10, 2.0], [5776, .09, 1.0], [11300, .03, .4]]) {
        const osc = audio.createOscillator(), g = audio.createGain(); osc.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); osc.connect(g).connect(audio.destination); osc.start(t); osc.stop(t + d);
      }
    } catch { /* no sound is fine */ }
  }
  function ring() {
    if (dead) return; count++; chime(); struck();
    note.textContent = count > 1 ? `${o.sent} (${count} rings)` : o.sent; clearTimeout(back); if (o.hold) back = setTimeout(reset, o.hold);
    element.dispatchEvent(new CustomEvent('brass-bell:ring', { detail: { count }, bubbles: true }));
  }
  function reset() { clearTimeout(back); count = 0; note.textContent = o.label; }
  const api = {
    ring, reset, reply(text) { if (dead) return; clearTimeout(back); note.textContent = String(text); if (o.hold) back = setTimeout(reset, o.hold); }, get count() { return count; },
    destroy() { if (dead) return; dead = true; clearTimeout(back); ac.abort(); stage?.destroy(); audio?.close().catch(() => {}); [css, btn, note].forEach(n => n.remove()); element.classList.remove('bb', 'flat'); delete element.dataset.ready; },
  };
  on(btn, 'click', () => ring());

  function flat() { element.classList.add('flat'); const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, btn); struck = () => {}; return { destroy() { img.remove(); } }; }
  try { stage = build(); } catch (e) { console.warn('brass-bell: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, btn);
    let prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false;
    const imgs = [], at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };
    const tex = (i, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); };     // a tall stage runs past the picture: wall and stone mirror well
    let loaded = 0;
    function setup() {
      prog = gl.createProgram(); loc = {};
      const frag = FRAG.replace('CROPV', CROP.map(x => (x / N).toFixed(6)).join(','));
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); gl.uniform1i(at('tPlate'), 0); gl.uniform1i(at('tPlunger'), 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (loaded === 2) imgs.forEach((m, i) => tex(i, m));
    }
    setup();
    ['plate.webp', 'plunger.webp'].forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; if (++loaded < 2 || dead) return; imgs.forEach((x, k) => tex(k, x)); up = true; resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });

    const pace = pacer(); let view = [0, 0, 1, 1];
    function resize() {
      const vw = Math.max(1, element.clientWidth), vh = Math.max(1, element.clientHeight), k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh; let h = Math.max(10.4, 10.7 / a), w = h * a; const fit = Math.min(1, 14 / w); w *= fit / 14; h *= fit / 14; const cy = .425; view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2];
      U('uPx', h / canvas.height);
      const X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh, l = project([-4.6, 0, .4])[0], r = project([4.6, 0, .4])[0], t = project([0, 0, 6.25])[1], b = project([0, -4.6, .1])[1];
      Object.assign(btn.style, { left: `${X(l)}px`, top: `${Y(t)}px`, width: `${X(r) - X(l)}px`, height: `${Y(b) - Y(t)}px` });
    }

    /* ---- movement: the plunger on its spring, and the note dying away ---- */
    let y = 0, v = 0, held = false, dip = 0, ringing = 0, phase = 0, time = 0, focus = 0;
    struck = () => { dip = .09; ringing = calm.matches ? 0 : Math.min(1.25, ringing * .5 + 1); phase = 0; wake(); };
    const down = () => held || dip > 0;
    function step(dt) {
      if (!calm.matches) time += dt; dip = Math.max(0, dip - dt);
      const goal = down() ? 1 : 0;
      for (let i = 0, d = dt / 6; i < 6; i++) { v += (1400 * (goal - y) - (calm.matches ? 75 : 34) * v) * d; y += v * d; if (y > 1.02) { y = 1.02; v *= -.3; } }     // it stops hard at the bottom
      if (!down() && Math.abs(y) < .006 && Math.abs(v) < .12) y = v = 0;
      if (down() && Math.abs(y - 1) < .006 && Math.abs(v) < .12) { y = 1; v = 0; }
      phase += dt; ringing *= Math.exp(-dt * 2.1); if (ringing < .05 || calm.matches) ringing = 0;
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 14); if (Math.abs(f - focus) < .01) focus = f;
    }
    function draw() { U('uView', ...view); U('uDown', y); U('uRing', ringing); U('uPhase', phase); U('uTime', time); U('uFocus', focus); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const moving = () => dip > 0 || v !== 0 || y !== (held ? 1 : 0) || ringing > 0 || focus !== (btn.matches(':focus-visible') ? 1 : 0);

    on(btn, 'pointerdown', e => { if (e.button) return; held = true; wake(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) on(btn, n, () => { held = false; wake(); });
    on(btn, 'keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.repeat) e.preventDefault(); });             // one press, one ring
    on(btn, 'focus', () => wake()); on(btn, 'blur', () => { held = false; wake(); });

    function frame(now) {
      raf = 0; const busy = moving();
      if (busy || (!calm.matches && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); draw(); }
      if (!raf && (moving() || !calm.matches || pace.scale < 1)) wake();
    }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) raf = requestAnimationFrame(frame); else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); draw(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element);
    on(document, 'visibilitychange', () => { lastT = 0; wake(); }); on(calm, 'change', () => wake());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); });
    on(canvas, 'webglcontextrestored', () => { setup(); up = true; element.style.background = ''; resize(); draw(); canvas.style.opacity = 1; wake(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); draw(); }; api.resume = () => { manual = false; lastT = 0; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); btn.removeAttribute('style'); } };
  }
}

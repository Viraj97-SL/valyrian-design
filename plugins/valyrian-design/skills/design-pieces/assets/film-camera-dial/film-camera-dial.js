/**
 * Film camera dial: the top plate of an invented camera, whose click-stopped dial chooses one of eight options.
 *
 *   const cam = mount(element, { label: 'Shutter speed', options: ['B','30','60','125','250','500','1000','A'], value: '125' });
 *   element.addEventListener('film-camera-dial:change', e => e.detail.value);   // { value, index }
 *   cam.set('500'); cam.value; cam.destroy();
 *
 * How it works, the parts that matter:
 *  1. The camera is a path-traced photograph. The dial is a body of revolution, so as it turns its shape, its
 *     shadow and the streaks in its spun face do not move. Only three things do: the knurling (four pictures
 *     of one tooth pitch, crossed over), the engraving (drawn from your options, laid on the face with a ray
 *     and turned there) and a few fine marks in the metal.
 *  2. The engraving is a cut, not a print: the wall that faces the lamp is in shade and the far one catches it.
 *  3. The click stops are a real force. The finger pulls through a spring, the notch holds the dial back, then
 *     lets it drop into the next one.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
/* Shared with the bake, in centimetres. z points up out of the top plate. */
const DIST = 40, T = 5 / DIST, TILT = 24 * Math.PI / 180, AIM = [0, 0, .6], R = 1.62, FACE = .8, STEP = TAU / 8, PITCH = TAU / 96, LAMP = [-.8, .6];
const EYE = [0, -Math.sin(TILT) * DIST, AIM[2] + Math.cos(TILT) * DIST], UP = [0, Math.cos(TILT), Math.sin(TILT)], FWD = [0, Math.sin(TILT), -Math.cos(TILT)];
const CROP = [531, 524, 1069, 1053];                        // where the knurling pictures sit, in pixels of the 1600 frame, from its lower left

/** A point of the world as it lands on the picture, 0..1 with y up. */
function project(p) { const d = p.map((v, i) => v - EYE[i]), z = d[1] * FWD[1] + d[2] * FWD[2]; return [d[0] / z / T * .5 + .5, (d[1] * UP[1] + d[2] * UP[2]) / z / T * .5 + .5]; }
/** And back: where the ray through a point of the picture meets the flat plane at height h. */
function unproject(u, v, h) { const a = (u * 2 - 1) * T, b = (v * 2 - 1) * T, d = [a, FWD[1] + UP[1] * b, FWD[2] + UP[2] * b], s = (h - EYE[2]) / d[2]; return [EYE[0] + d[0] * s, EYE[1] + d[1] * s]; }

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tPlate,tKnurl,tFace,tDeck; uniform float uAngle,uTime,uFocus,uPx;
const vec3 EYE=vec3(${EYE.map(x => x.toFixed(5))}), UP=vec3(${UP.map(x => x.toFixed(5))}), FWD=vec3(${FWD.map(x => x.toFixed(5))});
const vec4 CROP=vec4(${CROP.map(x => (x / 1600).toFixed(6))});
vec3 plane(float h){ vec2 s=(vUv*2.-1.)*${T.toFixed(5)}; vec3 d=vec3(s.x,0.,0.)+FWD+UP*s.y; return EYE+d*((h-EYE.z)/d.z); }
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec4 face(vec2 p){ float c=cos(uAngle),s=sin(uAngle); vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y); return texture(tFace,q/${(R * 2).toFixed(3)}+.5); }
vec3 cut(vec3 col,vec4 m,vec4 a,vec4 b){ float lum=dot(col,vec3(.3,.6,.1)); float ink=m.r, red=m.g, both=max(ink,red);
  vec3 paint=mix(vec3(.030,.027,.025),vec3(.56,.050,.022),red/max(both,.001))*(.45+1.15*lum);
  col=mix(col,paint+pow(lum,4.)*.10,both); float wall=(max(a.r,a.g)-max(b.r,b.g));   // toward the lamp minus away from it
  return col*(1.-.45*max(-wall,0.))+vec3(.95,.91,.84)*max(wall,0.)*(.25+.55*lum); }
void main(){
  vec3 col=texture(tPlate,vUv).rgb;
  vec3 top=plane(${FACE.toFixed(3)}), low=plane(.2); float rt=length(top.xy), rl=length(low.xy);
  // ---- the knurling: only between the edge of the face and the collar ----
  float ring=smoothstep(${(R - .065).toFixed(3)},${(R - .03).toFixed(3)},rt)*smoothstep(${(R + .035).toFixed(3)},${(R + .0).toFixed(3)},rl);
  if(ring>0.){ vec2 k=(vUv-CROP.xy)/(CROP.zw-CROP.xy); if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ float ph=fract(uAngle/${PITCH.toFixed(7)})*4., i=floor(ph); vec3 f[4]; f[0]=col; for(int j=1;j<4;j++) f[j]=texture(tKnurl,vec2(k.x,(k.y+float(3-j))/3.)).rgb;
      int n=int(i)%4; col=mix(col,mix(f[n],f[(n+1)%4],smoothstep(.15,.85,ph-i)),ring); } }
  // ---- the engraved face ----
  if(rt<1.46){ vec2 l=vec2(${LAMP.join(',')})*.011; vec4 m=face(top.xy); col=cut(col,m,face(top.xy+l),face(top.xy-l)); col*=1.+(m.b-.5)*.16*smoothstep(.66,.72,rt); }
  // ---- what is engraved on the plate itself ----
  vec3 base=plane(0.); if(abs(base.y)<2.&&abs(base.x)<5.&&rl>${(R + .2).toFixed(3)}){ vec2 u=base.xy/vec2(10.,4.4)+.5, l=vec2(${LAMP.join(',')})*.011/vec2(10.,4.4); col=cut(col,texture(tDeck,u),texture(tDeck,u+l),texture(tDeck,u-l)); }
  // ---- focus: a warm line of light around the collar ----
  if(uFocus>.001){ float r=length(plane(.06).xy), d=abs(r-${(R + .235).toFixed(3)}); float w=max(.022,uPx*1.3); col=mix(col,vec3(.05,.02,.01),uFocus*smoothstep(w*2.4,w*1.4,d)*.55); col=mix(col,vec3(1.,.72,.30),uFocus*smoothstep(w,w*.45,d)); }
  // ---- the window light moves a little: leaves outside ----
  vec2 g=base.xy*.55+vec2(base.z); float leaf=n2(g+vec2(uTime*.11,uTime*.04))*.65+n2(g*2.3-vec2(uTime*.07,0.))*.35; col*=.93+.13*smoothstep(.25,.8,leaf+(.5-vUv.x)*.25);
  vec2 q=vUv-vec2(.47,.54); col*=1.-.42*smoothstep(.20,.62,length(q*vec2(1.,1.15)));
  col+=(h2(gl_FragCoord.xy)-.5)*.014; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Camera Dial";src:url("${url('archivo.woff2')}") format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:block}
.fcd{position:relative;overflow:hidden;background:#7c532d;-webkit-user-select:none;user-select:none}
.fcd canvas,.fcd>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.fcd-dial{position:absolute;border-radius:50%;outline:0;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent}.fcd-dial:active{cursor:grabbing}
.fcd.flat .fcd-dial{left:50%;bottom:8%;transform:translateX(-50%);border-radius:10px;padding:14px 26px;min-width:11em;text-align:center;background:#f3eee4;color:#1d1a17;font:600 22px/1.4 "Camera Dial",system-ui,sans-serif;box-shadow:0 12px 30px #0007;cursor:pointer}.fcd.flat .fcd-dial:focus-visible{outline:3px solid #ffd58a;outline-offset:3px}
.fcd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

/** Smooth in motion, sharp at rest: fewer pixels only while something moves and frames run slow. */
function pacer(fps = 30) {
  let age = 0, still = 0, low = 1, n = 0, sum = 0, shown = 0;
  const P = {
    scale: 1,
    ratio(w, h) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    due(now) { if (now - shown < 1000 / fps - 4) return false; shown = now; return true; },
    tick(raw, moving) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw;
      if (moving && age > 1) { n++; sum += raw; if (n === 16 || sum > .6) { const m = sum / n; if (m > 1 / 42 && low > .55) low = Math.max(.55, low * Math.max(.6, Math.sqrt(1 / 55 / m))); n = sum = 0; } } else n = sum = 0;
      const want = moving ? low : still > .28 ? 1 : P.scale; if (want === P.scale) return false; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { label='Shutter speed', options=[8 strings], value=options[3], accent=['A'], sound=false }
 * events:  film-camera-dial:input {value,index} at each click stop passed, film-camera-dial:change {value,index} once it is let go on a new one
 */
export function mount(element, options = {}) {
  const o = { label: 'Shutter speed', options: ['B', '30', '60', '125', '250', '500', '1000', 'A'], accent: ['A'], sound: false, ...options };
  const list = o.options.slice(0, 8).map(String), last = list.length - 1;
  const indexOf = v => { const i = typeof v === 'number' ? v : list.indexOf(String(v)); return i >= 0 && i <= last ? Math.round(i) : -1; };
  let index = indexOf(o.value === undefined ? Math.min(3, last) : String(o.value)); if (index < 0) index = 0;
  let committed = index, dead = false, stage = null, go = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('fcd');
  const css = make('style', ''); css.textContent = CSS; const dial = make('div', 'fcd-dial'), live = make('div', 'fcd-sr'); live.setAttribute('role', 'status');
  Object.entries({ role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': '0', 'aria-valuemax': String(last) }).forEach(a => dial.setAttribute(...a));
  element.append(css, dial, live);
  const words = () => { dial.setAttribute('aria-valuenow', index); dial.setAttribute('aria-valuetext', list[index]); };
  const emit = name => element.dispatchEvent(new CustomEvent(`film-camera-dial:${name}`, { detail: { value: list[index], index }, bubbles: true }));
  let audio = null;
  function click() { if (!o.sound) return; try { audio ??= new AudioContext(); const n = audio.createBuffer(1, 700, audio.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 60); const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = n; f.type = 'bandpass'; f.frequency.value = 3200; g.gain.value = .25; s.connect(f).connect(g).connect(audio.destination); s.start(); } catch { /* no sound is fine */ } }
  function passed(i) { if (i === index || dead) return; index = i; words(); click(); emit('input'); }
  function commit() { if (index === committed || dead) return; committed = index; live.textContent = `${o.label} ${list[index]}`; emit('change'); }
  words();
  const api = {
    set(v) { const i = indexOf(v); if (i >= 0) go(i); }, get value() { return list[index]; }, get index() { return index; },
    destroy() { if (dead) return; dead = true; ac.abort(); stage?.destroy(); audio?.close().catch(() => {}); [css, dial, live].forEach(n => n.remove()); element.classList.remove('fcd', 'flat'); delete element.dataset.ready; },
  };
  on(dial, 'keydown', e => {
    const k = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, PageUp: index + 2, PageDown: index - 2, Home: 0, End: last }[e.key];
    if (k === undefined) return; e.preventDefault(); go(clamp(k, 0, last), e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 1);
  });

  /** No WebGL: the photograph, and a plain button-like slider over it. */
  function flat() {
    element.classList.add('flat'); const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, dial);
    const show = () => { dial.textContent = `${o.label}: ${list[index]}`; };
    go = i => { passed(i); commit(); show(); }; show(); on(dial, 'click', () => go((index + 1) % list.length));
    return { destroy() { img.remove(); dial.textContent = ''; } };
  }

  try { stage = build(); } catch (e) { console.warn('film-camera-dial: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, dial);
    let prog, loc = {}, up = false, sheets = null, raf = 0, lastT = 0, seen = true, manual = false;
    const imgs = [], at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- the engraving: red = black paint, green = red paint, blue = fine marks in the metal ---- */
    function engrave() {
      const font = (px, w = 750) => `${w} semi-condensed ${px}px "Camera Dial",system-ui,sans-serif`;
      const sheet = document.createElement('canvas'); sheet.width = sheet.height = 1024; const g = sheet.getContext('2d'), S = 1024 / (R * 2);
      g.fillStyle = '#000080'; g.fillRect(0, 0, 1024, 1024);
      let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      g.lineCap = 'round';
      for (let i = 0; i < 260; i++) { const a = rnd() * TAU, r = (.68 + rnd() * .72) * S, l = .02 + rnd() * .12; g.strokeStyle = rnd() < .5 ? '#0000a8' : '#000055'; g.lineWidth = .6 + rnd(); g.beginPath(); g.arc(512, 512, r, a, a + l); g.stroke(); }
      g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle';
      list.forEach((t, i) => {
        const red = o.accent.includes(t), ink = red ? '#00ff00' : '#ff0000';
        g.save(); g.translate(512, 512); g.rotate(-i * STEP);   // option i sits i eighths anticlockwise from the foot of the face
        g.fillStyle = ink; let px = .30 * S; g.font = font(px); const w = g.measureText(t).width, max = .60 * S; if (w > max) g.font = font(px * max / w);
        g.fillText(t, 0, 1.06 * S); g.fillRect(-.016 * S, 1.30 * S, .032 * S, .11 * S);
        g.rotate(STEP / 2); g.beginPath(); g.arc(0, 1.355 * S, .020 * S, 0, TAU); g.fill(); g.restore();
      });
      g.strokeStyle = '#ff0000'; g.lineWidth = .012 * S; g.beginPath(); g.arc(512, 512, .76 * S, 0, TAU); g.stroke();
      // the plate: an index line in front of the dial, and the name of what it sets
      const deck = document.createElement('canvas'); deck.width = 2000; deck.height = 880; const d = deck.getContext('2d'), P = 200, X = x => (x + 5) * P, Y = y => (2.2 - y) * P;
      d.fillStyle = '#000'; d.fillRect(0, 0, 2000, 880); d.fillStyle = '#0f0'; d.beginPath(); d.moveTo(X(0), Y(-1.815)); d.lineTo(X(.085), Y(-2.00)); d.lineTo(X(-.085), Y(-2.00)); d.closePath(); d.fill();
      d.fillStyle = '#f00'; d.textAlign = 'center'; d.textBaseline = 'middle'; if ('letterSpacing' in d) d.letterSpacing = `${.028 * P}px`;
      // the name in one or two short lines, small enough to stay between the edge of a narrow stage and the screw
      const words = o.label.toUpperCase().split(/\s+/), mid = Math.ceil(words.length / 2), lines = words.length > 1 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : words;
      lines.forEach((t, i) => { d.font = font(.20 * P, 700); const w = d.measureText(t).width; if (w > 1.2 * P) d.font = font(.20 * P * 1.2 * P / w, 700); d.fillText(t, X(-2.95), Y(-1.55 + (lines.length - 1) * .13 - i * .26)); });
      d.font = font(.19 * P, 650); d.fillText('No 0418', X(2.95), Y(-1.55));
      return [sheet, deck];
    }
    const tex = (i, src, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (mip && an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    function setup() {
      prog = gl.createProgram(); loc = {};
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); ['tPlate', 'tKnurl', 'tFace', 'tDeck'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (sheets) { tex(0, imgs[0], true); tex(1, imgs[1], false); tex(2, sheets[0], true); tex(3, sheets[1], true); }
    }
    setup();
    let waiting = 3; const done = () => { if (--waiting || dead) return; sheets = engrave(); tex(0, imgs[0], true); tex(1, imgs[1], false); tex(2, sheets[0], true); tex(3, sheets[1], true); up = true; resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); };
    ['plate.webp', 'knurl.webp'].forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });
    Promise.all(['650', '750'].map(w => document.fonts.load(`${w} 40px "Camera Dial"`))).then(done, done);

    /* ---- the picture's frame on the element ---- */
    const pace = pacer(); let vw = 1, vh = 1, view = [0, 0, 1, 1];
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh; let h = Math.max(6.2, 4.3 / a), w = h * a; const fit = Math.min(1, 10 / w, 10 / h); w *= fit / 10; h *= fit / 10; const cy = clamp(.488, h / 2, 1 - h / 2); view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2];
      U('uPx', h * 10 / canvas.height);
      // the slider lies over the dial
      const X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh, l = project([-R - .2, 0, FACE])[0], r = project([R + .2, 0, FACE])[0], t = project([0, R + .1, FACE])[1], b = project([0, -R - .15, .2])[1];
      Object.assign(dial.style, { left: `${X(l)}px`, top: `${Y(t)}px`, width: `${X(r) - X(l)}px`, height: `${Y(b) - Y(t)}px` });
    }

    /* ---- the movement. pos is in click stops; the face turns by -pos eighths ---- */
    let pos = index, vel = 0, goal = index, hold = null, time = 0, focus = 0;
    go = (i, dir) => { goal = i; if (calm.matches) { pos = i; vel = 0; passed(i); commit(); } else if (i === index && dir) vel += dir * 2.2; wake(); };     // at an end stop it knocks and stays
    function step(dt) {
      const n = 8, d = dt / n; if (!calm.matches) time += dt;
      for (let s = 0; s < n; s++) {
        let f;
        if (hold?.moved) { const near = clamp(Math.round(pos), 0, last); f = 520 * (hold.want - pos) - 34 * vel - 130 * Math.sin((pos - near) * TAU) / TAU * 6.0; }   // the finger, and the notch holding back
        else f = 430 * (goal - pos) - (calm.matches ? 60 : 23) * vel;
        if (pos < -.0 && goal === 0) f += 700 * -pos; if (pos > last && goal === last) f += 700 * (last - pos);
        vel += f * d; vel = clamp(vel, -60, 60); pos += vel * d;
      }
      passed(clamp(Math.round(pos), 0, last));
      if (!hold && Math.abs(pos - goal) < .002 && Math.abs(vel) < .03) { pos = goal; vel = 0; commit(); }
      const f = dial.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 14); if (Math.abs(f - focus) < .01) focus = f;
    }
    function draw() { U('uView', ...view); U('uAngle', -pos * STEP); U('uTime', time); U('uFocus', focus); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const moving = () => !!hold || vel !== 0 || pos !== goal || focus !== (dial.matches(':focus-visible') ? 1 : 0);

    /* ---- hands ---- */
    const point = (e, h = FACE) => { const r = element.getBoundingClientRect(); return unproject(view[0] + (e.clientX - r.left) / r.width * (view[2] - view[0]), view[3] - (e.clientY - r.top) / r.height * (view[3] - view[1]), h); };
    on(dial, 'pointerdown', e => { if (e.button || hold) return; const p = point(e); hold = { id: e.pointerId, a: Math.atan2(p[1], p[0]), want: pos, x: e.clientX, y: e.clientY, moved: false, at: p }; try { dial.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } wake(); });
    on(dial, 'pointermove', e => {
      if (!hold || e.pointerId !== hold.id) return; const p = point(e), a = Math.atan2(p[1], p[0]); let da = a - hold.a; da -= TAU * Math.round(da / TAU); hold.a = a;
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 5) hold.moved = true;
      if (Math.hypot(...p) > .3) hold.want = clamp(hold.want - da / STEP, -.3, last + .3);      // near the very middle the angle means nothing
    });
    const drop = e => {
      if (!hold || e.pointerId !== hold.id) return; const h = hold; hold = null;
      if (h.moved) goal = clamp(Math.round(pos + clamp(vel * .09, -1.2, 1.2)), 0, last);
      else if (e.type === 'pointerup' && Math.hypot(...h.at) > .64) {          // a tap on a number brings it to the index
        const a = Math.atan2(h.at[1], h.at[0]); let best = index, err = 9;
        list.forEach((_, i) => { let d = a - (-Math.PI / 2 + (i - pos) * STEP); d = Math.abs(d - TAU * Math.round(d / TAU)); if (d < err) { err = d; best = i; } }); go(best);
      }
      if (calm.matches) { pos = goal; vel = 0; passed(goal); commit(); } wake();
    };
    on(dial, 'pointerup', drop); on(dial, 'pointercancel', drop); on(dial, 'lostpointercapture', drop);
    on(dial, 'focus', () => wake()); on(dial, 'blur', () => wake());

    /* ---- one clock: only while seen, half rate at rest ---- */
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
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); dial.removeAttribute('style'); } };
  }
}

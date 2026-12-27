/**
 * Matchbox toggle: a drawer matchbox as a show and hide button. Press it, or draw the tray out with a finger,
 * and a card inside carries a short message or an offer.
 *
 *   const box = mount(element, { title: 'Supper club', message: 'Your table is held until eight.' });
 *   element.addEventListener('matchbox-toggle:change', e => e.detail.open);
 *   box.open(); box.close(); box.toggle(); box.isOpen; box.destroy();
 *
 * How it works, the parts that matter:
 *  1. The table, the sleeve and the tray are three path-traced photographs from one camera. The tray slides level
 *     with the picture, so moving its photograph sideways is true, shadow and all.
 *  2. Your words are printed live: cream ink on the sleeve's label and dark ink on the card in the tray.
 *  3. The drawer has weight and friction: it sticks a little, gives, and knocks softly at the end of its run.
 *  4. On a narrow screen the whole table is turned, and the drawer slides down.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/* Centimetres on the picture plane, from the middle of the 22 by 16 frame. */
const RUN = 4.9, LABEL = [-6, -1.65, 2, 2.66], CARD = [-2.15, -1.68, 1.65, 1.93], PX = 130;

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tTable,tTray,tSleeve,tLabel,tCard;
uniform vec4 uView; uniform float uSlide,uTurn,uFocus,uTime,uPx;
const vec4 LABEL=vec4(${LABEL.map(x => x.toFixed(3))}), CARD=vec4(${CARD.map(x => x.toFixed(3))});
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float box(vec2 p,vec2 c,vec2 h,float r){ vec2 q=abs(p-c)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec4 photo(sampler2D t,vec2 s){ vec2 u=s/vec2(22.,16.)+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.); return textureLod(t,u,0.); }
void main(){
  vec2 p=mix(uView.xy,uView.zw,vUv); vec2 s=uTurn>.5?vec2(-p.y,p.x):p;
  vec3 col=texture(tTable,s/vec2(22.,16.)+.5).rgb;
  // ---- the tray, with the card's words on it ----
  vec4 t=photo(tTray,s-vec2(uSlide-6.,0.));
  t.a*=t.a>.97?1.:smoothstep(.0,1.4,uSlide);                                   // its own shadow comes out with it
  vec2 c=(s-vec2(uSlide,0.)-CARD.xy)/(CARD.zw-CARD.xy);
  if(t.a>.97&&c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.){ vec4 k=texture(tCard,c); float lum=dot(t.rgb,vec3(.3,.6,.1));
    t.rgb=mix(t.rgb,vec3(.075,.060,.085)*(.4+lum),k.r); t.rgb=mix(t.rgb,vec3(.60,.10,.05)*(.35+lum),k.g); }
  col=mix(col,t.rgb,t.a);
  // ---- the sleeve over it, with its label ----
  vec4 v=photo(tSleeve,s);
  vec2 l=(s-LABEL.xy)/(LABEL.zw-LABEL.xy);
  if(v.a>.97&&l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.){ vec4 k=texture(tLabel,l); float lum=dot(v.rgb,vec3(.3,.6,.1))/.33; float wear=.80+.35*n2(s*17.)*n2(s*5.3+2.)+.10*n2(s*61.);
    v.rgb=mix(v.rgb,vec3(.90,.83,.64)*clamp(lum,.35,1.1),clamp(k.r*wear,0.,1.)); v.rgb=mix(v.rgb,vec3(.76,.16,.07)*clamp(lum,.35,1.1),clamp(k.g*wear,0.,1.));
    float gold=clamp(k.b*wear,0.,1.); v.rgb=mix(v.rgb,vec3(.78,.56,.20)*(.55+.9*exp(-pow((s.x+s.y*1.6-1.5+sin(uTime*.4)*1.2)/2.2,2.))),gold); }
  if(v.a<.97&&t.a>.97) v.a*=.55;                             // the tray stands above the table, so less of the sleeve's shadow reaches it
  col=mix(col,v.rgb,v.a);
  // ---- focus: a line round the box, and round the drawer when it is out ----
  if(uFocus>.001){ float d=box(s,vec2(-2.+uSlide*.5,0.),vec2(4.+uSlide*.5,2.95),.3)-.38; col=mix(col,vec3(.97,.95,.90),uFocus*smoothstep(.12+uPx,.12,abs(d))); col=mix(col,vec3(.05,.10,.30),uFocus*smoothstep(.06+uPx,.06,abs(d))); }
  vec2 g=p*.3; float leaf=n2(g+vec2(uTime*.10,uTime*.05))*.65+n2(g*2.3-vec2(uTime*.07,0.))*.35; col*=.955+.09*smoothstep(.25,.8,leaf);
  vec2 q=vUv-vec2(.45,.57); col*=1.-.26*smoothstep(.24,.75,length(q));
  col+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Matchbox";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:block}
.mb{position:relative;overflow:hidden;background:#948a7b;-webkit-user-select:none;user-select:none}
.mb canvas,.mb>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.mb-hit{position:absolute;margin:0;padding:0;border:0;background:none;outline:0;cursor:pointer;touch-action:pan-y;-webkit-tap-highlight-color:transparent;color:transparent;font-size:0}
.mb.turned .mb-hit{touch-action:pan-x}
.mb.flat .mb-hit{left:50%;bottom:8%;transform:translateX(-50%);padding:.8em 1.4em;border-radius:5px;background:#1c3560;color:#f3e7c6;font:700 17px/1.4 "Matchbox",Georgia,serif;white-space:nowrap}.mb.flat .mb-hit:focus-visible{outline:3px solid #fff;outline-offset:4px}
.mb.flat .mb-note{position:absolute;left:50%;bottom:24%;transform:translateX(-50%);width:max-content;max-width:82%;padding:1em 1.3em;background:#f4ecdd;color:#1b1520;font:500 16px/1.5 "Matchbox",Georgia,serif;border-radius:4px;text-align:center}
.mb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { title='Supper club', subtitle='Safety matches', message='Your table is held until eight.', footer='Show this at the door',
 *            label='the matchbox', open=false }
 * events:  matchbox-toggle:change {open}
 */
export function mount(element, options = {}) {
  const o = { title: 'Supper club', subtitle: 'Safety matches', message: 'Your table is held until eight.', footer: 'Show this at the door', label: 'the matchbox', open: false, ...options };
  let open = !!o.open, dead = false, stage = null, changed = () => {}, rewrite = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('mb');
  const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'mb-hit'), note = make('div', 'mb-sr mb-note'), live = make('div', 'mb-sr');
  btn.type = 'button'; note.id = `mb-${Math.random().toString(36).slice(2, 8)}`; btn.setAttribute('aria-controls', note.id); live.setAttribute('role', 'status'); element.append(css, btn, note, live);
  const inside = () => [o.message, o.footer].filter(Boolean).join('. ').replace(/\.\./g, '.');
  function words() { const t = `${open ? 'Close' : 'Open'} ${o.label}`; btn.textContent = t; btn.setAttribute('aria-label', `${o.title}. ${t}`); btn.setAttribute('aria-expanded', open); note.textContent = inside(); note.hidden = !open; }
  function set(v) { v = !!v; if (dead || v === open) return; open = v; words(); live.textContent = open ? inside() : 'Closed'; changed(); element.dispatchEvent(new CustomEvent('matchbox-toggle:change', { detail: { open }, bubbles: true })); }
  words();
  const api = {
    open: () => set(true), close: () => set(false), toggle: () => set(!open), get isOpen() { return open; },
    update(x) { Object.assign(o, x); words(); rewrite(); },
    destroy() { if (dead) return; dead = true; ac.abort(); stage?.destroy(); [css, btn, note, live].forEach(n => n.remove()); element.classList.remove('mb', 'flat', 'turned'); delete element.dataset.ready; },
  };

  function flat() {
    element.classList.add('flat'); note.classList.remove('mb-sr'); const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, btn); changed = () => {};
    on(btn, 'click', () => set(!open)); return { destroy() { img.remove(); } };
  }
  try { stage = build(); } catch (e) { console.warn('matchbox-toggle: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, btn);
    let span = 16, tall = 12, slide = open ? RUN : 0, prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false, turned = false, waiting = 4;
    const FILES = ['table.webp', 'tray.webp', 'sleeve.webp'], imgs = [], texs = [];
    const at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- the printing. It is drawn as it should read on screen, then laid on the box ---- */
    function print(rect, draw) {
      const w = Math.round((rect[2] - rect[0]) * PX), h = Math.round((rect[3] - rect[1]) * PX), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let W = w, H = h; if (turned) { g.translate(0, h); g.rotate(-Math.PI / 2); W = h; H = w; }
      const type = (t, y, size, wt, ink, max = W - .5 * PX, track = 0) => { if (!t) return; let s = size * PX; do { g.font = `${wt} ${s}px "Matchbox",Georgia,serif`; if ('letterSpacing' in g) g.letterSpacing = `${track * s}px`; s *= .96; } while (g.measureText(t).width > max); g.fillStyle = ink; g.fillText(t, W / 2 + track * s / 2, y); };
      const lines = (t, size, wt, max) => { g.font = `${wt} ${size * PX}px "Matchbox",Georgia,serif`; if ('letterSpacing' in g) g.letterSpacing = '0px'; const out = ['']; for (const word of String(t).split(/\s+/)) { const k = `${out.at(-1)} ${word}`.trim(); if (g.measureText(k).width > max && out.at(-1)) out.push(word); else out[out.length - 1] = k; } return out; };
      draw(g, W, H, type, lines); return c;
    }
    const label = () => print(LABEL, (g, W, H, type, lines) => {
      const m = .22 * PX; g.strokeStyle = '#00f'; g.lineWidth = .075 * PX; g.strokeRect(m, m, W - 2 * m, H - 2 * m); g.lineWidth = .028 * PX; g.strokeRect(m * 1.7, m * 1.7, W - 3.4 * m, H - 3.4 * m);
      // a low sun over the water
      const sun = (cx, cy, r) => { g.fillStyle = '#0f0'; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.fill(); g.strokeStyle = '#00f'; g.lineWidth = .04 * PX; for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2); g.lineTo(cx + Math.cos(a) * r * 1.55, cy + Math.sin(a) * r * 1.55); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(cx - r * (1.6 - i * .35), cy + i * .13 * PX); g.lineTo(cx + r * (1.6 - i * .35), cy + i * .13 * PX); g.stroke(); } };
      if (turned) { sun(W / 2, H * .27, .9 * PX); const t = lines(o.title, .86, 800, W - .9 * PX); t.slice(0, 2).forEach((s, i) => type(s, H * .55 + i * .92 * PX, .86, 800, '#f00')); type(o.subtitle.toUpperCase(), H * .86, .28, 700, '#f00', W - .9 * PX, .16); }
      else { sun(W / 2, H * .36, .62 * PX); type(o.title, H * .70, .92, 800, '#f00', W - 1.1 * PX); type(o.subtitle.toUpperCase(), H * .855, .27, 700, '#f00', W - 1.2 * PX, .2); }
    });
    const cardFace = () => print(CARD, (g, W, H, type, lines) => {
      const size = .40, max = W - .45 * PX, m = lines(o.message, size, 650, max).slice(0, 5), foot = o.footer ? lines(o.footer, .24, 500, max).slice(0, 2) : [], step = size * 1.22 * PX;
      let y = H / 2 - (m.length * step + (foot.length ? .55 * PX + foot.length * .3 * PX : 0)) / 2 + size * PX * .85; m.forEach(t => { type(t, y, size, 650, '#f00', max); y += step; });
      if (foot.length) { g.fillStyle = '#0f0'; g.fillRect(W / 2 - .45 * PX, y - step * .55, .9 * PX, .035 * PX); y += .08 * PX; foot.forEach(t => { type(t, y, .24, 500, '#f00', max); y += .3 * PX; }); }
    });
    const tex = (i, src) => { if (texs[i]) gl.deleteTexture(texs[i]); const t = texs[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); const mip = i !== 1 && i !== 2; if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); const wrap = i === 0 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); };
    const printBoth = () => { tex(3, label()); tex(4, cardFace()); };
    function setup() {
      prog = gl.createProgram(); loc = {}; texs.length = 0;
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); ['tTable', 'tTray', 'tSleeve', 'tLabel', 'tCard'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (!waiting) { imgs.forEach((m, i) => tex(i, m)); printBoth(); }
    }
    setup();
    const done = () => { if (--waiting || dead) return; up = true; resize(); imgs.forEach((m, i) => tex(i, m)); printBoth(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); };
    FILES.forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });
    Promise.all(['500', '650', '800'].map(w => document.fonts.load(`${w} 40px "Matchbox"`))).then(done, done);
    rewrite = () => { if (up) { printBoth(); draw(); } };

    const pace = pacer(); let view = [0, 0, 1, 1], vw = 1, vh = 1;
    /* a place on the box (x along the drawer) to a place on the screen */
    const toScreen = (x, y) => { const [px, py] = turned ? [y, -x] : [x, y]; return [(px - view[0]) / (view[2] - view[0]) * vw, (view[3] - py) / (view[3] - view[1]) * vh]; };
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh, was = turned; turned = a < .8; element.classList.toggle('turned', turned);
      span = turned ? Math.max(8.4, 15.6 * a) : Math.max(15.8, 10.4 * a); tall = span / a; U('uPx', span / canvas.width); frameUp();
      if (was !== turned && up) printBoth();
      place();
    }
    /* the view glides with the drawer, so that the box is in the middle both shut and open */
    function frameUp() { const k = clamp(slide / RUN), cx = turned ? 0 : -1.5 + 1.8 * k, cy = turned ? 1.4 - 1.7 * k : -.15; view = [cx - span / 2, cy - tall / 2, cx + span / 2, cy + tall / 2]; }
    let last = '';
    function place() {
      frameUp();
      const a = toScreen(-6, 2.9), b = toScreen(2 + slide, -2.9), r = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])].map(Math.round);
      if (r.join() !== last) { last = r.join(); Object.assign(btn.style, { left: `${r[0]}px`, top: `${r[1]}px`, width: `${r[2]}px`, height: `${r[3]}px` }); }
    }

    /* ---- the drawer ---- */
    let v = 0, hold = null, time = 0, focus = 0;
    changed = () => { if (calm.matches) { slide = open ? RUN : 0; v = 0; if (up) { place(); draw(); } } else v += open ? 3 : -3; wake(); };
    function step(dt) {
      if (!calm.matches) time += dt;
      const goal = open ? RUN : 0, n = 6, d = dt / n;
      for (let i = 0; i < n; i++) {
        if (hold?.moved) v = (hold.want - slide) * 24;
        else { let f = 70 * (goal - slide) - 12.5 * v; f = clamp(f, -130, 130); v += f * d; }
        slide += v * d;
        if (slide > RUN + .12) { slide = RUN + .12; v *= -.35; } if (slide < 0) { slide = 0; v *= -.3; }     // the soft knock at each end
      }
      if (!hold && Math.abs(slide - goal) < .006 && Math.abs(v) < .08) { slide = goal; v = 0; }
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 14); if (Math.abs(f - focus) < .01) focus = f;
    }
    function draw() { U('uView', ...view); U('uSlide', slide); U('uTurn', turned ? 1 : 0); U('uFocus', focus); U('uTime', calm.matches ? 0 : time); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const moving = () => !!hold || v !== 0 || slide !== (open ? RUN : 0) || focus !== (btn.matches(':focus-visible') ? 1 : 0);

    /* ---- hands ---- */
    const along = e => { const k = span / vw; return (turned ? e.clientY : e.clientX) * k; };
    let ate = false;
    on(btn, 'pointerdown', e => { if (e.button || hold) return; hold = { id: e.pointerId, at: along(e), from: slide, want: slide, moved: false }; try { btn.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } wake(); });
    on(btn, 'pointermove', e => { if (!hold || e.pointerId !== hold.id) return; const d = along(e) - hold.at; if (Math.abs(d) > .2) hold.moved = true; hold.want = clamp(hold.from + d, -.05, RUN + .1); });
    const drop = e => {
      if (!hold || e.pointerId !== hold.id) return; const h = hold; hold = null;
      if (h.moved) { ate = true; setTimeout(() => { ate = false; }, 60); const thrown = slide + v * .12; set(e.type === 'pointerup' ? (h.from < RUN / 2 ? thrown > RUN * .3 : thrown > RUN * .7) : open); if (calm.matches) slide = open ? RUN : 0; }
      wake();
    };
    on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    on(btn, 'click', () => { if (ate) { ate = false; return; } set(!open); });
    on(btn, 'keydown', e => { if (e.key === 'Escape' && open) { e.preventDefault(); set(false); } else if ((e.key === 'Enter' || e.key === ' ') && e.repeat) e.preventDefault(); });
    on(btn, 'focus', () => wake()); on(btn, 'blur', () => wake());

    function frame(now) {
      raf = 0; const busy = moving();
      if (busy || (!calm.matches && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); place(); draw(); }
      if (!raf && (moving() || !calm.matches || pace.scale < 1)) wake();
    }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) raf = requestAnimationFrame(frame); else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); draw(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element);
    on(document, 'visibilitychange', () => { lastT = 0; wake(); }); on(calm, 'change', () => changed());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); });
    on(canvas, 'webglcontextrestored', () => { setup(); up = true; element.style.background = ''; resize(); draw(); canvas.style.opacity = 1; wake(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); place(); draw(); }; api.resume = () => { manual = false; lastT = 0; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); btn.removeAttribute('style'); } };
  }
}

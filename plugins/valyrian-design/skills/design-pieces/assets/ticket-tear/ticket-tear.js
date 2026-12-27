/**
 * Ticket tear: a thick letterpress ticket on textured card. Draw the stub down its perforation and it parts a
 * hole at a time; once it is off, the booking is confirmed and stamped.
 *
 *   const t = mount(element, { title: 'Supper club', date: 'Saturday 14 March', time: '19:30', detail: 'Table for two, garden room', price: '£48' });
 *   element.addEventListener('ticket-tear:confirm', () => book());
 *   t.tear(); t.reset(); t.progress; t.confirmed; t.destroy();
 *
 * How it works, the parts that matter:
 *  1. The card and the cotton stock are height fields, path traced under one low sun.
 *  2. The words are drawn on a hidden page and pressed: ink in one channel, the depth of the dent in another.
 *     The shader compares the dent toward the sun and away from it, so every letter has a lit and a shaded wall.
 *  3. The ticket is flat shapes in centimetres with a height. The stub turns about the tip of the tear and
 *     lifts, its shadow is its own outline thrown along the sun, and the two torn edges are one ragged line
 *     with half a hole every few millimetres.
 *  4. The finger sets how far the tear should be; the paper gives way only hole by hole.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const PITCH = .31, PX = 120;                                               // between holes, in cm; pixels per cm of the printed page
/* a: across the perforation, stub side positive. t: along it, from where the tear starts. */
const WIDE = { mode: 0, w: 14.8, h: 6.4, main: 10.5, stub: 4.3, len: 6.4, tilt: -.035, view: [17.6, 11.4] };
const TALL = { mode: 1, w: 6.8, h: 13.6, main: 9.6, stub: 4.0, len: 6.8, tilt: -.022, view: [7.9, 15.8] };

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag;
uniform sampler2D tCard,tPaper,tPage,tStamp;
uniform vec4 uView,uShape,uFree; uniform float uMode,uTear,uTheta,uLift,uStamp,uFocus,uTime,uPx,uTilt,uDone;
/* uShape: main, stub, len, unused. uFree: how the loose stub has come to rest: along a, along t, turned, how loose. */
const vec3 SUN=normalize(vec3(-.55,.62,.56));
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
/* between the upright ticket (cm from its middle, y up) and the (a,t) of the perforation */
vec2 toAT(vec2 x){ return uMode<.5 ? vec2(x.x-(uShape.x-uShape.y)*.5, uShape.z*.5-x.y) : vec2(-(x.y+(uShape.x-uShape.y)*.5), x.x+uShape.z*.5); }
vec2 toUp(vec2 q){ return uMode<.5 ? vec2(q.x+(uShape.x-uShape.y)*.5, uShape.z*.5-q.y) : vec2(q.y-uShape.z*.5, -q.x-(uShape.x-uShape.y)*.5); }
vec2 size(){ return uMode<.5 ? vec2(uShape.x+uShape.y, uShape.z) : vec2(uShape.z, uShape.x+uShape.y); }
float box(vec2 p,vec2 lo,vec2 hi,float r){ vec2 q=abs(p-(lo+hi)*.5)-(hi-lo)*.5+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float jag(float t){ return (n2(vec2(t*9.,3.))-.5)*.075+(n2(vec2(t*34.,7.))-.5)*.035; }
float hole(vec2 q){ float t=mod(q.y,${PITCH.toFixed(3)})-${(PITCH / 2).toFixed(3)}; return length(vec2(q.x,t))-.072; }
/* signed distances in (a,t): negative inside */
float mainD(vec2 q){ float torn=step(q.y,uTear); float d=box(q,vec2(-uShape.x,0.),vec2(.5,uShape.z),.14); float cut=q.x-jag(q.y)*torn-(1.-torn)*.0; return max(max(d,cut),-hole(q)); }
float stubD(vec2 q){ float torn=max(step(q.y,uTear),uFree.w); float d=box(q,vec2(-.5,0.),vec2(uShape.y,uShape.z),.14); float cut=jag(q.y)*torn-q.x; return max(max(d,cut),-hole(q)); }
/* from a place on the table to the same speck of paper on the moved stub */
vec2 stubHome(vec2 q){
  vec2 c=vec2(uShape.y*.5,uShape.z*.5);
  q=rot(-uFree.z)*(q-c-uFree.xy)+c;
  float T=uTear*(1.-uFree.w)+uShape.z*uFree.w; float th=uTheta*mix(smoothstep(T+1.1,T-.8,q.y),0.,uFree.w);
  vec2 v=q-vec2(0.,T); vec2 s=rot(-th)*v+vec2(0.,T); return s; }
float rise(vec2 s){ float T=uTear; float up=clamp((T-s.y)/uShape.z,0.,1.); return mix(uLift*up*(.35+.65*smoothstep(0.,uShape.y,s.x)), uLift*(.25+.75*smoothstep(0.,uShape.y,s.x))*.6, uFree.w); }
/* what is printed, at a speck of paper: r ink, g red ink, b depth */
vec4 page(vec2 s){ vec2 u=toUp(s)/size()+.5; return texture(tPage,u); }
vec3 paper(vec2 s,vec3 n,float open){
  vec2 u=toUp(s); float grain=texture(tPaper,u*.13+vec2(.31,.57)).r;
  vec4 p=page(s); vec2 l=SUN.xy*.014;
  float wall=page(toAT(toUp(s)+l)).b-page(toAT(toUp(s)-l)).b;       // deeper toward the sun than away: the wall is in shade
  vec3 c=vec3(.955,.915,.832)*(.30+.77*grain);
  c=mix(c,vec3(.028,.055,.135)*(.8+.9*n2(u*31.))+.012,p.r*(.93-.12*smoothstep(.55,.95,n2(u*47.))));
  c=mix(c,vec3(.62,.075,.030)*(.82+.4*n2(u*29.)),p.g*.95);
  float dl=max(dot(n,SUN),0.)/SUN.z;
  c*=(.34+.68*dl)*(1.-.10*p.b); c*=1.-wall*1.15; c+=max(-wall,0.)*.16;
  return c*open; }
void main(){
  vec2 cm=mix(uView.xy,uView.zw,vUv);
  vec3 col=texture(tCard,cm/20.+.5).rgb;
  vec2 up=rot(-uTilt)*cm, q=toAT(up);
  // ---- shadows on the card: the outline, thrown along the sun ----
  vec2 throwBy=rot(-uTilt)*(SUN.xy/SUN.z);
  { float h=.11; float d=mainD(toAT(up+throwBy*h)); float sh=.55*smoothstep(.07,-.07,d); d=mainD(q); sh=max(sh,.30*smoothstep(.28,-.02,d));
    vec2 s0=stubHome(toAT(up)); float z=rise(s0); float soft=.05+z*.28;
    vec2 s1=stubHome(toAT(up+throwBy*(z+.11))); float d2=stubD(s1); sh=max(sh,mix(.55,.40,clamp(z,0.,1.))*smoothstep(soft,-soft,d2)); sh=max(sh,.28*smoothstep(.25+z*.5,-.02,stubD(s0))*(1.-.5*clamp(z,0.,1.)));
    col*=1.-sh*vec3(.72,.78,.80); }
  float aa=uPx*.8;
  // ---- the ticket: an edge for its thickness, then the face ----
  { float e=mainD(toAT(up+vec2(.012,-.040))); float d=mainD(q);
    col=mix(col,vec3(.66,.57,.45),smoothstep(aa,-aa,e));
    if(d<aa){ float rim=smoothstep(-.07,0.,d); vec2 n=vec2(mainD(q+vec2(.01,0.))-d,mainD(q+vec2(0.,.01))-d)/.01; vec2 nu=toUp(q+n*.01)-toUp(q);nu*=100.;
      vec3 c=paper(q,normalize(vec3(nu*rim*rim*.8,1.)),1.);
      if(q.y<uTear){ float f=smoothstep(.06,0.,abs(q.x-jag(q.y))); c=mix(c,vec3(.99,.96,.90)*(.82+.3*n2(q*60.)),f*.7); }
      vec4 st=texture(tStamp,up/size()+.5); float press=uStamp; c=mix(c,c*vec3(.82,.13,.07),st.a*press*(.55+.45*smoothstep(.25,.6,n2(up*13.)*.6+n2(up*41.)*.4)));
      col=mix(col,c,smoothstep(aa,-aa,d)); } }
  // ---- the stub ----
  { vec2 s=stubHome(q); float z=rise(s); vec2 se=stubHome(toAT(up+vec2(.012,-.040))); float e=stubD(se); float d=stubD(s);
    col=mix(col,vec3(.66,.57,.45),smoothstep(aa,-aa,e)*(1.-smoothstep(aa,-aa,mainD(toAT(up+vec2(.012,-.040))))*(1.-step(.001,uTear+uFree.w))));
    if(d<aa){ float rim=smoothstep(-.07,0.,d); vec2 n=vec2(stubD(s+vec2(.01,0.))-d,stubD(s+vec2(0.,.01))-d)/.01; vec2 nu=(toUp(s+n*.01)-toUp(s))*100.;
      vec2 g=vec2(rise(s+vec2(.05,0.))-rise(s-vec2(.05,0.)),rise(s+vec2(0.,.05))-rise(s-vec2(0.,.05)))/.1; vec2 gu=(toUp(s+g*.1)-toUp(s))*10.;
      vec3 c=paper(s,normalize(vec3(nu*rim*rim*.8-gu*1.4,1.)),1.+z*.04);
      if(max(step(s.y,uTear),uFree.w)>0.){ float f=smoothstep(.06,0.,abs(s.x-jag(s.y))); c=mix(c,vec3(.99,.96,.90)*(.82+.3*n2(s*60.)),f*.7); }
      float show=smoothstep(aa,-aa,d); if(uTear<.001&&uFree.w<.001) show=max(show,step(0.,s.x-.0)*step(-aa,-d)); col=mix(col,c,show); }
    // focus: a double line round the stub
    if(uFocus>.001){ float r=abs(box(s,vec2(0.,0.),vec2(uShape.y,uShape.z),.14)-.24); col=mix(col,vec3(1.,.95,.86),uFocus*smoothstep(.085+aa,.085,r)); col=mix(col,vec3(.03,.07,.20),uFocus*smoothstep(.042+aa,.042,r)); } }
  vec2 g=cm*.23; float leaf=n2(g+vec2(uTime*.10,uTime*.05))*.65+n2(g*2.4-vec2(uTime*.07,0.))*.35; col*=.95+.10*smoothstep(.25,.8,leaf);
  vec2 v=vUv-vec2(.44,.58); col*=1.-.30*smoothstep(.28,.78,length(v));
  col+=(h2(gl_FragCoord.xy)-.5)*.016; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Ticket Tear";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:block}
.tt{position:relative;overflow:hidden;background:#a9492a;-webkit-user-select:none;user-select:none}
.tt canvas,.tt>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.tt-hit{position:absolute;margin:0;padding:0;border:0;background:none;outline:0;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent}.tt-hit:active{cursor:grabbing}.tt-hit[aria-disabled=true]{cursor:default;touch-action:auto}
.tt.flat .tt-hit{left:50%;bottom:6%;transform:translateX(-50%);padding:.8em 1.4em;border-radius:4px;background:#f6efe0;color:#0e1c3d;font:640 18px/1.4 "Ticket Tear",Georgia,serif;white-space:nowrap;cursor:pointer;box-shadow:0 10px 26px #0006}.tt.flat .tt-hit:focus-visible{outline:3px solid #fff;outline-offset:4px}
.tt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

function pacer(fps = 30) {
  let age = 0, still = 0, low = 1, n = 0, sum = 0, shown = 0;
  const P = {
    scale: 1,
    ratio(w, h) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    due(now) { if (now - shown < 1000 / fps - 4) return false; shown = now; return true; },
    tick(raw, moving) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw;
      if (moving && age > 1) { n++; sum += raw; if (n === 30 || sum > .9) { const m = sum / n; if (m > 1 / 42 && low > .55) low = Math.max(.55, low * Math.max(.6, Math.sqrt(1 / 55 / m))); n = sum = 0; } } else n = sum = 0;
      const want = moving ? low : still > .14 ? 1 : P.scale; if (want === P.scale) return false; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { title, date, time, detail, price, stubTitle='Admit two', number='No 0418', hint='Tear to confirm', stamp='Booked' }
 * events:  ticket-tear:progress {progress} as each hole gives, ticket-tear:confirm once the stub is off
 */
export function mount(element, options = {}) {
  const o = { title: 'Supper club', date: 'Saturday 14 March', time: '19:30', detail: 'Table for two, garden room', price: '£48', stubTitle: 'Admit two', number: 'No 0418', hint: 'Tear to confirm', stamp: 'Booked', ...options };
  let dead = false, stage = null, confirmed = false, progress = 0, tearIt = () => {}, mend = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('tt');
  const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'tt-hit'); btn.type = 'button';
  const text = make('div', 'tt-sr'), live = make('div', 'tt-sr'); live.setAttribute('role', 'status'); text.id = `tt-${Math.random().toString(36).slice(2, 8)}`; btn.setAttribute('aria-describedby', text.id);
  const what = () => [o.title, o.date, o.time, o.detail, o.price].filter(Boolean).join(', ');
  function words() { btn.setAttribute('aria-label', confirmed ? 'Booking confirmed' : `Tear off the stub to confirm the booking`); btn.setAttribute('aria-disabled', confirmed); text.textContent = what(); }
  words(); element.append(css, btn, text, live);
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(`ticket-tear:${n}`, { detail, bubbles: true }));
  function gave(p) { if (p === progress || dead) return; progress = p; emit('progress', { progress: p }); if (p >= 1 && !confirmed) { confirmed = true; words(); live.textContent = `Booking confirmed. ${what()}`; emit('confirm', {}); } }
  function whole() { confirmed = false; progress = 0; live.textContent = ''; words(); }
  const api = {
    tear() { if (!confirmed) tearIt(); }, reset() { if (dead) return; whole(); mend(); }, get progress() { return progress; }, get confirmed() { return confirmed; },
    destroy() { if (dead) return; dead = true; ac.abort(); stage?.destroy(); [css, btn, text, live].forEach(n => n.remove()); element.classList.remove('tt', 'flat'); delete element.dataset.ready; },
  };

  function flat() { // the photograph, and one plain button
    element.classList.add('flat'); const img = make('img', ''); img.src = url('still.webp'); img.alt = what(); element.insertBefore(img, btn);
    const show = () => { btn.textContent = confirmed ? 'Booking confirmed' : `Confirm: ${o.title}, ${o.time}`; };
    tearIt = () => { gave(1); show(); }; mend = show; show(); on(btn, 'click', () => api.tear()); return { destroy() { img.remove(); btn.textContent = ''; } };
  }
  try { stage = build(); } catch (e) { console.warn('ticket-tear: no WebGL, showing the plain ticket', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, btn);
    let prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false, L = WIDE, sheets = null, waiting = 3;
    const imgs = [], texs = [], at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- setting the type, in centimetres of the upright ticket ---- */
    function print() {
      const W = Math.round(L.w * PX), H = Math.round(L.h * PX), cm = v => v * PX;
      const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
      const page = sheet(), g = page.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      const BLUE = '#f00', RED = '#0f0';
      const type = (t, x, y, sz, wt, { align = 'left', max = 20, track = 0, ink = BLUE, italic = false } = {}) => { if (!t) return; let s = cm(sz); g.textAlign = align; g.fillStyle = ink; do { g.font = `${italic ? 'italic ' : ''}${wt} ${s}px "Ticket Tear",Georgia,serif`; if ('letterSpacing' in g) g.letterSpacing = `${track * s}px`; s *= .96; } while (g.measureText(t).width > cm(max)); g.fillText(t, cm(x), cm(y)); };
      const rule = (x, y, w, h, ink = BLUE) => { g.fillStyle = ink; g.fillRect(cm(x), cm(y), cm(w), cm(h)); };
      const frame = (x, y, w, h) => { g.strokeStyle = BLUE; g.lineWidth = cm(.05); g.strokeRect(cm(x), cm(y), cm(w), cm(h)); g.lineWidth = cm(.018); g.strokeRect(cm(x + .12), cm(y + .12), cm(w - .24), cm(h - .24)); };
      if (!L.mode) {
        const m = L.main; frame(.38, .38, m - .8, L.h - .76);
        type(o.number.toUpperCase(), .95, 1.12, .26, 700, { track: .14 });
        type(o.title, .95, 2.36, 1.14, 800, { max: m - 1.9, track: -.02 }); rule(.95, 2.74, m - 1.9, .07, RED);
        type(o.date, .95, 3.55, .56, 650, { max: m - 4 }); type(o.time, m - .95, 3.55, .56, 650, { align: 'right' });
        type(o.detail, .95, 4.28, .42, 450, { max: m - 3.6 }); type(o.price, m - .95, 5.42, 1.0, 800, { align: 'right', ink: RED, max: 3 });
        const cx = m + L.stub / 2; frame(m + .42, .38, L.stub - .8, L.h - .76);
        type('STUB', cx, 1.3, .30, 700, { align: 'center', track: .3 }); type(o.stubTitle, cx, 2.55, .66, 800, { align: 'center', max: L.stub - 1.3 }); rule(cx - .8, 2.95, 1.6, .045, RED);
        type(o.time, cx, 4.0, .80, 650, { align: 'center' }); type(o.hint, cx, 5.0, .32, 600, { align: 'center', max: L.stub - 1.25, ink: RED }); type('↓', cx, 5.55, .42, 700, { align: 'center', ink: RED });
      } else {
        const m = L.main; frame(.34, .34, L.w - .68, m - .72);
        type(o.number.toUpperCase(), L.w / 2, 1.2, .28, 700, { align: 'center', track: .14 });
        const words_ = o.title.split(/\s+/); (words_.length > 1 ? [words_[0], words_.slice(1).join(' ')] : words_).forEach((t, i) => type(t, L.w / 2, 2.4 + i * 1.42, 1.12, 800, { align: 'center', max: L.w - 1.3 }));
        rule(1.6, 4.42, L.w - 3.2, .07, RED);
        type(o.date, L.w / 2, 5.22, .50, 650, { align: 'center', max: L.w - 1.2 }); type(o.time, L.w / 2, 5.95, .50, 650, { align: 'center' });
        type(o.detail, L.w / 2, 6.68, .36, 450, { align: 'center', max: L.w - 1.2 }); type(o.price, L.w / 2, 7.65, .82, 800, { align: 'center', ink: RED });
        frame(.34, m + .38, L.w - .68, L.stub - .72);
        type(o.stubTitle, L.w / 2, m + 1.55, .66, 800, { align: 'center', max: L.w - 1.3 }); type(o.time, L.w / 2, m + 2.45, .56, 650, { align: 'center' });
        type(o.hint + '  →', L.w / 2, m + 3.25, .36, 600, { align: 'center', max: L.w - 1.2, ink: RED });
      }
      // press it: the depth is the printed shape with its walls softened
      const im = g.getImageData(0, 0, W, H), d = im.data, N = W * H; let a = new Float32Array(N), b = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = Math.max(d[i * 4], d[i * 4 + 1]);
      for (let pass = 0; pass < 2; pass++) for (const [step, len, lines, jump] of [[1, W, H, W], [W, H, W, 1]]) { const r = 2; for (let l = 0; l < lines; l++) { const s = l * jump; let sum = 0; for (let k = -r; k <= r; k++) sum += a[s + clamp(k, 0, len - 1) * step]; for (let i = 0; i < len; i++) { b[s + i * step] = sum / (2 * r + 1); sum += a[s + Math.min(len - 1, i + r + 1) * step] - a[s + Math.max(0, i - r) * step]; } } [a, b] = [b, a]; }
      for (let i = 0; i < N; i++) d[i * 4 + 2] = a[i];
      // the rubber stamp, on the main part
      const stamp = sheet(), s = stamp.getContext('2d'); const [sx, sy] = L.mode ? [L.w / 2, 8.40] : [3.6, 5.16];      // the space left clear for it
      s.translate(cm(sx), cm(sy)); s.rotate(L.mode ? -.06 : -.05); s.strokeStyle = s.fillStyle = '#fff'; s.textAlign = 'center'; s.textBaseline = 'middle';
      s.font = `800 ${cm(.62)}px "Ticket Tear",Georgia,serif`; if ('letterSpacing' in s) s.letterSpacing = `${cm(.08)}px`; const t = o.stamp.toUpperCase(), w = Math.min(cm(3), s.measureText(t).width);
      s.lineWidth = cm(.10); s.beginPath(); s.roundRect(-w / 2 - cm(.30), -cm(.55), w + cm(.60), cm(1.10), cm(.14)); s.stroke(); s.lineWidth = cm(.035); s.beginPath(); s.roundRect(-w / 2 - cm(.18), -cm(.43), w + cm(.36), cm(.86), cm(.09)); s.stroke(); s.fillText(t, 0, cm(.04), cm(3));
      return [im, stamp];
    }
    const tex = (i, src, wrap) => { if (texs[i]) gl.deleteTexture(texs[i]); const t = texs[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); };
    const upload = () => { tex(0, imgs[0], gl.MIRRORED_REPEAT); tex(1, imgs[1], gl.MIRRORED_REPEAT); tex(2, sheets[0], gl.CLAMP_TO_EDGE); tex(3, sheets[1], gl.CLAMP_TO_EDGE); };
    function setup() {
      prog = gl.createProgram(); loc = {}; texs.length = 0;
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); ['tCard', 'tPaper', 'tPage', 'tStamp'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (sheets) upload();
    }
    setup();
    const done = () => { if (--waiting || dead) return; up = true; layout(true); resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); };
    ['card.webp', 'paper.webp'].forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });
    Promise.all(['450', '650', '800'].map(w => document.fonts.load(`${w} 40px "Ticket Tear"`))).then(done, done);
    function layout(force) { const next = element.clientWidth / Math.max(1, element.clientHeight) < .95 ? TALL : WIDE; if (next === L && !force) return; L = next; sheets = print(); upload(); }

    /* ---- the frame: centimetres on screen ---- */
    const pace = pacer(); let view = [-9, -6, 9, 6], vw = 1, vh = 1;
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); layout(false); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh, w = Math.max(L.view[0], L.view[1] * a), h = w / a, cx = L.mode ? 0 : .35; view = [cx - w / 2, -h / 2, cx + w / 2, h / 2]; U('uPx', w / canvas.width);
      // the button covers the stub and the perforation
      const stubBox = L.mode ? [-L.w / 2, -L.h / 2, L.w / 2, -L.h / 2 + L.stub + .5] : [L.w / 2 - L.stub - .5, -L.h / 2, L.w / 2, L.h / 2];
      const c = Math.cos(L.tilt), s = Math.sin(L.tilt), pts = [[0, 1], [2, 1], [0, 3], [2, 3]].map(([i, j]) => [stubBox[i] * c - stubBox[j] * s, stubBox[i] * s + stubBox[j] * c]);
      const X = x => (x - view[0]) / w * vw, Y = y => (view[3] - y) / h * vh, xs = pts.map(p => X(p[0])), ys = pts.map(p => Y(p[1]));
      Object.assign(btn.style, { left: `${Math.min(...xs)}px`, top: `${Math.min(...ys)}px`, width: `${Math.max(...xs) - Math.min(...xs)}px`, height: `${Math.max(...ys) - Math.min(...ys)}px` });
    }

    /* ---- the movement. want: where the hand is; gave: the holes that have parted; shown: its spring ---- */
    let want = 0, parted = 0, shown = 0, sv = 0, free = 0, fv = 0, stamp = 0, stampAge = 0, lift = 0, lv = 0, hold = null, auto = false, time = 0, focus = 0, tug = 0, tv = 0;
    tearIt = () => { auto = true; if (calm.matches) { want = parted = shown = 1; free = 1; stamp = 1; gave(1); draw(); } wake(); };
    mend = () => { want = parted = shown = sv = free = fv = stamp = stampAge = lift = lv = tug = tv = 0; auto = false; wake(); if (up) draw(); };
    function step(dt) {
      if (!calm.matches) time += dt;
      if (auto && !calm.matches) want = Math.min(1, want + dt * 1.7);
      // the paper gives a hole at a time
      const notch = PITCH / L.len; while (parted < 1 && want >= Math.min(1, parted + notch) - 1e-6) { parted = Math.min(1, parted + notch); if (!hold && !auto) break; if (!auto) lv += .5; break; }
      if (parted > 0 && parted < 1) gave(+parted.toFixed(3));
      const n = 6, d = dt / n;
      for (let i = 0; i < n; i++) {
        sv += (900 * (parted - shown) - 42 * sv) * d; shown += sv * d;
        const loose = parted >= 1 && shown > .97 ? 1 : 0; fv += (120 * (loose - free) - 15 * fv) * d; free += fv * d;
        const rest = free > .5 ? .05 : hold ? .75 * shown : .42 * shown; lv += (90 * (rest - lift) - 11 * lv) * d; lift += lv * d;
        tv += (-260 * tug - 14 * tv) * d; tug += tv * d;
      }
      if (calm.matches) { shown = parted; free = parted >= 1 ? 1 : 0; lift = free ? .05 : .4 * shown; sv = fv = lv = tug = tv = 0; }
      if (parted >= 1) { gave(1); auto = false; }
      if (free > .9) { stampAge += dt; const goal = calm.matches || stampAge > .18 ? 1 : 0; stamp = calm.matches ? goal : Math.min(goal, stamp + dt * 14); if (stamp > 0 && stamp < 1) lv += .15; }
      const f = btn.matches(':focus-visible') && !confirmed ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 14); if (Math.abs(f - focus) < .01) focus = f;
      if (Math.abs(shown - parted) < .002 && Math.abs(sv) < .02) { shown = parted; sv = 0; }
      if (Math.abs(free - (parted >= 1)) < .003 && Math.abs(fv) < .03) { free = parted >= 1 ? 1 : 0; fv = 0; }
      const rest = free === 1 ? .05 : hold ? .75 * shown : .42 * shown; if (Math.abs(lift - rest) < .004 && Math.abs(lv) < .05) { lift = rest; lv = 0; }
      if (Math.abs(tug) < .002 && Math.abs(tv) < .04) tug = tv = 0;
    }
    function draw() {
      U('uView', ...view); U('uShape', L.main, L.stub, L.len, 0); U('uMode', L.mode); U('uTilt', L.tilt);
      const air = calm.matches ? 0 : 1, th = (shown > 0 ? .030 + .085 * Math.sqrt(Math.max(shown, 0)) : 0) + tug * .02;
      U('uTear', shown <= 0 ? 0 : shown * L.len + (shown >= 1 ? .2 : 0)); U('uTheta', th);
      // where the loose stub lies: a finger's width away, a little askew
      const rest = th * L.len * .55; U('uFree', free * (.55 + rest * .4), free * (L.mode ? .12 : .30), free * -.085, free);
      U('uLift', Math.max(0, lift + tug * .1 + air * .006 * Math.sin(time * 1.3) * (shown > 0 ? 1 : 0))); U('uStamp', stamp); U('uFocus', focus); U('uTime', time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const settled = () => !hold && !auto && sv === 0 && fv === 0 && lv === 0 && tv === 0 && shown === parted && (parted < 1 || stamp >= 1) && focus === (btn.matches(':focus-visible') && !confirmed ? 1 : 0);

    /* ---- hands ---- */
    const cmOf = e => { const r = element.getBoundingClientRect(), x = view[0] + (e.clientX - r.left) / r.width * (view[2] - view[0]), y = view[3] - (e.clientY - r.top) / r.height * (view[3] - view[1]); const c = Math.cos(L.tilt), s = Math.sin(L.tilt), ux = x * c + y * s, uy = -x * s + y * c; return L.mode ? [-(uy + (L.main - L.stub) / 2), ux + L.len / 2] : [ux - (L.main - L.stub) / 2, L.len / 2 - uy]; };
    let dragged = false;
    on(btn, 'pointerdown', e => { if (e.button || confirmed) return; hold = { id: e.pointerId, at: cmOf(e), from: want }; dragged = false; auto = false; try { btn.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } wake(); });
    on(btn, 'pointermove', e => {
      if (!hold || e.pointerId !== hold.id) return; const [a, t] = cmOf(e), da = a - hold.at[0], dt = t - hold.at[1];
      if (Math.hypot(da, dt) > .25) dragged = true;
      // along the perforation tears it; pulling the stub away helps
      want = Math.max(want, clamp(hold.from + (Math.max(0, dt) + Math.max(0, da) * .8) / (L.len * .9))); if (calm.matches && want > .7) tearIt();
      tug = clamp(da * .2, -.4, .4); wake();
    });
    const drop = e => { if (!hold || e.pointerId !== hold.id) return; hold = null; if (want >= .68) tearIt(); else want = parted; wake(); };
    on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    on(btn, 'click', e => { if (confirmed) return; if (e.detail === 0) tearIt(); else if (!dragged) { tv += 5; wake(); } });     // a key tears it; a tap only tugs, so nothing is booked by mistake
    on(btn, 'keydown', e => { if (confirmed) return; if ((e.key === 'Enter' || e.key === ' ') && e.repeat) e.preventDefault(); if (e.key === (L.mode ? 'ArrowRight' : 'ArrowDown')) { e.preventDefault(); want = Math.min(1, parted + PITCH * 2 / L.len); if (want >= .68) tearIt(); else { parted = want; if (calm.matches) shown = parted; } wake(); } });
    on(btn, 'focus', () => wake()); on(btn, 'blur', () => wake());

    function frame(now) {
      raf = 0; const busy = !settled();
      if (busy || (!calm.matches && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); draw(); }
      if (!raf && (!settled() || !calm.matches || pace.scale < 1)) wake();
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

/**
 * Letterpress title: your words pressed deep into thick cotton paper and inked, lit by a lamp you can move.
 * Hover or drag and the lamp follows: every letter gets a lit wall and a shaded one, the paper grain rises
 * and sinks, and the card's own shadow swings round on the slate.
 *
 *   const title = mount(element, { text: 'Gather', note: 'Cotton paper, pressed by hand', ink: '#b23a22' });
 *   element.addEventListener('letterpress-title:light', e => e.detail);   // { x, y } after you move the lamp
 *   title.setText('New words'); title.setLamp(-1, -1); title.destroy();
 *
 * How it works, the parts that matter:
 *  1. Your words are drawn once on a hidden canvas and turned into a distance field. The shader makes the
 *     dent from that: a rounded shoulder, a flat crushed floor and a slight lip of paper pushed up beside it.
 *  2. The fibres are a height map of 30 000 modelled fibres, baked in Blender. Pressing flattens them.
 *  3. Shadows are found per pixel by walking towards the lamp over that height, so they stay true for any word.
 *  4. Ink squeezes to the edge of a pressed letter, so it is darkest there and thinner on the floor.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const RANGE = 32;   // card units stored each side of an ink edge; the card is 1000 units wide

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D tSdf,tPaper; uniform vec2 uRes,uOrigin,uCard; uniform float uUnit,uFocus; uniform vec3 uLamp,uInk,uPaper,uStone;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n2(p)*.5+n2(p*2.13+5.)*.27+n2(p*4.7+9.)*.15+n2(p*10.1)*.08; }
float fib(vec2 p){ return textureLod(tPaper,p/270.,0.).r*.68+textureLod(tPaper,mat2(.8,.6,-.6,.8)*p/181.+.37,0.).r*.32; }
/* p: card units from the top left corner, y down */
float ink(vec2 p){ return (texture(tSdf,p/uCard).r-.5)*${(RANGE * 2).toFixed(1)}; }                     // positive inside a letter
float dent(float d){ float w=(d+8.)/5.; return -10.5*smoothstep(-2.2,4.8,d)+1.5*exp(-w*w); }
float press(vec2 p){ return dent(ink(p)); }
float cardD(vec2 p){ vec2 q=abs(p-uCard*.5)-uCard*.5+9.; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-9.; return d+(n2(p*.055)-.5)*5.5+(n2(p*.21)-.5)*2.8+(n2(p*.8)-.5)*1.1; }   // torn by hand: a deckle edge
vec3 lampAt(vec3 P,out float power){ vec3 v=uLamp-P; float r=length(v); power=1./(1.+dot(v.xy,v.xy)/(720.*720.)); return v/r; }
const vec3 WARM=vec3(1.,.84,.62), SKY=vec3(.58,.63,.72);
vec3 film(vec3 c){ c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){
  vec2 frag=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y), p=(frag-uOrigin)/uUnit; float px=1./uUnit;
  float T=13.; float d=cardD(p), side=cardD(p-vec2(0.,T)); float power; vec3 col;
  float cover=smoothstep(px*.75,-px*.75,d);
  if(cover<1.){
    // ---- the slate, the card's shadow on it, and the card's thickness ----
    vec3 P=vec3(p,-T*2.); vec3 l=lampAt(P,power);
    // honed slate: fine grain, soft clouds, a few pale pits and long thin scratches
    float g=n2(p*1.1)*.5+n2(p*.43)*.3+n2(p*.13)*.2, cloud=fbm(p*.006+4.), speck=smoothstep(.84,.96,n2(p*.5+31.)), pit=smoothstep(.86,.97,n2(p*.21+7.));
    vec2 q=mat2(.94,.34,-.34,.94)*p; float scratch=smoothstep(.86,.99,n2(q*vec2(.012,.9)))*n2(q*.02)+smoothstep(.90,.99,n2(q.yx*vec2(.02,.7)+3.))*.5;
    vec3 base=uStone*(.62+.72*cloud)*(.82+.36*g)+speck*.03+scratch*.022; base*=1.-.35*pit;
    float e=2.2; vec3 N=normalize(vec3((fbm(p*.035)-fbm((p+vec2(e,0.))*.035))*1.6+(n2(p*.45)-.5)*.16,(fbm(p*.035)-fbm((p+vec2(0.,e))*.035))*1.6+(n2(p*.45+7.)-.5)*.16,1.));
    vec2 off=l.xy/max(l.z,.25)*26.; float sd=cardD(p+off-vec2(0.,6.)); float cast_=smoothstep(22.,-10.,sd); float ao=1.-.62*exp(-max(min(d,side),0.)/11.);
    float sp=pow(max(0.,dot(reflect(-l,N),vec3(0.,0.,1.))),14.);
    col=(base*(WARM*max(0.,dot(N,l))*power*2.2*(1.-.82*cast_)+SKY*.62*ao)+WARM*sp*.09*power*(.3+1.4*cloud)*(.7+.6*g)*(1.-cast_))*ao;
    float sc=smoothstep(px*.8,-px*.8,side)*(1.-cover);
    if(sc>0.){ float lay=n2(vec2(p.x*.16,p.y*1.3))*.6+n2(vec2(p.x*.9,p.y*.55))*.4; vec3 e=uPaper*(.60+.34*lay); vec3 n=normalize(vec3((n2(p*.3)-.5)*.6,.9,.45));
      e*=WARM*max(.0,dot(n,l))*power*1.25+SKY*.36+vec3(.06,.05,.04); col=mix(col,e,sc); }
  }
  if(cover>0.){
    float d0=ink(p), e=max(1.05,px*.8);
    vec2 g=vec2(dent(ink(p+vec2(e,0.)))-dent(ink(p-vec2(e,0.))),dent(ink(p+vec2(0.,e)))-dent(ink(p-vec2(0.,e))))/(2.*e);
    float f0=fib(p), inside=smoothstep(-.7,.9,d0+(f0-.5)*2.4), crush=1.-.66*smoothstep(-1.5,3.5,d0);
    float fe=max(.62,px*.6); vec2 fg=vec2(fib(p+vec2(fe,0.))-fib(p-vec2(fe,0.)),fib(p+vec2(0.,fe))-fib(p-vec2(0.,fe)))/(2.*fe);
    g+=fg*2.5*crush;
    g+=vec2(n2(p*.011)-.5,n2(p*.011+5.)-.5)*.05;                                                    // the sheet is not quite flat
    // the torn rim rolls down
    float rim=smoothstep(-6.,0.,d); vec2 out_=vec2(cardD(p+vec2(1.5,0.))-d,cardD(p+vec2(0.,1.5))-d)/1.5; g-=out_*rim*rim*.9;
    vec3 N=normalize(vec3(-g,1.)); float h=dent(d0)+(f0-.5)*1.5*crush;
    vec3 P=vec3(p,h); vec3 l=lampAt(P,power);
    // walk to the lamp over the dent
    float sh=1.; if(d0>-34.){ vec2 dir=normalize(l.xy+1e-5); float tanv=l.z/max(length(l.xy),.02), reach=min(40.,13./tanv); float jit=h2(frag)*.5+.5;
      for(int i=0;i<16;i++){ float s=reach*(float(i)+jit)/16.; float over=press(p+dir*s)-(dent(d0)+s*tanv); sh=min(sh,1.-smoothstep(-.15,.55+s*.09,over)); if(sh<.02) break; } }
    float blur=texture(tSdf,p/uCard).g; float deep=smoothstep(-1.5,4.,d0);
    float ao=1.-.55*deep*(1.-blur)-.10*deep-.16*smoothstep(.5,0.,abs(d0-.0)/6.);
    ao*=.93+.14*f0;
    // paper and ink
    float mott=n2(p*.085)*.6+n2(p*.31)*.4;
    vec3 paper=uPaper*(.955+.09*f0)*(1.-.035*n2(p*.004))*(1.-.10*smoothstep(.86,.95,n2(p*.9))*n2(p*.07));
    float squeeze=smoothstep(5.5,.6,d0), starve=smoothstep(.62,.86,f0)*(1.-squeeze);
    vec3 ic=uInk*(1.04-.46*squeeze+.34*(mott-.5)); ic=mix(ic,mix(ic,paper,.42),starve*smoothstep(.35,.8,mott));
    float bleed=smoothstep(-2.6,-.2,d0+(f0-.5)*4.5)*(1.-inside);
    vec3 c=mix(paper,ic,inside); c=mix(c,c*mix(vec3(1.),uInk*2.2,.35),bleed*.6);
    float nl=max(0.,dot(N,l)); float wrap=clamp((dot(N,l)+.12)/1.12,0.,1.);
    vec3 lit=c*(WARM*wrap*sh*power*1.20+SKY*(.30+.08*N.x-.14*N.y)*ao+vec3(.055,.045,.035));
    vec3 H=normalize(l+vec3(0.,0.,1.)); float nh=max(0.,dot(N,H));
    lit+=WARM*power*sh*(pow(nh,34.)*.13*inside*(.5+mott)+pow(nh,8.)*.012*(1.-inside))*step(0.,nl);
    col=mix(col,lit,cover);
  }
  vec2 v=frag/uRes-.5; col*=1.-.30*dot(v,v)*1.6; col=film(col*.98);
  col+=(h2(gl_FragCoord.xy)-.5)*.016; o=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Press Serif";src:url("${url('youngserif.woff2')}") format("woff2");font-display:block}
.lp{position:relative;overflow:hidden;background:#403f3c;-webkit-user-select:none;user-select:none}
.lp canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.lp-lamp{position:absolute;margin:0;border-radius:6px;outline:0;cursor:crosshair;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
.lp-lamp:focus-visible{outline:2px solid #ffe3b0;outline-offset:9px;box-shadow:0 0 0 13px #14181d8c}
.lp-sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.lp.flat .lp-lamp{display:grid;place-content:center;gap:1.2em;text-align:center;cursor:auto;background:#efe6d5;color:var(--lp-ink);font-family:"Press Serif",Georgia,serif;text-shadow:0 1px 0 #fff;box-shadow:0 8px 0 -1px #c9bda7,6px 22px 34px #0007;container-type:inline-size;white-space:pre-line}
.lp.flat b{font-weight:400;font-size:17cqw;line-height:1.05;overflow-wrap:anywhere}.lp.flat i{font-style:normal;font-size:max(13px,2.6cqw);color:#4a3a2c}`;

/** Squared distances to the nearest zero, along one line (Felzenszwalb and Huttenlocher). */
function line(f, n, v, z, d) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; d[q] = (q - r) * (q - r) + f[r]; }
}
function distances(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1), v = new Int32Array(n);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; line(f, h, v, z, d); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(f, w, v, z, d); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
}

/** Lay the words out on a sheet 1000 units wide and `units` tall: as large as they will go, on as few lines as that needs. */
function typeset(c, text, note, W, units, least) {
  const s = W / 1000, H = c.canvas.height; c.clearRect(0, 0, W, H); c.save(); c.scale(s, s); c.fillStyle = c.strokeStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const words = String(text).split(/\s+/).filter(Boolean), face = px => `${px}px "Press Serif", Georgia, serif`, room = { w: 850, h: units * (note ? .56 : .66) };
  let best = { size: 0, lines: [''] };
  const forced = String(text).includes('\n') ? String(text).split('\n') : null;
  for (let n = 1; n <= Math.min(4, words.length || 1); n++) {
    let lines = forced;
    if (!lines) { const want = words.join(' ').length / n; lines = ['']; for (const w of words) { const at = lines.length - 1; if (lines[at] && lines.length < n && lines[at].length + w.length / 2 > want) lines.push(w); else lines[at] += (lines[at] ? ' ' : '') + w; } }
    c.font = face(100); const wide = Math.max(1, ...lines.map(l => c.measureText(l).width)), size = Math.min(100 * room.w / wide, room.h / (lines.length * 1.04), 330);
    if (size > best.size * 1.08) best = { size, lines };
    if (forced) break;
  }
  const { size, lines } = best; c.font = face(size); const cap = c.measureText('H').actualBoundingBoxAscent || size * .7, lead = size * 1.04;
  const block = cap + (lines.length - 1) * lead, mid = units * (note ? .455 : .5); let y = mid - block / 2 + cap;
  for (const l of lines) { c.fillText(l, 500, y); y += lead; }
  if (note) { const fs = Math.max(least, clamp(units * .045, 21, 30)); c.font = face(fs); const ny = units - 58 - fs * .2; c.fillText(note, 500, ny, 760); c.fillRect(500 - 30, ny - fs - 22, 60, 2.6); }
  c.lineWidth = 3.2; c.strokeRect(30, 30, 940, units - 60);
  c.restore();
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
 * options: { text, note, ink='#b23a22', paper='#f3ecdd', stone='#55544f', level=2 }
 * events:  letterpress-title:light {x, y}  after the lamp is moved by hand or key; x and y run from -1.6 to 1.6
 */
export function mount(element, options = {}) {
  const o = { text: 'Gather', note: 'Cotton paper, pressed by hand. Sample', ink: '#b23a22', paper: '#f3ecdd', stone: '#46525d', level: 2, lamp: [-.95, -1.05], ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  element.classList.add('lp'); element.style.setProperty('--lp-ink', o.ink);
  const css = make('style'); css.textContent = CSS; const title = make(`h${clamp(o.level | 0, 1, 6)}`, 'lp-sr'), lamp = make('div', 'lp-lamp');
  lamp.tabIndex = 0; lamp.setAttribute('role', 'slider'); lamp.setAttribute('aria-label', 'Lamp direction. Arrow keys move the lamp, Home puts it back'); lamp.setAttribute('aria-valuemin', '0'); lamp.setAttribute('aria-valuemax', '359');
  element.append(css, title, lamp);
  const home = [...o.lamp]; let goal = [...home], dead = false, stage = null, flatText = [];
  const where = () => { const [x, y] = goal; const v = y < -.33 ? 'upper' : y > .33 ? 'lower' : 'middle', h = x < -.33 ? 'left' : x > .33 ? 'right' : 'centre'; lamp.setAttribute('aria-valuenow', String(Math.round((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360))); lamp.setAttribute('aria-valuetext', `Lamp at the ${v} ${h}`); };
  function words() { title.textContent = o.text; if (element.classList.contains('flat')) { const b = make('b'), i = make('i'); b.textContent = o.text; b.setAttribute('aria-hidden', 'true'); i.textContent = o.note; lamp.replaceChildren(b, i); } }
  function move(x, y, tell) { goal = [clamp(x, -1.6, 1.6), clamp(y, -1.6, 1.6)]; where(); stage?.poke(); if (tell) element.dispatchEvent(new CustomEvent('letterpress-title:light', { bubbles: true, detail: { x: +goal[0].toFixed(2), y: +goal[1].toFixed(2) } })); }
  function layout() {
    const W = Math.max(1, element.clientWidth), H = Math.max(1, element.clientHeight), aspect = clamp(W / H * 1.12, .96, 1.72);
    let w = Math.min(W * (W < 600 ? .90 : .82), H * .68 * aspect), h = w / aspect; const box = { W, H, x: (W - w) / 2, y: (H - h) / 2 - h * .006, w, h, units: 1000 / aspect };
    Object.assign(lamp.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${w}px`, height: `${h}px` }); return box;
  }
  function flat() { element.classList.add('flat'); lamp.removeAttribute('tabindex'); lamp.removeAttribute('role'); for (const a of ['aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']) lamp.removeAttribute(a); layout(); words(); element.dataset.ready = ''; }
  const api = {
    setText(text, note = o.note) { o.text = String(text); o.note = note; words(); stage?.retype(); },
    setLamp(x, y) { move(x, y); },
    get lamp() { return { x: goal[0], y: goal[1] }; },
    destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); [css, title, lamp].forEach(n => n.remove()); element.classList.remove('lp', 'flat'); element.style.removeProperty('--lp-ink'); delete element.dataset.ready; },
  };
  words(); where();
  const ro = new ResizeObserver(() => { if (!dead) stage ? stage.resize() : layout(); });
  try { stage = build(); } catch (e) { console.warn('letterpress-title: no WebGL, drawing it flat', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tSdf', 'tPaper', 'uRes', 'uOrigin', 'uCard', 'uUnit', 'uLamp', 'uInk', 'uPaper', 'uStone'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 0, 0, 255])); return t; };
    const tSdf = texture(0, gl.CLAMP_TO_EDGE), tPaper = texture(1, gl.REPEAT);
    const linear = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };
    gl.uniform1i(U.tSdf, 0); gl.uniform1i(U.tPaper, 1); gl.uniform3fv(U.uInk, linear(o.ink)); gl.uniform3fv(U.uPaper, linear(o.paper)); gl.uniform3fv(U.uStone, linear(o.stone));

    const pace = pacer(20); let box = layout(), raf = 0, last = 0, seen = true, manual = false, live_ = true, time = 0, ready = false, typed = '', soon = 0;
    const at = [...goal], vel = [0, 0]; let low = 330, vlow = 0, pressed = false;

    function retype() {
      const k = Math.min(1600, Math.round(box.w * Math.min(2, devicePixelRatio || 1))), w = Math.max(400, k), h = Math.round(w * box.units / 1000);
      typed = `${w}x${h}|${o.text}|${o.note}`; const c = make('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); typeset(g, o.text, o.note, w, box.units, 11.5 * 1000 / box.w);   // the small line is never under 11.5px on screen
      const a = g.getImageData(0, 0, w, h).data, n = w * h, inD = new Float64Array(n), outD = new Float64Array(n), cov = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = a[i * 4 + 3] / 255; cov[i] = v; outD[i] = v >= 1 ? 0 : v <= 0 ? 1e20 : Math.max(0, .5 - v) ** 2; inD[i] = v <= 0 ? 0 : v >= 1 ? 1e20 : Math.max(0, v - .5) ** 2; }
      // outD: distance to ink, inD: distance to bare paper
      for (let i = 0; i < n; i++) { if (cov[i] >= .5) outD[i] = 0; else inD[i] = 0; }
      distances(outD, w, h); distances(inD, w, h);
      // a soft copy of the coverage, for the shade that gathers inside a dent
      const r = Math.max(2, Math.round(w * .008)), soft = Float32Array.from(cov), tmp = new Float32Array(n);
      for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += soft[y * w + x + r]; if (x - r - 1 >= 0) s -= soft[y * w + x - r - 1]; if (x >= 0) tmp[y * w + x] = s / (2 * r + 1); } }
        for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += tmp[(y + r) * w + x]; if (y - r - 1 >= 0) s -= tmp[(y - r - 1) * w + x]; if (y >= 0) soft[y * w + x] = s / (2 * r + 1); } }
      }
      const out = new Uint8Array(n * 4), unit = 1000 / w;
      for (let i = 0; i < n; i++) { const d = (Math.sqrt(inD[i]) - Math.sqrt(outD[i])) * unit; out[i * 4] = clamp(d / (RANGE * 2) + .5) * 255; out[i * 4 + 1] = soft[i] * 255; out[i * 4 + 3] = 255; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tSdf); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    }
    function size() { const r = pace.ratio(box.W, box.H); canvas.width = Math.max(1, Math.round(box.W * r)); canvas.height = Math.max(1, Math.round(box.H * r)); }
    function render() {
      const k = canvas.width / box.W; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform2f(U.uOrigin, box.x * k, box.y * k); gl.uniform1f(U.uUnit, box.w / 1000 * k); gl.uniform2f(U.uCard, 1000, box.units);
      gl.uniform3f(U.uLamp, 500 + at[0] * 560, box.units * .5 + at[1] * Math.max(box.units, 560) * .5, low); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function step(dt) {
      time += dt; const quiet = calm.matches, idle = quiet ? [0, 0] : [Math.sin(time * .47) * .045 + Math.sin(time * 1.31) * .012, Math.sin(time * .36 + 1) * .04];
      const want = [goal[0], goal[1]], h = pressed ? 170 : 330; let busy = false;
      if (quiet) { for (let i = 0; i < 2; i++) { const d = want[i] - at[i]; at[i] += d * Math.min(1, dt * 14); if (Math.abs(d) > .004) busy = true; vel[i] = 0; } low = h; }
      else {
        for (let i = 0; i < 2; i++) { const t = want[i] + idle[i]; vel[i] += ((t - at[i]) * 70 - vel[i] * 12.5) * dt; at[i] += vel[i] * dt; if (Math.abs(want[i] - at[i]) > .09 || Math.abs(vel[i]) > .12) busy = true; }
        vlow += ((h - low) * 90 - vlow * 14) * dt; low += vlow * dt; if (Math.abs(vlow) > 12) busy = true;
      }
      return busy;
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live_ && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live_)) size(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live_ = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live_ || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live_ = true; wake(); };

    // ---- hands and keys ----
    const point = e => { const r = lamp.getBoundingClientRect(); move(((e.clientX - r.left) / r.width * 2 - 1) * 1.3 - .12, ((e.clientY - r.top) / r.height * 2 - 1) * 1.3 - .22); };
    on(element, 'pointermove', e => { if (e.pointerType !== 'touch' || pressed) point(e); }, { passive: true });
    on(element, 'pointerdown', e => { pressed = true; point(e); }, { passive: true });
    const lift = () => { if (!pressed) return; pressed = false; move(goal[0], goal[1], true); };
    on(window, 'pointerup', lift); on(window, 'pointercancel', lift);
    on(element, 'pointerleave', e => { if (e.pointerType !== 'touch' && !pressed && document.activeElement !== lamp) move(...home); });
    on(lamp, 'keydown', e => {
      const k = { ArrowLeft: [-.3, 0], ArrowRight: [.3, 0], ArrowUp: [0, -.3], ArrowDown: [0, .3] }[e.key];
      if (!k && e.key !== 'Home') return; e.preventDefault(); if (k) move(goal[0] + k[0], goal[1] + k[1], true); else move(home[0], home[1], true);
    });

    function resize() { const was = box; box = layout(); size(); if (ready && (Math.abs(was.w - box.w) > was.w * .12 || Math.abs(was.units - box.units) > 1)) { clearTimeout(soon); soon = setTimeout(() => { if (!dead) { retype(); render(); } }, 120); } if (ready) render(); poke(); }
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(document, 'visibilitychange', wake); on(calm, 'change', poke);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); size();
    const img = new Image(), font = new FontFace('Press Serif', `url("${url('youngserif.woff2')}")`); document.fonts.add(font);
    const paper = new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url('paper.webp'); });
    Promise.all([paper, font.load().catch(() => {})]).then(() => {
      if (dead || !stage) return; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tPaper); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      retype(); ready = true; render(); element.dataset.ready = ''; poke();
    }).catch(e => { console.warn('letterpress-title: a file did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });

    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { resize, poke, retype() { if (ready) { retype(); render(); poke(); } }, destroy() { cancelAnimationFrame(raf); raf = 0; clearTimeout(soon); io.disconnect(); img.onload = img.onerror = null; document.fonts.delete(font); gl.deleteTexture(tSdf); gl.deleteTexture(tPaper); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}

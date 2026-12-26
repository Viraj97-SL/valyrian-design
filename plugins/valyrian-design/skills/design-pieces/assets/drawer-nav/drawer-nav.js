/**
 * Drawer nav: site navigation as an oak and brass card-index cabinet. Each section is a drawer, each link a paper tab in it.
 *
 *   const nav = mount(element, { sections: [{ label: 'Rooms', links: [{ label: 'Garden suite', href: '/rooms/garden' }] }], current: '/rooms/garden' });
 *   const small = mount(element, { sections, compact: true });        // one drawer for a narrow place: sections first, then their links
 *   element.addEventListener('drawer-nav:open', e => e.detail);       // { index, label }
 *   nav.open(1); nav.close(); nav.destroy();
 *
 * How it works, the parts that matter:
 *  1. The cabinet, the fronts, the drawer box and the cards were rendered in Blender one at a time, each lit by the whole
 *     scene, through a raised camera without perspective. Seen like that a drawer that slides out only moves down the
 *     screen, so real renders can slide, and one cabinet of four can be cut into any number of drawers.
 *  2. Every layer knows how far in front of the cabinet each of its pixels is. What is still inside is cut off there.
 *  3. The shadows that change (drawer on the fronts below, cabinet on the table) are traced live, box by box, to a wide window.
 *  4. The drawer has mass: it hits its stop, bounces, and the cards rock on their feet with every change of speed.
 *  5. Words are set by the page's own font, printed into the paper. Real buttons and links lie exactly on top.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const EL = 34 * Math.PI / 180, C = Math.cos(EL), S = Math.sin(EL), CW = 23, RH = 10.2, OUT = 24, LEAN = 8 * Math.PI / 180; // centimetres
/** Where each render sits: left, right, bottom, top on the screen plane, in cm. Fronts and carcass are a cabinet of two by two. */
const WIN = { carcass: [-3, 49, -3.956, 29.11], fronts: [0, 46, -.559, 17.112], shell: [.7, 22.3, -12.923, 8.63], card: [-10, 10, -.1, 7.65] };

const VERT = `#version 300 es
uniform vec4 uBox,uUv; uniform vec4 uView; out vec2 s,t; out vec2 k; void main(){ k=vec2(gl_VertexID&1,gl_VertexID>>1); s=mix(uBox.xz,uBox.yw,k); t=mix(uUv.xz,uUv.yw,k); gl_Position=vec4((s-uView.xy)/uView.zw,0.,1.); }`; // s: place on the screen plane in cm
const HEAD = /* glsl */`#version 300 es
precision highp float; in vec2 s,t,k; out vec4 o; const float C=${C.toFixed(5)},S=${S.toFixed(5)}; uniform vec4 uCab,uView; uniform vec3 uOpen[3]; uniform float uSeed;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float slab(vec3 p,vec3 d,vec3 a,vec3 b){ vec3 x=(a-p)/d,y=(b-p)/d,l=min(x,y),h=max(x,y); float n=max(l.x,max(l.y,l.z)),f=min(h.x,min(h.y,h.z)); return f>max(n,.02)?1.:0.; }
/** How much of the window is seen from p, past the cabinet and past every drawer that is out, except the drawer "me". */
float sun(vec3 p,int me,bool cab,int N){ float r=ign(gl_FragCoord.xy)*6.2832,q=0.; for(int i=0;i<N;i++){ float a=float(i)*2.39996+r,w=sqrt((float(i)+.5)/float(N))*.30; vec3 d=normalize(vec3(-.62,.66,.43))+vec3(.55,.52,0.)*cos(a)*w+vec3(-.30,.20,.62)*sin(a)*w; float h=0.;
    if(cab) h=max(slab(p,d,vec3(-.7,-3.6,-17.),vec3(uCab.x+.7,uCab.y+.6,.3)),slab(p,d,vec3(-1.7,uCab.y+.6,-17.5),vec3(uCab.x+1.7,uCab.y+2.35,1.1)));
    for(int j=0;j<3;j++) if(uOpen[j].z>.6&&j!=me) h=max(h,slab(p,d,vec3(uOpen[j].x+.7,uOpen[j].y+.6,.1),vec3(uOpen[j].x+22.3,uOpen[j].y+9.6,uOpen[j].z+.75))); q+=1.-h; } return q/float(N); }
vec3 tone(vec3 c){ c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
float lens(){ vec2 q=(s-uView.xy)/uView.zw; return 1.-.30*smoothstep(.45,1.5,length(q*vec2(.9,1.))); }
`;
const TABLE = HEAD + /* glsl */`uniform vec3 uTable; uniform float uSolid;
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
void main(){ vec3 p=vec3(s.x,-3.6,(-3.6*C-s.y)/S); float l=sun(p,-1,true,30); vec2 w=max(max(vec2(-1.-p.x,-17.-p.z),vec2(p.x-uCab.x-1.,p.z-.4)),0.); float ao=1.-.62*exp(-length(w)/2.6);
  float pool=mix(1.22,.62,smoothstep(-.9,1.1,dot((s-uView.xy)/uView.zw,vec2(.62,-.42)))); vec3 c=uTable*(vec3(1.05,1.,.93)*l*1.02*pool+vec3(.30,.335,.38)*ao*(.75+.25*l));
  c+=uTable*vec3(.20,.10,.03)*exp(-length(w)/9.)*.5*l; c*=.985+.03*n2(p.xz*9.);                                              // oak throws a little warmth on the paper
  float g=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; if(uSolid>.5) o=vec4(tone(c*lens())+g,1.); else o=vec4(0.,0.,0.,(1.-l*mix(.6,1.,ao))*.42); }`;
const LAYER = HEAD + /* glsl */`uniform sampler2D tPic,tDepth,tWords; uniform vec4 uDeep; uniform vec3 uTint; uniform int uKind,uMe; uniform float uLift,uHot,uExp;
// uDeep: 0 fixed distance, 1 read from the map; the offset; how much further in this layer is than when it was rendered
void main(){ vec4 c=texture(tPic,t); float a=c.a; if(uKind==3){ a=c.r*smoothstep(-.1,.35,uDeep.y)*.93; o=vec4(tone(vec3(.012,.009,.010)+uTint*.02)*a,a); return; }
  if(uDeep.w>0.) a*=smoothstep(0.,uDeep.w,k.x); if(a<.004) discard; vec3 v=pow(min(c.rgb/c.a,1.),vec3(2.2))/1.06; v=v/(1.012-v)*uExp;
  float z=uDeep.x>.5?texture(tDepth,t).r*30.-uDeep.z:uDeep.y; float px=fwidth(s.y);
  if(uKind==1){ a*=smoothstep(-px,px,z/S); float e=smoothstep(-2.5,8.,z)/max(.05,smoothstep(-2.5,8.,z+uDeep.z)); v*=mix(1.,e,.8)*smoothstep(-.3,1.6,z); }
  vec3 p=uKind==0?vec3(s.x,s.y/C,0.):vec3(s.x,(s.y+z*S)/C,z); if(uKind!=1){ float l=sun(p,uMe,false,20); v*=mix(vec3(.30,.33,.38),vec3(1.),l); }
  v*=uTint*(1.+uHot)*mix(1.14,.80,smoothstep(-.9,.9,dot((s-uView.xy)/uView.zw,vec2(.8,-.45)))); float g=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; o=vec4((tone(v*lens())+g)*a,a); }`;

const CSS = `
@font-face{font-family:"Drawer Nav";src:url("${url('dmmono.woff2')}") format("woff2");font-weight:400;font-display:block}
.dn{position:relative;overflow:hidden;overflow:clip;font-family:"Drawer Nav",ui-monospace,monospace;-webkit-user-select:none;user-select:none}
.dn canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.dn nav,.dn ul,.dn li{margin:0;padding:0;list-style:none}
.dn button,.dn a{position:absolute;box-sizing:border-box;margin:0;padding:0;border:0;background:none;color:transparent;font:inherit;text-decoration:none;outline:0;cursor:pointer;overflow:hidden;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.dn button.dn-front{touch-action:manipulation}
.dn a:focus-visible,.dn button:focus-visible{outline:3px solid #14232c;outline-offset:-1px;border-radius:7px;box-shadow:inset 0 0 0 5px #fffdf6}
.dn.flat{background:#b4c6cf;color:#24170d;overflow:auto;padding:24px}.dn.flat button,.dn.flat a{position:static;color:inherit;display:block;width:100%;min-height:48px;padding:0 18px;text-align:left}.dn.flat>nav>ul{max-width:420px;margin:auto}.dn.flat .dn-front{background:#c99a5b;border-top:1px solid #e4bf8a;box-shadow:0 2px 6px #0004}.dn.flat a{background:#f4e8cd;line-height:48px;border-top:1px solid #cdbb94}`;
const LINEAR = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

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
 * options: { sections: [{ label, links: [{ label, href }] }], current: href, compact=false, menuLabel='Menu', backLabel='All sections', label='Main',
 *            table='#a9bfca' ('none' leaves the page visible behind the cabinet), papers=[...'#rrggbb'], open: index to start with }
 * Up to 6 sections with up to 9 links each. events: drawer-nav:open { index, label }, drawer-nav:close, drawer-nav:choose { href, label } (cancel it to route yourself)
 */
export function mount(element, options = {}) {
  const o = { sections: [], current: '', compact: false, menuLabel: 'Menu', backLabel: 'All sections', label: 'Main', table: '#a9bfca', papers: ['#f3dfb4', '#eab9a0', '#b9cfae', '#b3cbe0', '#f0cd6a', '#d6c3e0'], open: -1, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const uid = `dn-${Math.random().toString(36).slice(2, 8)}`; element.classList.add('dn'); const css = make('style'); css.textContent = CSS; const nav = make('nav'), top = make('ul'); nav.setAttribute('aria-label', o.label); nav.append(top); element.append(css, nav);
  let dead = false, stage = null, wake = () => {}, changed = () => {};
  /** A drawer: its button, its list, and what is written on the cards in it. */
  const same = h => !!o.current && h === o.current, linksOf = (s, i) => s.links.slice(0, 9).map(l => ({ ...l, paper: i }));
  const drawers = o.compact ? [{ label: o.menuLabel, paper: 0, level: -1 }] : o.sections.slice(0, 6).map((s, i) => ({ label: s.label, paper: i, items: linksOf(s, i) }));
  const level = d => d.level < 0 ? o.sections.slice(0, 9).map((s, i) => ({ label: s.label, paper: i, go: i })) : [{ label: o.backLabel, paper: 0, go: -1, back: true }, ...linksOf(o.sections[d.level], d.level).slice(0, 8)];
  let active = -1;
  drawers.forEach((d, i) => {
    d.i = i; const li = make('li'); d.btn = make('button', 'dn-front', d.label); d.btn.type = 'button'; d.list = make('ul'); d.list.id = `${uid}-${i}`; d.list.hidden = true; d.btn.setAttribute('aria-expanded', 'false'); d.btn.setAttribute('aria-controls', d.list.id); li.append(d.btn, d.list); top.append(li); fill(d);
    on(d.btn, 'click', () => { if (d.ate) { d.ate = false; return; } set(active === i ? -1 : i); });
    on(d.btn, 'keydown', e => { const k = e.key, n = drawers.length; if (k === 'ArrowDown') { e.preventDefault(); set(i); d.links[0]?.focus(); } else if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); drawers[(i + (k === 'ArrowRight' ? 1 : n - 1)) % n].btn.focus(); } });
  });
  function fill(d) {
    if (o.compact) d.items = level(d); d.links = d.items.map((it, k) => { const own = it.go !== undefined, a = make(own ? 'button' : 'a', '', it.label); if (own) { a.type = 'button'; } else { a.href = it.href; if (same(it.href)) a.setAttribute('aria-current', 'page'); } it.el = a; it.now = same(it.href) || (own && !it.back && o.sections[it.go].links.some(l => same(l.href)));
      on(a, 'click', e => { if (own) { d.level = it.go; const from = it.back; fill(d); changed(d); set(d.i); (from ? d.links[0] : d.links[1] ?? d.links[0]).focus({ preventScroll: true }); return; } if (!element.dispatchEvent(new CustomEvent('drawer-nav:choose', { detail: { href: it.href, label: it.label }, bubbles: true, cancelable: true }))) e.preventDefault(); });
      on(a, 'keydown', e => { const n = d.links.length, to = { ArrowDown: (k + 1) % n, ArrowUp: k - 1, Home: 0, End: n - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); (d.links[to] ?? d.btn).focus({ preventScroll: true }); });
      on(a, 'pointerenter', () => { it.hover = true; wake(); }); on(a, 'pointerleave', () => { it.hover = false; wake(); }); on(a, 'focus', () => { it.hover = true; wake(); }); on(a, 'blur', () => { it.hover = false; wake(); }); return a; });
    d.list.replaceChildren(...d.links.map(a => { const li = make('li'); li.append(a); return li; })); d.list.setAttribute('aria-label', o.compact && d.level >= 0 ? o.sections[d.level].label : d.label);
  }
  function set(i, quiet) { if (i === active || dead) return; const was = drawers[active], d = drawers[i]; active = i; if (was) { was.btn.setAttribute('aria-expanded', 'false'); was.list.hidden = true; } if (d) { d.btn.setAttribute('aria-expanded', 'true'); d.list.hidden = false; } wake(); if (!quiet) element.dispatchEvent(new CustomEvent(d ? 'drawer-nav:open' : 'drawer-nav:close', { detail: d ? { index: i, label: d.label } : {}, bubbles: true })); }
  on(element, 'keydown', e => { if (e.key === 'Escape' && active >= 0) { const d = drawers[active]; set(-1); d.btn.focus({ preventScroll: true }); } });
  on(document, 'pointerdown', e => { if (active >= 0 && !e.composedPath().some(n => n === nav)) set(-1); });
  const api = { open: i => set(clamp(i | 0, 0, drawers.length - 1)), close: () => set(-1), get active() { return active; }, destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); nav.remove(); element.classList.remove('dn', 'flat'); delete element.dataset.ready; } };
  const plain = () => element.classList.add('flat');
  try { stage = build(); } catch (e) { console.warn('drawer-nav: no WebGL, showing a plain list', e); plain(); }
  if (o.open >= 0) set(Math.min(o.open, drawers.length - 1), true);
  return api;

  function build() {
    const canvas = document.createElement('canvas'), solid = o.table !== 'none'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: !solid, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); element.insertBefore(canvas, nav); if (solid) element.style.backgroundColor = o.table;
    const FILES = ['carcass', 'fronts', 'shell', 'depth', 'cardL', 'cardR'], imgs = {}; let P = {}, T = {}, up = false, vao;
    const program = (v, f) => { const p = gl.createProgram(), loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); const at = n => loc[n] ??= gl.getUniformLocation(p, n); return { p, at, U(n, ...v) { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); return this; }, I(n, v) { const k = at(n); if (k) gl.uniform1i(k, v); return this; } }; };
    const tex = src => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    function setup() { P = { table: program(VERT, TABLE), layer: program(VERT, LAYER) }; vao = gl.createVertexArray(); for (const f of FILES) if (imgs[f]) T[f] = tex(imgs[f]); }
    /** One line of type as ink on nothing: width and height in cm of paper. */
    function words(text, w, h, size, mark) { const k = 42, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w * k; c.height = h * k; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; let s = size * k; do { g.font = `${s}px "Drawer Nav",ui-monospace,monospace`; s *= .97; } while (g.measureText(text).width > c.width * .96 && s > size * k * .55); const wide = g.measureText(text).width; if (wide > c.width * .96) { while (text.length > 3 && g.measureText(`${text}…`).width > c.width * .96) text = text.slice(0, -1); text += '…'; } g.fillText(text, c.width / 2, c.height * .52); if (mark) { const m = Math.min(wide, c.width * .96); g.fillRect((c.width - m) / 2, c.height * .84, m, k * .11); } return tex(c); }
    function print(d) { if (!d.name) d.name = words(d.label, 11, 2.9, 1.62); const said = it => it.back ? `‹ ${it.label}` : it.label, one = Math.max(.86, Math.min(1.2, ...d.items.map(it => 7.7 / (said(it).length * .6)))); d.items.forEach(it => { it.ink = words(said(it), 8.1, 1.95, one, it.now); }); /* one size of type to a drawer; this face is .6 wide */ }

    /* ---- the cabinet that suits the space: how many drawers side by side, and how big a centimetre is ---- */
    const pace = pacer(30, false); let vw = 1, vh = 1, cols = 1, rows = 1, cm = 10, pan = 0, panv = 0, ox = 0, oy = 0;
    function layout() { const n = drawers.length; let best = 0; for (let c = 1; c <= Math.min(3, n); c++) { const r = Math.ceil(n / c), w = (c * CW + 3.4) / (vw < 600 ? .96 : .86), h = (r * RH + 6) * C + 17.5 * S + 6.5, k = Math.min(vw / w, vh * .93 / h) * .72 ** (c * r - n); if (k > best) { best = k; cols = c; rows = r; cm = Math.min(vw / w, vh * .93 / h, 30); } } drawers.forEach((d, i) => { d.c = i % cols; d.r = rows - 1 - Math.floor(i / cols); }); spare = []; for (let i = n; i < cols * rows; i++) spare.push({ c: i % cols, r: rows - 1 - Math.floor(i / cols), e: 0, i }); ox = cols * CW / 2; oy = ((rows * RH + 2.35) * C + 17.5 * S - 3.6 * C) / 2 - 2.2; }
    let spare = [];
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); layout(); }

    /* ---- weight ---- */
    const card = (it, k) => { it.y = 0; it.yv = 0; it.f = 0; it.fv = 0; it.up = 0; it.s = Math.sin(k * 12.9 + 1) * .5 + .5; };
    drawers.forEach(d => { d.e = 0; d.v = 0; d.a = 0; d.gone = []; d.items.forEach(card); });
    changed = d => { d.gone = []; d.items.forEach((it, k) => { card(it, k); it.y = calm.matches ? 0 : -9 - k * .5; }); if (up) print(d); sig = ''; wake(); };
    let t = 0, hold = null, knock = 0, knockv = 0, sig = '';
    function step(dt) {
      t += dt; const soft = calm.matches, n = 4, h = dt / n; for (const d of drawers) { const go = active === d.i ? OUT : 0; for (let i = 0; i < n; i++) {
        const v0 = d.v; let F; if (hold?.d === d) F = (clamp(hold.want, -.2, OUT + .6) - d.e) * 420 - d.v * 34; else F = soft ? (go - d.e) * 220 - d.v * 30 : clamp((go - d.e) * 46, -300, 300) - d.v * 7.4; // runs on greased rails, pushed no harder than a hand would
        d.v += F * h; d.e += d.v * h; if (d.e > OUT) { d.e = OUT; if (d.v > 0) { if (d.v > 6) knockv -= d.v * .010; d.v *= d.v > 9 ? -.24 : 0; } } if (d.e < 0) { d.e = 0; if (d.v < 0) { if (d.v < -6) knockv += -d.v * .02; d.v *= d.v < -9 ? -.16 : 0; } } d.a = (d.v - v0) / h;
        d.items.forEach((it, k) => { const front = d.items.some((x, j) => j < k && x.hover), rest = it.hover ? -4 : front ? -7 : 0; it.fv += (-(it.f - rest) * (170 + 60 * it.s) - it.fv * (9 + 4 * it.s) + (soft ? 0 : clamp(d.a, -900, 900) * (.85 + .4 * it.s))) * h; it.f = clamp(it.f + it.fv * h, -16, 15); const lift = it.hover ? .75 : it.now ? .30 : 0; it.yv += ((lift - it.y) * 190 - it.yv * 19) * h; it.y += it.yv * h; }); } }
      const d = drawers[active]; const need = d ? Math.max(0, -((d.r * RH - .2) * C - (OUT + 2.4) * S - oy) * cm - vh / 2 + 14) / cm : 0; for (let i = 0; i < n; i++) { knockv += (-knock * 900 - knockv * 34) * h; knock += knockv * h; panv += ((need - pan) * 60 - panv * 15) * h; pan += panv * h; }
    }
    const lively = () => !!hold || Math.abs(panv) > .05 || Math.abs(knockv) > .05 || drawers.some(d => Math.abs(d.v) > .05 || Math.abs((active === d.i ? OUT : 0) - d.e) > .05 || (d.e > .1 && d.items.some(it => Math.abs(it.fv) > .6 || Math.abs(it.yv) > .06)));

    /* ---- picture ---- */
    const gap = d => Math.min(3.55, 20 / Math.max(1, d.items.length - .4));
    const depthOf = (d, k) => d.e - 3 - (d.items.length - 1 - k) * gap(d); // the first link stands at the back, so the list reads from the top down
    function render() {
      if (gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const view = [ox, oy - pan + knock * .4, vw / cm / 2, vh / cm / 2], W = cols * CW, H = rows * RH, out = drawers.filter(d => d.e > .6).sort((a, b) => b.e - a.e).slice(0, 3), open = new Float32Array(9); out.forEach((d, j) => open.set([d.c * CW, d.r * RH, d.e], j * 3));
      for (const p of [P.table, P.layer]) { gl.useProgram(p.p); p.U('uView', ...view).U('uCab', W, H, 0, 0); gl.uniform3fv(p.at('uOpen'), open); }
      gl.useProgram(P.table.p); P.table.U('uBox', view[0] - view[2], view[0] + view[2], view[1] - view[3], view[1] + view[3]).U('uTable', ...LINEAR(solid ? o.table : '#ffffff')).U('uSolid', solid ? 1 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const p = P.layer; gl.useProgram(p.p); p.I('tPic', 0).I('tDepth', 1).U('uExp', .92); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.depth); gl.activeTexture(gl.TEXTURE0);
      let had = null; const part = (pic, box, uv, kind, me = -1, deep = [0, 0, 0, 0], tint = [1, 1, 1], hot = 0) => { if (had !== pic) gl.bindTexture(gl.TEXTURE_2D, had = pic); p.U('uBox', ...box).U('uUv', ...uv).I('uKind', kind).I('uMe', me).U('uDeep', ...deep).U('uTint', ...tint).U('uHot', hot); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const cut = (w, a) => [(a[0] - w[0]) / (w[1] - w[0]), (a[1] - w[0]) / (w[1] - w[0]), (a[2] - w[2]) / (w[3] - w[2]), (a[3] - w[2]) / (w[3] - w[2])], K = WIN.carcass, L = .3, rowsIn = [[K[2], -L, K[2], -L]]; // screen from, to; picture from, to
      for (let r = 0; r < rows; r++) { const q = r === rows - 1 ? 1 : 0; rowsIn.push([r * RH * C - L, (r + 1) * RH * C - L, q * RH * C - L, (q + 1) * RH * C - L]); } rowsIn.push([H * C - L, H * C + K[3] - 2 * RH * C, 2 * RH * C - L, K[3]]);
      const colsIn = [[-3, 0, -3, 0], ...Array.from({ length: cols }, (_, c) => { const q = c === cols - 1 && cols > 1 ? 1 : 0; return [c * CW, (c + 1) * CW, q * CW, (q + 1) * CW]; }), [W, W + 3, 46, 49]]; if (cols === 1) colsIn[2] = [5, 26, 28, 49, .8]; // a single bay has no joint in its top: fade over to the right end of the picture
      for (const r of rowsIn) for (const c of colsIn) part(T.carcass, [c[0], c[1], r[0], r[1]], cut(K, [c[2], c[3], r[2], r[3]]), 0, -1, [0, 0, 0, c[4] ?? 0]);
      for (const d of [...drawers, ...spare].sort((a, b) => a.r - b.r)) {
        const X = d.c * CW, Y = d.r * RH, e = d.e, me = out.indexOf(d), dy = -e * S; // everything on the drawer moves down the screen as it comes out
        if (e > .15) { const w = WIN.shell; part(T.shell, [X + w[0], X + w[1], Y * C + w[2] + (OUT - e) * S, Y * C + w[3] + (OUT - e) * S], [0, 1, 0, 1], 1, me, [1, 0, OUT - e, 0]);
          d.items.forEach((it, k) => { const z = depthOf(d, k); it.z = z; if (z < -.2) return; const left = k % 2 === 0, w = WIN.card, x = X + CW / 2, tilt = LEAN + it.f * Math.PI / 180, q = Math.cos(EL - tilt) / Math.cos(EL - LEAN), foot = (Y + 1.6 + it.y) * C - z * S, dim = smooth(-2, 7, z) / smooth(-2, 7, z + OUT - e);
            part(left ? T.cardL : T.cardR, [x + w[0], x + w[1], foot + w[2] * q, foot + w[3] * q], [0, 1, 0, 1], 1, me, [0, z, 0, 0], paper[it.paper % paper.length].map(v => v * (.55 + .45 * dim) * (1 - it.f * .012) * (.93 + .10 * it.s)), it.hover ? .10 : 0);
            const u = Math.cos(EL - tilt), mid = foot + 7.0 * u; it.at = [x + (left ? -4.6 : 4.6), (Y + 1.6) * C - z * S + 7.0 * Math.cos(EL - LEAN), 8.7, 2.15 * Math.cos(EL - LEAN)]; /* the link stays put while its card rises, or the pointer would fall off it */ if (it.ink) part(it.ink, [x + (left ? -8.65 : .55), x + (left ? -.55 : 8.65), mid - .97 * u, mid + .97 * u], [0, 1, 0, 1], 3, me, [0, z, 0, 0], paper[it.paper % paper.length]); }); }
        const q = (d.i * 3 + (d.i >> 2)) % 4, qc = q & 1, qr = q >> 1, F = WIN.fronts, y0 = -L, y1 = RH * C - L + .02; part(T.fronts, [X, X + CW, Y * C + y0 + dy, Y * C + y1 + dy], cut(F, [qc * CW, (qc + 1) * CW, qr * RH * C + y0, qr * RH * C + y1]), 2, me, [0, e + .75, 0, 0], [1, 1, 1], d.hot ? .06 : 0);
        d.sy = Y * C + dy; if (d.name) { const m = (Y + RH / 2 + 1.3) * C - (e + .81) * S; part(d.name, [X + CW / 2 - 5.5, X + CW / 2 + 5.5, m - 1.45 * C, m + 1.45 * C], [0, 1, 0, 1], 3, me, [0, 9, 0, 0], [1, 1, 1]); }
      }
      // real buttons and links go where their picture is
      const X = x => (x - view[0]) * cm + vw / 2, Yp = y => vh / 2 - (y - view[1]) * cm, put = (n, x0, x1, y0, y1) => { const k = `${X(x0).toFixed(1)},${Yp(y1).toFixed(1)},${((x1 - x0) * cm).toFixed(1)},${((y1 - y0) * cm).toFixed(1)}`; if (n._at === k) return; n._at = k; const [a, b, c, d] = k.split(','); n.style.cssText = `left:${a}px;top:${b}px;width:${c}px;height:${d}px`; };
      for (const d of drawers) { put(d.btn, d.c * CW + .7, (d.c + 1) * CW - .7, d.sy + .05, d.sy + 7.9); d.btn.style.zIndex = d.r + (d.e > 1 ? 10 : 0); if (active === d.i) d.items.forEach(it => { if (it.at) { put(it.el, it.at[0] - 4.35, it.at[0] + 4.35, it.at[1] - Math.max(it.at[3] / 2, 0), it.at[1] + it.at[3] / 2); it.el.style.zIndex = 20; } }); }
    }
    const paper = o.papers.map(LINEAR);

    /* ---- hands: pull a drawer by its front ---- */
    drawers.forEach(d => { on(d.btn, 'pointerenter', () => { d.hot = true; if (d.e < .5 && !calm.matches && active !== d.i) d.v += 9; wake(); }); on(d.btn, 'pointerleave', () => { d.hot = false; wake(); });
      on(d.btn, 'pointerdown', e => { if (e.button || e.pointerType === 'touch') return; hold = { d, id: e.pointerId, y: e.clientY, from: d.e, want: d.e, moved: false, first: true }; });
      on(d.btn, 'pointermove', e => { if (hold?.d !== d || hold.id !== e.pointerId) return; const m = (e.clientY - hold.y) / cm / S; if (!hold.moved && Math.abs(e.clientY - hold.y) < 6) return; if (!hold.moved) { hold.moved = true; try { d.btn.setPointerCapture(e.pointerId); } catch {} } hold.want = hold.from + m; wake(); });
      const drop = e => { if (hold?.d !== d) return; const h = hold; hold = null; if (h.moved) { d.ate = true; setTimeout(() => { d.ate = false; }, 60); if (e.type === 'pointerup') { const end = d.e + d.v * .18; set(end > OUT / 2 ? d.i : active === d.i ? -1 : active); } } wake(); }; on(d.btn, 'pointerup', drop); on(d.btn, 'pointercancel', drop); });

    /* ---- clock: nothing moves on its own here, so nothing is drawn at rest ---- */
    let raf = 0, last = 0, seen = true, manual = false, quiet = 0, moved = -1e4;
    function frame(now) { raf = requestAnimationFrame(frame); if (lively()) moved = now; const go = now - moved < 700, raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, go)) resize(); step(Math.min(raw, 1 / 20)); render(); quiet = go ? 0 : quiet + 1; if (quiet > 3 && pace.calm) { cancelAnimationFrame(raf); raf = 0; } }
    on(element, 'pointermove', () => { if (raf && !pace.calm) moved = performance.now(); }); // do not sharpen between two gestures
    wake = () => { quiet = 0; const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
    function ready() { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    setup(); Promise.all([document.fonts.load('40px "Drawer Nav"'), ...FILES.map(f => new Promise((ok, no) => { const m = new Image(); m.onload = () => { imgs[f] = m; ok(); }; m.onerror = no; m.src = url(`${f}.webp`); }))]).then(() => { if (dead || gl.isContextLost()) return; for (const f of FILES) T[f] = tex(imgs[f]); drawers.forEach(print); ready(); }).catch(e => { if (dead) return; console.warn('drawer-nav: parts missing, showing a plain list', e); stage.destroy(); stage = null; plain(); });
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); wake(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    const bare = f => { element.classList.toggle('flat', f); [...nav.querySelectorAll('button,a')].forEach(n => { n.style.cssText = ''; n._at = ''; }); };
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; bare(true); wake(); }); on(canvas, 'webglcontextrestored', () => { bare(false); setup(); drawers.forEach(d => { d.name = null; print(d); }); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); if (!pace.calm) { pace.scale = 1; resize(); } for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); element.style.backgroundColor = ''; } };
  }
}

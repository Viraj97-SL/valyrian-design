// Quill and ink: a signature pad. A feather follows the pointer and lays real wet ink on laid paper.
//
//   mount(el, { label: 'Sign here', name, ink: '#1d2440', width: 1, tools: true, fileName: 'signature' })
//   events: quill-ink:change {empty, typed}  quill-ink:clear
//   api: isEmpty, undo(), clear(), type(name), toSVG(), toPNG(), strokes
//
// The trick: ink is three layers in one texture. Film lying on top (it shines, and has a meniscus), ink moving through
// the fibres (it creeps along them), and ink that has bound to the paper (it stays). Each frame moves a little from one to the
// next, so glisten, soak, feathering and drying are one process and not four effects.
import * as THREE from '../_shared/three.module.min.js'

const { clamp, smoothstep } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2
const PW = 3.2, PH = 2.0, TW = 2048, TH = 1280, LINE = -.42          // sheet size, ink texture size, height of the signing line
const NIB = .72                                                     // the angle a cut nib is held at: thick one way, thin the other

/* ------------------------------------------------------------------------------ shaders */
const NOISE = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);}
float g2(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); vec4 a=6.2831*vec4(h1(i),h1(i+vec2(1,0)),h1(i+vec2(0,1)),h1(i+vec2(1,1))); return .5+.72*mix(mix(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1,0)),u.x),mix(dot(vec2(cos(a.z),sin(a.z)),f-vec2(0,1)),dot(vec2(cos(a.w),sin(a.w)),f-vec2(1,1)),u.x),u.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*g2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+1.7; a*=.5;} return s; }\n`
const FSV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
// laid paper: fine lines from the mould's wires, wider chain lines across them, felt marks, and long loose fibres
const PAPER = `precision highp float; varying vec2 vUv; ${NOISE}
float fibre(vec2 p,float k){ float m=0.; vec2 i=floor(p); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 q=i+vec2(x,y); if(h1(q+k)>.5) continue; vec2 c=q+vec2(h1(q+k+1.),h1(q+k+2.)); float a=h1(q+k+3.)*6.283; vec2 d=p-c; d+=vec2(d.y,-d.x)*dot(d,d)*(h1(q+k+4.)-.5)*1.4; float u=dot(d,vec2(cos(a),sin(a))), v=dot(d,vec2(-sin(a),cos(a))); m=max(m,smoothstep(.055,.0,abs(v))*smoothstep(.9,.5,abs(u))); } return m; }
void main(){ vec2 p=(vUv-.5)*vec2(${PW.toFixed(1)},${PH.toFixed(1)}); vec2 w=p+(vec2(fb(p*2.),fb(p*2.+5.))-.5)*.02; float laid=.5+.5*cos(w.y*330.); laid*=.55+.45*fb(p*6.); float chain=exp(-pow((fract(w.x/.33+.5)-.5)*.33/.0055,2.));
  float f=max(fibre(p*20.,1.),fibre(p*27.+3.,9.)); float h=laid*.0011-chain*.0012+(fb(p*7.)-.5)*.0085+(fb(p*46.)-.5)*.0042+f*.0010; gl_FragColor=vec4(h,f,fb(p*3.+40.)*.6+fb(p*30.)*.4,laid*.6+chain); }`
const LEATHER = `precision highp float; varying vec2 vUv; ${NOISE} void main(){ vec2 p=(vUv-.5)*vec2(9.,6.); vec2 q=p*46.+(vec2(fb(p*9.),fb(p*9.+4.))-.5)*4.; vec2 i=floor(q),f=fract(q); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec2 o=g+.5+.42*sin(6.28*vec2(h1(i+g),h1(i+g+7.)))-f; float d=length(o); if(d<a){ b=a; a=d; } else if(d<b) b=d; } float cell=smoothstep(.0,.30,b-a); float pit=smoothstep(.12,.0,length(fract(p*9.+vec2(fb(p*5.),0.))-.5)); float h=cell*.0026*(.5+fb(p*3.))+(fb(p*4.)-.5)*.030+(fb(p*26.)-.5)*.006; gl_FragColor=vec4(h,cell,fb(p*1.5+3.),fb(p*22.)); }`
const SLOPE = `precision highp float; varying vec2 vUv; uniform sampler2D src; uniform float px; float g(ivec2 q){ return texelFetch(src,clamp(q,ivec2(0),textureSize(src,0)-1),0).r; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(src,q,0); vec2 s=vec2(g(q+ivec2(1,0))-g(q-ivec2(1,0)),g(q+ivec2(0,1))-g(q-ivec2(0,1)))*px*.5; gl_FragColor=vec4(s,t.g,t.b); }`
// r film on top, g ink on the move in the paper, b ink bound for good, a how much ever lay here (the dark rim of a dried pool)
const SOAK = `precision highp float; varying vec2 vUv; uniform sampler2D src,paper; uniform float dt,keep,turn; void main(){ ivec2 q=ivec2(gl_FragCoord.xy), z=textureSize(src,0)-1; vec4 c=texelFetch(src,q,0); vec4 pp=texture2D(paper,vUv); float K0=.10+.7*pp.b+1.3*smoothstep(.48,.72,pp.a); vec4 acc=vec4(0.); float M=c.g;
  for(int i=0;i<4;i++){ ivec2 o=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1); if(turn>.5) o=ivec2(o.x-o.y,o.x+o.y); float w=turn>.5?1.2:2.; // straight neighbours one step, diagonal the next
    float n=texelFetch(src,clamp(q+o,ivec2(0),z),0).g; vec4 pn=texture2D(paper,vUv+vec2(o)/vec2(z+1)); // it creeps where fibres join two cells
    float k=min(1.2,min(K0,.10+.7*pn.b+1.3*smoothstep(.48,.72,pn.a))); float flow=(n-M)*k*w; acc.x+=flow*step(.012,max(n,M)); }
  float s=min(dt*6.,.10); M+=acc.x*s; float drink=min(c.r,(.16+.30*c.r)*dt*(.7+.7*pp.a)); float W=c.r-drink; M+=drink; float fix=M*(1.-exp(-dt*.75)); M-=fix; gl_FragColor=vec4(max(W,0.),max(M,0.),c.b+fix,max(c.a*(1.-.0*dt),c.r))*keep; }`

/* -------------------------------------------------------------------------------- mount */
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

export function mount(element, options = {}) {
  const o = { label: 'Sign here', name: '', ink: '#1d2440', width: 1, tools: true, fileName: 'signature', fallback: new URL('./still.webp', import.meta.url).href, words: {}, ...options }
  const words = { undo: 'Undo', clear: 'Clear', svg: 'SVG', png: 'PNG', type: 'Type instead', draw: 'Draw instead', yourName: 'Your name', save: 'Save as', ...o.words }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'); let dead = false
  const url = f => new URL(f, import.meta.url), root = document.createElement('div'); root.className = 'quill-ink'
  root.innerHTML = `<style>
  @font-face{font-family:"Quill Signature";src:url("${url('./signature.woff2')}") format("woff2")}@font-face{font-family:"Quill Labels";src:url("${url('./labels.woff2')}") format("woff2");font-display:block}
  .quill-ink{position:absolute;inset:0;overflow:hidden;background:#40220f;font-family:"Quill Labels",Georgia,serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  .quill-ink canvas.view,.quill-ink canvas.plain,.quill-ink>img{position:absolute;inset:0;width:100%;height:100%;display:block}.quill-ink .pad{position:absolute;touch-action:none;cursor:none;outline:0}
  .quill-ink .bar{position:absolute;left:50%;transform:translateX(-50%);bottom:max(10px,2.6vh);display:flex;align-items:center;justify-content:center;gap:2px;white-space:nowrap;color:#fff1da;font-size:clamp(15px,1.25vw + 8px,20px)}
  .quill-ink:not(.flat)::after{content:'';position:absolute;inset:auto 0 0;height:max(96px,17vh);pointer-events:none;background:linear-gradient(#1a0b0300,#1a0b03b8 55%,#1a0b03d0)}.quill-ink .bar{z-index:1}
  .quill-ink .bar button{font:inherit;color:inherit;background:none;border:0;min-height:44px;min-width:44px;padding:0 .7em;cursor:pointer;border-radius:5px;text-shadow:0 -1px 1px #1d0d04;transition:color .2s,opacity .2s}
  .quill-ink .bar button:hover{color:#fff6e4}.quill-ink .bar button:active{transform:translateY(1px)}.quill-ink .bar button:disabled{opacity:.75;cursor:default}
  .quill-ink .bar :focus-visible{outline:2px solid #ffe3b4;outline-offset:-3px}.quill-ink .bar i{width:1px;height:1.1em;background:#f6dfbd50;margin:0 .35em}
  .quill-ink .bar input{font:inherit;width:9.5em;min-height:40px;box-sizing:border-box;color:#2a1a0d;background:#f3e7cf;border:0;border-radius:4px;padding:0 .7em;box-shadow:inset 0 1px 3px #3a200e90}
  .quill-ink [hidden]{display:none!important}.quill-ink .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .quill-ink.flat .pad{background:#f1e8d5;cursor:crosshair;box-shadow:0 8px 30px #2008}
  @media(max-width:560px){.quill-ink .bar{gap:0}.quill-ink .bar button{padding:0 .42em}.quill-ink .bar i{margin:0 .1em}}
  </style><div class="pad" role="img"></div><div class="bar" role="group"><button type="button" data-a="undo"></button><button type="button" data-a="clear"></button><i></i><button type="button" data-a="mode"></button><input type="text" maxlength="40" autocomplete="name" hidden><i></i><button type="button" data-a="svg"></button><button type="button" data-a="png"></button></div><p class="sr" role="status"></p><input type="hidden">`
  element.append(root); const pad = root.querySelector('.pad'), bar = root.querySelector('.bar'), typed = bar.querySelector('input'), live = root.querySelector('[role=status]'), hidden = root.querySelector('input[type=hidden]'), B = Object.fromEntries([...bar.querySelectorAll('button')].map(b => [b.dataset.a, b]))
  B.undo.textContent = words.undo; B.clear.textContent = words.clear; B.mode.textContent = words.type; B.svg.textContent = words.svg; B.png.textContent = words.png; B.svg.setAttribute('aria-label', `${words.save} SVG`); B.png.setAttribute('aria-label', `${words.save} PNG`); typed.placeholder = words.yourName; typed.setAttribute('aria-label', words.yourName); bar.setAttribute('aria-label', o.label); bar.hidden = !o.tools; if (o.name) hidden.name = o.name
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x })

  /* ------------------------------------------------------------------- what was written */
  let strokes = [], cur = null, name = '', view = null          // a stroke is a list of [x, y, half-width] on the sheet
  const empty = () => !strokes.length && !name
  function changed(say) { const e = empty(); B.undo.disabled = B.clear.disabled = B.svg.disabled = B.png.disabled = e; pad.setAttribute('aria-label', `${o.label}. ${name ? `Signed as ${name}.` : e ? 'Empty. Draw with a pointer, or use “' + words.type + '” to sign with the keyboard.' : 'Signed.'}`); if (o.name) hidden.value = e ? '' : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg()); if (say) live.textContent = say; if (say !== null) element.dispatchEvent(new CustomEvent('quill-ink:change', { bubbles: true, detail: { empty: e, typed: name } })) }
  const S = 500, X = x => +((x + PW / 2) * S).toFixed(1), Y = y => +((PH / 2 - y) * S).toFixed(1)
  function outline(s) { // the pen's edge, both sides, as one closed path
    if (s.length < 2) { const [x, y, r] = s[0]; return `M${X(x - r)} ${Y(y)}a${+(r * S).toFixed(1)} ${+(r * S).toFixed(1)} 0 1 0 ${+(2 * r * S).toFixed(1)} 0a${+(r * S).toFixed(1)} ${+(r * S).toFixed(1)} 0 1 0 ${-(2 * r * S).toFixed(1)} 0z` }
    const L = [], R = []; let nx = 0, ny = 1; for (let i = 0; i < s.length; i++) { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-5) { nx = -(b[1] - a[1]) / l; ny = (b[0] - a[0]) / l } const [x, y, r] = s[i]; L.push([X(x + nx * r), Y(y + ny * r)]); R.push([X(x - nx * r), Y(y - ny * r)]) }
    const e = s.at(-1)[2] * S, st = s[0][2] * S; return 'M' + L.map(p => p.join(' ')).join('L') + `A${e.toFixed(1)} ${e.toFixed(1)} 0 0 1 ${R.at(-1).join(' ')}L` + R.reverse().slice(1).map(p => p.join(' ')).join('L') + `A${st.toFixed(1)} ${st.toFixed(1)} 0 0 1 ${L[0].join(' ')}z` }
  let font64 = ''
  const blots = s => { let r = s[0]; for (const p of s) if (p[2] > r[2]) r = p; return r }
  function svg() { const t = typeBox(name), body = name ? `<style>@font-face{font-family:"Whisper";src:url(data:font/woff2;base64,${font64}) format("woff2")}</style><text x="${X(t.x)}" y="${Y(LINE + .06)}" font-family="'Whisper',cursive" font-size="${(t.size * S).toFixed(0)}">${name.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</text>` : strokes.map(s => `<path d="${outline(s)}"/>` + (blots(s)[2] > .022 ? `<circle cx="${X(blots(s)[0])}" cy="${Y(blots(s)[1])}" r="${(blots(s)[2] * S).toFixed(1)}"/>` : '')).join(''); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW * S} ${PH * S}" width="${PW * S}" height="${PH * S}" fill="${o.ink}">${body}</svg>` }
  const ruler = document.createElement('canvas').getContext('2d')
  function typeBox(n) { ruler.font = '100px "Quill Signature"'; const w = Math.max(1, ruler.measureText(n || 'x').width) / 100, size = Math.min(1.05, 2.45 / w); return { size, w: w * size, x: -Math.min(1.24, w * size / 2 + .12) } }
  function paint(g, k) { g.save(); g.scale(k, k); g.fillStyle = o.ink; if (name) { const t = typeBox(name); g.font = `${t.size * S}px "Quill Signature"`; g.fillText(name, X(t.x), Y(LINE + .06)) } else for (const s of strokes) { g.fill(new Path2D(outline(s))); for (const [x, y, r] of s) { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, TAU); g.fill() } } g.restore() }
  async function toPNG({ scale = 2, background = null } = {}) { await document.fonts.load('100px "Quill Signature"').catch(() => {}); const c = document.createElement('canvas'); c.width = PW * S * scale; c.height = PH * S * scale; const g = c.getContext('2d'); if (background) { g.fillStyle = background; g.fillRect(0, 0, c.width, c.height) } paint(g, scale); return new Promise(r => c.toBlob(r, 'image/png')) }
  function save(blob, ext) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = `${o.fileName}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); live.textContent = `Saved as ${ext.toUpperCase()}` }
  let typeWait = 0, typeTurn = 0
  async function type(n, now) { n = n.replace(/\s+/g, ' ').trimStart(); clearTimeout(typeWait); const turn = ++typeTurn; if (!font64) { try { const b = new Uint8Array(await (await fetch(url('./signature.woff2'))).arrayBuffer()); let t = ''; for (const x of b) t += String.fromCharCode(x); font64 = btoa(t) } catch { font64 = '' } } await document.fonts.load('100px "Quill Signature"').catch(() => {}); if (dead || turn !== typeTurn) return; const go = () => { const was = name; name = n.trimEnd(); strokes = []; if (name !== was) { view?.typed(name, was); changed(name ? '' : 'Cleared') } }; if (now) go(); else typeWait = setTimeout(go, 420) }
  function undo() { if (name) return clear(); if (!strokes.length) return; strokes.pop(); view?.redraw(); changed('Last stroke removed') }
  function clear() { if (empty()) return; strokes = []; name = ''; typed.value = ''; typeTurn++; clearTimeout(typeWait); view?.redraw(); changed('Cleared'); element.dispatchEvent(new CustomEvent('quill-ink:clear', { bubbles: true })) }
  function mode(t) { typed.hidden = !t; B.mode.textContent = t ? words.draw : words.type; for (const k of ['undo', 'svg', 'png']) B[k].hidden = t && innerWidth < 560; if (t) typed.focus({ preventScroll: true }); else B.mode.focus({ preventScroll: true }) }
  on(B.undo, 'click', undo); on(B.clear, 'click', clear); on(B.mode, 'click', () => mode(typed.hidden)); on(B.svg, 'click', () => save(new Blob([svg()], { type: 'image/svg+xml' }), 'svg')); on(B.png, 'click', async () => save(await toPNG(), 'png'))
  on(typed, 'input', () => type(typed.value)); on(typed, 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); type(typed.value, true) } else if (e.key === 'Escape') mode(false) })
  on(root, 'keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target !== typed) { e.preventDefault(); undo() } })

  /* --------------------------------------------------- the pen: from pointer to ink on paper */
  const pen = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, sp: 0, r: .01, down: false, still: 0, seen: false, t: 0, pressure: 0 }
  const base = .0128 * o.width
  let ink = () => {} // ink(ax, ay, ar, bx, by, br): lay film along one short piece
  function press(x, y, pr) { name = ''; if (typed.value) typed.value = ''; Object.assign(pen, { x, y, sx: x, sy: y, mx: x, my: y, vx: 0, vy: 0, sp: 0, down: true, still: 0, r: base * .7, pressure: pr }); cur = [[x, y, pen.r]]; if (view?.wasTyped) view.redraw(); strokes.push(cur); ink(x, y, pen.r, x, y, pen.r) }
  function trace(x, y, dt, pr) { // smooth the hand a little, find the width from speed and nib angle, join by curves
    if (!pen.down) return; pen.x = x; pen.y = y; pen.pressure = pr; const k = .55, nx = pen.sx + (x - pen.sx) * k, ny = pen.sy + (y - pen.sy) * k, dx = nx - pen.sx, dy = ny - pen.sy, d = Math.hypot(dx, dy); if (d < .0012) return
    const sp = d / Math.max(dt, .002); pen.sp += (sp - pen.sp) * .35; pen.still = 0
    const across = Math.abs(Math.sin(Math.atan2(dy, dx) - NIB)), force = pr > 0 && pr !== .5 ? .55 + pr * .9 : 1, want = base * force * (.34 + 1.02 * across) * (.52 + .95 / (1 + pen.sp * .55)), r0 = pen.r; pen.r += (want - pen.r) * .30
    const ax = pen.mx, ay = pen.my, bx = (pen.sx + nx) / 2, by = (pen.sy + ny) / 2, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .010)); let [lx, ly, lr] = cur.at(-1)
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, px = u * u * ax + 2 * u * t * pen.sx + t * t * bx, py = u * u * ay + 2 * u * t * pen.sy + t * t * by, r = r0 + (pen.r - r0) * t; ink(lx, ly, lr, px, py, r); cur.push([px, py, r]); lx = px; ly = py; lr = r }
    pen.vx = dx / Math.max(dt, .004); pen.vy = dy / Math.max(dt, .004); pen.mx = bx; pen.my = by; pen.sx = nx; pen.sy = ny
  }
  function rest(dt) { // a pen left standing lets its ink run out: the blot grows with the root of time
    if (!pen.down) return; pen.still += dt; if (pen.still > .05) { const [a, b, c] = cur.at(-1), d = Math.hypot(pen.x - a, pen.y - b); if (d > .002) { ink(a, b, c, pen.x, pen.y, pen.r); cur.push([pen.x, pen.y, pen.r]); pen.sx = pen.mx = pen.x; pen.sy = pen.my = pen.y } } if (pen.still < .22) return; const [x, y] = cur.at(-1), t = pen.still - .22, r = Math.min(.058, base * (1.05 + 1.9 * Math.sqrt(t))); if (r > cur.at(-1)[2] + .0004) { cur.push([x, y, r]); ink(x, y, r, x, y, r, true); pen.r = Math.max(pen.r, base) } }
  function lift() { if (!pen.down) return; pen.down = false; const s = Math.hypot(pen.vx, pen.vy); if (s > .5 && cur.length > 3) { const l = Math.min(.05, s * .010), [x, y, r] = cur.at(-1); let lx = x, ly = y, lr = r; for (let i = 1; i <= 5; i++) { const t = i / 5, px = x + pen.vx / s * l * t, py = y + pen.vy / s * l * t, q = r * (1 - t * .85); ink(lx, ly, lr, px, py, q); cur.push([px, py, q]); lx = px; ly = py; lr = q } } cur = null; changed('') }

  const api = { get isEmpty() { return empty() }, get strokes() { return strokes.map(s => s.map(p => [...p])) }, undo, clear, type: n => type(n, true), toSVG: svg, toPNG, element: pad }
  changed(null)
  const canvas = document.createElement('canvas'); canvas.className = 'view'; canvas.setAttribute('aria-hidden', 'true')
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }) } catch { /* no WebGL */ }
  let drain = () => {}, sheetAt, onMove = () => {}
  const pointers = () => {
    let id = null, last = 0; const waiting = []
    // moves only take a note; the pen, the ink and the picture each move on once per frame, however many events arrive
    drain = () => { for (const [cx, cy, t, pr] of waiting) { const [x, y] = sheetAt({ clientX: cx, clientY: cy }); trace(x, y, (t - last) / 1000, pr); last = t } waiting.length = 0 }
    on(pad, 'pointerdown', e => { if (e.button || id !== null) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); id = e.pointerId; last = e.timeStamp; const [x, y] = sheetAt(e); if (!typed.hidden) mode(false); press(x, y, e.pointerType === 'pen' ? e.pressure : 0); onMove(e, true) })
    on(pad, 'pointermove', e => { if (id === e.pointerId) { const list = e.getCoalescedEvents?.(); for (const q of list?.length ? list : [e]) waiting.push([q.clientX, q.clientY, q.timeStamp, q.pointerType === 'pen' ? q.pressure : 0]); if (!renderer) drain() } onMove(e) })
    const up = e => { if (id !== e.pointerId) return; id = null; drain(); lift(); onMove(e, false, e.pointerType !== 'mouse') }; on(pad, 'pointerup', up); on(pad, 'pointercancel', up); on(pad, 'pointerleave', e => { if (id === null) onMove(e, false, true) })
  }
  if (!renderer) { // plain sheet, plain canvas, same pen
    root.classList.add('flat'); Object.assign(pad.style, { left: '6%', right: '6%', top: '8%', bottom: 'max(84px,16%)' }); const c = document.createElement('canvas'); c.className = 'plain'; c.width = PW * S; c.height = PH * S; pad.append(c); const g = c.getContext('2d'); c.style.objectFit = 'contain'
    const base_ = () => { g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#6b5a4270'; g.fillRect(X(-1.2), Y(LINE), 2.4 * S, 2); g.font = '40px "Quill Labels",Georgia,serif'; g.textAlign = 'center'; g.fillText(o.label, X(0), Y(LINE - .16)); g.textAlign = 'start' }
    view = { redraw() { base_(); paint(g, 1) }, typed() { this.redraw() } }; ink = (a, b, r, x, y, q) => { g.fillStyle = o.ink; const n = Math.max(1, Math.hypot(x - a, y - b) / .002 | 0); for (let i = 0; i <= n; i++) { const t = i / n; g.beginPath(); g.arc(X(a + (x - a) * t), Y(b + (y - b) * t), (r + (q - r) * t) * S, 0, TAU); g.fill() } }
    sheetAt = e => { const r = pad.getBoundingClientRect(), k = Math.min(r.width / PW, r.height / PH); return [(e.clientX - r.left - r.width / 2) / k, (r.height / 2 - (e.clientY - r.top)) / k] }; document.fonts.load('40px "Quill Labels"').finally(() => view.redraw()); view.redraw(); pointers(); return Object.assign(api, { destroy() { dead = true; ac.abort(); root.remove() } }) }
  root.prepend(canvas)

  /* ------------------------------------------------------------------------------ scene */
  const trash = [], own = x => (trash.push(x), x)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = true
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 1, 30)
  const qs = new THREE.Scene(), qc = new THREE.Camera(), quad = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2))); quad.frustumCulled = false; qs.add(quad)
  const run = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc) }
  const fsm = (f, u) => new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })
  const half = (w, h, x) => own(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...x })), mip = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }
  const paperRT = half(TW, TH, mip), leatherRT = half(2048, 1365, mip)
  function bake() { for (const [f, w, h, rt, span] of [[PAPER, TW, TH, paperRT, PW], [LEATHER, 2048, 1365, leatherRT, 9]]) { const raw = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), a = fsm(f, {}), b = fsm(SLOPE, { src: { value: raw.texture }, px: { value: w / span } }); run(a, raw); run(b, rt); raw.dispose(); a.dispose(); b.dispose() } renderer.setRenderTarget(null) }
  bake()

  function studio() { // morning room: a tall barred window beyond the desk, so wet ink facing it flashes; a warm wall behind you
    const s = new THREE.Scene(), g0 = new THREE.SphereGeometry(20, 32, 16); s.add(new THREE.Mesh(g0, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; float bx(vec2 p,vec2 s,float f){ vec2 q=smoothstep(s+f,s-f,abs(p)); return q.x*q.y; } void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.20,.15,.11),vec3(.34,.32,.30),n.z*.5+.5); vec3 a=normalize(vec3(-.34,.62,.70)), r=normalize(cross(vec3(0,0,1),a)), u=cross(a,r); float z=dot(n,a); if(z>0.){ vec2 p=vec2(dot(n,r),dot(n,u))/z; float w=bx(p,vec2(.30,.44),.02)*(1.-.92*bx(vec2(p.x,0.),vec2(.016,1.),.008))*(1.-.92*bx(vec2(0.,abs(p.y)-.15),vec2(1.,.012),.008)); c+=vec3(1.,.97,.91)*9.*w; } c+=vec3(1.,.75,.5)*.8*smoothstep(.75,.95,dot(n,normalize(vec3(.8,-.5,.5)))); gl_FragColor=vec4(c,1.); }` })))
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .004).texture; g.dispose(); g0.dispose(); return t }
  scene.environment = own(studio()); scene.environmentIntensity = .75

  // the ink texture and what moves it
  let A = half(TW, TH, { minFilter: THREE.LinearFilter }), C = half(TW, TH, { minFilter: THREE.LinearFilter }), wet = 0, fade = 0
  const soak = own(fsm(SOAK, { src: { value: null }, paper: { value: paperRT.texture }, dt: { value: 0 }, keep: { value: 1 }, turn: { value: 0 } })), box = [1, 1, 0, 0] // only the part of the sheet that is wet is worked on
  const damp = (a, b, c, d) => { box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], b); box[2] = Math.max(box[2], c); box[3] = Math.max(box[3], d) }, ever = () => { used.set(Math.min(used.x, box[0] - .02), Math.min(used.y, box[1] - .02), Math.max(used.z, box[2] + .02), Math.max(used.w, box[3] + .02)) }, dried = () => { box.splice(0, 4, 1, 1, 0, 0) }
  const flow = (dt, keep = 1) => { soak.uniforms.src.value = A.texture; soak.uniforms.dt.value = dt; soak.uniforms.keep.value = keep; soak.uniforms.turn.value = 1 - soak.uniforms.turn.value; const x = Math.max(0, Math.floor(box[0] * TW) - 24), y = Math.max(0, Math.floor(box[1] * TH) - 24), x1 = Math.min(TW, Math.ceil(box[2] * TW) + 24), y1 = Math.min(TH, Math.ceil(box[3] * TH) + 24); if (x1 <= x || y1 <= y) return; C.scissorTest = true; C.scissor.set(x, y, x1 - x, y1 - y); run(soak, C); C.scissorTest = false; [A, C] = [C, A] }
  // pieces of line, as soft capsules; overlapping pieces take the deeper of the two, so joins do not show
  const CAP = 600, ia = new Float32Array(CAP * 4), ib = new Float32Array(CAP * 4), segG = own(new THREE.InstancedBufferGeometry()); segG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); segG.setIndex([0, 1, 2, 0, 2, 3]); segG.setAttribute('a', new THREE.InstancedBufferAttribute(ia, 4)); segG.setAttribute('b', new THREE.InstancedBufferAttribute(ib, 4)); let queued = 0
  const segM = own(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, vertexShader: `attribute vec4 a,b; varying vec2 p; varying vec4 va,vb; void main(){ va=a; vb=b; vec2 d=b.xy-a.xy; float l=length(d); d=l>1e-6?d/l:vec2(1.,0.); float r=max(a.z,b.z)*1.35+.006; p=(a.xy+b.xy)*.5+d*position.x*(l*.5+r)+vec2(-d.y,d.x)*position.y*r; gl_Position=vec4(p/vec2(${(PW / 2).toFixed(2)},${(PH / 2).toFixed(2)}),0.,1.); }`,
    fragmentShader: `varying vec2 p; varying vec4 va,vb; uniform sampler2D paper; ${NOISE} void main(){ vec2 d=vb.xy-va.xy; float t=clamp(dot(p-va.xy,d)/max(dot(d,d),1e-9),0.,1.); float r=mix(va.z,vb.z,t); vec4 pp=texture2D(paper,p/vec2(${PW.toFixed(1)},${PH.toFixed(1)})+.5); float e=length(p-va.xy-d*t)-r; e+=(g2(p*150.)-.5)*r*.16+(g2(p*34.)-.5)*r*.24*va.w; float in_=smoothstep(.0011,-.0011,e); float x=clamp(-e/max(r,.001),0.,1.); float dome=.45+.55*smoothstep(0.,.9,x); float W=in_*dome*clamp(.55+r*26.,.6,1.5); gl_FragColor=vec4(W,0.,0.,W); }`, uniforms: { paper: { value: paperRT.texture } } })), segMesh = new THREE.Mesh(segG, segM), segS = new THREE.Scene(); segMesh.frustumCulled = false; segS.add(segMesh)
  function flush() { if (!queued) return; segG.instanceCount = queued; segG.attributes.a.needsUpdate = segG.attributes.b.needsUpdate = true; renderer.autoClear = false; renderer.setRenderTarget(A); renderer.render(segS, qc); renderer.autoClear = true; queued = 0; wet = 9 }
  ink = (ax, ay, ar, bx, by, br, blot) => { if (queued >= CAP) flush(); const k = queued++ * 4; ia.set([ax, ay, ar, blot ? 1 : 0], k); ib.set([bx, by, br, 0], k); damp((Math.min(ax, bx) - ar - br) / PW + .5, (Math.min(ay, by) - ar - br) / PH + .5, (Math.max(ax, bx) + ar + br) / PW + .5, (Math.max(ay, by) + ar + br) / PH + .5); wake() }
  // a typed name: the font is a mask, uncovered from left to right just behind the nib
  const LEAN = .62, MID = (LINE + .25) / PH + .5, lean = v => (v - MID) * PH / PW * LEAN // the uncovering edge slopes with the letters
  const maskC = document.createElement('canvas'); maskC.width = TW; maskC.height = TH; const maskT = own(new THREE.CanvasTexture(maskC)); maskT.generateMipmaps = false; maskT.minFilter = THREE.LinearFilter
  const maskM = own(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { m: { value: maskT }, a: { value: 0 }, b: { value: 0 } }, vertexShader: FSV, fragmentShader: `varying vec2 vUv; uniform sampler2D m; uniform float a,b; void main(){ float x=vUv.x-(vUv.y-${MID.toFixed(4)})*${(PH / PW * LEAN).toFixed(4)}; if(x<a||x>b) discard; vec2 e=vec2(1.6/${TW}.,1.6/${TH}.); float c=texture2D(m,vUv).a, s=c; for(int i=0;i<8;i++){ float t=float(i)*.785; s+=texture2D(m,vUv+e*2.*vec2(cos(t),sin(t))).a; } float W=smoothstep(.35,.65,c)*(.45+.75*pow(s/9.,1.5)); gl_FragColor=vec4(W,0.,0.,W); }` }))
  let script = null, band = [0, 1] // the heights the typed name spans
  const uncover = (a, b) => { damp(Math.max(0, a + lean(band[0])), band[0], Math.min(1, b + lean(band[1])), band[1]); maskM.uniforms.a.value = a; maskM.uniforms.b.value = b; renderer.autoClear = false; run(maskM, A); renderer.autoClear = true; wet = 9 }
  function setMask(n) { const g = maskC.getContext('2d'), k = TW / (PW * S); g.clearRect(0, 0, TW, TH); paint(g, k); maskT.needsUpdate = true; const d = g.getImageData(0, 0, TW, TH).data, path = []; let top = TH, low = 0, py = Y(LINE + .1) * k; for (let x = 0; x < TW; x += 3) { let best = null, y0 = -1; for (let y = 0; y <= TH; y++) { const f = y < TH && d[(y * TW + clamp(Math.round(x + lean(1 - y / TH) * TW), 0, TW - 1)) * 4 + 3] > 100; if (f) { if (y < top) top = y; if (y > low) low = y } if (f && y0 < 0) y0 = y; if (!f && y0 >= 0) { const m = (y0 + y) / 2; if (best === null || Math.abs(m - py) < Math.abs(best - py)) best = m; y0 = -1 } } if (best !== null) { py = best; path.push([x / TW, PH / 2 - py / TH * PH]) } } band = [1 - low / TH, 1 - top / TH]; return path }
  function replay() { queued = 0; for (const s of strokes) for (let i = 0; i < s.length; i++) { const a = s[Math.max(0, i - 1)], b = s[i], bl = i && a[0] === b[0] && a[1] === b[1]; ink(...a, ...b, bl) } flush(); if (name) { setMask(name); uncover(-1, 2) } }
  function wipe() { used.set(1, 1, 0, 0); renderer.setClearColor(0, 0); for (const t of [A, C]) { renderer.setRenderTarget(t); renderer.clear() } renderer.setRenderTarget(null); dried() }
  function redraw(quick) { // old ink lifts off, what is left is laid again and dried at once
    script = null; view.wasTyped = !!name; if (quick || reduce.matches) { wipe(); replay(); for (let i = 0; i < 20; i++) flow(.22); wet = 0; ever(); dried(); fade = 0 } else { fade = 1; damp(0, 0, 1, 1) } wake() }
  view = { redraw, wasTyped: false, typed(n, was) { view.wasTyped = !!n; const more = n && was && n.startsWith(was) && typeBox(n).x === typeBox(was).x; if (!more) { wipe(); fade = 0 } if (!n) { script = null; redraw(); return } const path = setMask(n); if (reduce.matches || !path.length) { uncover(-1, 2); for (let i = 0; i < 20; i++) flow(.22); wet = 0; ever(); dried(); wake(); return } script = { path, i: 0, at: more ? script?.at ?? path[0][0] - .002 : path[0][0] - .002 }; if (more && !script.done) { const w0 = typeBox(was); script.at = Math.min(script.at || 1, (X(w0.x + w0.w) / (PW * S)) - .03); } wake() } }

  // the sheet: deckled edge, corners that have learnt to curl
  const inkU = { value: null }, used = new THREE.Vector4(1, 1, 0, 0) // the part of the sheet with any ink on it
  { const nx = 128, ny = 80, g = new THREE.PlaneGeometry(PW, PH, nx, ny), p = g.attributes.position, uv = g.attributes.uv, rag = (t, k) => { let s = 0; for (const [f, a] of [[1.7, .010], [5.3, .007], [13.1, .005], [31, .004]]) s += Math.sin(t * f * 3.1 + k * 7.3 + f) * a; return s }
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const ex = Math.pow(Math.abs(x) / (PW / 2), 24), ey = Math.pow(Math.abs(y) / (PH / 2), 18); x += rag(y, x > 0 ? 1 : 2) * ex; y += rag(x, y > 0 ? 3 : 4) * ey; const c1 = Math.max(0, (x + y) - 1.92), c2 = Math.max(0, (-x - y) - 2.15), c3 = Math.max(0, (x - y) - 2.02); p.setXYZ(i, x, y, .010 + c1 * c1 * .42 + c2 * c2 * .75 + c3 * c3 * .55 + .004 * Math.sin(x * 2.1 + y)); uv.setXY(i, x / PW + .5, y / PH + .5) } g.computeVertexNormals()
    const inkCol = new THREE.Color(o.ink), absorb = V(-Math.log(Math.max(.004, inkCol.r)), -Math.log(Math.max(.004, inkCol.g)), -Math.log(Math.max(.004, inkCol.b)))
    const guide = document.createElement('canvas'); guide.width = 1600; guide.height = 1000; const gt = own(new THREE.CanvasTexture(guide)); gt.anisotropy = 4; const drawGuide = () => { const c = guide.getContext('2d'); c.clearRect(0, 0, 1600, 1000); c.fillStyle = '#000'; let x = X(-1.2); c.globalAlpha = .5; for (; x < X(1.2); x += 3) c.fillRect(x, Y(LINE) + Math.sin(x * .013) * .8, 3, 2.2); c.globalAlpha = 1; c.font = '52px "Quill Labels",Georgia,serif'; c.textAlign = 'center'; c.letterSpacing = '1px'; c.fillText(o.label, 800, Y(LINE - .18)); c.lineWidth = 1.5; c.strokeText(o.label, 800, Y(LINE - .18)); gt.needsUpdate = true; wake() }; document.fonts.load('44px "Quill Labels"').finally(() => { if (!dead) drawGuide() })
    const m = own(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide, envMapIntensity: 1 })); m.onBeforeCompile = s => { Object.assign(s.uniforms, { ink: inkU, paper: { value: paperRT.texture }, guide: { value: gt }, absorb: { value: absorb }, used: { value: used } })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 sUv; varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsUv=uv; vNM=normalMatrix;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 sUv; varying mat3 vNM; uniform sampler2D ink,paper,guide; uniform vec3 absorb; uniform vec4 used; vec4 I,P; float film; vec2 men;')
        .replace('#include <color_fragment>', `vec2 fw_=fwidth(sUv)*.33, fe=fw_*2.7; I=vec4(0.); men=vec2(0.); bool written=all(greaterThan(sUv,used.xy))&&all(lessThan(sUv,used.zw)); if(written) I=(texture2D(ink,sUv+fw_)+texture2D(ink,sUv-fw_)+texture2D(ink,sUv+vec2(fw_.x,-fw_.y))+texture2D(ink,sUv+vec2(-fw_.x,fw_.y)))*.25; P=texture2D(paper,sUv); film=smoothstep(.015,.10,I.r); vec2 e=max(2.2/vec2(${TW}.,${TH}.),fe); if(I.r>.004) men=vec2(texture2D(ink,sUv+vec2(e.x,0.)).r-texture2D(ink,sUv-vec2(e.x,0.)).r,texture2D(ink,sUv+vec2(0.,e.y)).r-texture2D(ink,sUv-vec2(0.,e.y)).r);
          vec3 c=mix(vec3(.80,.715,.555),vec3(.90,.835,.70),smoothstep(.25,.75,P.a)); c=mix(c,c*vec3(.95,.90,.82),P.b*.35); vec2 ed=min(sUv,1.-sUv)*vec2(${PW.toFixed(1)},${PH.toFixed(1)}); float el=min(ed.x,ed.y); c*=mix(vec3(.86,.78,.66),vec3(1.),smoothstep(-.02,.30,el+(P.a-.5)*.2)); c=mix(c,vec3(.95,.90,.80),smoothstep(.016,.0,el)*.6);
          if(abs(sUv.y-.225)<.09) c=mix(c,vec3(.050,.022,.008),min(1.,texture2D(guide,sUv).a*1.7)*(.90+.10*P.a));
          float bound=I.b+I.g; float rim=smoothstep(.0,.5,I.a)*(1.-smoothstep(.5,.95,I.a)); float dens=bound*(.86+.42*P.a)*(1.+.25*rim)+I.r*1.6; dens*=.62+.75*smoothstep(.2,.8,P.a); c*=exp(-absorb*min(dens*1.02,1.4)); diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float damp=smoothstep(.02,.4,I.g); float roughnessFactor=mix(mix(.92,.55,damp*.8),.085,film);')
        .replace('#include <normal_fragment_maps>', 'vec3 sl=vec3(-P.rg*mix(1.15,.06,film),0.)+vec3(-men*.85*film,0.); normal=normalize(normal+vNM*sl*(gl_FrontFacing?1.:-1.));')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(.35,1.9,film); material.specularF90=mix(.3,1.,film);') }
    const sheet = new THREE.Mesh(own(g), m); sheet.castShadow = sheet.receiveShadow = true; scene.add(sheet) }

  { const m = own(new THREE.MeshStandardMaterial({ roughness: .55, envMapIntensity: .8 })); m.onBeforeCompile = s => { s.uniforms.tA = { value: leatherRT.texture }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xy; vNM=normalMatrix;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying mat3 vNM; uniform sampler2D tA; vec4 A;').replace('#include <color_fragment>', 'A=texture2D(tA,vP/vec2(9.,6.)+.5); vec3 c=mix(vec3(.085,.036,.016),vec3(.215,.098,.042),smoothstep(.25,.75,A.a)); c*=.80+.25*A.b; c*=mix(1.25,.62,smoothstep(-2.,2.4,vP.x-vP.y)); vec2 q=abs(vP)-vec2(1.6,1.0); float d=length(max(q,0.))+min(max(q.x,q.y),0.); c*=1.-.55*exp(-max(d,0.)/.045); diffuseColor.rgb=c;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.40,A.b);').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vNM*vec3(-A.rg*.9,0.));') }
    const d = new THREE.Mesh(own(new THREE.PlaneGeometry(9, 6)), m); d.position.z = -.004; d.receiveShadow = true; scene.add(d) }

  /* ------------------------------------------------------------------------------ quill */
  const quill = new THREE.Group(); scene.add(quill); const QL = 2.05, bendU = { value: new THREE.Vector2() }, timeU = { value: 0 }
  const spine = s => V(.17 * s * s - .05 * s, s * QL, -.055 * Math.sin(s * 2.6))
  const FLEX = 'uniform vec2 bend; uniform float qt; vec3 flex(vec3 p){ float k=clamp(p.y/2.05,0.,1.); p.xz+=bend*k*k; p.z+=.006*k*k*sin(qt*1.7+p.x*9.); return p; }\n'
  const flexed = s => { Object.assign(s.uniforms, { bend: bendU, qt: timeU }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FLEX).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=flex(transformed);') }
  { // vane: rows run along the barbs, so one number names a barb
    const nu = 220, nv = 16, pos = [], uv = [], ix = [], wid = (s, side) => { const u = clamp((s - .27) / .73, 0, 1); return (side > 0 ? .250 : .135) * Math.pow(Math.sin(Math.pow(u, .62) * Math.PI * .5 + .001), .75) * Math.pow(1 - Math.pow(u, 5.5), .5) + .0005 }
    for (const side of [-1, 1]) { const o0 = pos.length / 3; for (let i = 0; i <= nu; i++) { const s = .27 + .73 * i / nu, c = spine(s), t = spine(Math.min(1, s + .002)).sub(spine(Math.max(0, s - .002))).normalize(), w = wid(s, side); for (let j = 0; j <= nv; j++) { const v = j / nv, x = side * v * w; pos.push(c.x + t.y * x + t.x * v * v * w * 1.15, c.y - t.x * x + t.y * (v * .55 + v * v * .55) * w * 1.15, c.z + .010 + (.16 * v - .62 * v * v) * w); uv.push(s, side * v) } } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o0 + i * (nv + 1) + j, b = a + nv + 1; side > 0 ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1) } }
    const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals()
    const cut = `float barbA(vec2 b){ float v=abs(b.y), sd=b.y>0.?1.:7.; float s=b.x*(b.y>0.?1.:1.07); float a=1.; float n=g2(vec2(s*19.,sd)), n2=g2(vec2(s*64.,sd+3.)); float split=smoothstep(.020,.0,abs(n-.5)*(.30-.10*v)-.012*(v-.42)*1.6)*smoothstep(.42,.60,v); a*=1.-split; float len=1.-.10*n2-.05*h1(vec2(floor(s*620.),sd)); a*=smoothstep(len,len-.05,v); float down=smoothstep(.36,.29,b.x); a*=mix(1.,smoothstep(.35,.6,h1(vec2(floor(s*300.),sd))+.35*(1.-v)),down); return a; }\n`
    const m = own(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .58, side: THREE.DoubleSide, transparent: true, alphaTest: .02, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(.8, .75, .65), envMapIntensity: .9 })); m.onBeforeCompile = s => { flexed(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv; vNM=normalMatrix;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; varying mat3 vNM; ' + NOISE + cut).replace('#include <color_fragment>', `float v=abs(bUv.y), s=bUv.x; diffuseColor.a*=barbA(bUv); float wob=(g2(vec2(s*30.,bUv.y*3.))-.5)*.035+(g2(vec2(s*160.,bUv.y*2.))-.5)*.012; float bar=smoothstep(.36,.60,.5+.5*sin((s+wob-v*.035*sign(bUv.y))*62.)); bar*=smoothstep(.30,.42,s); vec3 pale=mix(vec3(.47,.40,.30),vec3(.66,.60,.50),g2(vec2(s*40.,v*4.))), dark=mix(vec3(.030,.018,.012),vec3(.105,.062,.036),g2(vec2(s*90.,v*3.))); vec3 c=mix(pale,dark,bar*(.97-.22*smoothstep(.6,1.,v))); c=mix(c,vec3(.66,.60,.50),smoothstep(.36,.29,s)); float b1=.5+.5*sin(s*2200.); float fw=fwidth(s*2200.); c*=mix(1.,.58+.62*b1,smoothstep(2.4,.8,fw)); c*=.70+.55*g2(vec2(s*260.,v*2.5)); c*=mix(.62,1.,smoothstep(.0,.10,v)); diffuseColor.rgb=c;`)
        .replace('#include <normal_fragment_maps>', 'float bw=(g2(vec2(bUv.x*330.,1.))-.5); normal=normalize(normal+vNM*vec3(.10,.45,0.)*bw*.55);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.90,.74)*.12; // light through the barbs') }
    const dm = own(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })); dm.onBeforeCompile = s => { flexed(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; ' + NOISE + cut).replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\nif(barbA(bUv)<.4) discard;') }
    const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.customDepthMaterial = dm; x.frustumCulled = false; x.renderOrder = 2; quill.add(x) }
  { // shaft: horn-clear barrel, then pith, tapering to a hair; the end is cut to a nib
    const n = 200, k = 20, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const s = Math.pow(i / n, 1.25), c = spine(s), r = (s < .30 ? .0265 : .0265 * Math.pow(1 - (s - .30) / .70, .8) + .0012) * Math.min(1, .30 + s * 26), cutK = smoothstep(s, .030, .062); for (let j = 0; j <= k; j++) { const a = j / k * TAU, ca = Math.cos(a), sa = Math.sin(a), nib = Math.min(1, .10 + s * 15); let px = ca * r * (s < .062 ? Math.max(nib, 0) : 1), pz = sa * r; if (pz > 0 && s < .062) pz *= cutK * .98 - .02; if (s > .30) pz *= .82; pos.push(c.x + px, c.y, c.z + pz); uv.push(s, j / k) } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) }
    const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals()
    const m = own(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .26, clearcoat: .6, clearcoatRoughness: .15, side: THREE.DoubleSide })); m.onBeforeCompile = s => { flexed(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbUv=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 bUv; ' + NOISE).replace('#include <color_fragment>', 'float s=bUv.x; vec3 c=mix(vec3(.72,.53,.29),vec3(.90,.84,.72),smoothstep(.10,.42,s)); c*=.82+.36*g2(vec2(s*14.,bUv.y*22.)); float stain=smoothstep(.095,.055,s+(g2(vec2(bUv.y*9.,s*30.))-.5)*.05); c=mix(c,vec3(.012,.013,.022),stain*.96); float slit=smoothstep(.0022,.0006,abs(bUv.y-.75)*.12)*step(s,.075); c*=1.-slit*.8; diffuseColor.rgb=c;') }
    const dm = own(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })); dm.onBeforeCompile = flexed; const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.customDepthMaterial = dm; x.frustumCulled = false; quill.add(x) }

  const sun = new THREE.DirectionalLight(0xfff0d6, 3.3); sun.position.set(-3.1, 3.4, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.0, bottom: -1.9, near: 1, far: 10 }); sun.shadow.radius = 3.2; sun.shadow.bias = -.0012; sun.shadow.normalBias = .004; scene.add(sun)

  /* ----------------------------------------------------------------------------- finish */
  const hdr = half(4, 4, { depthBuffer: true, samples: 4 }), g1 = half(4, 4), g2 = half(4, 4)
  const pass = f => own(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, g: { value: null }, d: { value: new THREE.Vector2() }, s: { value: 0 } }, vertexShader: FSV, fragmentShader: 'varying vec2 vUv; uniform sampler2D t,g; uniform vec2 d; uniform float s;\n' + f }))
  const bright = pass('void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(t,vUv+d*(vec2(i%2,i/2)*2.-1.)).rgb,vec3(6.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.5,3.,l),1.); }')
  const blur = pass('void main(){ vec3 c=texture2D(t,vUv).rgb; float w=1.; for(int i=1;i<8;i++){ float k=exp(-float(i*i)/18.); c+=(texture2D(t,vUv+d*float(i)).rgb+texture2D(t,vUv-d*float(i)).rgb)*k; w+=2.*k; } gl_FragColor=vec4(c/w,1.); }')
  const final = pass('float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} void main(){ vec3 k=texture2D(t,vUv).rgb+texture2D(g,vUv).rgb*.25; vec2 q=vUv-vec2(.44,.56); k*=.98-dot(q,q)*1.05; gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy+s)-.5)*.02; }')
  const draw = (m, t, rt) => { m.uniforms.t.value = t; run(m, rt) }

  /* ----------------------------------------------------------------- the quill's own weight */
  // at rest it lies across the top of the sheet; writing, it leans back from the stroke and its feather trails behind
  const home = { p: V(-.66, .28, .052), d: V(.945, .235, .052).normalize() }, aside = { p: V(-.86, .66, .060), d: V(.985, .085, .034).normalize() }, q = { p: home.p.clone(), v: V(0, 0, 0), d: home.d.clone(), dv: V(0, 0, 0), b: new THREE.Vector2(), bv: new THREE.Vector2(), want: V(0, 0, 0), active: false, down: false, roll: 0 }
  let time = 0; const lastP = V(0, 0, 0), wd = V(0, 0, 0), acc = V(0, 0, 0), ax = V(0, 0, 0), ay = V(0, 0, 0), az = V(0, 0, 0), m4 = new THREE.Matrix4()
  function step(dt) {
    time += dt; const act = q.active || script, touch = q.down || script; if (act) { q.want.z = touch ? .004 : .10; wd.set(.36, .64, .68) } else { const h = empty() ? home : aside; q.want.copy(h.p); wd.copy(h.d) }
    lastP.copy(q.p); const k = touch ? 2600 : act ? 520 : 38, c = touch ? 102 : act ? 40 : 11; acc.copy(q.want).sub(q.p).multiplyScalar(k).addScaledVector(q.v, -c); q.v.addScaledVector(acc, dt); q.p.addScaledVector(q.v, dt); if (q.p.z < .004) { q.p.z = .004; q.v.z = 0 }
    if (act) { wd.x -= clamp(q.v.x * .045, -.22, .22); wd.y -= clamp(q.v.y * .045, -.22, .22); wd.x += q.p.x * .05 } wd.normalize(); acc.copy(wd).sub(q.d).multiplyScalar(act ? 90 : 34).addScaledVector(q.dv, act ? -13 : -8.5); q.dv.addScaledVector(acc, dt); q.d.addScaledVector(q.dv, dt).normalize()
    // tip of the feather, seen from the hand: a light, whippy spring
    const lx = -(q.v.dot(ax)) * .10 - q.dv.dot(ax) * .10, lz = -(q.v.dot(az)) * .10 - q.dv.dot(az) * .10; q.bv.x += ((clamp(lx, -.3, .3) - q.b.x) * 170 - q.bv.x * 7.5) * dt; q.bv.y += ((clamp(lz, -.3, .3) - q.b.y) * 170 - q.bv.y * 7.5) * dt; q.b.addScaledVector(q.bv, dt)
    ay.copy(q.d); az.set(-.22, -.10, 1).addScaledVector(ay, -ay.dot(az)).normalize(); az.addScaledVector(ay, -az.dot(ay)).normalize(); ax.crossVectors(ay, az)
  }
  const pace = pacer(25); let W = 1, H = 1, raf = 0, last = 0, seen = true; const size = new THREE.Vector2()
  let skip = 0
  function advance(dt) {
    drain()
    if (script) { const s = script; s.at += dt * .30; while (s.i < s.path.length - 1 && s.path[s.i][0] < s.at) s.i++; const p = s.path[s.i]; q.want.x = (p[0] + lean(p[1] / PH + .5) - .5) * PW; q.want.y = p[1]; uncover((s.prev ?? s.at - .01) - .001, s.at); s.prev = s.at; if (s.at > s.path.at(-1)[0] + .004) { uncover(s.prev - .02, 2); script = null; q.active = false } }
    if (pen.down) rest(dt); flush(); const n = Math.max(1, Math.ceil(dt * 400)); for (let i = 0; i < n; i++) step(dt / n)
    if (fade > 0) { fade -= dt * 3.4; flow(.02, Math.exp(-dt * 13)); if (fade <= 0) { const keep = view.wasTyped; redraw(true); view.wasTyped = keep } }
    else if (wet > 0) { wet -= dt; skip += dt; if (skip > (pen.down || script ? .030 : .015)) { flow(Math.min(skip, .05)); skip = 0 } // one soak a frame at most, every other frame while the pen is down
      if (wet <= 0 && !pen.down) { ever(); dried() } }
  }
  function render() {
    m4.makeBasis(ax, ay, az); quill.quaternion.setFromRotationMatrix(m4); quill.position.copy(q.p); bendU.value.copy(q.b); timeU.value = reduce.matches ? 0 : time; inkU.value = A.texture; if (box[2] > box[0]) ever()
    renderer.setRenderTarget(hdr); renderer.render(scene, camera); bright.uniforms.d.value.set(1 / hdr.width, 1 / hdr.height); draw(bright, hdr.texture, g1); blur.uniforms.d.value.set(1.4 / g1.width, 0); draw(blur, g1.texture, g2); blur.uniforms.d.value.set(0, 1.4 / g1.height); draw(blur, g2.texture, g1)
    final.uniforms.g.value = g1.texture; final.uniforms.s.value = Math.floor(time * 24) % 97; draw(final, hdr.texture, null) }
  const lively = () => pen.down || script || fade > 0 || q.v.length() > .01 || q.dv.length() > .02 || q.bv.length() > .02
  function frame(now) { raf = 0; if (dead || !seen || document.hidden) return; const real = (now - (last || now)) / 1000, dt = Math.min(.05, real), busy = lively(); if (!busy && !pace.due(now)) { raf = requestAnimationFrame(frame); return } last = now; raf = -1 /* a wake() from in here must not start a second loop */; if (pace.tick(real, !!busy)) resize(); if (reduce.matches && !q.active && !script) { const h = empty() ? home : aside; q.p.copy(h.p); q.d.copy(h.d); q.v.set(0, 0, 0); q.dv.set(0, 0, 0) } advance(dt); render()
    if (!reduce.matches || lively() || wet > 0 || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0 }
  function wake() { if (!raf && !dead && seen && !document.hidden && renderer) { last = 0; raf = requestAnimationFrame(frame) } }
  const v3 = V(0, 0, 0)
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false); renderer.getDrawingBufferSize(size); hdr.setSize(size.x, size.y); g1.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4)); g2.setSize(g1.width, g1.height)
    const T = Math.tan(11 * Math.PI / 180), asp = W / H, d = Math.max(2.72 / (2 * T), 3.44 / (2 * T * asp)), el = .36, cy = -.10; camera.aspect = asp; camera.position.set(0, cy - Math.sin(el) * d, Math.cos(el) * d); camera.up.set(0, 1, 0); camera.lookAt(0, cy, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v3.set(x * PW / 2, y * PH / 2, 0).project(camera); const X_ = (v3.x + 1) / 2 * W, Y_ = (1 - v3.y) / 2 * H; x0 = Math.min(x0, X_); x1 = Math.max(x1, X_); y0 = Math.min(y0, Y_); y1 = Math.max(y1, Y_) } Object.assign(pad.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); wake() }
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), plane = new THREE.Plane(V(0, 0, 1), -.012), hit = V(0, 0, 0)
  sheetAt = e => { const b = root.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(nd, camera); ray.ray.intersectPlane(plane, hit); return [clamp(hit.x, -PW / 2 + .03, PW / 2 - .03), clamp(hit.y, -PH / 2 + .03, PH / 2 - .03)] }
  onMove = (e, down, leave) => { if (script) return; const [x, y] = sheetAt(e); q.want.x = x; q.want.y = y; q.down = pen.down; q.active = !leave; if (down) { q.p.set(x, y, Math.min(q.p.z, .02)); q.v.set(0, 0, 0) } wake() }
  pointers()
  on(document, 'visibilitychange', () => wake()); on(reduce, 'change', () => wake()); on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 1; canvas.style.visibility = 'hidden'; root.style.background = `center/cover url("${o.fallback}")` }); on(canvas, 'webglcontextrestored', () => { canvas.style.visibility = root.style.background = ''; bake(); const old = scene.environment; scene.environment = own(studio()); old.dispose(); raf = 0; redraw(true) })
  const ro = new ResizeObserver(() => resize()); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root); wipe(); step(.001); q.p.copy(home.p); q.v.set(0, 0, 0); resize()

  return Object.assign(api, {
    /** write a stroke from points [[x, y, seconds], ...] in sheet units; for stills and tests */
    write(points, keep) { let [x, y, t] = points[0]; press(x, y, 0); for (const p of points.slice(1)) { trace(p[0], p[1], p[2] - t, 0); t = p[2] } q.want.x = pen.sx; q.want.y = pen.sy; q.active = true; if (!keep) lift(); q.down = pen.down },
    /** move time on by s seconds, draw once and hold */
    hold(s = 0, rest_, coarse) { cancelAnimationFrame(raf); raf = 1; if (rest_) q.active = q.down = false; if (coarse) { for (let i = 0; i < s * 400; i++) step(1 / 400); for (let i = 0; i < 20; i++) flow(s / 20); wet = Math.max(0, wet - s) } else for (let i = 0; i < Math.round(s * 60); i++) advance(1 / 60); flush(); render(); return [strokes.length, name, wet.toFixed(1)].join(' ') },
    resume() { raf = 0; wake() },
    destroy() { dead = true; clearTimeout(typeWait); cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); trash.forEach(x => x.dispose?.()); renderer.dispose(); root.remove() }
  })
}

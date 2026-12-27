// Balance scales: a slider that shares one whole between two sides. Twenty coins, five parts each, in two hanging pans.
//
//   mount(el, { labels: ['Save', 'Spend'], value: 50, step: 5, total: 100, format: n => n + '%', name, sound: false })
//   value is the RIGHT side's share.  events: balance-scales:input {value, left}  balance-scales:change {value, left}
//
// The trick: the value is nothing but where the coins lie. Each coin counts only once it has landed, so the beam
// gets real weight and a real knock, and swings like the heavy, badly damped thing it is. Pulling a pan down makes
// coins jump across until the balance agrees with your hand.
// stage: any CSS colour for the sweep the scales stand on (the figures follow it). edge: 'fade' melts it into the page.
import * as THREE from '../_shared/three.module.min.js'
import { colour, unfilmAces, hex, ink, fade } from './stage-option.js'

const TAU = Math.PI * 2, { clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z)
const ARM = 1.02, TOP = 1.93, HANG = .98, PAN = .385, MAX = .235   // arm length, pivot height, chain drop, pan radius, steepest rest angle
const COIN = { r: .092, h: .023 }

/* ------------------------------------------------------------------------ noise and metal */
const N3 = `float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n3(p); p=p.yzx*2.03+7.1; a*=.5; } return s; }\n`
function patch(m, key, { color = '', rough = '', normal = '', post = '' }, flat, screen) {
  m.onBeforeCompile = s => {
    // flat: the caller's colour, with only the scales' shadow and the shade under the foot on it
    if (flat) { s.uniforms.uFlat = { value: flat }; s.uniforms.uScreen = { value: screen }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFlat; uniform vec2 uScreen;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>'); }
    const last = flat ? 'float rr_=length(vO.xz), low_=1.-smoothstep(0.,.6,vO.y); outgoingLight=uFlat*(.985+.03*f3(vO*11.))*(1.-.45*(1.-getShadowMask())*smoothstep(0.,.14,min(gl_FragCoord.x,uScreen.x-gl_FragCoord.x)/uScreen.x))*(1.-low_*(.45*exp(-max(rr_-.50,0.)/.050)+.20*exp(-max(rr_-.5,0.)/.30)));' : '';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vOn; varying mat3 vNM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vOn=normal; vNM=normalMatrix;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vOn; varying mat3 vNM;\n' + N3)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal)
      .replace('#include <opaque_fragment>', post + last + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'bal-' + key; return m
}
// old lacquered brass: bright where hands polish it, brown in the hollows, faint smears in the shine
const brass = (extra = '', key = '') => patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .2 }), 'brass' + key, {
  color: 'float bl=f3(vO*6.), fi=f3(vO*38.+3.); float old=smoothstep(.40,.66,bl*.62+fi*.40); diffuseColor.rgb=mix(vec3(.92,.56,.19),vec3(.34,.165,.050),old*.70);',
  rough: 'roughnessFactor=clamp(.10+.24*old+.12*(fi-.4),.07,.6);', normal: 'normal=normalize(normal+vNM*(vec3(n3(vO*24.),n3(vO*24.+9.),n3(vO*24.+17.))-.5)*.030);' + extra })

/* ----------------------------------------------------------------------------- geometry */
function merge(list) { const gs = list.map(g => g.index ? g.toNonIndexed() : g), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * w); let o = 0; for (const g of gs) { if (g.attributes[k]) a.set(g.attributes[k].array, o); o += g.attributes.position.count * w } out.setAttribute(k, new THREE.BufferAttribute(a, w)) } list.forEach(g => g.dispose()); return out }
const turn = (p, seg = 72) => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(a[0], a[1])), seg)
// round a turned profile's corners, so every edge catches a line of light
const soft = (p, k = 3) => { let q = p; for (let n = 0; n < k; n++) { const o = [q[0]]; for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]]; o.push([a[0] * .78 + b[0] * .22, a[1] * .78 + b[1] * .22], [a[0] * .22 + b[0] * .78, a[1] * .22 + b[1] * .78]) } o.push(q.at(-1)); q = o } return q }
function beamGeo() {
  const s = new THREE.Shape(), h = x => .034 + .125 * Math.pow(1 - x, 1.6); const n = 40
  for (let i = -n; i <= n; i++) { const x = i / n; i === -n ? s.moveTo(x * ARM, h(Math.abs(x)) * .55 + .012) : s.lineTo(x * ARM, h(Math.abs(x)) * .55 + .012 + .030 * Math.exp(-((Math.abs(x) - 1) ** 2) * 160)) }
  for (let i = n; i >= -n; i--) { const x = i / n; s.lineTo(x * ARM, -h(Math.abs(x)) * .62 + .006) }
  for (const sg of [-1, 1]) for (const [a, b] of [[.13, .35], [.40, .60], [.65, .79]]) { const p = new THREE.Path(), pts = []; for (let i = 0; i <= 14; i++) { const x = a + (b - a) * i / 14, e = Math.pow(Math.sin(Math.PI * clamp(i / 14, .02, .98)), .42); pts.push([x, e]) } const top = pts.map(([x, e]) => [sg * x * ARM, (h(x) * .55 - .020) * e]), bot = pts.map(([x, e]) => [sg * x * ARM, (-h(x) * .62 + .034) * e]).reverse(); [...top, ...bot].forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); s.holes.push(p) }
  return new THREE.ExtrudeGeometry(s, { depth: .020, bevelEnabled: true, bevelSize: .015, bevelThickness: .017, bevelSegments: 5 }).translate(0, 0, -.010)
}
const linkGeo = () => { const g = new THREE.TorusGeometry(.0135, .0042, 8, 18); g.scale(.72, 1.18, 1); return g }

/* ------------------------------------------------------------------------------- pictures */
function canvasTex(w, h, f, own, color) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = own(new THREE.CanvasTexture(c)); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t }
const mint = g => { // a coin's die: beaded edge, crescent and star
  g.fillStyle = '#555'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 252, 0, TAU); g.arc(0, 0, 226, 0, TAU, true); g.fill(); g.filter = 'blur(2px)'
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; g.beginPath(); g.arc(Math.cos(a) * 206, Math.sin(a) * 206, 8, 0, TAU); g.fill() }
  g.filter = 'blur(4px)'; g.fillStyle = '#eee'; g.beginPath(); g.arc(-14, 0, 128, .62, TAU - .62); g.arc(38, 0, 100, TAU - .82, .82, true); g.fill(); g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 17 : i % 4 ? 38 : 62; g.lineTo(52 + Math.cos(a) * r, Math.sin(a) * r) } g.fill(); g.lineWidth = 5; g.strokeStyle = '#999'; g.beginPath(); g.arc(0, 0, 178, 0, TAU); g.stroke() }

function studio(renderer) { // overcast day: tall window left, white wall right, and black cards either side to draw the metal's edges
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(20, 32, 16); s.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; float bx(vec3 n,vec3 c,vec2 s,float f){ c=normalize(c); vec3 r=normalize(cross(vec3(0,1,0),c)),u=cross(c,r); float z=dot(n,c); if(z<=0.) return 0.; vec2 p=vec2(dot(n,r),dot(n,u))/z, q=smoothstep(s+f,s-f,abs(p)); return q.x*q.y; }
    void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.10,.105,.10),vec3(.20,.235,.26),smoothstep(-.3,.9,n.y)); c+=vec3(.30,.33,.33)*smoothstep(.1,-.8,n.z); c*=1.-.9*bx(n,vec3(1.3,.1,.55),vec2(.34,2.),.08);
      float w=bx(n,vec3(-1.25,.55,.62),vec2(.40,.72),.03); vec3 a=normalize(vec3(-1.25,.55,.62)); w*=1.-.85*bx(n,a,vec2(.018,2.),.008)-.0; c+=vec3(.92,.97,1.)*9.*w; c+=vec3(1.,.86,.66)*5.*bx(n,vec3(1.05,.35,.9),vec2(.07,.9),.03); c+=vec3(.9,.96,1.)*1.6*bx(n,vec3(.1,.85,.75),vec2(.55,.16),.16); c+=vec3(1.,.97,.92)*2.1*bx(n,vec3(-.55,-.28,1.),vec2(.36,.22),.26); c+=vec3(1.)*1.0*bx(n,vec3(0.,1.,.0),vec2(.9,.4),.2); c=mix(c,vec3(.30,.35,.35),smoothstep(-.25,-.6,n.y)*.85); gl_FragColor=vec4(c,1.); }` })))
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .006).texture; g.dispose(); geo.dispose(); return t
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

export function mount(element, options = {}) {
  const o = { labels: ['Left', 'Right'], value: 50, step: 5, total: 100, format: n => n + '%', label: 'Share', name: '', disabled: false, fallback: new URL('./still.webp', import.meta.url).href, sound: false, ...options }
  const COINS = clamp(Math.round(o.total / o.step), 2, 28), reduce = matchMedia('(prefers-reduced-motion: reduce)'); let dead = false
  let right = clamp(Math.round(o.value / o.step), 0, COINS)
  const root = document.createElement('div'); root.className = 'balance'
  root.innerHTML = `<style>
  @font-face{font-family:"Balance Face";src:url("${new URL('./figures.woff2', import.meta.url)}") format("woff2");font-display:block}
  .balance{position:absolute;inset:0;overflow:hidden;background:#7f8f8d;font-family:"Balance Face",Georgia,serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  .balance canvas,.balance>img{position:absolute;inset:0;width:100%;height:100%;display:block}.balance>img{object-fit:cover}.balance canvas{touch-action:pan-y}
  .balance .rail{position:absolute;left:50%;transform:translate(-50%,-50%);display:flex;justify-content:space-between;outline:0;border-radius:8px;touch-action:pan-y;cursor:ew-resize;color:var(--bs-ink,#172120)}
  .balance .side{width:7.4em;text-align:center;font-size:clamp(14px,calc(var(--u,200px)*.088),26px);line-height:1.1;letter-spacing:.02em;text-shadow:0 1px 0 var(--bs-halo,#ffffff80)}
  .balance .side b{display:block;font-weight:500;font-size:1.75em;font-variant-numeric:lining-nums tabular-nums;letter-spacing:0}
  .balance .rail:focus-visible{outline:2px solid var(--bs-ink,#28302f);outline-offset:3px;box-shadow:0 0 0 3px #ffffff38}
  .balance.flat .rail{top:auto!important;bottom:0;transform:none;left:0;width:100%!important;height:max(18%,72px);box-sizing:border-box;padding:0 8%;align-items:center;border-radius:0;background:#7f8f8d}
  </style><div class="rail" role="slider" tabindex="0" aria-orientation="horizontal"><span class="side"><b></b><span></span></span><span class="side"><b></b><span></span></span></div><input type="hidden">`
  // a stage colour of the caller's own: the sweep is that colour on screen, and the figures turn light or dark to suit
  const mine = colour(options.stage), lettering = mine && ink(mine, '#172120'), sweepFlat = mine ? new THREE.Vector3(...unfilmAces(mine, 1 / .6)) : null; let unfade = () => {}
  if (mine) { root.style.background = hex(mine); root.style.setProperty('--bs-ink', lettering); root.style.setProperty('--bs-halo', 'transparent') }
  if (o.edge === 'fade') root.style.background = 'transparent'
  const ground = root.style.background
  element.append(root); const rail = root.querySelector('.rail'), nums = [...root.querySelectorAll('b')], names = [...root.querySelectorAll('.side>span')], hidden = root.querySelector('input[type=hidden]')
  names.forEach((n, i) => { n.textContent = o.labels[i] }); if (o.name) hidden.name = o.name; rail.setAttribute('aria-label', `${o.label}: ${o.labels[0]} and ${o.labels[1]}`); rail.setAttribute('aria-valuemin', 0); rail.setAttribute('aria-valuemax', o.total); if (o.disabled) rail.setAttribute('aria-disabled', 'true')
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x }), tell = n => element.dispatchEvent(new CustomEvent('balance-scales:' + n, { bubbles: true, detail: { value: right * o.step, left: o.total - right * o.step } }))
  function show() { const r = right * o.step, l = o.total - r; nums[0].textContent = o.format(l); nums[1].textContent = o.format(r); hidden.value = r; rail.setAttribute('aria-valuenow', r); rail.setAttribute('aria-valuetext', `${o.labels[0]} ${o.format(l)}, ${o.labels[1]} ${o.format(r)}`) }
  let move = () => {}
  function set(n, { quiet, final = true } = {}) { n = clamp(Math.round(n), 0, COINS); if (n === right) return false; const from = right; right = n; show(); move(from, n); if (!quiet) { tell('input'); if (final) tell('change') } return true }
  show()
  on(rail, 'keydown', e => { if (o.disabled) return; const big = Math.max(1, Math.round(COINS / 5)), to = { ArrowRight: right + 1, ArrowUp: right + 1, ArrowLeft: right - 1, ArrowDown: right - 1, PageUp: right + big, PageDown: right - big, Home: 0, End: COINS }[e.key]; if (to == null) return; e.preventDefault(); set(to) })
  { let g = null; on(rail, 'pointerdown', e => { if (o.disabled || e.button) return; g = { id: e.pointerId, x: e.clientX, n: right, was: right }; rail.setPointerCapture(e.pointerId) }); on(rail, 'pointermove', e => { if (g?.id === e.pointerId) set(g.n + (e.clientX - g.x) / rail.clientWidth * COINS * 1.3, { final: false }) }); const up = e => { if (g?.id === e.pointerId) { if (g.was !== right) tell('change'); else { const b = rail.getBoundingClientRect(); set(right + (e.clientX > b.left + b.width / 2 ? 1 : -1)) } g = null } }; on(rail, 'pointerup', up); on(rail, 'pointercancel', () => { g = null }) }
  const api = { get value() { return right * o.step }, set value(v) { set(v / o.step, { quiet: true }) }, slider: rail }

  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true')
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }) } catch { /* no WebGL */ }
  if (!renderer) { root.classList.add('flat'); root.style.background = ''; root.style.removeProperty('--bs-ink'); root.style.removeProperty('--bs-halo'); const img = new Image(); img.src = o.fallback; img.alt = ''; root.prepend(img); return Object.assign(api, { destroy() { dead = true; ac.abort(); root.remove() } }) }
  root.prepend(canvas)
  if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .06, bottom: .035 } : { wide: true, x: .14, y: .12, bottom: .05 })

  /* ------------------------------------------------------------------------------ scene */
  const trash = [], own = x => (trash.push(x), x), drawn = new THREE.Vector2(1, 1)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(); scene.environment = own(studio(renderer)); scene.environmentIntensity = 1.15
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 40)
  const add = (g, m, parent = scene, cast = true) => { const x = new THREE.Mesh(own(g), m); x.castShadow = cast; x.receiveShadow = true; parent.add(x); return x }
  const metal = own(brass())
  const hammered = own(brass('{ vec3 q=vO*vec3(1.,0.,1.); vec2 c=vec2(atan(q.z,q.x)*3.82,length(q)*13.); vec2 i=floor(c+vec2(0.,0.)),f=fract(c); float d=9.; vec2 dv=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec2 o=g+vec2(h3(vec3(i+g,1.)),h3(vec3(i+g,2.)))*.7+.15-f; float l=dot(o,o); if(l<d){ d=l; dv=o; } } normal=normalize(normal+vNM*vec3(dv.x,0.,dv.y)*.16); }', 'ham'))
  hammered.side = THREE.DoubleSide

  // sweep of pale plaster: table and wall in one, no horizon
  { const R = 1.5, back = -1.9, pts = [[7, 0]]; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; pts.push([back + R - Math.sin(a) * R, R - Math.cos(a) * R]) } pts.push([back, 9]); const v = [], ix = []; pts.forEach(([z, y]) => v.push(-9, y, z, 9, y, z)); for (let i = 0; i < pts.length - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals()
    add(g, own(patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.40, .49, .48), roughness: .93, envMapIntensity: .75 }), 'sweep', { color: 'float w0=f3(vO*vec3(1.6)+2.), w1=f3(vO*11.); diffuseColor.rgb*=.86+.22*w0+.10*(w1-.5); vec2 lp=vec2(vO.x+.35,(vO.y-1.75)+max(vO.z+1.2,0.)*-.55); float pool=smoothstep(2.6,.3,length(lp*vec2(.85,1.))); diffuseColor.rgb*=mix(vec3(.30,.36,.40),vec3(1.12,1.08,1.02),pool); float rb=length(vO.xz*vec2(1.,1.)); float near=1.-smoothstep(0.,.6,vO.y); diffuseColor.rgb*=1.-near*(.72*exp(-max(rb-.50,0.)/.050)+.30*exp(-max(rb-.5,0.)/.30));', rough: 'roughnessFactor=.86+.14*w1;', normal: 'vec3 pp=vO*vec3(20.,20.,20.); normal=normalize(normal+vNM*(vec3(f3(pp),f3(pp+5.),f3(pp+11.))-.47)*.10);' }, sweepFlat, drawn)), scene, false) }

  // foot: honed black marble on a brass ring, then the turned pillar
  const marble = own(patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .16, clearcoat: .4, clearcoatRoughness: .08 }), 'marble', { color: 'vec3 mq=vO*3.1+f3(vO*4.)*1.7; float vn=abs(f3(mq)-.47); float vn2=abs(f3(mq*2.7+8.)-.47); diffuseColor.rgb=mix(vec3(.010,.016,.015),vec3(.030,.055,.048),smoothstep(.3,.6,f3(mq*1.7+3.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.47,.42),pow(1.-smoothstep(0.,.055,vn),2.5)*smoothstep(.42,.60,f3(vO*3.+20.))*.7+pow(1.-smoothstep(0.,.03,vn2),3.)*.05);' }))
  add(turn(soft([[.0001, .045], [.40, .045], [.475, .045], [.495, .065], [.495, .118], [.470, .146], [.44, .150], [.0001, .150]], 2), 110), marble)
  add(merge([turn(soft([[.36, .0], [.500, .0], [.512, .014], [.500, .034], [.47, .046], [.36, .048]], 2), 110),
    turn(soft([[.0001, .150], [.285, .150], [.300, .160], [.290, .178], [.245, .186], [.235, .200], [.200, .212], [.120, .245], [.085, .290], [.090, .302], [.108, .312], [.108, .328], [.074, .345], [.050, .40], [.044, .52], [.050, .66], [.064, .74], [.090, .775], [.094, .795], [.078, .815], [.050, .835], [.056, .850], [.056, .864], [.040, .885], [.036, 1.2], [.033, 1.62], [.046, 1.645], [.060, 1.665], [.060, 1.682], [.040, 1.705], [.036, 1.725], [.0001, 1.74]], 2), 72),
    // the fork that carries the beam, and a finial with a new moon
    ...[-1, 1].flatMap(s => { const h = new THREE.Shape(); h.moveTo(-.052, 1.70); h.lineTo(.052, 1.70); h.quadraticCurveTo(.034, 1.80, .040, TOP); h.absarc(0, TOP, .040, 0, Math.PI, false); h.quadraticCurveTo(-.034, 1.80, -.052, 1.70); return [new THREE.ExtrudeGeometry(h, { depth: .010, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, s * .054 - .005), new THREE.SphereGeometry(.019, 24, 12).scale(1, 1, .7).translate(0, TOP, s * .066)] }),
    new THREE.CylinderGeometry(.050, .056, .032, 40).translate(0, 1.708, 0).scale(1, 1, 1.25),
  ]), metal)

  // reading arc: enamel with fine lines, low on the pillar where the needle points
  const NEED = .93, arcY = TOP - NEED
  { const s = new THREE.Shape(), a0 = -Math.PI / 2 - .31, a1 = -Math.PI / 2 + .31, r0 = NEED - .075, r1 = NEED + .050; s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 3, curveSegments: 60 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.atan2(p.getX(i), -p.getY(i)) + .33) / .66, (Math.hypot(p.getX(i), p.getY(i)) - r0) / (r1 - r0))
    const map = canvasTex(1024, 256, c => { c.fillStyle = '#efe9d9'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#23272a'; for (let i = -10; i <= 10; i++) { const x = 512 + i / 10 * MAX / .66 * 1024 * 1, big = i % 5 === 0; c.fillRect(x - (big ? 7 : 4), big ? 96 : 140, big ? 14 : 8, big ? 130 : 86) } c.fillRect(140, 218, 744, 9); c.beginPath(); c.moveTo(512, 84); c.lineTo(500, 50); c.lineTo(512, 26); c.lineTo(524, 50); c.fill() }, own, true)
    const m = add(g, own(new THREE.MeshPhysicalMaterial({ map, roughness: .22, clearcoat: 1, clearcoatRoughness: .05 }))); m.position.set(0, TOP, .075)
    const fr = new THREE.Shape(); fr.absarc(0, 0, r1 + .013, a0 - .015, a1 + .015, false); fr.absarc(0, 0, r0 - .013, a1 + .015, a0 - .015, true); fr.closePath(); add(merge([new THREE.ExtrudeGeometry(fr, { depth: .008, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 3, curveSegments: 60 }).translate(0, TOP, .058), new THREE.CylinderGeometry(.014, .014, .07, 16).rotateX(Math.PI / 2).translate(0, arcY, .04)]), metal) }

  // the beam, its boss, needle and end hooks: one stiff body
  const beam = new THREE.Group(); beam.position.set(0, TOP, 0); scene.add(beam)
  { const needle = new THREE.Shape(); needle.moveTo(-.015, .0); needle.lineTo(-.0045, -NEED + .06); needle.lineTo(0, -NEED + .012); needle.lineTo(.0045, -NEED + .06); needle.lineTo(.015, 0)
    const crescent = new THREE.Shape(); crescent.absarc(0, .285, .062, -.55 + Math.PI / 2 + .9, Math.PI / 2 - .35 + TAU - .0, false); crescent.absarc(.012, .306, .047, Math.PI / 2 - .30 + TAU, Math.PI / 2 + .55, true)
    add(merge([beamGeo(), turn(soft([[.0001, -.040], [.062, -.040], [.076, -.030], [.076, .030], [.062, .040], [.0001, .040]], 2), 56).rotateX(Math.PI / 2), new THREE.CylinderGeometry(.020, .024, .03, 24).rotateX(Math.PI / 2).translate(0, 0, .088),
      turn(soft([[.0001, .06], [.030, .06], [.034, .078], [.016, .096], [.013, .13], [.030, .150], [.034, .166], [.022, .184], [.010, .196], [.008, .222], [.0001, .226]], 2), 40), new THREE.TorusGeometry(.052, .012, 14, 48, 4.7).rotateZ(Math.PI / 2 + .79).translate(0, .272, 0),
      ...[-1, 1].flatMap(s => [new THREE.TorusGeometry(.030, .0085, 12, 32).translate(s * (ARM + .004), -.030, 0), turn(soft([[.0001, -.034], [.030, -.034], [.043, -.024], [.043, .024], [.030, .034], [.018, .034], [.014, .042], [.0001, .044]], 2), 44).rotateX(Math.PI / 2).translate(s * (ARM + .004), .012, 0)])]), metal, beam)
    add(new THREE.ExtrudeGeometry(needle, { depth: .005, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 3 }).translate(0, 0, .096), own(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.085, .115, .20), metalness: 1, roughness: .28 })), beam) } // blued steel

  // pans, each a pendulum hung from the beam's end
  const LINKS = 34, linkM = metal, links = own(new THREE.InstancedMesh(own(linkGeo()), own(patch(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.78, .44, .14), metalness: 1, roughness: .24 }), 'link', {})), LINKS * 6)); links.castShadow = true; links.frustumCulled = false; scene.add(links); void linkM
  const pans = [-1, 1].map((sg, k) => {
    const g = new THREE.Group(); scene.add(g); const y = -HANG
    add(merge([turn(soft([[.0001, y - .075], [.10, y - .073], [.20, y - .060], [.305, y - .030], [.360, y + .004], [PAN - .004, y + .024]], 3), 120), turn(soft([[.350, y + .008], [PAN - .012, y + .030], [.200, y - .050], [.0001, y - .066]].reverse(), 0), 4).scale(.001, .001, .001).translate(0, y - .07, 0)]), hammered, g)
    add(merge([new THREE.TorusGeometry(PAN - .002, .0095, 14, 140).rotateX(Math.PI / 2).translate(0, y + .026, 0), turn(soft([[.0001, y - .118], [.012, y - .112], [.018, y - .100], [.010, y - .090], [.030, y - .078], [.0001, y - .07]], 2), 32), new THREE.TorusGeometry(.024, .0068, 12, 32).rotateY(Math.PI / 2).translate(0, -.044, 0), turn(soft([[.0001, -.066], [.018, -.068], [.040, -.082], [.040, -.090], [.016, -.098], [.0001, -.102]], 2), 36),
      ...[0, 1, 2].map(i => { const a = i / 3 * TAU + .52 + k * 1.05; return new THREE.TorusGeometry(.0165, .0050, 10, 26).rotateY(-a).translate(Math.cos(a) * (PAN - .002), y + .044, Math.sin(a) * (PAN - .002)) })]), metal, g)
    return { sg, g, a: 0, va: 0, b: 0, vb: 0, bow: 0, vbow: 0, tw: 0, vy: 0, anchors: [0, 1, 2].map(i => { const a = i / 3 * TAU + .52 + k * 1.05; return [V(Math.cos(a) * .034, -.090, Math.sin(a) * .034), V(Math.cos(a) * (PAN - .002), -HANG + .058, Math.sin(a) * (PAN - .002)), V(-Math.sin(a), 0, Math.cos(a))] }), n: 0 }
  })

  // coins
  const bump = canvasTex(512, 512, mint, own), coinG = own((() => { const { r, h } = COIN, g = turn(soft([[.0001, -h / 2], [r * .95, -h / 2], [r, -h / 2 + .003], [r, h / 2 - .003], [r * .95, h / 2], [.0001, h / 2]], 1), 56), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / r / 2, .5 + p.getZ(i) / r / 2); return g })())
  const coinM = own(patch(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(1, .60, .16), metalness: 1, roughness: .24, bumpMap: bump, bumpScale: 5 }), 'coin', { color: 'float dirt=1.-texture2D(bumpMap,vBumpMapUv).r; float side=step(.0870,length(vO.xz)); float reed=side*(.5+.5*sin(atan(vO.z,vO.x)*110.)); diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.34,.20),smoothstep(.25,.75,dirt)*(1.-side))*(1.-.45*reed)*(.8+.4*f3(vO*30.));', rough: 'roughnessFactor=.18+.22*f3(vO*46.)+.08*dirt;' }))
  const heap = own(new THREE.InstancedMesh(coinG, coinM, COINS)); heap.castShadow = heap.receiveShadow = true; heap.frustumCulled = false; scene.add(heap)
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) - .5 }
  // where the n-th coin of a pan lies: a loose heap of little stacks, the bowl's floor rising towards the edge
  const slot = (n, k) => { const pile = [0, 1, 2, 3, 4, 5, 6][n % 7], lay = n / 7 | 0, a = pile / 6 * TAU + .3 + k * .5, r = pile ? .192 : 0, rise = pile ? .010 : -.010, i = n + k * 40; return { p: V(Math.cos(a) * r + rnd(i, 1) * .034, -HANG - .046 + rise + lay * (COIN.h + .0012), Math.sin(a) * r + rnd(i, 2) * .034), tx: pile ? -Math.sin(a) * .20 + rnd(i, 3) * .06 : rnd(i, 3) * .06, tz: pile ? Math.cos(a) * .20 + rnd(i, 4) * .06 : rnd(i, 4) * .06, ry: rnd(i, 5) * TAU } }
  const coins = Array.from({ length: COINS }, (_, i) => ({ i, side: i < COINS - right ? 0 : 1, n: 0, t: 1, from: V(0, 0, 0), q0: new THREE.Quaternion(), pos: V(0, 0, 0), q: new THREE.Quaternion(), wait: 0, held: false, hop: 0, vh: 0, flips: 2 }))
  for (const s of [0, 1]) coins.filter(c => c.side === s).forEach((c, n) => { c.n = n; pans[s].n++ })
  // coins are a stack: the top one leaves first, and a gap left lower down is filled from the top
  const pileOf = s => coins.filter(c => c.side === s).sort((a, b) => a.n - b.n)
  function fly(c, side, delay = 0) { if (c.launch) lift(c); const lay = !c.air && !c.held, launch = () => { if (lay) pans[old].n-- }, old = c.side, gap = c.n; c.side = side; c.n = -1; const rest = pileOf(old).filter(x => x !== c); if (old !== side || true) { const last = rest.at(-1); if (last && last.n > gap && gap >= 0 && !last.air) { last.n = gap; if (!last.air && !last.held) { last.slide = 1; last.from.copy(last.pos); last.q0.copy(last.q) } } } c.n = pileOf(side).reduce((m, x) => x === c ? m : Math.max(m, x.n + 1), 0); c.was = lay ? { side: old, n: gap } : null; if (delay && lay) { c.wait = delay; c.launch = launch } else { launch(); c.wait = 0 } c.air = true; c.held = false; c.t = 0; c.from.copy(c.pos); c.q0.copy(c.q); c.flips = 1 + (c.i % 2) }
  move = (a, b) => { const dir = b > a ? 1 : 0, k = Math.abs(b - a); for (let j = 0; j < k; j++) { const c = pileOf(1 - dir).filter(x => !x.held).at(-1); if (c) fly(c, dir, j * .055) } if (reduce.matches) { coins.forEach(c => { if (c.air) { c.launch?.(); c.launch = null; c.wait = 0; c.air = false; c.t = 1; pans[c.side].n++ } c.slide = 0 }); st.th = rest(); st.v = 0; pans.forEach(p => { p.a = p.b = p.va = p.vb = p.bow = p.vbow = 0 }) } wake() }

  // light
  const key = new THREE.DirectionalLight(0xfff4e2, 3.1); key.position.set(-3.4, 5.0, 3.6); key.target.position.set(0, .9, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 1.75, bottom: -1.6, near: 2, far: 11 }); key.shadow.radius = 5; key.shadow.bias = -.0008; key.shadow.normalBias = .006; scene.add(key, key.target)

  /* ----------------------------------------------------------------------------- finish */
  const RT = x => own(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...x })), hdr = RT({ depthBuffer: true, samples: 4 }), g1 = RT(), g2 = RT(), qs = new THREE.Scene(), qc = new THREE.Camera(), quad = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2))); quad.frustumCulled = false; qs.add(quad)
  const pass = f => own(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, g: { value: null }, d: { value: new THREE.Vector2() }, s: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D t,g; uniform vec2 d; uniform float s;\n' + f }))
  const bright = pass('void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(t,vUv+d*(vec2(i%2,i/2)*2.-1.)).rgb,vec3(6.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(' + (mine ? '5.,8.' : '1.8,3.6') + ',l),1.); }')
  const blur = pass('void main(){ vec3 c=texture2D(t,vUv).rgb; float w=1.; for(int i=1;i<8;i++){ float k=exp(-float(i*i)/18.); c+=(texture2D(t,vUv+d*float(i)).rgb+texture2D(t,vUv-d*float(i)).rgb)*k; w+=2.*k; } gl_FragColor=vec4(c/w,1.); }')
  const final = pass('float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} void main(){ vec3 k=texture2D(t,vUv).rgb+texture2D(g,vUv).rgb*.22; vec2 q=vUv-vec2(.46,.54); k*=1.-dot(q,q)*' + (mine ? '0.' : '.95') + '; gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(h(gl_FragCoord.xy+s)-.5)*.018; }')
  const draw = (m, t, rt) => { m.uniforms.t.value = t; quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc) }

  /* ---------------------------------------------------------------------------- physics */
  // beam: I th'' = torque(coins) - k th - c th'. Rest angle is MAX when every coin lies on one side.
  const st = { th: 0, v: 0, t: 0, pull: null, hold: null }, WN = 3.7, ZETA = .105
  const rest = () => MAX * Math.tanh((pans[1].n - pans[0].n) / COINS * 1.5) / Math.tanh(1.5)
  const inv = th => { const x = clamp(th / MAX, -.999, .999) * Math.tanh(1.5); return (Math.atanh(x) / 1.5 * COINS + COINS) / 2 } // angle to number of coins on the right
  st.th = rest(); let clinks = 0, audio = null
  function clink(f) { clinks++; if (o.sound) try { audio ||= new AudioContext(); const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination); g.gain.setValueAtTime(Math.min(.05, f * .05), t); g.gain.exponentialRampToValueAtTime(.0001, t + .35); const b = 3100 + Math.random() * 900; for (const r of [1, 1.58, 2.41]) { const x = audio.createOscillator(); x.frequency.value = b * r; x.connect(g); x.start(t); x.stop(t + .4) } } catch { /* not allowed yet */ } }
  const endAt = (k, th) => V((k ? 1 : -1) * ARM * Math.cos(th) - Math.sin(th) * .0, TOP + (k ? -1 : 1) * Math.sin(th) * ARM - .058, 0)
  const tmp = V(0, 0, 0), q1 = new THREE.Quaternion(), eu = new THREE.Euler(), m4 = new THREE.Matrix4(), one = V(1, 1, 1)
  function seat(c, outP, outQ, on = c) { const s = slot(Math.max(0, on.n), on.side), p = pans[on.side]; outP.copy(s.p).applyMatrix4(p.g.matrix); outQ.setFromEuler(eu.set(s.tx, s.ry, s.tz, 'XZY')).premultiply(p.g.quaternion) }
  function place() { pans.forEach((p, k) => { p.g.position.copy(endAt(k, st.th)); p.g.rotation.set(p.b, p.tw, p.a, 'ZXY'); p.g.updateMatrix() }); beam.rotation.z = -st.th }
  function step(dt) {
    st.t += dt; const load = 1 + (pans[0].n + pans[1].n) / COINS * .15; let acc = (rest() - st.th) * WN * WN / load - st.v * 2 * ZETA * WN
    if (!reduce.matches) acc += .010 * Math.sin(st.t * .83) + .006 * Math.sin(st.t * 1.71 + 1)                       // the room is never quite still
    if (st.pull) acc = (st.pull.th - st.th) * 190 - st.v * 19
    st.v += acc * dt; st.th += st.v * dt; if (Math.abs(st.th) > .33) { st.th = Math.sign(st.th) * .33; st.v *= -.3 }
    pans.forEach((p, k) => {
      const s = k ? 1 : -1, ax = s * ARM * (-Math.cos(st.th) * st.v * st.v - Math.sin(st.th) * acc), ay = -s * (Math.cos(st.th) * acc - Math.sin(st.th) * st.v * st.v) * ARM, w = (9.8 + clamp(ay, -5, 5)) / HANG
      p.va += (-w * Math.sin(p.a) - ax / HANG * 1.6 + acc * .10 - p.va * .75) * dt; p.a += p.va * dt; p.vb += (-w * Math.sin(p.b) - p.vb * .8) * dt; p.b += p.vb * dt
      if (!reduce.matches) { p.vb += .010 * Math.sin(st.t * 1.3 + k * 2) * dt } p.tw = .05 * Math.sin(st.t * .37 + k)
      p.vbow += ((-ay * .0016 - p.bow) * 900 - p.vbow * 7) * dt; p.bow = clamp(p.bow + p.vbow * dt, -.03, .03) })
    place()
    for (const c of coins) {
      if (c.air) { if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) lift(c); continue } c.t += dt / .52; if (c.t >= 1) { c.air = false; c.t = 1; const p = pans[c.side], s = c.side ? 1 : -1, sl = slot(c.n, c.side); p.n++; st.v += s * .085; p.va += sl.p.x * 1.3; p.vb -= sl.p.z * 1.3; p.vbow += .25; c.vh = .22; coins.forEach(x => { if (x !== c && x.side === c.side && !x.air && !x.held) x.vh += .06 + Math.random() * .10 }); clink(.6) } }
      if (c.slide > 0) c.slide = Math.max(0, c.slide - dt / .22)
      if (c.hop > 0 || c.vh > 0) { c.vh -= 3.4 * dt; c.hop += c.vh * dt; if (c.hop < 0) { c.hop = 0; c.vh = c.vh < -.06 ? -c.vh * .38 : 0 } }
    }
  }
  const lift = c => { c.wait = 0; seat(c, c.pos, c.q, c.was); c.from.copy(c.pos); c.q0.copy(c.q); c.launch?.(); c.launch = null }
  function drawCoins() {
    for (const c of coins) {
      if (c.held) { const k = .28; c.pos.lerp(c.want, k); c.q.slerp(q1.setFromEuler(eu.set(.75 + (c.want.y - c.pos.y) * 2, .4, -(c.want.x - c.pos.x) * 3)), .15) }
      else if (c.air && c.wait > 0) seat(c, c.pos, c.q, c.was) // waits its turn, riding the pan it lies in
      else { seat(c, tmp, q1); if (c.air) { const t = c.t, e = t * t * (3 - 2 * t) * .6 + t * .4; c.pos.lerpVectors(c.from, tmp, e); c.pos.y += Math.sin(Math.PI * t) * (.22 + .20 * Math.abs(c.from.x - tmp.x)) * (1 - .15 * t); c.pos.z += Math.sin(Math.PI * t) * .22 * (Math.abs(c.from.x - tmp.x) > .5 ? 1 : 0); c.q.copy(c.q0).slerp(q1, e); if (Math.abs(c.from.x - tmp.x) > .5) { const f = new THREE.Quaternion().setFromAxisAngle(V(.35, 0, -1).normalize(), (tmp.x > c.from.x ? 1 : -1) * TAU * c.flips * e); c.q.premultiply(f) } }
        else { if (c.slide > 0) { const e = 1 - c.slide; c.pos.lerpVectors(c.from, tmp, e); c.q.copy(c.q0).slerp(q1, e) } else { c.pos.copy(tmp); c.q.copy(q1) } c.pos.y += c.hop } }
      m4.compose(c.pos, c.q, one); heap.setMatrixAt(c.i, m4)
    } heap.instanceMatrix.needsUpdate = true }
  const a3 = V(0, 0, 0), dir = V(0, 0, 0), up = V(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2)
  function drawChains() {
    let k = 0; pans.forEach((p, pi) => p.anchors.forEach(([a, b, side], ci) => {
      dir.subVectors(a, b).normalize().applyQuaternion(p.g.quaternion); qa.setFromUnitVectors(up, dir); for (let i = 0; i < LINKS; i++) { const u = (i + .5) / LINKS, s = Math.sin(Math.PI * u), sway = (p.bow + .0025 * Math.sin(st.t * 2.1 + ci * 2 + pi) * (reduce.matches ? 0 : 1)) * s + p.bow * .5 * Math.sin(TAU * 2 * u + st.t * 30)
        a3.lerpVectors(a, b, u); a3.addScaledVector(side, sway); a3.y -= .010 * s; a3.applyMatrix4(p.g.matrix); q1.copy(qa); if (i % 2) q1.multiply(qb); m4.compose(a3, q1, one); links.setMatrixAt(k++, m4) } })); links.instanceMatrix.needsUpdate = true }

  const pace = pacer(); let W = 1, H = 1, raf = 0, last = 0, seen = true; const size = new THREE.Vector2(), v3 = V(0, 0, 0)
  function render() {
    place(); drawCoins(); drawChains(); renderer.setRenderTarget(hdr); renderer.render(scene, camera)
    bright.uniforms.d.value.set(1 / hdr.width, 1 / hdr.height); draw(bright, hdr.texture, g1); blur.uniforms.d.value.set(1.6 / g1.width, 0); draw(blur, g1.texture, g2); blur.uniforms.d.value.set(0, 1.6 / g1.height); draw(blur, g2.texture, g1)
    final.uniforms.g.value = g1.texture; final.uniforms.s.value = Math.floor(st.t * 24) % 97; draw(final, hdr.texture, null)
  }
  const lively = () => st.pull || st.hold || Math.abs(st.v) > .012 || Math.abs(rest() - st.th) > .006 || pans.some(p => Math.abs(p.va) + Math.abs(p.vb) > .02) || coins.some(c => c.air || c.held || c.hop > 0 || c.slide > 0)
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden) return; const real = (now - (last || now)) / 1000, dt = Math.min(.05, real), busy = lively()
    if (!busy && !pace.due(now)) { raf = requestAnimationFrame(frame); return }
    last = now; raf = -1 /* a wake() from in here must not start a second loop */; if (pace.tick(real, !!busy)) resize(); const n = Math.max(1, Math.ceil(dt * 360)); for (let i = 0; i < n; i++) step(dt / n); render()
    if (!reduce.matches || lively() || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0
  }
  const wake = () => { if (!raf && !dead && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false); renderer.getDrawingBufferSize(size); drawn.copy(size); hdr.setSize(size.x, size.y); g1.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4)); g2.setSize(g1.width, g1.height)
    const T = Math.tan(11 * Math.PI / 180), asp = W / H, d = Math.max(3.12 / (2 * T), 3.02 / (2 * T * asp)), el = .30, cy = 1.0; camera.aspect = asp; camera.position.set(.05 * d, cy + Math.sin(el) * d, Math.cos(el) * d); camera.lookAt(0, cy, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    const u = H / (2 * T * d); root.style.setProperty('--u', u + 'px'); v3.set(0, 0, .92).project(camera); rail.style.top = (1 - v3.y) / 2 * H + 'px'; const fs = clamp(u * .088, 14, 26); rail.style.width = Math.min(W - 8, u * 2.04 * 1.02 + fs * 7.4) + 'px'; wake()
  }

  /* ----------------------------------------------------------------------------- pointer */
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), plane = new THREE.Plane(V(0, 0, 1), 0), hit = V(0, 0, 0)
  const at = e => { const b = root.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(nd, camera); ray.ray.intersectPlane(plane, hit); return hit }
  const grabbed = e => { const p = at(e); heap.boundingSphere = null; const h = ray.intersectObject(heap)[0]; if (h && !coins[h.instanceId].air) return { coin: coins[h.instanceId] }; for (const k of [0, 1]) { const g = pans[k].g.position; if (Math.abs(p.x - g.x) < PAN + .06 && p.y < TOP + .12 && p.y > g.y - HANG - .22) return { pan: k } } return null }
  let press = null
  on(canvas, 'touchstart', e => { if (e.cancelable && !o.disabled && grabbed(e.touches[0])) e.preventDefault() }, { passive: false }) // a finger on a coin or a pan moves it; anywhere else the page scrolls
  on(canvas, 'pointerdown', e => { if (e.button || o.disabled) return; const g = grabbed(e); if (!g) return; e.preventDefault(); rail.focus({ preventScroll: true, focusVisible: false }); canvas.setPointerCapture(e.pointerId); press = { id: e.pointerId, was: right, ...g, y0: hit.y, th0: st.th }
    if (g.coin) { const c = g.coin; pans[c.side].n--; c.held = true; c.home = c.side; c.want = V(hit.x, hit.y + .05, .1); st.hold = c; st.v += (c.side ? -1 : 1) * .03 } else st.pull = { th: st.th, k: g.pan }; canvas.style.cursor = 'grabbing'; wake() })
  on(window, 'pointermove', e => {
    if (!press || e.pointerId !== press.id) { if (e.target === canvas && !o.disabled && !press) canvas.style.cursor = grabbed(e) ? 'grab' : 'default'; return }
    const p = at(e); if (press.coin) press.coin.want.set(clamp(p.x, -1.7, 1.7), clamp(p.y, .1, 2.6), .16)
    else { const s = press.pan ? 1 : -1; st.pull.th = clamp(press.th0 + s * (press.y0 - p.y) / ARM, -MAX, MAX); set(inv(st.pull.th), { final: false }) } wake() })
  const drop = e => { if (!press || e.pointerId !== press.id) return; const g = press; press = null; canvas.style.cursor = 'grab'; st.pull = null; st.hold = null
    if (g.coin) { const c = g.coin, side = c.pos.x > 0 ? 1 : 0, home = c.home; fly(c, side); c.t = side === home ? .35 : .3; if (reduce.matches) { c.air = false; c.wait = 0; c.t = 1; pans[side].n++; st.th = rest(); st.v = 0 } if (side !== home) { right += side ? 1 : -1; show(); tell('input') } }
    if (right !== g.was) tell('change'); wake() }
  on(window, 'pointerup', drop); on(window, 'pointercancel', drop)
  on(document, 'visibilitychange', () => wake()); on(reduce, 'change', () => wake()); on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 1; canvas.style.visibility = 'hidden'; root.classList.add('flat'); root.style.background = `center/cover url("${o.fallback}")` }); on(canvas, 'webglcontextrestored', () => { canvas.style.visibility = ''; root.style.background = ground; root.classList.remove('flat'); const old = scene.environment; scene.environment = own(studio(renderer)); old.dispose(); raf = 0; wake() })
  const ro = new ResizeObserver(() => resize()); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root)
  place(); coins.forEach(c => seat(c, c.pos, c.q)); resize()

  return Object.assign(api, {
    get clinks() { return clinks }, get angle() { return st.th },
    /** run the physics for s seconds, draw once and hold; for stills and tests */
    hold(s = 0) { cancelAnimationFrame(raf); raf = 1; for (let i = 0; i < s * 360; i++) { step(1 / 360); if (i % 6 === 0) { place(); drawCoins() } } render(); return [right * o.step, +st.th.toFixed(3), pans[0].n, pans[1].n].join(' ') },
    resume() { raf = 0; wake() },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); trash.forEach(x => x.dispose?.()); renderer.dispose(); audio?.close(); root.remove() }
  })
}

// compass-nav: a ship's compass that is a menu. Turn the brass ring to a section, or press its name;
// the needle runs after the mark, swings past it, comes back and settles.
//
//   import { mount } from './compass-nav.js'
//   mount(element, { items: [{ id: 'crew', label: 'Crew', href: '#crew' }, ...] })        // links in a <nav>
//   mount(element, { items: [{ id: 'crew', label: 'Crew', panel: 'panel-crew' }, ...] })  // a real tablist
//   element.addEventListener('compass-nav:change', e => e.detail.id)
//
// How it is made:
//  1. The table, chart, box and every shadow the box throws are one path-traced photograph (two plates:
//     a sharp one for the box, a soft wide one for the sheet). It never moves, so it costs one texture read.
//  2. Everything that moves is live geometry under exactly the same lens and the same sun: gimbal ring,
//     bowl, card, needle, turning ring, glass. The brass reflects a panorama taken from inside that room.
//  3. The glass draws only what glass shows: a mirror image of the window. It is worked out per pixel from
//     the dome's curve, so when the bowl rocks on its gimbals the window slides across it. That is the glint.
//  4. Needle: a magnet, so torque is k sin(error), hardly damped. Card: a disc in liquid, dragged by it.
import * as THREE from '../_shared/three.module.min.js'

const TAU = Math.PI * 2, RAD = Math.PI / 180, clamp = THREE.MathUtils.clamp
const url = f => new URL(f, import.meta.url).href
const D = 11, EL = 54 * RAD, AIM = .45                 // the lens the plates were taken with
const IN = [1.95 / D, 1.75 / D], OUT = [4.6 / D, 5.3 / D] // half extents of each plate, as tangents
const SUN = new THREE.Vector3(-.42, .72, -.68).normalize()
const ITEMS = [
  { id: 'harbour', label: 'Harbour', href: '#harbour' }, { id: 'voyages', label: 'Voyages', href: '#voyages' }, { id: 'charts', label: 'Charts', href: '#charts' },
  { id: 'stores', label: 'Stores', href: '#stores' }, { id: 'crew', label: 'Crew', href: '#crew' }, { id: 'log', label: 'Log', href: '#log' }]

const NOISE = `float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float f3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }`

/* ------------------------------------------------------------------- materials */
/** Handled brass: tarnish where fingers never go, bright on the edges, fine turning marks round the axis. */
function brass({ engrave = 0, dim = 0, seed = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .24 })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vOn; varying mat3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vOn=normal; vNm=normalMatrix;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vOn; varying mat3 vNm; float gCut,gG;\n${NOISE}`)
      .replace('#include <color_fragment>', `vec3 q=vO+${seed.toFixed(1)}; float R=length(vO.xz), an=atan(vO.x,-vO.z); gCut=0.;
        float bend=length(fwidth(normalize(vOn)))/max(length(fwidth(vO)),1e-5), edge=smoothstep(12.,60.,bend);
        float blot=f3(q*4.5), fine=f3(q*34.); gG=smoothstep(.36,.80,blot*.62+fine*.44)*(1.-.8*edge); float pit=smoothstep(.70,.92,n3(q*85.))*smoothstep(.45,.62,blot)*.5;
        diffuseColor.rgb=mix(vec3(.82,.53,.215),vec3(.33,.18,.065),clamp(gG*.85+pit,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.79,.46),edge*.6);
        ${engrave ? `{ float px=fwidth(R)*.8, dg=an/6.28318*360.; float w1=abs(fract(dg/2.+.5)-.5)*2., w2=abs(fract(dg/10.+.5)-.5)*10., w3=abs(fract(dg/30.+.5)-.5)*30.; float k=6.28318/360.*R, aa=px/k+.02;
          float top=smoothstep(.9,.97,vOn.y); float t1=(1.-smoothstep(.16,.16+aa,w1))*step(.925,R)*step(R,.952); float t2=(1.-smoothstep(.22,.22+aa,w2))*step(.912,R)*step(R,.952); float t3=(1.-smoothstep(.30,.30+aa,w3))*step(.895,R)*step(R,.952);
          float ringl=1.-smoothstep(.0014,.0014+px,abs(R-.955)); gCut=max(max(t1*.8,t2),max(t3,ringl))*top; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.020,.012),gCut*.93); }` : ''}
        diffuseColor.rgb*=${(1 - dim).toFixed(2)};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.20+.26*gG+.5*gCut+.10*(n3(vec3(R*260.,an*6.,3.))-.5),.14,.9);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=1.-.8*gCut;')
      .replace('#include <normal_fragment_maps>', `{ vec3 e=vec3(.005,0.,0.); vec3 d=vec3(f3((q+e.xyy)*16.)-f3((q-e.xyy)*16.),f3((q+e.yxy)*16.)-f3((q-e.yxy)*16.),f3((q+e.yyx)*16.)-f3((q-e.yyx)*16.)); float g=n3(vec3(R*300.,an*3.,9.))-.5; normal=normalize(normal-vNm*(d*.14+vec3(vO.x,0.,vO.z)/max(R,.01)*g*.035)); }`)
  }
  m.customProgramCacheKey = () => 'brass' + engrave + dim + seed; return m
}

/** The card, inked: a 32-point rose on laid paper. */
function drawCard(size, face) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), R = size / 2, q = size / 1536
  const ink = '#1c1a22', red = '#7c2018', blue = '#1d3a52', gold = '#b07a2a'
  x.fillStyle = '#e9ddc0'; x.fillRect(0, 0, size, size)
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 5200; i++) { x.strokeStyle = `rgba(${rnd() < .5 ? '110,78,40' : '255,250,232'},${rnd() * .10})`; x.lineWidth = q * (1 + rnd()); const a = rnd() * TAU, r = Math.sqrt(rnd()) * R, l = 6 + rnd() * 26; x.beginPath(); x.moveTo(R + Math.cos(a) * r, R + Math.sin(a) * r); x.lineTo(R + Math.cos(a) * r + (rnd() - .5) * l * q, R + Math.sin(a) * r + (rnd() - .5) * l * q); x.stroke() }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * R, w = (30 + rnd() * 190) * q, px = R + Math.cos(a) * r, py = R + Math.sin(a) * r, g = x.createRadialGradient(px, py, 0, px, py, w); g.addColorStop(0, `rgba(140,92,40,${.05 + rnd() * .09})`); g.addColorStop(1, 'rgba(140,92,40,0)'); x.fillStyle = g; x.fillRect(px - w, py - w, w * 2, w * 2) }
  const e = x.createRadialGradient(R, R, R * .7, R, R, R); e.addColorStop(0, 'rgba(120,76,30,0)'); e.addColorStop(1, 'rgba(96,56,20,.42)'); x.fillStyle = e; x.fillRect(0, 0, size, size)
  x.translate(R, R); const ring = (r, w, col = ink) => { x.strokeStyle = col; x.lineWidth = w * q; x.beginPath(); x.arc(0, 0, r * R, 0, TAU); x.stroke() }
  const kite = (a, r, w, dark, light) => { x.save(); x.rotate(a); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(0, -r * R); x.lineTo(k * w * R, -w * R * 1.02); x.lineTo(0, 0); x.closePath(); x.fillStyle = k < 0 ? light : dark; x.fill(); x.strokeStyle = ink; x.lineWidth = 2.2 * q; x.stroke() } x.restore() }
  ring(.968, 3); ring(.925, 2); ring(.835, 5); ring(.815, 1.6); ring(.505, 2); ring(.49, 5, gold); ring(.475, 2)
  for (let d = 0; d < 360; d++) { x.save(); x.rotate(d * RAD); x.fillStyle = ink; if (d % 2 && d % 5) { /* half degrees stay blank */ } const w = d % 10 ? 1.7 : 3.4; x.fillRect(-w * q / 2, -.968 * R, w * q, (d % 5 ? .020 : .043) * R); if ((Math.floor(d / 5) & 1) === 0) x.fillRect(-.6 * q, -.845 * R, .0148 * R, .010 * R); x.restore() }
  x.textAlign = 'center'; x.textBaseline = 'middle'
  for (let d = 0; d < 360; d += 15) { x.save(); x.rotate(d * RAD); x.fillStyle = ink; x.font = `${46 * q}px ${face}`; x.fillText(d, 0, -.880 * R); x.restore() }
  for (let i = 0; i < 16; i++) kite((i + .5) / 16 * TAU, .60, .030, '#8d7a56', '#efe5cb')
  for (let i = 0; i < 8; i++) kite((i + .5) / 8 * TAU, .665, .052, gold, '#f0e6cc')
  for (let i = 0; i < 4; i++) kite((i + .5) / 4 * TAU, .72, .095, blue, '#efe5cb')
  for (let i = 0; i < 4; i++) kite(i / 4 * TAU, .80, .130, red, '#f3ead2')
  ;['N', 'E', 'S', 'W'].forEach((t, i) => { }) // the cardinal letters sit between the points, so the needle never hides them
  ;['NE', 'SE', 'SW', 'NW'].forEach((t, i) => { x.save(); x.rotate((i + .5) / 4 * TAU); x.fillStyle = blue; x.font = `${54 * q}px ${face}`; x.fillText(t, 0, -.765 * R); x.restore() })
  for (let i = 0; i < 4; i++) { x.save(); x.rotate(i / 4 * TAU + .165); x.fillStyle = red; x.font = `${104 * q}px ${face}`; x.fillText('NESW'[i], 0, -.655 * R); x.restore() }
  return c
}

/* ------------------------------------------------------------------ mechanism */
/** Turn a profile. Points may run from the crown outwards or from the foot upwards; faces always look out. */
const lathe = (prof, seg = 200) => { const down = prof[0][1] >= prof.at(-1)[1]; return new THREE.LatheGeometry((down ? [...prof].reverse() : prof).map(([r, y]) => new THREE.Vector2(r, y)), seg) }
/** The turning ring: coin-edged outside, chamfered in towards the glass. */
function bezel() {
  const P = [[.876, .655], [.876, .748], [.884, .760], [.900, .768], [.958, .768], [.972, .762], [.986, .744], [1.012, .738], [1.024, .728], [1.024, .664], [1.012, .652], [.98, .648], [.95, .648]], seg = 960, v = [], ix = []
  P.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, k = j >= 7 && j <= 10 ? (.5 - .5 * Math.cos(a * 120)) ** 1.6 * -.013 * (j === 8 || j === 9 ? 1 : .55) : 0; v.push(Math.sin(a) * (r + k), y, -Math.cos(a) * (r + k)) } })
  // each band gets its own vertices where the profile turns sharply, so highlights break cleanly
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; ix.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}
/** Hollow-ground needle: every face is flat, the ridge runs down the middle. Built along -z. */
function needleGeo() {
  const v = [], col = [], N = new THREE.Color(), up = (pts, c) => { for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { v.push(...p); N.set(...c(p)); col.push(N.r, N.g, N.b) } }
  // heat colours: straw at the root through purple to deep blue at the tip
  const heat = p => { const t = clamp(-p[2] / .5, 0, 1); return t < .22 ? [.32 - t * .6, .16 - t * .45, .10 + t * .7] : [.05, .085 + t * .05, .27 + t * .13] }, pale = () => [.60, .58, .55]
  const spear = (z0, z1, w0, w1, h0, h1, c, zm, wm, hm) => { for (const s of [-1, 1]) { const A = [0, h0, z0], M = [0, hm, zm], B = [0, h1, z1], a = [s * w0, 0, z0], m = [s * wm, 0, zm], b = [s * w1, 0, z1]; const f = s * Math.sign(z1 - z0) < 0; for (const quad of [[A, a, m, M], [M, m, b, B]]) up(f ? quad : quad.slice().reverse(), c) } }
  spear(0, -.405, .030, .016, .020, .012, heat, -.10, .056, .022)
  spear(-.505, -.705, .012, .0008, .012, .001, heat, -.545, .040, .015)
  spear(0, .60, .030, .0065, .020, .004, pale, .12, .040, .020)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals()
  const t = new THREE.TorusGeometry(.050, .0095, 10, 48).rotateX(Math.PI / 2).translate(0, .009, -.455).toNonIndexed(), n = t.attributes.position.count; t.deleteAttribute('uv'); t.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [.05, .13, .38][i % 3]), 3))
  const w = new THREE.CylinderGeometry(.031, .031, .020, 32).translate(0, .012, .50).toNonIndexed(); w.deleteAttribute('uv'); w.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(w.attributes.position.count * 3).map((_, i) => [.80, .50, .20][i % 3]), 3)) // counterweight
  const join = (a, b, c) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array, ...c.attributes[k].array], 3)); return o }
  return join(g, t, w)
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
  const o = { items: ITEMS, selected: 0, label: 'Sections', fallback: url('./still.webp'), follow: true, ...options }
  const N = o.items.length, links = o.items.some(i => i.href), reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const start = typeof o.selected === 'string' ? o.items.findIndex(i => i.id === o.selected) : o.selected
  let sel = Math.max(0, start), dead = false
  const root = document.createElement('div'); root.className = 'compass-nav'
  root.innerHTML = `<style>
  @font-face{font-family:"Compass Fell";src:url(${url('./imfell-italic.woff2')}) format("woff2");font-display:swap}
  .compass-nav{position:absolute;inset:0;overflow:hidden;background:#a39474;font-family:"Compass Fell","IM Fell English",Palatino,Georgia,serif;font-style:italic;user-select:none;-webkit-user-select:none}
  .compass-nav canvas,.compass-nav>img{position:absolute;inset:0;width:100%;height:100%;display:block}.compass-nav>img{object-fit:cover}
  .compass-nav .grip{position:absolute;border-radius:50%;cursor:grab;touch-action:none}.compass-nav .grip.held{cursor:grabbing}
  .compass-nav .rail{position:absolute;inset:0;pointer-events:none;perspective:900px}
  .compass-nav .mark{position:absolute;left:0;top:0;pointer-events:auto;display:grid;place-items:center;min-width:44px;min-height:44px;padding:0 .15em;margin:0;border:0;background:none;color:#24150b;font:inherit;font-size:clamp(18px,calc(var(--u)*.215),40px);line-height:1;text-decoration:none;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent}
  /* at rest a name lies in the sheet; chosen, it stands up out of the paper towards you */
  .compass-nav .mark span{display:block;padding:.16em .3em .2em;white-space:nowrap;border-radius:.12em;transform:rotateX(38deg);transform-origin:var(--o,50%) 85%;text-shadow:0 0 .3em #ecdfc2,0 0 .5em #ecdfc2a0;transition:transform .75s cubic-bezier(.2,1.75,.35,1),color .4s,text-shadow .6s}
  .compass-nav .mark:hover span{transform:rotateX(20deg);color:#6b1c12}
  .compass-nav .mark[aria-selected=true] span,.compass-nav .mark[aria-current] span{color:#8c1a10;transform:translateY(-.16em) rotateX(0) scale(var(--s,1.3));text-shadow:.10em .17em .10em #3a200e59,.2em .32em .28em #3a200e40}
  .compass-nav .mark:focus-visible span{outline:2px solid #6b1c12;outline-offset:1px;background:#f3e7c9b8}
  .compass-nav.flat .rail{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:center;gap:.5rem;padding:1rem}.compass-nav.flat .mark{position:static;background:#efe3c6e6}.compass-nav.flat .mark span{transform:none!important}
  @media (prefers-reduced-motion:reduce){.compass-nav .mark span{transition:color .2s}}
  </style><div class="grip"></div>${links ? '<nav class="rail"></nav>' : '<div class="rail" role="tablist"></div>'}`
  element.append(root); const rail = root.querySelector('.rail'), grip = root.querySelector('.grip'); rail.setAttribute('aria-label', o.label)
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x })
  const tabs = o.items.map(it => {
    const t = document.createElement(it.href ? 'a' : 'button'), s = document.createElement('span'); t.className = 'mark'; s.textContent = it.label; t.append(s)
    if (it.href) t.href = it.href; else { t.type = 'button'; if (!links) { t.setAttribute('role', 'tab'); t.id ||= `compass-nav-${it.id}`; if (it.panel) t.setAttribute('aria-controls', it.panel) } } rail.append(t); return t })
  function mark() { tabs.forEach((t, i) => { const c = i === sel; if (links) c ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); else { t.setAttribute('aria-selected', c); t.tabIndex = c ? 0 : -1; const p = o.items[i].panel && document.getElementById(o.items[i].panel); if (p) { p.hidden = !c; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id) } } }) }
  mark()
  let whenChosen = () => {}
  function select(i, quiet) { if (i < 0) return; i = (i % N + N) % N; const same = i === sel; sel = i; mark(); whenChosen(same); if (!same && !quiet) element.dispatchEvent(new CustomEvent('compass-nav:change', { bubbles: true, detail: { index: i, id: o.items[i].id } })) }
  tabs.forEach((t, i) => { on(t, 'click', () => select(i)); on(t, 'dragstart', e => e.preventDefault()) })
  on(rail, 'keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], at = tabs.indexOf(document.activeElement); let to = d ? at + d : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : null; if (to == null || at < 0) return; e.preventDefault(); to = (to + N) % N; tabs[to].focus({ preventScroll: true }); if (!links) select(to) })
  const api = { select: i => select(typeof i === 'string' ? o.items.findIndex(x => x.id === i) : i), get selected() { return o.items[sel].id } }

  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true')
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } catch { /* no WebGL */ }
  if (!renderer) { root.classList.add('flat'); grip.remove(); const img = new Image(); img.src = o.fallback; img.alt = ''; root.prepend(img); return Object.assign(api, { ready: Promise.resolve(), destroy() { ac.abort(); root.remove() } }) }
  root.prepend(canvas); canvas.style.opacity = 0; canvas.style.transition = 'opacity .5s'
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false
  const trash = [], keep = x => (trash.push(x), x), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 4, 20)
  camera.position.set(0, AIM + Math.sin(EL) * D, Math.cos(EL) * D); camera.lookAt(0, AIM, 0); camera.updateMatrixWorld()
  const mesh = (g, m, p, shade = true) => { const x = new THREE.Mesh(keep(g), m); x.castShadow = x.receiveShadow = shade; p.add(x); return x }

  /* the photograph behind */
  const blank = keep(new THREE.DataTexture(new Uint8Array([150, 138, 108, 255]), 1, 1)); blank.needsUpdate = true
  const plateM = keep(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: blank }, b: { value: blank }, half2: { value: new THREE.Vector2() }, off: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D a,b; uniform vec2 half2; uniform float off; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);}
    void main(){ vec2 t=v*half2+vec2(0.,off), u=t/vec2(${IN[0]},${IN[1]}), w=t/vec2(${OUT[0]},${OUT[1]}); vec3 c=texture2D(b,w*.5+.5).rgb; w=smoothstep(1.,.86,abs(u)); c=mix(c,texture2D(a,clamp(u,-1.,1.)*.5+.5).rgb,w.x*w.y); c*=2.; c*=1.-dot(v,v)*.13; gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)*.018; }` })), plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), plateM); plate.frustumCulled = false; plate.renderOrder = -1; scene.add(plate)

  /* the works. gimbal ring turns on the box's left and right pins, the bowl on the ring's front and back ones */
  const gim = new THREE.Group(), bowl = new THREE.Group(), turn = new THREE.Group(), cardG = new THREE.Group(), needle = new THREE.Group(); gim.position.y = .62; gim.add(bowl); scene.add(gim)
  const live = new THREE.Group(); live.position.y = -.62; bowl.add(live); live.add(turn)
  const B1 = keep(brass({ seed: 2 })), B2 = keep(brass({ seed: 9, engrave: 1 })), B3 = keep(brass({ seed: 5, dim: .35 }))
  const band = lathe([[1.095, -.045], [1.095, .030], [1.102, .040], [1.148, .040], [1.156, .030], [1.156, -.045], [1.148, -.052], [1.10, -.052], [1.095, -.045]]); mesh(band.toNonIndexed(), B1, gim).geometry.computeVertexNormals()
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(.026, .026, .16, 24).rotateZ(Math.PI / 2).translate(s * 1.215, 0, 0), B1, gim); mesh(new THREE.CylinderGeometry(.040, .046, .026, 24).rotateZ(-s * Math.PI / 2).translate(s * 1.166, 0, 0), B1, gim); mesh(new THREE.CylinderGeometry(.026, .026, .13, 24).rotateX(Math.PI / 2).translate(0, 0, s * 1.05), B1, bowl); const screw = mesh(new THREE.SphereGeometry(.040, 24, 12, 0, TAU, 0, 1.2).scale(1, .5, 1).translate(0, .030, s * 1.125), B1, gim); screw.receiveShadow = false }
  mesh(lathe([[.30, .16], [.70, .22], [.90, .36], [.975, .52], [.985, .645]]), B3, live)                          // the bowl
  mesh(lathe([[.850, .50], [.858, .690], [.872, .705], [.872, .752]], 160), keep(Object.assign(brass({ seed: 7, dim: .45 }), { side: THREE.BackSide })), live) // its inner wall
  mesh(new THREE.CircleGeometry(.87, 64).rotateX(-Math.PI / 2).translate(0, .515, 0), keep(new THREE.MeshStandardMaterial({ color: 0x0b0d0c, roughness: .18, envMapIntensity: .5 })), live)
  const ringMesh = mesh(bezel().toNonIndexed(), B2, turn); ringMesh.geometry.computeVertexNormals()
  { // smooth across the coin edge, crisp across the chamfers: average only neighbours within 32 degrees
    const g = ringMesh.geometry, p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = i => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`
    for (let i = 0; i < p.count; i++) { const k = key(i); let a = map.get(k); if (!a) map.set(k, a = []); a.push(i) } const src = n.array.slice(), out = n.array
    for (const a of map.values()) for (const i of a) { let x = 0, y = 0, z = 0; for (const j of a) if (src[i * 3] * src[j * 3] + src[i * 3 + 1] * src[j * 3 + 1] + src[i * 3 + 2] * src[j * 3 + 2] > .85) { x += src[j * 3]; y += src[j * 3 + 1]; z += src[j * 3 + 2] } const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l } }
  // the mark you steer by: an enamel arrowhead let into the ring, with a small thumb stud behind it
  { const s = new THREE.Shape(); s.moveTo(0, .884); s.lineTo(.056, .964); s.lineTo(0, .948); s.lineTo(-.056, .964); s.closePath(); mesh(new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, .768, 0), keep(new THREE.MeshPhysicalMaterial({ color: 0x8e130b, roughness: .25, clearcoat: 1, clearcoatRoughness: .06 })), turn)
    mesh(lathe([[.0001, .052], [.018, .050], [.029, .040], [.031, .026], [.022, .012], [.022, -.01]], 40).translate(0, .745, -1.0), B1, turn) }

  /* card and needle */
  live.add(cardG); cardG.position.y = .635; const cardT = keep(new THREE.CanvasTexture(drawCard(1536, 'Georgia'))); cardT.colorSpace = THREE.SRGBColorSpace; cardT.anisotropy = 8
  const cardM = keep(new THREE.MeshStandardMaterial({ map: cardT, color: 0xd6cdbb, roughness: .8, envMapIntensity: .7 })); cardM.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;')
    // the wall round it shuts out sky light near the rim, and the dome gathers sun into a soft crescent on the far side
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <opaque_fragment>', `{ float r=length(vW.xz); vec2 d=vW.xz/max(r,1e-3); float toSun=dot(d,normalize(vec2(${SUN.x},${SUN.z}))); outgoingLight*=mix(1.,.50+.12*-toSun,smoothstep(.48,.86,r)); float cr=exp(-pow((r-.665)/.045,2.))*smoothstep(.55,1.,-toSun); outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*cr*.75; }\n#include <opaque_fragment>`) }
  const disc = lathe([[.0001, .012], [.4, .009], [.815, -.004], [.825, -.010], [.825, -.016]], 128); { const p = disc.attributes.position, u = disc.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / 1.65, .5 - p.getZ(i) / 1.65) } mesh(disc, cardM, cardG)
  mesh(lathe([[.0001, .052], [.030, .050], [.052, .040], [.058, .026], [.074, .020], [.080, .010]], 48), B1, cardG)
  live.add(needle); needle.position.y = .706; const steel = keep(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .20, envMapIntensity: 1.5 })); mesh(needleGeo(), steel, needle)
  mesh(lathe([[.0001, .046], [.014, .043], [.022, .034], [.036, .030], [.040, .018], [.040, .006]], 40), B1, needle); mesh(new THREE.SphereGeometry(.013, 16, 10).translate(0, .046, 0), keep(new THREE.MeshPhysicalMaterial({ color: 0x6d0f12, roughness: .08, clearcoat: 1 })), needle)

  /* the glass: only reflections, added over what is beneath */
  const rim = .876, rise = .215, GR = (rim * rim + rise * rise) / (2 * rise), glassM = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { sun: { value: SUN }, glint: { value: 0 }, sweep: { value: -2 } },
    vertexShader: 'varying vec3 vN,vW,vL; void main(){ vN=mat3(modelMatrix)*normal; vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vN,vW,vL; uniform vec3 sun; uniform float glint,sweep; ${NOISE}
    float pane(float x,float a,float b,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
    vec3 room(vec3 r,float s){ // the window seen along r: nine panes, a bright sky, trees low down; dim plaster round it
      vec3 X=normalize(cross(vec3(0.,1.,0.),sun)), Y=cross(sun,X); float d=dot(r,sun); vec2 p=vec2(dot(r,X),dot(r,Y))/max(d,1e-3); vec3 c=vec3(.12,.105,.085)*(.6+.5*r.y); if(d<.05) return c;
      float s2=s*.012+.006; float w=0.; for(int i=0;i<3;i++) for(int j=0;j<3;j++){ vec2 o=vec2(float(i)-1.,float(j)-1.)*vec2(.150,.140); w+=pane(p.x,o.x-.068,o.x+.068,s2)*pane(p.y,o.y-.063,o.y+.063,s2); }
      float sky=mix(.55,1.25,smoothstep(-.35,.30,p.y+.06*n3(vec3(p*9.,1.)))); c+=vec3(.92,.97,1.)*w*sky*4.6; c+=vec3(1.,.9,.7)*w*exp(-dot(p-vec2(.03,.02),p-vec2(.03,.02))*500.)*60.; return c; }
    void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vW); float c=max(dot(n,v),0.), f=.04+.96*pow(1.-c,5.); vec3 r=reflect(-v,n);
      float smear=f3(vL*vec3(7.,7.,7.)+3.), dust=smoothstep(.80,.93,n3(vL*95.))*.5; vec3 col=room(r,smear)*f*(1.+glint*.9); // front face
      col+=room(reflect(-v,normalize(n+vec3(.035,0.,-.03))),1.)*f*.28;                                          // and its faint twin off the back
      float k=dot(vL.xz,vec2(.78,.62)); col+=vec3(1.,.95,.84)*exp(-pow((k-sweep)/.055,2.))*.15*smoothstep(.876,.6,length(vL.xz)); // the travelling glint
      col+=vec3(.9,.8,.62)*(dust*.035+smear*.012); float edge=smoothstep(.80,.876,length(vL.xz)); col+=vec3(.35,.42,.38)*edge*.10; gl_FragColor=vec4(col,f*.5+edge*.22);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })), gl = new THREE.SphereGeometry(GR, 96, 24, 0, TAU, 0, Math.asin(rim / GR)).translate(0, .752 + rise - GR, 0); const glass = mesh(gl, glassM, live, false); glass.renderOrder = 5

  /* light: the same sun, and the room the camera cannot see */
  const sun = new THREE.DirectionalLight(0xffe2b4, 4.1); sun.position.copy(SUN).multiplyScalar(6).add(new THREE.Vector3(0, .6, 0)); sun.target.position.set(0, .6, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.2, bottom: -1.2, near: 3, far: 9 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .004; sun.shadow.radius = 3; scene.add(sun, sun.target)
  function lightRoom(pano) {
    const s = new THREE.Scene(), bg = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: pano, color: new THREE.Color(4, 4, 4) })); bg.rotation.y = -Math.PI / 2; s.add(bg)
    const X = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), Y = SUN.clone().cross(X), pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 11.4, 12), side: THREE.DoubleSide })
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.55), pm); q.position.copy(SUN).multiplyScalar(8).addScaledVector(X, i * 1.86).addScaledVector(Y, j * 1.7); q.lookAt(0, 0, 0); s.add(q) }
    const g = new THREE.PMREMGenerator(renderer); scene.environment?.dispose(); scene.environment = keep(g.fromScene(s, 0, .1, 60).texture); g.dispose() }

  /* --------------------------------------------------------------------- physics */
  const ang = i => i / N * TAU, wrap = a => a - TAU * Math.round(a / TAU)
  // th needle, ring the brass ring, card its yaw; tx/tz lean of the bowl on its gimbals
  const st = { th: ang(sel), v: 0, ring: ang(sel), rv: 0, goal: ang(sel), card: 0, cv: 0, tx: 0, tz: 0, vx: 0, vz: 0, cx: 0, cz: 0, cvx: 0, cvz: 0, drag: null, sweep: -2, armed: false, glint: 0 }
  whenChosen = () => {
    st.goal = st.ring + wrap(ang(sel) - st.ring); st.armed = true; st.sweep = -2
    if (reduce.matches) { Object.assign(st, { ring: st.goal, th: st.goal, v: 0, rv: 0, card: 0, cv: 0, tx: 0, tz: 0, vx: 0, vz: 0, cx: 0, cz: 0, cvx: 0, cvz: 0, armed: false }); canvas.animate([{ opacity: .35 }, { opacity: 1 }], 280) } wake() }
  function step(dt) {
    const pv = st.v
    if (!st.drag) st.rv += ((st.goal - st.ring) * 95 - st.rv * 15) * dt; st.ring += st.rv * dt; if (st.drag) st.rv *= Math.exp(-dt * 14)
    // k sin(error), but never so weak at half a turn that it hangs there
    const e = wrap(st.ring - st.th), pull = Math.sign(e) * Math.max(Math.sin(Math.abs(e)), Math.min(Math.abs(e), .45)); st.v += (pull * 27 - st.v * 1.75) * dt; st.th += st.v * dt
    st.cv += (-st.card * 9 - st.cv * 1.5 + (st.v - st.cv) * .55) * dt; st.card += st.cv * dt
    const kick = st.v - pv, s = Math.sin(st.th), c = Math.cos(st.th) // the needle's reaction rocks bowl and card
    st.vx += (-st.tx * 46 - st.vx * 2.6) * dt + kick * c * .030; st.vz += (-st.tz * 46 - st.vz * 2.6) * dt + kick * s * .030; st.tx += st.vx * dt; st.tz += st.vz * dt
    st.cvx += (-(st.cx + st.tx) * 30 - st.cvx * 2.2) * dt - kick * s * .018; st.cvz += (-(st.cz + st.tz) * 30 - st.cvz * 2.2) * dt + kick * c * .018; st.cx += st.cvx * dt; st.cz += st.cvz * dt
    if (st.armed && !st.drag && Math.abs(e) < .09 && Math.abs(st.v) < .55) { st.armed = false; st.sweep = -1.15; element.dispatchEvent(new CustomEvent('compass-nav:settle', { detail: { id: o.items[sel].id } })) }
    if (st.sweep > -2) { st.sweep += dt * 2.3; if (st.sweep > 1.3) st.sweep = -2 }
    st.glint += ((st.sweep > -2 ? Math.max(0, 1 - Math.abs(st.sweep + .45) * 2.2) : 0) - st.glint) * Math.min(1, dt * 14)
  }
  let raf = 0, last = 0, time = 0, seen = true, W = 1, H = 1, gone = false, room = null, ready = false; const pace = pacer(30, false)
  function render() {
    const i = reduce.matches ? 0 : 1, t = time * i // ship's motion: slow, tiny, never quite repeating
    const sx = i * (.010 * Math.sin(t * .83) + .005 * Math.sin(t * 1.37 + 1)), sz = i * (.012 * Math.sin(t * .67 + 2) + .005 * Math.sin(t * 1.61))
    gim.rotation.x = st.tx + sx; bowl.rotation.z = st.tz + sz; turn.rotation.y = -st.ring
    cardG.rotation.set(st.cx - sx * 1.6, -st.card - i * .010 * Math.sin(t * .51), st.cz - sz * 1.6); needle.rotation.set(st.cx * .7 - sx * 1.3, -st.th - i * (.007 * Math.sin(t * 1.9) + .004 * Math.sin(t * 3.3 + 1)), st.cz * .7 - sz * 1.3)
    glassM.uniforms.glint.value = st.glint; glassM.uniforms.sweep.value = st.sweep; renderer.clear(); renderer.render(scene, camera)
  }
  const turning = () => st.drag || Math.hypot(st.v, wrap(st.ring - st.th) * 5.2) + Math.abs(st.rv) > .08 // how fast it goes and how far it still has to swing
  const busy = () => st.drag || Math.abs(st.v) + Math.abs(st.rv) + Math.abs(st.goal - st.ring) > .012 || st.sweep > -2 || Math.abs(st.vx) + Math.abs(st.vz) + Math.abs(st.cvx) + Math.abs(st.cvz) > .03
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden || !ready) return
    const real = last ? (now - last) / 1000 : 0, dt = Math.min(.05, real), b = busy()
    if (!b && !reduce.matches && !pace.due(now)) { raf = requestAnimationFrame(frame); return } raf = -1 /* a wake() from in here must not start a second loop */; // at rest the drift needs only about 30 pictures a second
    last = now; time += dt; if (pace.tick(real, !!turning())) size(); for (let i = 0; i < 6; i++) step(dt / 6); render()
    if (!reduce.matches || b || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0 }
  const wake = () => { if (!raf && !dead && seen && !gone && ready && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }

  const v = new THREE.Vector3(), put = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] }
  const size = () => { renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false) }
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); size()
    const asp = W / H, hy = Math.max(2.36 / D, 2.45 / D / asp), off = -.30 / D; camera.fov = 2 * Math.atan(hy) / RAD; camera.aspect = asp; camera.updateProjectionMatrix(); camera.projectionMatrix.elements[9] = off / hy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    plateM.uniforms.half2.value.set(hy * asp, hy); plateM.uniforms.off.value = off; root.style.setProperty('--u', H / 2 / (hy * D) + 'px')
    const s2 = W < 560 ? 1.16 : 1.34 // names stand round the box, clear of it whatever its shape
    tabs.forEach((e, i) => { const a = ang(i), sx = Math.sin(a), sz = -Math.cos(a), flat = Math.abs(sx) < .5 * Math.abs(sz) + .3; let x, z, l = null; if (flat) { z = Math.sign(sz) * (sz > 0 ? 2.38 : 2.24); x = sx / Math.max(.2, Math.abs(sz)) * 1.1 } else { x = Math.sign(sx) * (sx < 0 ? 1.52 : sz > 0 ? 1.88 : 1.78); z = sz * 2.1; l = sx > 0 ? 0 : 1 } /* clear of the box's shadow, so the ink stays readable */ const [px, py] = put(x, 0, z), w = e.offsetWidth, h = e.offsetHeight; e.style.setProperty('--s', s2); e.style.setProperty('--o', flat ? '50%' : sx > 0 ? '12%' : '88%'); e.style.transform = `translate(${clamp(px - w * (l ?? .5), 2, W - w - 2)}px,${py - h / 2}px)` })
    const [ax] = put(-1.16, .7, 0), [bx] = put(1.16, .7, 0), [, ay] = put(0, .7, -1.16), [, by] = put(0, .7, 1.16); Object.assign(grip.style, { left: ax + 'px', width: bx - ax + 'px', top: ay + 'px', height: by - ay + 'px' }); wake()
  }

  /* ----------------------------------------------------------------------- input */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.76), hit = new THREE.Vector3(), at = e => { const r = root.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2), camera); ray.ray.intersectPlane(plane, hit); return Math.atan2(hit.x, -hit.z) }
  on(grip, 'pointerdown', e => { if (e.button) return; grip.setPointerCapture(e.pointerId); grip.classList.add('held'); const a = at(e); st.drag = { id: e.pointerId, a, moved: 0, x: e.clientX, y: e.clientY }; const l = Math.hypot(hit.x, hit.z); if (!reduce.matches) { st.vx += hit.z / Math.max(l, .3) * .16; st.vz -= hit.x / Math.max(l, .3) * .16 } wake() }) // a press leans the bowl towards the finger
  on(grip, 'pointermove', e => { const d = st.drag; if (!d || d.id !== e.pointerId) return; const a = at(e), da = wrap(a - d.a); d.a = a; d.moved += Math.abs(da); st.ring += da; const dt = Math.max(8, e.timeStamp - (d.t || 0)); d.t = e.timeStamp; st.rv = clamp(da / dt * 1000, -9, 9) * .35
    if (reduce.matches) st.th = st.ring; const near = Math.round(st.ring / TAU * N); if (near !== d.near && d.near != null) element.dispatchEvent(new CustomEvent('compass-nav:pass', { detail: { index: (near % N + N) % N } })); d.near = near; wake() })
  const up = e => { const d = st.drag; if (!d || d.id !== e.pointerId) return; st.drag = null; grip.classList.remove('held'); let a = st.ring + st.rv * .12; if (d.moved < .03) a = d.a; const i = ((Math.round(a / TAU * N) % N) + N) % N, was = sel; select(i); if (links && o.follow && i !== was && o.items[i].href?.startsWith('#')) history.replaceState(null, '', o.items[i].href) }
  on(grip, 'pointerup', up); on(grip, 'pointercancel', up)
  on(document, 'visibilitychange', wake); on(reduce, 'change', wake); on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; cancelAnimationFrame(raf); raf = 0; canvas.style.visibility = 'hidden'; root.classList.add('flat'); tabs.forEach(t => { t.style.transform = '' }); root.style.background = `center/cover url("${o.fallback}")` }); on(canvas, 'webglcontextrestored', () => { gone = false; canvas.style.visibility = root.style.background = ''; if (room) lightRoom(room); root.classList.remove('flat'); resize() })
  const ro = new ResizeObserver(resize); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root)

  const tl = new THREE.TextureLoader(), tex = f => tl.loadAsync(url(f)).then(t => { keep(t); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; /* the sheet runs on past the plate */ return t })
  const loaded = Promise.all([tex('./table.webp'), tex('./chart.webp'), tex('./room.webp'), document.fonts.load('italic 40px "Compass Fell"').catch(() => 0)]).then(([a, b, r]) => {
    if (dead) return; plateM.uniforms.a.value = a; plateM.uniforms.b.value = b; lightRoom(room = r); cardT.image = drawCard(1536, '"Compass Fell",Georgia,serif'); cardT.needsUpdate = true; ready = true; resize(); render(); canvas.style.opacity = 1; wake() })
  resize()
  return Object.assign(api, { ready: loaded, state: st,
    /** hold one exact moment, for stills and tests */
    pose(p = {}) { cancelAnimationFrame(raf); raf = 1; if (p.sel != null) { sel = p.sel; mark(); st.ring = st.th = st.goal = ang(sel) } Object.assign(st, p); time = p.time ?? 0; render() },
    /** run the physics without drawing, for tests */
    simulate(s) { const out = []; for (let i = 0; i < s * 360; i++) { step(1 / 360); if (i % 18 === 0) out.push(+st.th.toFixed(3)) } return out },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); trash.forEach(x => x.dispose?.()); renderer.dispose(); root.remove() }
  })
}

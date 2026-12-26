// grimoire-tabs: tabs as the ribbon markers of an old book. Pull one and the leaves between here and there
// lift, bend, catch the light and fall, and the section you asked for is lying open.
//
//   import { mount } from './grimoire-tabs.js'
//   mount(element, { items: [{ id: 'herbs', label: 'Herbs', title: 'On Herbs', html: '<p>...</p>', draw(ctx, w, h) {} }, ...] })
//   element.addEventListener('grimoire-tabs:change', e => e.detail.id)
// Each section is a real tabpanel: live HTML laid on the page with a perspective transform, so it can be read
// aloud, selected, searched and linked. `draw` inks the left-hand page; leave it out for a blank leaf.
//
// How it is made:
//  1. The book, clasps, cloth and light are a path-traced photograph with blank pages.
//  2. A turning leaf is not textured with paper. It carries the photograph of the page it is lifting from, and
//     only the CHANGE of light is added: E(normal now) / E(normal at rest). So at either end of the turn it is
//     the photograph exactly, and there is no moment when a model takes over from a picture.
//  3. Shape: the slope of a leaf along its width runs from the resting curve of the right page to that of the
//     left. Its middle leads and its free edge lags behind in the air, on a spring. Lengths never stretch.
//  4. Seen against the window the sheet lets light through, tinted by its own thickness, with the ink of the
//     far side showing as a ghost.
//  5. While leaves move, the words are drawn on them: every word of the live HTML is measured where the browser
//     put it and inked at that spot on a canvas. When the book lies still, the HTML itself takes their place.
import * as THREE from '../_shared/three.module.min.js'

const clamp = THREE.MathUtils.clamp, url = f => new URL(f, import.meta.url).href, RAD = Math.PI / 180, SEG = 28, MAXL = 6, CUT = 10
const D = 12, EL = 62 * RAD, AIM = .2, IN = [1.9 / D, 1.36 / D], OUT = [3.6 / D, 2.6 / D] // the lens of the plates
const PW = 1.5, PH = 2.1, TX0 = .235, TX1 = 1.5                                            // page size; where the flat of the page begins
const hill = x => .13 + .46 * (1 - Math.exp(-x / .13)) - .05 * x                           // the resting page, gutter to edge
// its slope as a function of distance along the paper
const LEN = (() => { let l = 0, y = hill(0); for (let i = 1; i <= 600; i++) { const n = hill(i / 600 * PW); l += Math.hypot(PW / 600, n - y); y = n } return l })()
const REST = (() => { const out = []; let l = 0, x = 0, k = 0; const dx = 1e-4; for (let i = 0; i < SEG; i++) { const s = (i + .5) / SEG * LEN; while (l < s) { l += Math.hypot(dx, hill(x + dx) - hill(x)); x += dx } out.push(Math.atan2(hill(x + dx) - hill(x), dx)) } return out })()

/* ----------------------------------------------------------------- five engravings */
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647 }
const INK = '#2b1a10'
function pen(c, w = 1) { c.strokeStyle = c.fillStyle = INK; c.lineWidth = w; c.lineCap = c.lineJoin = 'round' }
const ART = {
  stars(c, w, h) { const r = rng(17), R = w * .42, X = w / 2, Y = h * .42; pen(c, w * .0032); for (const k of [1, .975, .80, .55, .28]) { c.beginPath(); c.arc(X, Y, R * k, 0, 7); c.stroke() } c.lineWidth = w * .0018
    for (let i = 0; i < 180; i++) { const a = i * 2 * RAD, k = i % 15 ? i % 5 ? .985 : .96 : .93; c.beginPath(); c.moveTo(X + Math.cos(a) * R * .975, Y + Math.sin(a) * R * .975); c.lineTo(X + Math.cos(a) * R * k * .975, Y + Math.sin(a) * R * k * .975); c.stroke() } for (let i = 0; i < 12; i++) { const a = i * 30 * RAD; c.globalAlpha = .5; c.beginPath(); c.moveTo(X + Math.cos(a) * R * .06, Y + Math.sin(a) * R * .06); c.lineTo(X + Math.cos(a) * R * .80, Y + Math.sin(a) * R * .80); c.stroke(); c.globalAlpha = 1 }
    c.beginPath(); c.ellipse(X + R * .13, Y - R * .1, R * .62, R * .60, 0, 0, 7); c.setLineDash([w * .012, w * .008]); c.stroke(); c.setLineDash([])
    const star = (x, y, q) => { c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * 30 * RAD, l = i % 2 ? q * .42 : q; c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l) } c.closePath(); c.fill() }
    for (let k = 0; k < 9; k++) { let a = r() * 6.28, d = (.18 + r() * .55) * R, x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d, n = 3 + (r() * 4 | 0), t = r() * 6.28; for (let i = 0; i < n; i++) { star(x, y, w * (.007 + r() * .010)); const nx = x + Math.cos(t) * w * .055, ny = y + Math.sin(t) * w * .055; if (i < n - 1 && Math.hypot(nx - X, ny - Y) < R * .78) { c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny } t += (r() - .5) * 2.2 } } for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * .79; c.beginPath(); c.arc(X + Math.cos(a) * d, Y + Math.sin(a) * d, w * .0018, 0, 7); c.fill() } },
  herbs(c, w, h) { const r = rng(5); pen(c); const leaf = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = w * .0026; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, -l * .30, l * .75, -l * .22, l, 0); c.bezierCurveTo(l * .75, l * .22, l * .3, l * .30, 0, 0); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(l * .95, 0); c.stroke(); c.lineWidth = w * .0014; for (let i = 1; i < 9; i++) { const u = i / 9, q = l * .21 * Math.sin(Math.PI * Math.min(1, u * 1.08)); c.beginPath(); c.moveTo(u * l * .9, 0); c.quadraticCurveTo(u * l + l * .06, -q * .5, u * l + l * .10, -q); c.moveTo(u * l * .9, 0); c.quadraticCurveTo(u * l + l * .06, q * .5, u * l + l * .10, q); c.stroke() } for (let i = 0; i < 16; i++) { const u = .15 + i * .045, q = l * .20 * Math.sin(Math.PI * u); c.beginPath(); c.moveTo(u * l, q * .35); c.lineTo(u * l + l * .02, q * .95); c.stroke() } c.restore() }
    const stem = (x0, y0, x1, y1, bow, n, L) => { const at = u => [x0 + (x1 - x0) * u + bow * Math.sin(u * 3.1), y0 + (y1 - y0) * u]; c.lineWidth = w * .006; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(...at(i / 40)); c.stroke(); for (let i = 0; i < n; i++) { const u = .22 + .74 * i / n, [x, y] = at(u), s = i % 2 ? 1 : -1; leaf(x, y, s > 0 ? -.55 - r() * .25 : Math.PI + .55 + r() * .25, L * (1.15 - u * .75)) } const [x, y] = at(1); for (let k = 0; k < 9; k++) leaf(x, y, -Math.PI / 2 + (k - 4) * .36, L * .34); c.beginPath(); c.arc(x, y, w * .014, 0, 7); c.fill() }
    stem(w * .50, h * .80, w * .48, h * .13, w * .05, 13, w * .27); stem(w * .49, h * .80, w * .20, h * .36, -w * .04, 7, w * .15); stem(w * .51, h * .80, w * .80, h * .33, w * .05, 7, w * .15); c.lineWidth = w * .003; for (let i = 0; i < 17; i++) { let x = w * .5 + (r() - .5) * w * .03, y = h * .80; c.beginPath(); c.moveTo(x, y); const a = (i - 8) / 8 * 1.1; for (let k = 0; k < 9; k++) { x += Math.sin(a) * w * .016 + (r() - .5) * w * .010; y += Math.cos(a) * w * .013; c.lineTo(x, y) } c.stroke() } },
  tides(c, w, h) { pen(c); const Y = h * .20, X = w / 2, R = w * .13; c.lineWidth = w * .003; c.beginPath(); c.arc(X, Y, R, 0, 7); c.stroke(); c.lineWidth = w * .0016; for (let i = 0; i < 34; i++) { const y = -R + 2 * R * (i + .5) / 34, q = Math.sqrt(R * R - y * y); c.beginPath(); c.moveTo(X + q * .12 + q * .1 * Math.sin(i * 1.7), Y + y); c.lineTo(X + q, Y + y); c.stroke() } for (let i = 0; i < 48; i++) { const a = i * 7.5 * RAD, l = i % 2 ? 1.18 : 1.36; c.beginPath(); c.moveTo(X + Math.cos(a) * R * 1.10, Y + Math.sin(a) * R * 1.10); c.lineTo(X + Math.cos(a) * R * l, Y + Math.sin(a) * R * l); c.stroke() }
    c.save(); c.beginPath(); c.rect(w * .07, h * .36, w * .86, h * .46); c.clip(); const f = (x, k) => Math.sin(x * 9 + k * .75) * .6 + Math.sin(x * 17 - k * .4) * .25 + Math.sin(x * 4 + k * .2) * .5; for (let k = 0; k < 40; k++) { const y0 = h * (.42 + k * .0112 * (1 + k * .004)), am = h * .004 * (1 + k * .13); c.globalAlpha = .55 + .45 * (k % 4 === 0); c.lineWidth = w * (k % 4 ? .0017 : .0034); c.beginPath(); for (let i = 0; i <= 160; i++) { const x = i / 160; c.lineTo(x * w, y0 - am * (1 - Math.abs(f(x, k)))) } c.stroke() } c.restore(); c.globalAlpha = 1; c.lineWidth = w * .003; c.strokeRect(w * .07, h * .36, w * .86, h * .46) },
  stones(c, w, h) { const r = rng(23); pen(c); const cry = (x, y, a, l, q) => { c.save(); c.translate(x, y); c.rotate(a); const p = [[-q, 0], [-q * .92, -l * .82], [-q * .1, -l], [q * .86, -l * .80], [q, 0]], m = [-q * .25, -l * .80], n = [-q * .28, 0]; c.beginPath(); p.forEach(v => c.lineTo(...v)); c.closePath(); c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; c.fill(); c.restore(); c.lineWidth = w * .0036; c.stroke(); c.lineWidth = w * .0024; c.beginPath(); c.moveTo(...p[2]); c.lineTo(...m); c.lineTo(...n); c.moveTo(...p[1]); c.lineTo(...m); c.lineTo(...p[3]); c.stroke(); c.lineWidth = w * .0014; for (let i = 1; i < 15; i++) { const u = i / 15; c.beginPath(); c.moveTo(m[0] + (p[3][0] - m[0]) * u, m[1]); c.lineTo(n[0] + (q - n[0]) * u, -l * .8 * (.25 * r())); if (i > 5) c.stroke() } for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-q * .85 + i * q * .13, -l * .05); c.lineTo(-q * .85 + i * q * .13, -l * (.2 + r() * .3)); c.stroke() } c.restore() }
    const B = h * .70; [[-.62, .52, .055, .20], [.66, .50, .055, .80], [-.40, .78, .070, .30], [.42, .74, .065, .70], [-.20, 1.05, .080, .40], [.22, .98, .075, .60], [.02, 1.3, .098, .50], [-.75, .26, .04, .27], [.80, .28, .045, .72], [-.1, .45, .06, .44], [.16, .40, .055, .57]].forEach(([a, l, q, x]) => cry(w * x, B, a, l * w * .42, q * w)); c.lineWidth = w * .0016; for (let k = 0; k < 230; k++) { const x = w * (.14 + r() * .72), d = 1 - Math.abs(x / w - .5) / .42, y = B + r() * h * .055 * Math.max(.15, d); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * .02, y + (r() - .3) * w * .012); c.stroke() } },
  winds(c, w, h) { pen(c); const V = [[.30, .26, 1], [.70, .34, -1], [.36, .56, -1], [.72, .66, 1], [.28, .78, 1]], r = rng(41); c.lineWidth = w * .0022; for (let k = 0; k < 330; k++) { let x = .09 + r() * .82, y = .10 + r() * .74; c.globalAlpha = .45 + r() * .55; c.beginPath(); c.moveTo(x * w, y * h); for (let i = 0; i < 34; i++) { let vx = .5, vy = 0; for (const [a, b, s] of V) { const dx = x - a, dy = (y - b) * h / w, d = dx * dx + dy * dy + .003; vx += -dy * s / d * .16; vy += dx * s / d * .16 } const l = Math.hypot(vx, vy) || 1; x += vx / l * .006; y += vy / l * .006 * w / h; if (x < .07 || x > .93 || y < .08 || y > .86) break; c.lineTo(x * w, y * h) } c.stroke() } c.globalAlpha = 1; c.lineWidth = w * .003; c.strokeRect(w * .07, h * .08, w * .86, h * .78) }
}
const ITEMS = [
  { id: 'stars', label: 'Stars', title: 'Of Stars', draw: ART.stars, html: '<p>They do not move. <em>We</em> move, and call it their rising. Choose one near the pole and it will keep still for you all night, which is more than can be said of most friends.</p><p>Learn seven by name. The rest will introduce themselves.</p>' },
  { id: 'herbs', label: 'Herbs', title: 'Of Herbs', draw: ART.herbs, html: '<p>Cut before the dew has gone, and never the first plant you find: it may be the only one. Hang the stems head down, out of the sun, and wait for them to whisper when touched.</p><p>What heals in a pinch may harm in a handful.</p>' },
  { id: 'tides', label: 'Tides', title: 'Of Tides', draw: ART.tides, html: '<p>Twice a day the sea remembers the moon and goes to look for her. It is late by fifty minutes each time, and has never once apologised.</p><p>Mark the hour on the harbour wall. In a month you will have drawn a curve no hand could improve.</p>' },
  { id: 'stones', label: 'Stones', title: 'Of Stones', draw: ART.stones, html: '<p>A crystal is patience you can hold. It adds one thin floor after another, always at the same angle, in the dark, with nobody watching.</p><p>Warm it in your palm before you ask it anything. It has been cold for a very long time.</p>' },
  { id: 'winds', label: 'Winds', title: 'Of Winds', draw: ART.winds, html: '<p>No one has seen a wind, only what it is doing to something else. Study smoke, barley, washing on a line.</p><p>Where two meet they turn about each other like dancers, and whatever stands in the middle hears perfect quiet.</p>' }]

/* ------------------------------------------------------------------------ shaders */
const COMMON = `const vec3 SUN=vec3(-.7360,.5060,-.4487); const float PW=${LEN.toFixed(4)},HZ=${(PH / 2).toFixed(3)};
  uniform vec2 cut[${MAXL * (CUT + 1)}]; uniform float live, up[${MAXL}];
  // how much of the window a point can see past the leaves in the air. each leaf is a bent line in cross-section
  float shade(vec3 P,float self){ float s=1.; for(int k=0;k<${MAXL};k++){ if(float(k)>=live) break; if(float(k)==self) continue; float best=0.; vec2 L=SUN.xy, o=P.xy; { vec2 a=cut[k*11]; float t=(a.x-o.x)/L.x; if(a.y>-1.&&t>.012&&o.y+L.y*t<=a.y){ float z=P.z+SUN.z*t; best=smoothstep(-.5,.5,(HZ-abs(z))/(.03+t*.3))*smoothstep(.012,.13,t); } } // the root of the leaf goes on down into the spine
      for(int i=0;i<${CUT};i++){ vec2 a=cut[k*${CUT + 1}+i], b=cut[k*${CUT + 1}+i+1]; float ext=i==${CUT - 1}?3.5:1.; vec2 e=b-a, q=a-o; float den=L.x*e.y-L.y*e.x; if(abs(den)<1e-5) continue; float t=(q.x*e.y-q.y*e.x)/den, u=(q.x*L.y-q.y*L.x)/den; if(t<.012||u<0.||u>ext) continue;
        float w=.03+t*.30, al=(float(i)+u)/${CUT.toFixed(1)}*PW, z=P.z+SUN.z*t; float c=smoothstep(-.5,.5,(PW-al)/w)*smoothstep(-.5,.5,(HZ-abs(z))/w)*smoothstep(.012,.13,t)*smoothstep(0.,.45,abs(den)/length(e)); best=max(best,c); } // skimming rays fade, so the hump of a leaf has no hard edge
      s*=1.-best*.80*up[k]; } return s; }`
const PHOTO = `uniform sampler2D a,b; vec3 photo(vec2 t){ vec2 u=t/vec2(${IN[0]},${IN[1]}), w=t/vec2(${OUT[0]},${OUT[1]}); vec3 c=texture2D(b,w*.5+.5).rgb; w=smoothstep(1.,.88,abs(u)); return mix(c,texture2D(a,clamp(u,-1.,1.)*.5+.5).rgb,w.x*w.y)*2.; }`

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
  const o = { items: ITEMS, selected: 0, label: 'Chapters', fallback: url('./still.webp'), ...options }
  const N = o.items.length, reduce = matchMedia('(prefers-reduced-motion: reduce)'), uid = 'gr' + Math.random().toString(36).slice(2, 7)
  let sel = Math.max(0, typeof o.selected === 'string' ? o.items.findIndex(i => i.id === o.selected) : o.selected), dead = false
  const DYE = ['#7a2a20', '#5a6440', '#3d5266', '#b59c70', '#5e3a48', '#7c5a2c', '#6b3a22', '#46505c']
  const root = document.createElement('div'); root.className = 'grimoire-tabs'
  root.innerHTML = `<style>
  @font-face{font-family:"Grimoire Fell";src:url(${url('./imfell-roman.woff2')}) format("woff2");font-display:swap}
  @font-face{font-family:"Grimoire Fell";font-style:italic;src:url(${url('./imfell-italic.woff2')}) format("woff2");font-display:swap}
  .grimoire-tabs{position:absolute;inset:0;overflow:hidden;background:#5d4322;font-family:"Grimoire Fell","IM Fell English",Palatino,Georgia,serif}
  .grimoire-tabs canvas.view,.grimoire-tabs>img{position:absolute;inset:0;width:100%;height:100%;display:block}.grimoire-tabs>img{object-fit:cover}
  .grimoire-tabs .leaf{position:absolute;left:0;top:0;width:var(--w);height:var(--h);box-sizing:border-box;transform-origin:0 0;color:#2b1a10;font-size:var(--f);line-height:1.36;overflow:hidden auto;scrollbar-width:none;mix-blend-mode:multiply}
  .grimoire-tabs .recto{padding:calc(var(--h)*.075) calc(var(--w)*.10) calc(var(--h)*.04) calc(var(--w)*.05)}
  .grimoire-tabs .recto h2{margin:0 0 .5em;font-weight:400;font-size:2em;line-height:1.1;letter-spacing:-.005em;text-wrap:balance}.grimoire-tabs .recto p{margin:0 0 .7em;text-wrap:pretty;hyphens:manual}
  .grimoire-tabs .recto a{color:#7e1f1c}.grimoire-tabs .recto:focus-visible{outline:2px solid #7e1f1c;outline-offset:-6px}
  .grimoire-tabs .verso canvas{position:absolute;inset:0;width:100%;height:100%}
  .grimoire-tabs .panel{transition:opacity .16s}.grimoire-tabs.turning .panel{opacity:0}
  .grimoire-tabs .measure{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden;contain:strict}.grimoire-tabs .measure .leaf{transform:none!important}
  .grimoire-tabs .ribbons{position:absolute;inset:0;pointer-events:none;z-index:2}
  .grimoire-tabs .ribbon{position:absolute;left:0;top:0;pointer-events:auto;box-sizing:border-box;display:flex;align-items:flex-end;justify-content:center;min-height:44px;padding:0;margin:0;border:0;background:none;color:#f0e2c4;font:inherit;font-size:clamp(15px,calc(var(--u)*.078),24px);line-height:1.25;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
  .grimoire-tabs .ribbon span{padding:.05em .3em .12em;border-radius:3px;text-shadow:0 1px 3px #1a0d04,0 0 9px #1a0d04b0;white-space:nowrap;transition:color .3s,transform .6s cubic-bezier(.2,1.6,.4,1)}
  .grimoire-tabs .ribbon:hover span{color:#fffaf0}.grimoire-tabs .ribbon[aria-selected=true] span{color:#ffd98f;transform:translateY(.10em) scale(1.12)}
  .grimoire-tabs .ribbon:focus-visible span{outline:2px solid #ffd98f;outline-offset:1px;background:#2a180ac0}
  .grimoire-tabs.flat{display:grid;place-items:center}.grimoire-tabs.flat .verso{display:none}.grimoire-tabs.flat .leaf{position:relative;width:min(78vw,340px);height:auto;font-size:16px;background:#dcc9a0;padding:1.5rem;mix-blend-mode:normal}.grimoire-tabs.flat .ribbons{inset:auto 0 3vh;display:flex;justify-content:center;gap:.3rem}.grimoire-tabs.flat .ribbon{position:static;min-width:44px;background:#2a180ad0;align-items:center}
  @media (prefers-reduced-motion:reduce){.grimoire-tabs .ribbon span{transition:color .2s}.grimoire-tabs .panel{transition:opacity .3s}}
  </style><div class="ribbons" role="tablist"></div><div class="measure" aria-hidden="true"></div>`
  element.append(root); const rail = root.querySelector('.ribbons'), bench = root.querySelector('.measure'); rail.setAttribute('aria-label', o.label)
  const ac = new AbortController(), on = (el, n, f, x) => el.addEventListener(n, f, { signal: ac.signal, ...x })
  const pages = o.items.map((it, i) => {
    const panel = document.createElement('div'); panel.className = 'panel'; panel.id = `${uid}-p${i}`; panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', `${uid}-t${i}`); panel.hidden = i !== sel
    const verso = document.createElement('div'), recto = document.createElement('div'); verso.className = 'leaf verso'; recto.className = 'leaf recto'; verso.setAttribute('aria-hidden', 'true'); recto.tabIndex = 0
    if (it.title) { const h = document.createElement('h2'); h.textContent = it.title; recto.append(h) } if (it.element) recto.append(it.element); else if (it.html) { const d = document.createElement('div'); d.innerHTML = it.html; recto.append(...d.childNodes) }
    const art = document.createElement('canvas'); verso.append(art); panel.append(verso, recto); root.insertBefore(panel, bench); return { panel, verso, recto, art, draw: it.draw } })
  const tabs = o.items.map((it, i) => { const t = document.createElement('button'), s = document.createElement('span'); t.className = 'ribbon'; t.type = 'button'; t.id = `${uid}-t${i}`; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', `${uid}-p${i}`); s.textContent = it.label; t.append(s); rail.append(t); on(t, 'click', () => select(i)); return t })
  const mark = () => { tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === sel); t.tabIndex = i === sel ? 0 : -1 }); pages.forEach((p, i) => { p.panel.hidden = i !== sel }) }
  mark()
  let whenChosen = () => {}
  function select(i, quiet) { if (i < 0) return; i = (i % N + N) % N; const was = sel; if (was === i) { whenChosen(was, i); return } sel = i; mark(); whenChosen(was, i); if (!quiet) element.dispatchEvent(new CustomEvent('grimoire-tabs:change', { bubbles: true, detail: { index: i, id: o.items[i].id } })) }
  on(rail, 'keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], at = tabs.indexOf(document.activeElement); let to = d ? at + d : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : null; if (to == null || at < 0) return; e.preventDefault(); to = (to + N) % N; tabs[to].focus({ preventScroll: true }); select(to) })
  const api = { select: i => select(typeof i === 'string' ? o.items.findIndex(x => x.id === i) : i), get selected() { return o.items[sel].id } }

  const canvas = document.createElement('canvas'); canvas.className = 'view'; canvas.setAttribute('aria-hidden', 'true')
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } catch { /* no WebGL */ }
  if (!renderer) { root.classList.add('flat'); return Object.assign(api, { ready: Promise.resolve(), destroy() { ac.abort(); root.remove() } }) }
  root.prepend(canvas); root.style.setProperty('--on', 0); canvas.style.opacity = 0; canvas.style.transition = 'opacity .5s'
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.autoClear = false
  const trash = [], keep = x => (trash.push(x), x), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 6, 20)
  camera.position.set(0, AIM + Math.sin(EL) * D, Math.cos(EL) * D); camera.lookAt(0, AIM, 0); camera.updateMatrixWorld(); const inv = camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
  const blank = keep(new THREE.DataTexture(new Uint8Array([120, 90, 50, 255]), 1, 1)), clear = keep(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)); blank.needsUpdate = clear.needsUpdate = true
  const shared = { a: { value: blank }, b: { value: blank }, cut: { value: Array.from({ length: MAXL * (CUT + 1) }, () => new THREE.Vector2()) }, live: { value: 0 }, up: { value: new Array(MAXL).fill(0) }, lamp: { value: 1 } }
  const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'

  /* the photograph, with shadows of flying leaves laid over it */
  const plateM = keep(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, half2: { value: new THREE.Vector2() }, off: { value: new THREE.Vector2() }, cam: { value: camera.position }, basis: { value: new THREE.Matrix3().setFromMatrix4(camera.matrixWorld) } },
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `varying vec2 v; uniform vec2 half2,off; uniform vec3 cam; uniform mat3 basis; uniform float lamp; ${PHOTO} ${COMMON}
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);}
    void main(){ vec2 t=v*half2+off; vec3 c=photo(t); if(live>0.){ vec3 r=basis*vec3(t,-1.); vec3 P=cam+r*((.03-cam.y)/r.y), Q=cam+r*((.50-cam.y)/r.y); if(abs(Q.x)<1.56&&abs(Q.z)<1.06) P=Q; float s=shade(P,-1.); c*=mix(vec3(.30,.33,.38),vec3(1.),s); }
      c*=1.+(lamp-1.)*smoothstep(-.02,.22,t.x); vec2 q=v; c*=1.-dot(q,q)*.20; gl_FragColor=vec4(c,1.); ${tail} gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)*.018; }` }))
  const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), plateM); plate.frustumCulled = false; plate.renderOrder = -10; scene.add(plate)

  /* leaves. attribute q = (step along the width 0..SEG, height -1..1). the bend is integrated in the vertex shader */
  const BEND = `float turn(float s,float z,vec4 k){ float e=k.x*(1.-k.x)*4.; float u=k.x+(k.y*(s-.28)+k.z*z*s)*e; return clamp(u,0.,1.); }`
  const bend = (s, z, k) => clamp(k.x + (k.y * (s - .28) + k.z * z * s) * k.x * (1 - k.x) * 4, 0, 1)
  const leafG = keep((() => { const g = new THREE.BufferGeometry(), v = [], ix = [], R = 14; for (let j = 0; j <= R; j++) for (let i = 0; i <= SEG; i++) v.push(i, j / R * 2 - 1, 0); for (let j = 0; j < R; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i; ix.push(a, a + SEG + 1, a + 1, a + 1, a + SEG + 1, a + SEG + 2) } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g })())
  const toInk = { r: { value: new THREE.Matrix3() }, l: { value: new THREE.Matrix3() } }, shotM = { value: new THREE.Matrix4() }
  const leafMat = id => keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, rest: { value: REST }, k: { value: new THREE.Vector4() }, lift: { value: 0 }, front: { value: clear }, back: { value: clear }, inkR: toInk.r, inkL: toInk.l, shot: shotM, id: { value: id }, show: { value: 1 } },
    vertexShader: `uniform float rest[${SEG}]; uniform vec4 k; uniform float lift; uniform mat4 shot; varying vec3 vW,vN; varying vec4 vR,vL; varying float vS; ${BEND}
    vec3 lie(float n,float z,float side){ float x=0.,y=.13; for(int i=0;i<${SEG};i++){ if(float(i)>=n) break; float a=rest[i]; x+=cos(a); y+=sin(a)*${(LEN / SEG).toFixed(6)}; } return vec3(x*side*${(LEN / SEG).toFixed(6)},y,z); }
    void main(){ float n=position.x, zn=position.y, dl=${(LEN / SEG).toFixed(6)}; float x=0.,y=.13,a=0.; for(int i=0;i<${SEG};i++){ if(float(i)>=n&&i>0) break; float r=rest[i]; a=r+(3.14159265-2.*r)*turn((float(i)+.5)/${SEG}.,zn,k); if(float(i)<n){ x+=cos(a)*dl; y+=sin(a)*dl; } }
      vec3 P=vec3(x,y+lift*smoothstep(0.,4.,n),zn*${(PH / 2).toFixed(3)}); vN=vec3(-sin(a),cos(a),0.); vW=P; vS=n/${SEG}.; vR=shot*vec4(lie(n,P.z,1.),1.); vL=shot*vec4(lie(n,P.z,-1.),1.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec3 vW,vN; varying vec4 vR,vL; varying float vS; uniform vec4 k; uniform sampler2D front,back; uniform mat3 inkR,inkL; uniform float id,lamp,show; ${PHOTO} ${COMMON}
    vec3 E(vec3 n){ float d=dot(n,SUN); return vec3(1.,.955,.88)*smoothstep(-.12,1.05,d)*1.30+vec3(.80,.90,1.)*(.17+.11*n.y)+vec3(1.,.62,.30)*max(dot(n,vec3(.96,.27,-.06)),0.)*.17*lamp; }
    float ink(sampler2D t,mat3 m,vec2 s){ vec3 q=m*vec3(s,1.); vec2 u=q.xy/q.z; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return 1.; return texture2D(t,vec2(u.x,1.-u.y)).r; }
    void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vW); bool up=gl_FrontFacing; vec2 r=vR.xy/-vR.z, l=vL.xy/-vL.z; vec3 nf=up?n:-n; // up: we are looking at the recto
      vec2 q=up?r:l; vec3 c=photo(q); vec3 dx=dFdx(vW),dy=dFdy(vW); // the normal the paper had when it was photographed
      float s=vS*${LEN.toFixed(4)}; float x=abs(up?vR.x/-vR.z:vL.x/-vL.z)*${D.toFixed(1)}; float sl=.46/.13*exp(-x/.13)-.05; vec3 n0=normalize(vec3(-sl*(up?1.:-1.),1.,0.));
      float f=ink(front,inkR,r), bk=ink(back,inkL,l); float mine=up?f:bk, far=up?bk:f; mine=mix(1.,mine,show); far=mix(1.,far,show);
      vec3 ghost=mix(vec3(.62,.50,.38),vec3(1.),far); float sh=shade(vW+nf*.01,id); vec3 now=E(nf);
      float through=smoothstep(.0,.9,dot(-nf,SUN)); vec3 glow=vec3(1.,.70,.38)*through*1.05*ghost*(.86+.14*mine); // window light soaking through from behind
      float moved=smoothstep(0.,.03,k.x*(1.-k.x)); vec3 ratio=mix(vec3(1.),now/max(E(n0),vec3(.05)),moved); c*=ratio*mix(vec3(.34,.37,.42),vec3(1.),sh);
      vec3 paper=vec3(.80,.70,.53); c+=paper*glow*moved*mix(.35,1.,sh)*.62; vec3 dye=mix(vec3(.060,.030,.016),vec3(1.),mine); c*=dye;
      float gut=smoothstep(.0,.16,s); c*=mix(1.,mix(.5,1.,gut),moved*.8); vec2 z=gl_FragCoord.xy; c*=1.+(lamp-1.)*smoothstep(-.02,.22,q.x); gl_FragColor=vec4(c,1.); ${tail} }` }))
  const mkLeaf = i => { const m = new THREE.Mesh(leafG, leafMat(i)); m.frustumCulled = false; m.visible = false; scene.add(m); return m }
  const still = [mkLeaf(-1), mkLeaf(-1)], air = Array.from({ length: MAXL }, (_, i) => mkLeaf(i)); still[1].material.uniforms.k.value.x = 1; still.forEach(m => { m.renderOrder = -5 })

  /* ribbons: silk, one per section, coming out of the block at the depth of its chapter */
  const RX = i => .15 + (i + .5) / N * 1.36, RSEG = 40
  const silkM = c => keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { dye: { value: new THREE.Color(c) }, hot: { value: 0 } }, vertexShader: 'varying vec3 vN,vW; varying vec2 vU; void main(){ vN=normal; vU=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vN,vW; varying vec2 vU; uniform vec3 dye; uniform float hot; const vec3 SUN=vec3(-.7360,.5060,-.4487); float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float e=abs(vU.x-.5)*2., v=vU.y; if(v>.90&&(v-.90)/.10>e*1.0+.02) discard; vec3 n=normalize(vN); n.x+=(vU.x-.5)*.5+.05*sin(v*17.+vU.x*2.); n=normalize(n); if(n.y<0.&&n.z<0.) n=-n; vec3 V=normalize(cameraPosition-vW); vec3 T=normalize(cross(n,vec3(1.,0.,0.))); vec3 H=normalize(V+SUN);
      float d=max(dot(n,SUN),0.)*1.15+.24+.12*max(n.y,0.); float tw=.5+.5*sin(vU.x*150.); float fade=n2(vec2(vU.x*3.,v*14.)); vec3 c=dye*(.72+.55*fade); c=mix(c,c*1.35+.006,smoothstep(.86,.95,e)*.5); c*=.86+.14*tw; float th=dot(T,H); float s=pow(max(sqrt(max(1.-th*th,0.)),0.),22.); c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.34)*.80; c=c*d+(dye*.6+.05)*s*.16*(.5+.5*tw); c*=mix(.80,1.12,hot); c*=smoothstep(-.05,.10,v); c*=mix(.42,1.,smoothstep(.05,.55,v)); // deep in the shade of the block, then out into the room
      gl_FragColor=vec4(c,1.); ${tail} }` }))
  const cloudT = keep((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(19, 6, 26, 104); return new THREE.CanvasTexture(c) })()), cloudM = keep(new THREE.MeshBasicMaterial({ map: cloudT, transparent: true, opacity: .62, depthWrite: false, toneMapped: false }))
  const ribbons = o.items.map((it, i) => {
    const g = keep(new THREE.BufferGeometry()), n = (RSEG + 1) * 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const uv = [], ix = []; for (let j = 0; j <= RSEG; j++) { uv.push(0, j / RSEG, 1, j / RSEG); if (j < RSEG) { const a = j * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) } } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix)
    const m = new THREE.Mesh(g, silkM(it.ribbon || DYE[i % DYE.length])), s = new THREE.Mesh(keep(new THREE.PlaneGeometry(.30, .80).rotateX(-Math.PI / 2)), cloudM); m.frustumCulled = false; m.renderOrder = 3; s.renderOrder = 2; scene.add(s, m); return { m, s, x: RX(i), pull: i === sel ? 1 : 0, v: 0, sway: 0, sv: 0 } })
  function drape(r, i, t) { // over the block's edge, down past the board, out across the cloth
    const L = .30 + .15 * r.pull, ye = .43 - .20 * (i + .5) / N, z0 = 1.02, P = [[z0, ye], [z0 + .055, ye - .004 + .02 * r.pull], [z0 + .105, ye - .09], [z0 + .125, .20], [z0 + .165, .135], [z0 + .195, .06], [z0 + .25, .022], [z0 + .29 + L * .35, .016 + .016 * Math.max(0, r.sv) + .012 * r.pull * Math.abs(Math.sin(r.v)) + .006], [z0 + .27 + L * .7, .012 + .014 + .010 * (i % 3)], [z0 + .27 + L, .026 + .006 * Math.abs(Math.sin(t * .7 + i))]].map(([z, y], k) => new THREE.Vector3(r.x + (i - (N - 1) / 2) * .012 * Math.max(0, k - 4) + r.sway * .02 * Math.max(0, k - 5) + .004 * Math.sin(t * .8 + i * 2 + k * .6) * Math.max(0, k - 6), y, z))
    const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), p = r.m.geometry.attributes.position, n = r.m.geometry.attributes.normal, a = new THREE.Vector3(), d = new THREE.Vector3(); for (let j = 0; j <= RSEG; j++) { c.getPoint(j / RSEG, a); c.getTangent(j / RSEG, d); const w = .049, tw = .10 * Math.sin(j / RSEG * 5 + i * 1.9) * j / RSEG; for (const s of [0, 1]) { const q = s ? 1 : -1; p.setXYZ(j * 2 + s, a.x + q * w, a.y + (q * tw * w > 0 ? q * tw * w : 0), a.z + q * d.x * -w * .5); n.setXYZ(j * 2 + s, -tw, d.z, -d.y) } } p.needsUpdate = n.needsUpdate = true
    r.s.position.set(r.x + .035 + (i - (N - 1) / 2) * .04, .012, z0 + .27 + L * .5 + .03); r.s.scale.set(1, 1, (L + .12) / .56); r.end = z0 + .27 + L; r.xe = P[9].x; r.m.material.uniforms.hot.value = r.pull }

  /* ------------------------------------------------------------- words onto canvases */
  const inks = new Map(); let gen = 0, pxW = 300, pxH = 480
  function inkOf(i, side) { // 'r' text or 'l' picture, made when first needed and again after a resize
    const key = side + i, had = inks.get(key); if (had && had.gen === gen) return had.t
    const dpr = Math.min(2, devicePixelRatio || 1) * 1.15, c = had?.c ?? document.createElement('canvas'); c.width = Math.round(pxW * dpr); c.height = Math.round(pxH * dpr); const x = c.getContext('2d'); x.fillStyle = '#fff'
    x.scale(dpr, dpr); const p = pages[i]
    if (side === 'l') { x.drawImage(p.art, 0, 0, pxW, pxH) } else {
      const e = p.recto.cloneNode(true); e.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); bench.append(e); e.scrollTop = p.recto.scrollTop; const o0 = e.getBoundingClientRect(), walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), rg = document.createRange(); x.textBaseline = 'alphabetic'
      for (let n; (n = walk.nextNode());) { const cs = getComputedStyle(n.parentElement); x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fillStyle = cs.color; if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; const up = cs.textTransform === 'uppercase'
        for (const m of n.data.matchAll(/\S+/g)) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const b = rg.getClientRects(); if (!b.length) continue; const q = b[0], mt = x.measureText('x'), asc = mt.fontBoundingBoxAscent, dsc = mt.fontBoundingBoxDescent; x.fillText(up ? m[0].toUpperCase() : m[0], q.left - o0.left, q.top - o0.top + (q.height - asc - dsc) / 2 + asc) } }
      e.querySelectorAll('img,canvas').forEach((q, k) => { const s = p.recto.querySelectorAll('img,canvas')[k], b = q.getBoundingClientRect(); try { x.drawImage(s, b.left - o0.left, b.top - o0.top, b.width, b.height) } catch { /* not ready or from elsewhere */ } }); e.remove() }
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, pxW, pxH)
    had?.t.dispose(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; inks.set(key, { c, t, gen }); return t }

  /* ---------------------------------------------------------------------- physics */
  let job = null, pending = null
  whenChosen = (was, to) => {
    ribbons[to].v += 2.4; ribbons[to].sv += 1.2; if (was === to) { wake(); return }
    if (reduce.matches) { const p = pages[to].panel; p.style.opacity = 0; requestAnimationFrame(() => { p.style.opacity = '' }); wake(); return }
    if (job) { pending = to; job.rush = 1.9; wake(); return } begin(was, to) }
  function begin(from, to) {
    const fwd = to > from, d = Math.abs(to - from), n = Math.min(MAXL, d + 1 + (d > 1 ? 1 : 0)); root.classList.add('turning')
    const mid = k => clamp(Math.round(from + (to - from) * k / n), 0, N - 1)
    job = { from, to, fwd, rush: 1, t: 0, leaves: Array.from({ length: n }, (_, k) => ({ p: 0, v: 0, b: 0, bv: 0, sk: (k % 2 ? -.06 : .10) - .02 * k, wait: k * .115, done: false, land: false, edge: k * 1.7 })) }
    // what is printed on each leaf: the first carries this page away, the last brings the other one in
    job.leaves.forEach((l, k) => { const u = air[k].material.uniforms, a = mid(k), b = mid(k + 1); if (fwd) { u.front.value = inkOf(a, 'r'); u.back.value = inkOf(b, 'l') } else { u.back.value = inkOf(a, 'l'); u.front.value = inkOf(b, 'r') } })
    still[0].material.uniforms.front.value = inkOf(fwd ? to : from, 'r'); still[1].material.uniforms.back.value = inkOf(fwd ? from : to, 'l'); wake() }
  function end() { const last = job.to; job = null; air.forEach(m => { m.visible = false }); still.forEach(m => { m.visible = false }); shared.live.value = 0; root.classList.remove('turning'); element.dispatchEvent(new CustomEvent('grimoire-tabs:open', { detail: { id: o.items[last].id } })); if (pending != null) { const p = pending; pending = null; if (p !== last) begin(last, p) } }
  const lingering = { t: 0 } // the drawn words stay under the live ones for a moment, so they never blink
  function step(dt) {
    ribbons.forEach((r, i) => { const g = i === sel ? 1 : 0; r.v += ((g - r.pull) * 60 - r.v * 8.5) * dt; r.pull += r.v * dt; r.sv += (-r.sway * 40 - r.sv * 4) * dt; r.sway += r.sv * dt })
    if (!job) return; dt *= job.rush * .60; job.t += dt; let all = true
    for (const l of job.leaves) {
      if ((l.wait -= dt) > 0) { all = false; continue }
      // a hand lifts the edge until it stands, then weight and air do the rest: gravity ~ cos(angle), and a cushion as it lands
      const c = Math.cos(Math.PI * l.p), hand = l.p < .54 ? 13.5 : 0, cushion = 9 * THREE.MathUtils.smoothstep(l.p, .72, 1); if (!l.done) { l.v += (hand - c * 6.2 - l.v * (2.1 + cushion)) * dt; l.p += l.v * dt }
      const want = .42 * (1 - THREE.MathUtils.smoothstep(l.p, .02, .42)) - l.v * .235 + (l.p > .6 ? -.10 : 0); l.bv += ((want - l.b) * 85 - l.bv * 7.5) * dt; l.b += l.bv * dt // the free edge: pulled first, then trailing, then whipping over
      if (l.p >= 1) { l.p = 1; if (l.v > .25) l.v *= -.10; else { l.v = 0; l.done = true } } if (l.p < 0) { l.p = 0; l.v = 0 } if (!l.done) all = false }
    if (all) end() }

  let raf = 0, last = 0, time = 0, seen = true, W = 1, H = 1, gone = false, ready = false; const pace = pacer(20, false)
  const kv = new THREE.Vector4()
  function render() {
    const idle = reduce.matches ? 0 : 1, t = time * idle; shared.lamp.value = 1 + idle * (.05 * Math.sin(t * 2.1) * Math.sin(t * 1.3) + .03 * Math.sin(t * 5.7) * Math.sin(t * .9)); ribbons.forEach((r, i) => drape(r, i, t))
    still.forEach(m => { m.visible = !!job }); if (job) { const n = job.leaves.length; shared.live.value = n; job.leaves.forEach((l, k) => {
      const m = air[k], q = job.fwd ? l.p : 1 - l.p, u = m.material.uniforms; m.visible = true; u.k.value.set(q, (job.fwd ? 1 : -1) * l.b * (job.fwd ? 1 : 1), l.sk * (job.fwd ? 1 : -1), 0); if (!job.fwd) u.k.value.y = -l.b; const order = job.fwd ? (1 - q) * (n - k) + q * (k + 1) : q * (n - k) + (1 - q) * (k + 1); u.lift.value = .006 * order + .05 * q * (1 - q)
      shared.up.value[k] = THREE.MathUtils.smoothstep(Math.min(q, 1 - q), 0, .22); kv.copy(u.k.value); let x = 0, y = .13 + u.lift.value; const dl = LEN / SEG; shared.cut.value[k * (CUT + 1)].set(0, y); let c = 1; for (let i = 0; i < SEG; i++) { const r = REST[i], a = r + (Math.PI - 2 * r) * bend((i + .5) / SEG, 0, kv); x += Math.cos(a) * dl; y += Math.sin(a) * dl; if (i + 1 >= c * SEG / CUT - 1e-6 && c <= CUT) shared.cut.value[k * (CUT + 1) + c++].set(x, y) } if (q < .004 || q > .996) for (let j = 0; j <= CUT; j++) shared.cut.value[k * (CUT + 1) + j].set(0, -5) }) }
    renderer.clear(); renderer.render(scene, camera) }
  const busy = () => job || ribbons.some((r, i) => Math.abs(r.v) + Math.abs(r.sv) > .01)
  function frame(now) {
    raf = 0; if (dead || !seen || document.hidden || !ready) return; const real = last ? (now - last) / 1000 : 0, dt = Math.min(.05, real), b = busy()
    if (!b && !reduce.matches && !pace.due(now)) { raf = requestAnimationFrame(frame); return } raf = -1 /* a wake() from in here must not start a second loop */;
    last = now; time += dt; if (pace.tick(real, !!b)) size(); for (let i = 0; i < 6; i++) step(dt / 6); render()
    if (!reduce.matches || b || !pace.calm) raf = requestAnimationFrame(frame); else raf = last = 0 }
  const wake = () => { if (!raf && !dead && seen && !gone && ready && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }

  /* ----------------------------------------------------------------------- layout */
  const v = new THREE.Vector3(), tan = p => { v.copy(p).applyMatrix4(inv); return [v.x / -v.z, v.y / -v.z] }, px = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] }
  // the 3x3 that takes the unit square to four points (tl, tr, br, bl)
  const quad = ([a, b, c, d]) => { const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1], q = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / q, h = (dx1 * dy3 - dx3 * dy1) / q; return new THREE.Matrix3().set(b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1], g, h, 1) }
  const size = () => { renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false) }
  function resize() {
    W = Math.max(1, root.clientWidth); H = Math.max(1, root.clientHeight); size(); const asp = W / H, tall = asp < 1.02
    const hy = tall ? Math.max(1.55, .97 / asp) / D : Math.max(1.60, 1.86 / asp) / D, ox = tall ? .79 / D : .04 / D, oy = (tall ? -.36 : -.37) / D
    camera.fov = 2 * Math.atan(hy) / RAD; camera.aspect = asp; camera.updateProjectionMatrix(); const e = camera.projectionMatrix.elements; e[8] = ox / (hy * asp); e[9] = oy / hy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); plateM.uniforms.half2.value.set(hy * asp, hy); plateM.uniforms.off.value.set(ox, oy)
    shotM.value.copy(inv); const u = H / 2 / (hy * D); root.style.setProperty('--u', u + 'px')
    for (const [side, cls, key] of [[1, 'recto', 'r'], [-1, 'verso', 'l']]) {
      const x0 = side > 0 ? TX0 : -TX1, x1 = side > 0 ? TX1 : -TX0, z = PH / 2, y = x => hill(Math.abs(x)) + .006, C = [[x0, -z], [x1, -z], [x1, z], [x0, z]].map(([x, zz]) => [x, y(x), zz]), S = C.map(c => px(...c)), m = quad(S)
      if (side > 0) { const w = Math.hypot(S[2][0] - S[3][0], S[2][1] - S[3][1]), h = Math.hypot(S[3][0] - S[0][0], S[3][1] - S[0][1]); if (Math.abs(w - pxW) + Math.abs(h - pxH) > .5) { pxW = Math.round(w); pxH = Math.round(h); gen++ } root.style.setProperty('--w', pxW + 'px'); root.style.setProperty('--h', pxH + 'px'); root.style.setProperty('--f', clamp(pxW / 17.2, 14, 30) + 'px') }
      const k = m.elements; pages.forEach(p => { p[cls].style.transform = `matrix3d(${[k[0] / pxW, k[1] / pxW, 0, k[2] / pxW, k[3] / pxH, k[4] / pxH, 0, k[5] / pxH, 0, 0, 1, 0, k[6], k[7], 0, k[8]].join(',')})` })
      toInk[key].value.copy(quad(C.map(c => tan(new THREE.Vector3(...c))))).invert() }
    const dpr = Math.min(2, devicePixelRatio || 1) * 1.15; pages.forEach(p => { const c = p.art; if (c.width !== Math.round(pxW * dpr) || c.height !== Math.round(pxH * dpr)) { c.width = Math.round(pxW * dpr); c.height = Math.round(pxH * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); p.draw?.(x, pxW, pxH) } })
    ribbons.forEach((r, i) => { const [x0] = px(r.x - .68 / N, .02, 1.6), [x1] = px(r.x + .68 / N, .02, 1.6), [, y0] = px(r.x, .3, 1.02), cx = px(r.x + (i - (N - 1) / 2) * .055, 0, 1.86), w = Math.max(44, x1 - x0), t = tabs[i]; t.style.width = w + 'px'; t.style.height = cx[1] + 14 - y0 + 'px'; t.style.transform = `translate(${cx[0] - w / 2}px,${y0}px)` })
    if (job) { const { from, to } = job; end(); void from; void to } if (ready) render(); wake() }

  // a sideways swipe across the pages turns to the next or the last section
  let sw = null; on(root, 'pointerdown', e => { if (e.button || rail.contains(e.target)) return; sw = { x: e.clientX, y: e.clientY, id: e.pointerId } }); on(window, 'pointerup', e => { if (!sw || sw.id !== e.pointerId) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null; if (e.pointerType === 'mouse' && String(getSelection())) return; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) { const to = clamp(sel - Math.sign(dx), 0, N - 1); if (to !== sel) select(to) } })
  on(document, 'visibilitychange', wake); on(reduce, 'change', wake); on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; cancelAnimationFrame(raf); raf = 0; canvas.style.visibility = 'hidden'; root.classList.add('flat'); root.style.removeProperty('--on'); [...pages.flatMap(p => [p.recto, p.verso]), ...tabs].forEach(e => { e.style.transform = e.style.width = e.style.height = '' }) }); on(canvas, 'webglcontextrestored', () => { gone = false; canvas.style.visibility = ''; root.classList.remove('flat'); root.style.setProperty('--on', 0); gen++; resize() })
  const ro = new ResizeObserver(resize); ro.observe(root); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(root)
  const tl = new THREE.TextureLoader(), tex = f => tl.loadAsync(url(f)).then(t => { keep(t); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t })
  resize()
  const loaded = Promise.all([tex('./book.webp'), tex('./cloth.webp'), document.fonts.load('20px "Grimoire Fell"').catch(() => 0), document.fonts.load('italic 20px "Grimoire Fell"').catch(() => 0)]).then(([a, b]) => {
    if (dead) return; shared.a.value = a; shared.b.value = b; gen++; ready = true; render(); renderer.compile(scene, camera); canvas.style.opacity = 1; wake()
    const later = globalThis.requestIdleCallback || (f => setTimeout(f, 200)); let i = 0; const next = () => { if (dead || i >= N) return; const t = [inkOf(i, 'r'), inkOf(i, 'l')]; t.forEach(x => renderer.initTexture(x)); i++; later(next) }; later(next) }) // ink the other sections while nothing is happening
  return Object.assign(api, { ready: loaded,
    /** hold one exact moment of a turn, for stills and tests: { from, to, t } seconds into it */
    pose(p = {}) { cancelAnimationFrame(raf); raf = 1; if (job) end(); if (p.to != null) { sel = p.to; mark(); ribbons.forEach((r, i) => { r.pull = i === sel ? 1 : 0; r.v = r.sv = r.sway = 0 }); if (p.from != null && p.t) { begin(p.from, p.to); for (let i = 0; i < p.t * 480 && job; i++) step(1 / 480) } } time = p.time ?? 0; render(); return job?.leaves.map(l => +l.p.toFixed(2)) },
    /** how long a turn takes, without drawing it */
    timing(a, b) { this.pose({ to: a }); begin(a, b); let t = 0; while (job && t < 9) { step(1 / 240); t += 1 / 240 } return +t.toFixed(2) },
    destroy() { dead = true; cancelAnimationFrame(raf); ac.abort(); ro.disconnect(); io.disconnect(); inks.forEach(i => i.t.dispose()); trash.forEach(x => x.dispose?.()); renderer.dispose(); root.remove() }
  })
}

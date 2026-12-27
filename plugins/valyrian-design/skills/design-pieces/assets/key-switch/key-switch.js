/**
 * Key switch: one very large keyboard key, pressed the way a good one presses.
 *
 *   const key = mount(element, { legend: 'K', note: 'Search', label: 'Search', shortcut: 'Mod+K' });
 *   element.addEventListener('key-switch:press', () => openSearch());      // at the bump, like a real switch
 *   element.addEventListener('key-switch:release', () => {});
 *   key.press(); key.setLegend('S', 'Save'); key.destroy();
 *
 * How it works, the parts that matter:
 *  1. The finger does not set a position, it sets a force. The switch pushes back along a curve with a bump in it,
 *     so the key stops for an instant, gives way, and hits the bottom. Nothing is timed by hand.
 *  2. The photograph is taken twice with the room light and twice with the lamp under the cap, up and down.
 *     Light adds, so lamp and room are mixed live, and the lamp can take any colour.
 *  3. The cap was photographed in neutral grey-white and is a real mesh carrying that photograph. Its colour and
 *     its legend are multiplied in, under the same light, so any colour looks like dyed plastic.
 */
// stage: any CSS colour in place of the desk. The object is cut from the photograph and its shadow (ground.webp) is laid over.
import * as THREE from '../_shared/three.module.min.js';
import { createStage, clamp, smooth, DECODE, NOISE } from './stage.js';

import { colour, unfilmAces, hex } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href;
/* centimetres, z up. TRAVEL is how far the cap goes down, CAP where its skirt starts. */
const TRAVEL = .38, CAP = 1.60, TOP = .70, HALF = 1.38;
const VIEW = { pos: [-5.8560119, -9.7460403, 7.4625249], look: [0, 0, 1.16], fov: 20.6, aspect: 1.6, focus: 12.3 };
const DEPTH = [0.04376, 0.08624];                                                         // black and white in depth.webp: 1 / distance
const CROP = [.32, .26, .69, .88];                                                             // where the cap sits in its own pictures

/* What the switch pushes back with, against travel 0..1: a spring, and a leaf that has to be got past. */
const resist = x => 13 + 24 * x + 25 * Math.exp(-(((x - .33) / .085) ** 2)) - 11 * Math.exp(-(((x - .54) / .10) ** 2));

const CAPS_VERT = /* glsl */`
attribute float part; uniform mat4 uHome; uniform vec4 uCrop; varying vec2 vA,vB; varying vec3 vL; varying float vPart;
void main(){ vPart=part; vL=position-vec3(0.,0.,${CAP.toFixed(3)});
  vec4 a=uHome*vec4(position,1.), b=uHome*vec4(position-vec3(0.,0.,${TRAVEL.toFixed(3)}),1.);        // the same point, as each photograph saw it
  vA=((a.xy/a.w*.5+.5)-uCrop.xy)/(uCrop.zw-uCrop.xy); vB=((b.xy/b.w*.5+.5)-uCrop.xy)/(uCrop.zw-uCrop.xy);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const CAPS_FRAG = /* glsl */`
uniform sampler2D tUp,tDown,tUpLit,tDownLit,tLegend; uniform float uDown; uniform vec3 uLamp,uCapC,uInk,uStem; varying vec2 vA,vB; varying vec3 vL; varying float vPart; ${DECODE} ${NOISE}
void main(){
  vec3 room=mix(open(texture2D(tUp,vA).rgb),open(texture2D(tDown,vB).rgb),uDown), lamp=mix(open(texture2D(tUpLit,vA).rgb),open(texture2D(tDownLit,vB).rgb),uDown)*uLamp;
  if(vPart<.5){ gl_FragColor=vec4((room+lamp)*uStem,1.); return; }
  // speckle of the moulded plastic, then the ink, which dyes a hair deeper than the surface
  float fleck=.985+.03*n2(vL.xy*70.+vL.z*50.); float top=smoothstep(.70,.76,vL.z);
  vec2 q=vec2(vL.x,vL.y-.03)/1.30+.5; float ink=top*texture2D(tLegend,q).a*step(0.,min(q.x,q.y))*step(max(q.x,q.y),1.);
  vec3 dye=mix(uCapC*fleck,uInk,ink*.97);
  gl_FragColor=vec4(room*(.045+.955*dye/.80)+lamp*(.02+.98*dye/.80),1.); }`;

const CSS = `
.ks{position:relative;overflow:hidden;background:#8f9dac center/cover no-repeat;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.ks-hit{position:absolute;padding:0;margin:0;border:0;background:none;outline:0;cursor:pointer;touch-action:manipulation;color:transparent;font-size:0}
.ks.flat .ks-hit{left:50%!important;top:50%!important;width:min(80vw,64vh)!important;height:min(70vw,60vh)!important;transform:translate(-50%,-50%);display:grid;place-items:end center;color:#10181f;font:600 24px/1.2 ks-legend,sans-serif}.ks.flat .ks-hit:focus-visible{outline:3px solid #10202e;outline-offset:6px;border-radius:24px}
.ks-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

const mac = /Mac|iP(hone|ad|od)/.test(navigator.platform || navigator.userAgent);
/** 'Mod+Shift+K' -> { key, mods }. Mod is Command on Apple machines and Control elsewhere. */
function parse(s) { if (!s) return null; const p = s.split('+').map(x => x.trim()).filter(Boolean), key = p.pop(), m = p.map(x => x.toLowerCase()); const mod = m.includes('mod'); return { key: key.length === 1 ? key.toLowerCase() : key.replace(/^space$/i, ' '), ctrl: m.includes('ctrl') || m.includes('control') || (mod && !mac), meta: m.includes('meta') || m.includes('cmd') || (mod && mac), alt: m.includes('alt'), shift: m.includes('shift') }; }
const spell = k => [k.ctrl && 'Control', k.alt && 'Alt', k.shift && 'Shift', k.meta && 'Meta', k.key === ' ' ? 'Space' : k.key.length === 1 ? k.key.toUpperCase() : k.key].filter(Boolean).join('+');

/**
 * options: { legend='K' (string), note='' (small second line), label (what it does, for screen readers), shortcut ('Mod+K'), preventDefault=true (keep the browser from using the shortcut),
 *            capColor='#f6ae22', inkColor='#1c1408', light='#ffc98a', stemTint='#ffffff', disabled=false, sound=false, fallback }
 */
export function mount(element, options = {}) {
  const o = { legend: 'K', note: '', shortcut: '', preventDefault: true, capColor: '#f6ae22', inkColor: '#1c1408', light: '#ffc98a', stemTint: '#ffffff', disabled: false, sound: false, fallback: url('rest.webp'), ...options };
  // a stage colour of the caller's own takes the desk's place: the object is cut from the photograph and its shadow laid over
  const mine = colour(options.stage), before = element.style.backgroundColor; if (mine) element.style.backgroundColor = hex(mine);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), el = (t, c, p) => Object.assign(document.createElement(t), { className: c, ...p });
  const css = el('style', '', { textContent: `@font-face{font-family:ks-legend;src:url("${url('outfit.woff2')}") format("woff2");font-weight:100 900}${CSS}` }), btn = el('button', 'ks-hit', { type: 'button', disabled: o.disabled }); element.classList.add('ks'); element.append(css, btn);
  const name = () => { btn.setAttribute('aria-label', o.label || [o.note, o.legend].filter(Boolean)[0]); btn.textContent = [o.legend, o.note].filter(Boolean).join('  '); }; name();
  let combo = parse(o.shortcut); const tell = () => (combo ? btn.setAttribute('aria-keyshortcuts', spell(combo)) : btn.removeAttribute('aria-keyshortcuts')); tell();
  const emit = (n, by) => element.dispatchEvent(new CustomEvent(`key-switch:${n}`, { detail: { by }, bubbles: true }));

  /* who is holding it down: 'pointer', 'key', 'shortcut' or 'code' */
  let by = null, fired = false, until = 0, stage = null, wake = () => {}, at = { x: 0, y: 0 }, dead = false;
  function down(who, p) { if (btn.disabled || by) return; by = who; fired = false; at = p || { x: 0, y: 0 }; until = 0; if (!stage) { fired = true; emit('press', who); } wake(); }
  function letUp(who) { if (by !== who) return; if (stage && !fired) { until = 1; return; } const was = by; by = null; until = 0; emit('release', was); wake(); }   // too quick for the switch: it still goes all the way
  function cancel() { if (by && !fired) { by = null; until = 0; wake(); } else if (by) letUp(by); }
  const tap = who => { down(who); until = 1; if (!stage) letUp(who); };
  let own = 0;
  on(btn, 'pointerdown', e => { if (e.button) return; const r = btn.getBoundingClientRect(); own = performance.now(); down('pointer', { x: clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y: clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) }); });
  on(window, 'pointerup', () => letUp('pointer')); on(window, 'pointercancel', () => { if (by === 'pointer') cancel(); }); on(window, 'blur', cancel); on(btn, 'contextmenu', e => { if (by === 'pointer') e.preventDefault(); });
  on(btn, 'keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.metaKey && !e.altKey) { own = performance.now(); if (!e.repeat) down('key'); } }); on(window, 'keyup', e => { own = performance.now(); if (by === 'key' && (e.key === 'Enter' || e.key === ' ')) letUp('key'); if (by === 'shortcut' && (e.key.toLowerCase() === combo?.key.toLowerCase() || ['Meta', 'Control', 'Alt', 'Shift'].includes(e.key))) letUp('shortcut'); });
  on(btn, 'click', e => { if (performance.now() - own > 400 && !by && e.detail === 0) tap('code'); });                                                   // assistive technology clicks without pressing
  on(window, 'keydown', e => { if (!combo || e.key.toLowerCase() !== combo.key.toLowerCase() || e.ctrlKey !== combo.ctrl || e.metaKey !== combo.meta || e.altKey !== combo.alt || e.shiftKey !== combo.shift) return; const bare = !combo.ctrl && !combo.meta && !combo.alt; if (bare && e.target.closest?.('input,textarea,select,[contenteditable]')) return; if (bare && e.target === btn && (e.key === ' ' || e.key === 'Enter')) return; if (o.preventDefault) e.preventDefault(); if (!e.repeat) down('shortcut'); });

  const flat = () => { element.style.backgroundColor = before; element.classList.add('flat'); element.style.backgroundImage = `url("${o.fallback}")`; };
  let paint = () => {}, audio = null; const colors = {};
  const api = { press: () => tap('code'), setLegend(legend, note = o.note) { o.legend = legend; o.note = note; name(); paint(); }, setShortcut(s) { combo = parse(s); tell(); }, set disabled(v) { btn.disabled = v; wake(); }, get disabled() { return btn.disabled; }, get pressed() { return !!by; },
    destroy() { dead = true; ac.abort(); stage?.destroy(); audio?.close(); element.style.backgroundColor = before; css.remove(); btn.remove(); element.classList.remove('ks', 'flat'); element.style.backgroundImage = ''; } };
  try { build(); } catch (e) { console.warn('key-switch: no WebGL, showing a photograph', e); stage = null; flat(); }
  return api;

  function build() {
    const PU = { tShade: null, uDown: { value: 0 }, uLamp: { value: new THREE.Color() }, uSide: { value: new THREE.Vector2() } }; delete PU.tShade;
    const lost = () => { flat(); };
    const st = createStage(element, { view: VIEW, calm, plate: { src: url('room.webp'), wide: url('room-wide.webp'), wideFov: 60, depth: url('depth.webp'), near: DEPTH[0], far: DEPTH[1], extra: { tShade: url('press-shade.webp'), tLitUp: url('lamp-up.webp'), tLitDown: url('lamp-down.webp'), ...(mine && { tGround: url('ground.webp') }) }, uniforms: Object.assign(PU, { uOwn: { value: mine ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(mine ? unfilmAces(mine, 1.02 / .6) : [0, 0, 0])) } }),
      glsl: `uniform sampler2D tShade,tLitUp,tLitDown; uniform float uDown; uniform vec3 uLamp; uniform sampler2D tGround; uniform float uOwn; uniform vec3 uFlat; vec3 shade(vec3 c, vec2 u){ if(uOwn>.5){ vec2 g=(min(u.x,u.y)<0.||max(u.x,u.y)>1.)?vec2(0.,1.):texture2D(tGround,u).rg; vec2 e_=abs(vUv-.5); g.y=mix(1.,g.y,smoothstep(.50,.41,e_.x)*smoothstep(.50,.41,e_.y)*smoothstep(0.,.07,min(min(u.x,1.-u.x),min(u.y,1.-u.y)))); c=mix(uFlat*g.y,c,g.x); } vec2 v=clamp(u,0.,1.); float in_=step(0.,min(u.x,u.y))*step(max(u.x,u.y),1.); vec2 e=smoothstep(vec2(0.),vec2(.08),v)*smoothstep(vec2(0.),vec2(.08),1.-v); float k=in_*e.x*e.y; c*=mix(vec3(1.),texture2D(tShade,v).rgb*2.,uDown*k); return c+mix(open(texture2D(tLitUp,v).rgb),open(texture2D(tLitDown,v).rgb),uDown)*uLamp*k*mix(1.,smoothstep(.50,.36,abs(vUv.x-.5))*smoothstep(.50,.36,abs(vUv.y-.5)),uOwn); }` },
      frame: a => ({ zoom: Math.max(.97, .96 / a), x: 0, y: 0 }), grade: { exposure: 1.02, bloom: .34, knee: mine ? [6, 9] : [1.8, 5], vignette: mine ? 0 : .34, center: [.5, .56] }, step, onResize: place, onLost: lost, onFound: () => { element.classList.remove('flat'); element.style.backgroundImage = ''; } });
    stage = st; const { scene, keep, U, shift } = st;
    /* the base hides what falls behind it */
    const hide = keep(new THREE.MeshBasicMaterial({ colorWrite: false })), box = new THREE.Mesh(keep(new THREE.CylinderGeometry(HALF * 1.32, HALF * 1.32, TOP, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2)), hide); box.position.z = TOP / 2; box.renderOrder = -5; scene.add(box);
    const rr = (h, r) => { const s = new THREE.Shape(); s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2); s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
    const rs = rr(HALF + .26, .62); rs.holes.push(rr(HALF + .20, .56)); const ring = new THREE.Mesh(keep(new THREE.ShapeGeometry(rs, 16)), keep(new THREE.MeshBasicMaterial({ color: 0x03080f, transparent: true, opacity: 0 }))); ring.position.z = .002; scene.add(ring);

    /* cap and stem, carrying their photographs */
    st.cam.projectionMatrix.makePerspective(...(h => [-h * VIEW.aspect, h * VIEW.aspect, h, -h])(.5 * Math.tan(VIEW.fov * Math.PI / 360)), .5, 60, st.cam.coordinateSystem); const homeM = st.cam.projectionMatrix.clone().multiply(st.cam.matrixWorld.clone().invert());
    const legend = paper(), lin = (c, k = 1) => new THREE.Color(c).multiplyScalar(k), CU = { uHome: { value: homeM }, uCrop: { value: new THREE.Vector4(...CROP) }, tUp: { value: st.load(url('cap-up.webp')) }, tDown: { value: st.load(url('cap-down.webp')) }, tUpLit: { value: st.load(url('cap-up-lit.webp')) }, tDownLit: { value: st.load(url('cap-down-lit.webp')) }, tLegend: { value: legend }, uDown: PU.uDown, uLamp: PU.uLamp, uCapC: { value: lin(o.capColor) }, uInk: { value: lin(o.inkColor) }, uStem: { value: lin(o.stemTint) } };
    const moving = new THREE.Group(), pivot = new THREE.Vector3(0, 0, CAP - .1); scene.add(moving);
    fetch(url('cap.bin')).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { if (dead) return; const [nv, nt, stem] = new Uint32Array(b, 0, 3), p = new Int16Array(b, 12, nv * 3), idx = new Uint16Array(b, 12 + nv * 6, nt * 3), g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, x => x / 10000), 3)); g.setAttribute('part', new THREE.BufferAttribute(Float32Array.from({ length: nv }, (_, i) => +(i >= stem)), 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ uniforms: CU, vertexShader: CAPS_VERT, fragmentShader: CAPS_FRAG, side: THREE.DoubleSide }))); m.frustumCulled = false; m.position.copy(pivot).negate(); moving.add(m); st.begin(); }).catch(e => { if (!dead) { console.warn('key-switch', e); stage = null; st.destroy(); flat(); } });

    /* ---- the switch ---- */
    let x = 0, v = 0, force = 0, held = 0, tx = 0, ty = 0, tvx = 0, tvy = 0, flash = 0, warm = .8, px = 0, py = 0, hover = false, t = 0, rest = true; const lampC = new THREE.Color(o.light);
    function step(dt) {
      t += dt;
      if (by) { held += dt; const want = held < .075 ? 33 : 100; force += (want - force) * Math.min(1, dt * 46); if (until && fired && x > .985 && held > .13) letUp(by), until = 0; else if (until && fired && held > .16) { const w = by; by = null; until = 0; emit('release', w); } }
      else { held = 0; force += (0 - force) * Math.min(1, dt * 60); }
      if (calm.matches) { const w = by ? 1 : 0; if (by && !fired && held > .02) { fired = true; emit('press', by); } x += (w - x) * Math.min(1, dt * 26); v = 0; }
      else {
        const a = (force - resist(x) - (x <= 0 ? 0 : 1.15 * v)) * 21; v += a * dt; x += v * dt;
        if (by && !fired && x > .46) { fired = true; flash = 1; emit('press', by); click(.7, 2300); }
        if (x >= 1) { if (v > 2.5) click(1, 900); x = 1; v = v > 1.2 ? -v * .16 : 0; }
        if (x <= 0) { if (v < -2.5) click(.55, 1500); x = 0; v = v < -1.2 ? -v * .30 : 0; } if (!by && x < .01 && Math.abs(v) < .9) x = v = 0; } // home: without this it hops on the spot for ever
      // off-centre fingers tip the cap; the stem has a little play
      const m = calm.matches ? 0 : 1, load = Math.min(1, force / 60) * m, wx = at.y * .030 * load, wy = at.x * .030 * load; for (let k = 0; k < 1; k++) { tvx += (900 * (wx - tx) - 22 * tvx) * dt; tx += tvx * dt; tvy += (900 * (wy - ty) - 22 * tvy) * dt; ty += tvy * dt; }
      moving.position.set(0, 0, pivot.z - x * TRAVEL); moving.rotation.set(tx, ty, 0); PU.uDown.value = x;
      flash *= Math.exp(-dt * 5.5); const breathe = m ? .05 * Math.sin(t * 1.1) : 0, on_ = btn.disabled ? .05 : (hover || by ? 1.12 : .80) + breathe; warm += (on_ - warm) * Math.min(1, dt * 9); PU.uLamp.value.copy(lampC).multiplyScalar(warm + flash * 1.5);
      const f = btn.matches(':focus-visible') ? 1 : 0; ring.material.opacity += (f - ring.material.opacity) * Math.min(1, dt * 16);
      const sx = px * .34 * m, sy = -py * .22 * m; shift.x += (sx - shift.x) * Math.min(1, dt * 3.4); shift.y += (sy - shift.y) * Math.min(1, dt * 3.4);
      const go = by || x > 0 || Math.abs(v) > .01 || flash > .01 || Math.abs(tx - wx) + Math.abs(ty - wy) + Math.abs(tvx) + Math.abs(tvy) > 2e-3 || Math.abs(sx - shift.x) + Math.abs(sy - shift.y) > .002 || Math.abs(f - ring.material.opacity) > .01 || Math.abs(on_ - warm) > .08; return go ? 2 : m ? 1 : 0;
    }
    function place() { const w = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b, c] of [[-1, -1, CAP], [1, -1, CAP], [1, 1, CAP], [-1, 1, CAP], [-.8, .8, CAP + .92], [.8, .8, CAP + .92], [-.8, -.8, CAP - TRAVEL], [.9, -.9, CAP - TRAVEL]]) { const p = st.project(w.set(a, b, c)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }); }
    wake = () => st.wake();
    on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; wake(); }); on(element, 'pointerleave', () => { px = py = 0; wake(); }); on(btn, 'pointerenter', () => { hover = true; wake(); }); on(btn, 'pointerleave', () => { hover = false; wake(); }); on(btn, 'focus', wake); on(btn, 'blur', () => { if (by === 'key') cancel(); wake(); });

    function click(g, hz) { if (!o.sound) return; try { audio ||= new AudioContext(); const c = audio, t0 = c.currentTime, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * .03, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 7); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.4; const e = c.createGain(); e.gain.value = .35 * g; n.connect(f).connect(e).connect(c.destination); n.start(t0); } catch {} }

    /* the legend, printed once per change */
    function paper() { const c = el('canvas', '', { width: 1024, height: 1024 }), g = c.getContext('2d'), tx_ = keep(new THREE.CanvasTexture(c)); tx_.anisotropy = 8;
      paint = () => { if (dead) return; g.clearRect(0, 0, 1024, 1024); g.fillStyle = '#000'; g.textBaseline = 'alphabetic'; const main = String(o.legend), note = String(o.note || ''); let s = main.length > 2 ? 330 : 600; const set = (z, w) => { g.font = `${w} ${z}px ks-legend, sans-serif`; };
        set(s, 600); while (g.measureText(main).width > 800 && s > 60) set(s -= 8, 600); const solo = !note, cap = s * .70; if (solo) { g.textAlign = 'center'; g.fillText(main, 512, 512 + cap / 2); } else { g.textAlign = 'left'; g.fillText(main, 104, 120 + cap); let n = 206; set(n, 700); while (g.measureText(note).width > 800 && n > 40) set(n -= 4, 700); g.fillText(note, 116, 868); }
        tx_.needsUpdate = true; wake(); };
      paint(); document.fonts?.load('500 100px ks-legend').then(() => paint(), () => {}); return tx_; }
    Object.assign(api, { advance: s => st.advance(s), resume: () => st.resume() });
  }
}

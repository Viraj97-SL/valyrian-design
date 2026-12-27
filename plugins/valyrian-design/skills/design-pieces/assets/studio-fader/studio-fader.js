/**
 * Studio fader: one channel of a mixing desk, for one or two values.
 *
 *   const desk = mount(element, { fader: { label: 'Level', min: -12, max: 12, value: 0, unit: 'dB' }, knob: { label: 'Tone', value: 0 } });
 *   element.addEventListener('studio-fader:input', e => e.detail.name, e.detail.value);   // 'fader' or 'knob', while it moves
 *   desk.set('fader', -3); desk.value('knob'); desk.level(.7); desk.destroy();
 *
 * How it works, the parts that matter:
 *  1. The fader cap was photographed at the bottom, the middle and the top of its slot, and is a mesh that carries
 *     all three. As it travels they cross over, so the window slides along its brushed saddle the way it should.
 *  2. Its shadow is a photograph too: the desk with the cap over it, divided by the desk without. It is pinned
 *     to the panel and carried along with the cap.
 *  3. The hand pulls through grease. The cap trails a fast finger, coasts a little when thrown, and stops by dry
 *     friction, not by easing. In the middle there is a ball and a notch: it drops in, and takes a nudge to leave.
 *  4. Lamp and window are separate pictures, added live, so the meter can warm up with the signal.
 */
// stage: any CSS colour in place of the desk. The object is cut from the photograph and its shadow (ground.webp) is laid over.
import * as THREE from '../_shared/three.module.min.js';
import { createStage, clamp, smooth, DECODE } from './stage.js';

import { colour, unfilmAces, hex } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, PI = Math.PI;
/* centimetres, z up; the panel's face is at TOP */
const TOP = .56, PW = 3.1, PL = 7.9, CY = -1.42, REACH = 1.15, RIDE = .645, KNOB = [0, 1.36], METER = [0, 2.92], MW = 2.36, ML = 1.26, CARD = .445, TURN = 2.36;   // TURN: the knob's swing either side, in radians
const VIEW = { pos: [-6.1924155, -12.2132998, 14.977074], look: [0, -.06, .35], fov: 22.4, aspect: 1.6, focus: 19.6 };
const DEPTH = [0.03983, 0.05856];                                                         // black and white in depth.webp: 1 / distance
const CROPS = { lo: [0.50850, 0.18160, 0.67150, 0.47040], m: [0.46900, 0.29600, 0.62600, 0.57120], hi: [0.43200, 0.40240, 0.58300, 0.66480] };                            // where each picture of the cap sits in the full frame

const SHADE = /* glsl */`
uniform sampler2D tGlow,tRatio,tWhite,tPrint,tCard; uniform vec3 uEye,uRight,uUp,uFwd,uLamp; uniform mat4 uHome; uniform float uSlide,uNeedle,uFocusF,uFocusK,uOwn; uniform sampler2D tGround; uniform vec3 uFlat;
vec3 at(vec2 u, float z){ vec2 s=(u*2.-1.)*vec2(ASP,1.)*uWideK.x; vec3 d=uFwd+uRight*s.x+uUp*s.y; return uEye+d*((z-uEye.z)/d.z); }
float inside(vec2 p, vec2 h, float r, float e){ vec2 q=abs(p)-h+r; return smoothstep(e,-e,length(max(q,0.))+min(max(q.x,q.y),0.)-r); }
vec3 shade(vec3 c, vec2 u){ if(uOwn>.5){ vec2 g=(min(u.x,u.y)<0.||max(u.x,u.y)>1.)?vec2(0.,1.):texture2D(tGround,u).rg; vec2 e_=abs(vUv-.5); g.y=mix(1.,g.y,smoothstep(.50,.41,e_.x)*smoothstep(.50,.41,e_.y)*smoothstep(0.,.07,min(min(u.x,1.-u.x),min(u.y,1.-u.y)))); c=mix(uFlat*g.y,c,g.x); } if(min(u.x,u.y)<0.||max(u.x,u.y)>1.) return c; vec2 ed=smoothstep(vec2(0.),vec2(.05),u)*smoothstep(vec2(0.),vec2(.05),1.-u); float k=ed.x*ed.y;
  vec3 P=at(u,${TOP.toFixed(3)}), F=P; bool on_=abs(P.x)<${(PW / 2).toFixed(3)}&&abs(P.y)<${(PL / 2).toFixed(3)}; if(!on_) F=at(u,0.);
  // the cap's shadow, carried along the panel (and, past its edge, along the table)
  vec4 h=uHome*vec4(F-vec3(0.,uSlide*${REACH.toFixed(3)},0.),1.); vec2 r=h.xy/h.w*.5+.5; vec2 rq=smoothstep(vec2(0.),vec2(.05),r)*smoothstep(vec2(0.),vec2(.05),1.-r); float near=smoothstep(2.9,1.7,length(F.xy-vec2(0.,${CY.toFixed(2)}+uSlide*${REACH.toFixed(2)})));                                 // only where the shadow can reach
  c*=mix(vec3(1.),texture2D(tRatio,clamp(r,0.,1.)).rgb*2.,rq.x*rq.y*near);
  if(on_){ vec2 q=P.xy/vec2(${PW.toFixed(2)},${PL.toFixed(2)})+.5; float ink=texture2D(tPrint,q).r; vec3 w=open(texture2D(tWhite,u).rgb)*mix(vec3(1.),texture2D(tRatio,clamp(r,0.,1.)).rgb*2.,.8*near); c=mix(c,w*vec3(.93,.92,.88),ink*.94);
    // rings of light for the keyboard
    float e=fwidth(P.y)*1.2; vec2 sq=abs(P.xy-vec2(0.,${CY.toFixed(2)}))-vec2(.95,1.66)+.25; float slot=length(max(sq,0.))+min(max(sq.x,sq.y),0.)-.25, kr=length(P.xy-vec2(${KNOB.join('.,')}))-.92; c=mix(c,vec3(1.6,.95,.42),uFocusF*smoothstep(.020+e,.012,abs(slot))); c=mix(c,vec3(1.6,.95,.42),uFocusK*smoothstep(.020+e,.012,abs(kr))); }
  vec3 lamp=open(texture2D(tGlow,u).rgb)*uLamp*k;
  vec3 M=at(u,${CARD.toFixed(3)}); vec2 m=M.xy-vec2(${METER.map(x => x.toFixed(2)).join(',')}); float in_=inside(m,vec2(${(MW / 2).toFixed(3)},${(ML / 2).toFixed(3)}),.12,.008)*step(${(-ML / 2 + .32).toFixed(3)},m.y);
  if(in_>0.){ vec3 t=texture2D(tCard,m/vec2(${MW.toFixed(2)},${ML.toFixed(2)})+.5).rgb; c=mix(c,c*.40+lamp*.9,in_)*mix(vec3(1.),t,in_); lamp*=1.-in_;
    vec2 pv=vec2(0.,${(-ML / 2 + .12).toFixed(3)}); for(int i=0;i<2;i++){ vec2 o=m-pv-(i==0?vec2(.055,-.035):vec2(-.012,-.05)); float sn=sin(uNeedle), cs=cos(uNeedle); float x=o.x*cs-o.y*sn, y=o.x*sn+o.y*cs; c*=1.-(i==0?.34:.10)*in_*smoothstep(.030,.004,abs(x))*smoothstep(1.02,.96,y)*step(0.,y); }
    // the window lying across the meter glass
    c+=vec3(.92,.97,1.)*.16*in_*smoothstep(.02,.10,m.x*.55+m.y+.05)*smoothstep(.62,.50,m.x*.55+m.y+.05); }
  return c+lamp; }`;

const CAP_VERT = /* glsl */`
uniform mat4 uHome; uniform vec4 uCrop[3]; varying vec2 vU[3];
void main(){ for(int i=0;i<3;i++){ vec4 a=uHome*vec4(position+vec3(0.,${CY.toFixed(2)}+float(i-1)*${REACH.toFixed(2)},${RIDE.toFixed(3)}),1.); vU[i]=((a.xy/a.w*.5+.5)-uCrop[i].xy)/(uCrop[i].zw-uCrop[i].xy); } gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const CAP_FRAG = /* glsl */`
uniform sampler2D tA,tB,tC; uniform float uSlide; varying vec2 vU[3]; ${DECODE}
void main(){ vec3 a=open(texture2D(tA,vU[0]).rgb), b=open(texture2D(tB,vU[1]).rgb), c=open(texture2D(tC,vU[2]).rgb); float s=clamp(uSlide,-1.,1.); gl_FragColor=vec4(s<0.?mix(b,a,-s):mix(b,c,s),1.); }`;

const CSS = `
.sfd{position:relative;overflow:hidden;background:#a9b09c center/cover no-repeat;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.sfd-in{position:absolute;left:50%;bottom:0;width:44%;height:24px;margin:0;opacity:0;pointer-events:none}.sfd-in+.sfd-in{left:4%}
.sfd-grip{position:absolute;touch-action:none;cursor:grab}.sfd.held,.sfd.held *{cursor:grabbing!important}
.sfd-l{display:none}.sfd.flat .sfd-grip{display:none}.sfd.flat .sfd-in{opacity:1;pointer-events:auto;accent-color:#1d211b;bottom:36px;width:40%}.sfd.flat .sfd-in:focus-visible{outline:3px solid #1d211b;outline-offset:4px}
.sfd.flat .sfd-l{display:block;position:absolute;bottom:64px;left:50%;font:500 16px/1.3 sfd-type,monospace;color:#14170f;background:#e6e9e0;padding:2px 8px;border-radius:4px}.sfd.flat .sfd-l.k{left:4%}`;

/**
 * options: { fader: { label='Level', min=-12, max=12, step=.1, value=0, unit='dB', marks=['+12','+6','0','−6','−12'], detent=true },
 *            knob:  { label='Tone', min=-50, max=50, step=1, value=0, unit='', marks=['−','+'], detent=true },
 *            level: () => 0..1 (what the needle shows; without it the needle follows the fader), title='', lamp='#ffb35c', sound=false, fallback }
 */
export function mount(element, options = {}) {
  const o = { level: null, title: '', lamp: '#ffb35c', sound: false, fallback: url('rest.webp'), ...options };
  const spec = { fader: { label: 'Level', min: -12, max: 12, step: .1, value: 0, unit: 'dB', marks: ['+12', '+6', '0', '−6', '−12'], detent: true, ...o.fader }, knob: { label: 'Tone', min: -50, max: 50, step: 1, value: 0, unit: '', marks: ['−', '+'], detent: true, ...o.knob } };
  // a stage colour of the caller's own takes the desk's place: the object is cut from the photograph and its shadow laid over
  const own = colour(options.stage), before = element.style.backgroundColor; if (own) element.style.backgroundColor = hex(own);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), el = (t, c, p) => Object.assign(document.createElement(t), { className: c, ...p });
  const css = el('style', '', { textContent: `@font-face{font-family:sfd-type;src:url("${url('dmmono.woff2')}") format("woff2")}${CSS}` }); element.classList.add('sfd'); element.append(css);
  const parts = {}; let hot = null, pushed = null, dead = false, stage = null;
  for (const name of ['fader', 'knob']) { const s = spec[name], input = el('input', 'sfd-in', { type: 'range', min: s.min, max: s.max, step: s.step }); input.value = s.value; input.setAttribute('aria-label', s.label); if (name === 'fader') input.setAttribute('aria-orientation', 'vertical');
    // x: where the part is, -1..1. to: where it is wanted. v: its speed
    parts[name] = { s, input, name, x: 0, to: 0, v: 0, shown: null, label: el('span', `sfd-l${name === 'knob' ? ' k' : ''}`, { textContent: s.label }) }; parts[name].label.setAttribute('aria-hidden', 'true'); }
  element.append(parts.fader.input, parts.knob.input, parts.fader.label, parts.knob.label);
  const toX = (p, v) => (v - p.s.min) / (p.s.max - p.s.min) * 2 - 1, digits = p => (String(p.s.step).split('.')[1] || '').length, toV = (p, x) => +(Math.round((clamp(x, -1, 1) + 1) / 2 * (p.s.max - p.s.min) / p.s.step) * p.s.step + p.s.min).toFixed(digits(p));
  const speak = (p, v) => p.input.setAttribute('aria-valuetext', `${v > 0 && p.s.min < 0 ? '+' : ''}${v}${p.s.unit ? ` ${p.s.unit}` : ''}`.replace('-', '−'));
  const emit = (n, p, v) => element.dispatchEvent(new CustomEvent(`studio-fader:${n}`, { detail: { name: p.name, value: v }, bubbles: true }));
  const tellAll = p => { const v = toV(p, p.x); if (v === p.shown) return; const first = p.shown === null; p.shown = v; p.input.value = v; speak(p, v); if (!first) emit('input', p, v); };
  for (const p of Object.values(parts)) { p.x = p.to = toX(p, p.s.value); tellAll(p); on(p.input, 'input', () => { p.to = toX(p, +p.input.value); p.v ||= 0; p.led = true; if (!stage) { p.x = p.to; } const v = +p.input.value; p.shown = v; speak(p, v); emit('input', p, v); stage?.wake(); }); on(p.input, 'change', () => emit('change', p, +p.input.value)); }
  const api = { value: n => parts[n].shown, set(n, v) { const p = parts[n]; p.to = toX(p, clamp(v, p.s.min, p.s.max)); p.led = true; p.free = false; if (!stage) p.x = p.to; p.shown = toV(p, p.to); p.input.value = p.shown; speak(p, p.shown); stage?.wake(); }, level(v) { pushed = v; stage?.wake(); },
    destroy() { dead = true; ac.abort(); stage?.destroy(); audio?.close(); element.style.backgroundColor = before; css.remove(); Object.values(parts).forEach(p => { p.input.remove(); p.label.remove(); p.grip?.remove(); }); element.classList.remove('sfd', 'flat', 'held'); element.style.backgroundImage = ''; } };
  let audio = null; const flat = () => { element.style.backgroundColor = before; element.classList.add('flat'); element.style.backgroundImage = `url("${o.fallback}")`; };
  try { build(); } catch (e) { console.warn('studio-fader: no WebGL, showing a photograph', e); stage = null; flat(); }
  return api;

  function build() {
    const V3 = THREE.Vector3, u = (x = 0) => ({ value: x }), W = { uEye: u(new V3(...VIEW.pos)), uRight: u(new V3()), uUp: u(new V3()), uFwd: u(new V3()), uLamp: u(new THREE.Color()), uHome: u(new THREE.Matrix4()), uSlide: u(0), uNeedle: u(0), uFocusF: u(0), uFocusK: u(0), tPrint: u(null), tCard: u(null) };
    const st = createStage(element, { view: VIEW, calm, plate: { src: url('desk.webp'), wide: url('room.webp'), wideFov: 62, depth: url('depth.webp'), near: DEPTH[0], far: DEPTH[1], extra: { tGlow: url('lamp.webp'), tRatio: url('cap-shade.webp'), tWhite: url('light.webp'), ...(own && { tGround: url('ground.webp') }) }, uniforms: Object.assign(W, { uOwn: { value: own ? 1 : 0 }, uFlat: { value: new THREE.Vector3(...(own ? unfilmAces(own, 1 / .6) : [0, 0, 0])) } }), glsl: SHADE },
      frame: a => ({ zoom: Math.max(.99, .92 / a), x: 0, y: -.035 }), grade: { exposure: 1, bloom: .26, knee: own ? [6, 9] : [1.8, 5], vignette: own ? 0 : .36, center: [.5, .55] }, step, fps: 30, onResize: place, onLost: flat, onFound: () => { element.classList.remove('flat'); element.style.backgroundImage = ''; } });
    stage = st; const { scene, keep, shift } = st, light = st.pano(url('around.webp'), 'float az=atan(d.x,d.y); c=mix(c,vec3(dot(c,vec3(.33))),.7); c+=vec3(1.,.97,.92)*.42*(1.-smoothstep(.35,.62,abs(az-.55)))*smoothstep(.42,.55,d.z)*(1.-smoothstep(.72,.90,d.z)); c*=1.-.8*(1.-smoothstep(.30,.42,abs(abs(az)-2.75)))*smoothstep(-.02,.06,d.z)*(1.-smoothstep(.7,.9,d.z))*step(max(c.r,c.b),2.);');
    W.uRight.value.setFromMatrixColumn(st.cam.matrixWorld, 0); W.uUp.value.setFromMatrixColumn(st.cam.matrixWorld, 1); W.uFwd.value.setFromMatrixColumn(st.cam.matrixWorld, 2).negate();
    const h = .5 * Math.tan(VIEW.fov * PI / 360); st.cam.projectionMatrix.makePerspective(-h * VIEW.aspect, h * VIEW.aspect, h, -h, .5, 60, st.cam.coordinateSystem); W.uHome.value.copy(st.cam.projectionMatrix).multiply(st.cam.matrixWorld.clone().invert());

    /* print: engraved and filled white on the panel, black on the meter card */
    const sheet = (w, hh) => { const c = el('canvas', '', { width: w, height: hh }), t = keep(new THREE.CanvasTexture(c)); t.anisotropy = 8; return [c.getContext('2d'), t]; };
    const K = 256, [g, tPrint] = sheet(PW * K, PL * K), [m, tCard] = sheet(1024, 1024 * ML / MW); W.tPrint.value = tPrint; W.tCard.value = tCard; const X = x => (x + PW / 2) * K, Y = y => (PL / 2 - y) * K;
    const draw = () => { if (dead) return; g.fillStyle = '#000'; g.fillRect(0, 0, 9999, 9999); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'butt'; const line = (x0, y0, x1, y1, w) => { g.lineWidth = w * K; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x1), Y(y1)); g.stroke(); }, word = (t, x, y, s, a = 'center') => { g.font = `500 ${s * K}px sfd-type, monospace`; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, X(x), Y(y)); };
      for (let i = 0; i <= 24; i++) { const y = CY + (i / 12 - 1) * REACH, big = i % 6 === 0; for (const s of [-1, 1]) line(s * (big ? .60 : .66), y, s * .82, y, big ? .022 : .012); }
      const mk = spec.fader.marks; mk.forEach((t, i) => word(t, 1.23, CY + REACH * (1 - 2 * i / Math.max(1, mk.length - 1)), .165)); word(spec.fader.label.toUpperCase(), 0, -3.42, .185); if (o.title) word(o.title.toUpperCase(), -1.17, CY, .13);
      for (let i = 0; i <= 20; i++) { const a = PI / 2 - (i / 10 - 1) * TURN, big = i % 10 === 0, r0 = .70, r1 = big ? .84 : .78; line(KNOB[0] + Math.cos(a) * r0, KNOB[1] + Math.sin(a) * r0, KNOB[0] + Math.cos(a) * r1, KNOB[1] + Math.sin(a) * r1, big ? .022 : .012); }
      const ka = spec.knob.marks; if (ka?.length) { word(ka[0], KNOB[0] - .76, KNOB[1] - .80, .19); word(ka[ka.length - 1], KNOB[0] + .76, KNOB[1] - .80, .19); } word(spec.knob.label.toUpperCase(), -1.08, KNOB[1] + .02, .150); tPrint.needsUpdate = true;
      // the card
      const S = 1024 / MW, cx = 512, cy = m.canvas.height - .12 * S, R = .93 * S; m.fillStyle = '#fff'; m.fillRect(0, 0, 9999, 9999); m.lineCap = 'butt'; const arc = (a0, a1, r, w, c) => { m.strokeStyle = c; m.lineWidth = w; m.beginPath(); m.arc(cx, cy, r, a0 - PI / 2, a1 - PI / 2); m.stroke(); }; arc(-.86, .46, R, 7, '#170b04'); arc(.46, .86, R - 5, 15, '#c02a12');
      const lv = [[-.86, '20'], [-.58, '10'], [-.30, '7'], [-.06, '5'], [.20, '3'], [.46, '0'], [.86, '3']]; for (const [a, t] of lv) { const c = a >= .46 ? '#b0230d' : '#170b04'; m.strokeStyle = c; m.lineWidth = 6; m.beginPath(); m.moveTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); m.lineTo(cx + Math.sin(a) * (R + 26), cy - Math.cos(a) * (R + 26)); m.stroke(); m.fillStyle = c; m.font = '500 54px sfd-type, monospace'; m.textAlign = 'center'; m.fillText(t, cx + Math.sin(a) * (R + 54), cy - Math.cos(a) * (R + 42)); } tCard.needsUpdate = true; st.wake(); };
    draw(); document.fonts?.load('500 60px sfd-type').then(draw, () => {});

    /* the needle and the bar that covers its pivot */
    const hide = keep(new THREE.MeshBasicMaterial({ colorWrite: false })), add = (geo, mat, p, parent = scene) => { const x = new THREE.Mesh(keep(geo), mat); if (p) x.position.set(...p); parent.add(x); return x; }; add(new THREE.PlaneGeometry(MW, .32), hide, [METER[0], METER[1] - ML / 2 + .16, TOP + .002]).renderOrder = -5; add(new THREE.PlaneGeometry(MW + .3, .16), hide, [METER[0], METER[1] - ML / 2 - .08, TOP + .05]).renderOrder = -5;
    const needle = new THREE.Group(); needle.position.set(METER[0], METER[1] - ML / 2 + .12, CARD + .055); scene.add(needle); add(new THREE.PlaneGeometry(.020, .79).translate(0, .605, 0), keep(new THREE.MeshBasicMaterial({ color: 0x080402, depthTest: false })), null, needle).renderOrder = -3;

    /* the cap */
    const crop = k => new THREE.Vector4(...CROPS[k]), cap = new THREE.Group(); scene.add(cap);
    fetch(url('cap.bin')).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { if (dead) return; const [nv, nt] = new Uint32Array(b, 0, 2), gm = keep(new THREE.BufferGeometry()); gm.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(b, 8, nv * 3), x => x / 10000), 3)); gm.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 8 + nv * 6, nt * 3), 1));
      const mm = add(gm, keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: CAP_VERT, fragmentShader: CAP_FRAG, uniforms: { uHome: W.uHome, uSlide: W.uSlide, uCrop: u([crop('lo'), crop('m'), crop('hi')]), tA: u(st.load(url('cap-lo.webp'))), tB: u(st.load(url('cap-mid.webp'))), tC: u(st.load(url('cap-hi.webp'))) } })), null, cap); mm.frustumCulled = false; st.begin(); }).catch(e => { if (!dead) { console.warn('studio-fader', e); stage = null; st.destroy(); flat(); } });
    const under = add(new THREE.PlaneGeometry(PW, PL), hide, [0, 0, TOP - .002]); under.renderOrder = -5;                                        // the panel hides the stem in its slot

    /* the knob: turned, knurled, with a groove filled orange */
    const knob = new THREE.Group(); knob.position.set(...KNOB, TOP); scene.add(knob); const metal = (c, r) => keep(new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r })), satin = metal(0xc4c3bf, .27), crisp = metal(0xd8d7d2, .16); satin.envMapIntensity = crisp.envMapIntensity = 1.3;
    const lathe = (prof, seg) => new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), seg).rotateX(PI / 2); const flutes = lathe([[.500, .075], [.500, .455]], 432), fp = flutes.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), a = Math.atan2(y, x) * 54, s = 1 - .026 * Math.pow(.5 + .5 * Math.cos(a), .7); fp.setXY(i, x * s, y * s); } flutes.computeVertexNormals();
    add(flutes, satin, null, knob); add(lathe([[.470, .05], [.496, .056], [.500, .075]], 128), crisp, null, knob); add(lathe([[.500, .455], [.499, .468], [.490, .480], [.462, .497], [.450, .500]], 128), crisp, null, knob); add(lathe([[.450, .500], [.446, .497], [.442, .492], [.20, .488], [.0001, .487]], 128), satin, null, knob);
    satin.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying mat3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vNm=normalMatrix;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying mat3 vNm; float hh(float x){ return fract(sin(x*91.7)*437.5); }')
      // the lathe leaves rings on the top; each one tilts the light a little, in or out
      .replace('#include <normal_fragment_maps>', 'float rr=length(vO.xy); if(vO.z>.47&&rr<.45){ float q=rr*150.; float t=(mix(hh(floor(q)),hh(floor(q)+1.),smoothstep(0.,1.,fract(q)))-.5)*.13; normal=normalize(vNm*normalize(vec3(vO.xy/max(rr,.001)*t,1.))); }').replace('#include <opaque_fragment>', 'outgoingLight*=mix(.42,1.,smoothstep(.06,.24,vO.z)); \n#include <opaque_fragment>'); };
    add(new THREE.BoxGeometry(.05, .33, .012), keep(new THREE.MeshPhysicalMaterial({ color: 0xd23a10, roughness: .45 })), [0, .26, .489], knob);

    /* ---- movement ---- */
    let t = 0, nx = 0, nv = 0, px = 0, py = 0, tilt = 0, tv = 0; const lampC = new THREE.Color(o.lamp), lerp = (a, b, k) => a + (b - a) * Math.min(1, k);
    const NOTCH = .042;
    function slide(p, dt) {
      const k = p === parts.fader ? 1 : 1.25;
      if (p.held) { // the finger pulls through grease; near the middle the ball finds its notch
        let to = p.finger; if (p.s.detent && Math.abs(to) < NOTCH) { to = 0; if (!p.caught) { p.caught = true; tick(1); } } else p.caught = false; p.v += (900 * k * (to - p.x) - 52 * p.v) * dt; p.x += p.v * dt; }
      else if (p.led) { p.v += (240 * (p.to - p.x) - 30 * p.v) * dt; p.x += p.v * dt; if (Math.abs(p.to - p.x) < 5e-4 && Math.abs(p.v) < .01) { p.x = p.to; p.v = 0; p.led = false; } return; }
      else if (p.v) { const dry = (p.s.detent && Math.abs(p.x) < NOTCH * .7 ? 60 : 9) * dt; p.v -= clamp(p.v, -dry, dry) + p.v * 3.2 * dt; if (Math.abs(p.v) < .004) p.v = 0; p.x += p.v * dt; if (!p.v) { if (p.s.detent && Math.abs(p.x) < NOTCH) { p.to = 0; p.led = true; } emit('change', p, toV(p, p.x)); } }
      if (Math.abs(p.x) > 1) { const s = Math.sign(p.x); if (p.v * s > .6) tick(.8); p.x = s; if (p.v * s > 0) p.v *= -.18; } tellAll(p);
    }
    function step(dt) {
      t += dt; const F = parts.fader, N = parts.knob, m0 = calm.matches ? 0 : 1; slide(F, dt); slide(N, dt); if (calm.matches) for (const p of [F, N]) if (p.led) { p.x = p.to; p.v = 0; p.led = false; }
      W.uSlide.value = F.x; const lean = F.held ? clamp(F.v * .010, -.022, .022) + (F.held.side || 0) * .012 : 0; tv += (700 * (lean - tilt) - 30 * tv) * dt; tilt += tv * dt; cap.position.set(0, CY + F.x * REACH, RIDE - (F.held ? .008 : 0)); cap.rotation.x = -tilt * m0; knob.rotation.z = -N.x * TURN;
      const lv = clamp(o.level ? o.level(t, api) : pushed ?? (F.x + 1) / 2, 0, 1.08), want = -.86 + 1.72 * lv; nv += (190 * (want - nx) - 23 * nv) * dt; nx = clamp(nx + nv * dt, -.93, .95); W.uNeedle.value = nx; needle.rotation.z = -nx;
      const hum = .78 + .34 * smooth(-.86, .86, nx); W.uLamp.value.copy(lampC).multiplyScalar(hum * 5.);
      const f1 = F.input.matches(':focus-visible') ? 1 : 0, f2 = N.input.matches(':focus-visible') ? 1 : 0; W.uFocusF.value = lerp(W.uFocusF.value, f1, dt * 15); W.uFocusK.value = lerp(W.uFocusK.value, f2, dt * 15);
      const sx = px * .75 * m0, sy = -py * .45 * m0; shift.x = lerp(shift.x, sx, dt * 3.2); shift.y = lerp(shift.y, sy, dt * 3.2);
      const move = F.held || N.held || F.led || N.led || F.v || N.v || Math.abs(tv) + Math.abs(tilt - lean) > .001 || Math.abs(sx - shift.x) + Math.abs(sy - shift.y) > .004 || !o.level && Math.abs(nv) + Math.abs(want - nx) > .004 || Math.abs(f1 - W.uFocusF.value) + Math.abs(f2 - W.uFocusK.value) > .01; return move ? 2 : o.level && m0 ? 1 : 0;
    }

    /* ---- hands ---- */
    const flatRay = (e, z) => { const r = st.ray(e), k = (z - r.origin.z) / r.direction.z; return r.direction.clone().multiplyScalar(k).add(r.origin); };
    for (const p of Object.values(parts)) { const grip = p.grip = el('div', 'sfd-grip'); element.append(grip);
      const read = e => { if (p.name === 'fader') return (flatRay(e, RIDE + .55).y - CY) / REACH; const q = flatRay(e, TOP + .5); return Math.atan2(q.x - KNOB[0], q.y - KNOB[1]); };
      on(grip, 'pointerdown', e => { if (e.button) return; e.preventDefault(); p.input.focus({ preventScroll: true, focusVisible: false }); const r = read(e); let off = p.name === 'fader' ? p.x - r : 0; if (p.name === 'fader' && Math.abs(off) > .62) off = 0;      // a press on the track calls the cap over
        p.held = { id: e.pointerId, off, last: r, side: clamp(-off * 1.5, -1, 1), y: e.clientY }; p.finger = p.name === 'fader' ? clamp(r + off, -1, 1) : p.x; p.led = false; element.classList.add('held'); try { grip.setPointerCapture(e.pointerId); } catch {} st.wake(); });
      on(grip, 'pointermove', e => { if (!p.held || e.pointerId !== p.held.id) return; const r = read(e); if (p.name === 'fader') p.finger = clamp(r + p.held.off, -1, 1); else { let d = r - p.held.last; d = Math.atan2(Math.sin(d), Math.cos(d)); p.held.last = r; p.finger = clamp(p.finger + d / TURN, -1, 1); } st.wake(); });
      const drop = e => { if (!p.held || e.pointerId !== p.held.id) return; p.held = null; element.classList.remove('held'); if (!p.v) p.v = 1e-3; st.wake(); }; on(grip, 'pointerup', drop); on(grip, 'pointercancel', drop); on(grip, 'lostpointercapture', drop);
      on(grip, 'dblclick', () => { if (p.s.detent) { p.v = 0; api.set(p.name, toV(p, 0)); emit('input', p, p.shown); emit('change', p, p.shown); } }); on(p.input, 'focus', () => st.wake()); on(p.input, 'blur', () => st.wake()); }
    function place() { const w = new V3(), box = (pts, g_, pad) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of pts) { const s = st.project(w.set(...q)); a = Math.min(a, s.x); b = Math.max(b, s.x); c = Math.min(c, s.y); d = Math.max(d, s.y); } Object.assign(g_.style, { left: `${a - pad}px`, top: `${c - pad}px`, width: `${b - a + pad * 2}px`, height: `${d - c + pad * 2}px` }); };
      const e = CY + REACH + .73, f = CY - REACH - .73, q = [[-.72, e], [.72, e], [.72, f], [-.72, f]]; box(q.flatMap(([x, y]) => [[x, y, TOP], [x, y, RIDE + .66]]), parts.fader.grip, 4); const L = parts.fader.grip, r0 = { x: parseFloat(L.style.left), y: parseFloat(L.style.top) }; L.style.clipPath = `polygon(${[[-.95, e + .1, RIDE + .66], [.95, e + .1, RIDE + .4], [.95, f - .1, TOP], [-.95, f - .1, TOP]].map(v => { const s = st.project(w.set(...v)); return `${s.x - r0.x}px ${s.y - r0.y}px`; }).join(',')})`;
      box(Array.from({ length: 12 }, (_, i) => [KNOB[0] + .55 * Math.cos(i * PI / 6), KNOB[1] + .55 * Math.sin(i * PI / 6), i & 1 ? TOP : TOP + .5]), parts.knob.grip, 8); parts.knob.grip.style.borderRadius = '50%'; }
    on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; st.wake(); }); on(element, 'pointerleave', () => { px = py = 0; st.wake(); });
    function tick(k) { if (!o.sound) return; try { audio ||= new AudioContext(); const c = audio, n = c.createBufferSource(), b = c.createBuffer(1, 400, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 400; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 45); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; const e = c.createGain(); e.gain.value = .12 * k; n.connect(f).connect(e).connect(c.destination); n.start(); } catch {} }
    Object.assign(api, { advance: s => st.advance(s), resume: () => st.resume() });
  }
}

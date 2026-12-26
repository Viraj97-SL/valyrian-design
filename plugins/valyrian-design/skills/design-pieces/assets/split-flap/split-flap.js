/**
 * Split-flap board: any words, on flaps that really fall.
 *
 *   const board = mount(element, { text: 'GOOD THINGS\nTAKE THEIR TIME' });
 *   board.set('NOW BOARDING\nGATE 12', { accent: [1] });      // lines listed in accent use the second colour
 *   element.addEventListener('split-flap:settle', e => e.detail.text);   // also :change, at once
 *   board.next(); board.destroy();                             // next() walks through options.messages
 *
 * How it works, the parts that matter:
 *  1. The board was photographed twice, once with every flap black and once with every flap white. A letter is
 *     a mask between the two, so the paint takes exactly the sun, shade and wear of the flap under it.
 *  2. A falling flap is a thin plate on a hinge. It starts slowly, gathers speed, claps on the stack and bounces.
 *     Its front carries the old upper half, its back the new lower half; both faces borrow their light from the
 *     photographs and are then relit by the angle to the sun, so each one flashes as it comes over.
 *  3. The sun is low and to the right. For every point on the board the shader asks whether a falling flap,
 *     its own or its neighbour's, stands in the way.
 *  4. Letters go by in alphabet order, as the drum has them, but only the last dozen, so no one has to wait.
 *
 *   edge: 'fade' dissolves the photograph into the page. Its colours are photographed, so there is no stage colour: it suits pages close in tone to the picture.
 */
import * as THREE from '../_shared/three.module.min.js';
import { createStage, clamp, smooth, DECODE, NOISE } from './stage.js';

import { soft } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, PI = Math.PI;
/* sizes of one cell, shared with the photographs. x to the right, z up, the viewer is at negative y */
const PX = 1.14, PZ = 1.80, FW = .93, FH = .745, GAP = .020, SUN = [.6382155, -.6182713, .4587174], FACE = -.10;
const POS = [-12.0352545, -27.2562294, -3.1858540], LOOK = [.1, 0, -.05];
const BOARDS = {
  wide: { cols: 14, rows: 4, fov: 21.6, aspect: 1.6, depth: [0.02696, 0.03833] },
  tall: { cols: 8, rows: 6, fov: 27.5, aspect: .75, depth: [0.02852, 0.03665] },
};
const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:;!?&\'"()/+-–%#€$£', AX = 10, AY = 9, SPARE = DRUM.length;   // the last places in the atlas are for anything else

const GLYPH = /* glsl */`
uniform sampler2D tType; uniform vec3 uInk,uAccent;
/* id: place in the atlas, +128 for the second colour. q: 0..1 over the whole letter */
float glyph(float id, vec2 q){ id=mod(floor(id+.5),128.); vec2 g=vec2(mod(id,${AX}.),floor(id/${AX}.)); q=clamp(q,.004,.996); return texture2D(tType,vec2((g.x+q.x)/${AX}.,1.-(g.y+1.-q.y)/${AY}.)).r; }
vec3 ink(float id){ return id>127.5?uAccent:uInk; }
/* years of clapping: pale scuffs along the edges, most at the corners. l: place on the flap, x from its middle, y from the hinge */
float worn(vec2 l, float seed){ vec2 s=l+seed*vec2(7.3,3.1); float e=min(${(FW / 2).toFixed(3)}-abs(l.x),${(FH + GAP / 2).toFixed(4)}-l.y), h=l.y-${(GAP / 2).toFixed(3)}; float n=.62*n2(s*13.)+.38*n2(s*41.); float c=length(vec2(max(abs(l.x)-.36,0.),max(l.y-.64,0.))); return max(smoothstep(.019,.004,e)*smoothstep(.46,.86,n+.25*smoothstep(.03,.12,c)+.12*h2(vec2(seed,2.))),smoothstep(.013,.002,h)*smoothstep(.55,.85,n)*.7); }`;

const boardGLSL = b => /* glsl */`
uniform sampler2D tWhite,tCells; uniform vec3 uEye,uRight,uUp,uFwd; uniform float uSunOut; ${GLYPH}
const vec3 L=vec3(${SUN.join(',')}); const vec2 N=vec2(${b.cols}.,${b.rows}.), PITCH=vec2(${PX.toFixed(2)},${PZ.toFixed(2)});
vec4 cell(vec2 c){ if(c.x<0.||c.y<0.||c.x>=N.x||c.y>=N.y) return vec4(0.); return texture2D(tCells,(c+.5)/N); }
/* is the flap of cell c, at angle th, between this point and the sun? */
float stands(vec3 P, vec2 c, float th){ if(th<.004) return 0.; vec3 C=vec3((c.x-(N.x-1.)*.5)*PITCH.x,0.,((N.y-1.)*.5-c.y)*PITCH.y); vec3 d=vec3(0.,-sin(th),cos(th)), n=vec3(0.,cos(th),sin(th)); float k=dot(L,n); if(abs(k)<.01) return 0.; float t=-dot(P-C,n)/k; if(t<.002) return 0.;
  vec3 h=P+L*t-C; float v=dot(h,d), e=.006+.030*t; return smoothstep(-e,e,v)*smoothstep(${(FH + GAP).toFixed(3)}+e,${(FH + GAP).toFixed(3)}-e,v)*smoothstep(${(FW / 2).toFixed(3)}+e,${(FW / 2).toFixed(3)}-e,abs(h.x))*smoothstep(0.,.03,t); }
vec3 shade(vec3 c, vec2 u){
  if(min(u.x,u.y)<0.||max(u.x,u.y)>1.) return c; vec2 s=(u*2.-1.)*vec2(ASP,1.)*uWideK.x; vec3 dir=uFwd+uRight*s.x+uUp*s.y;
  vec3 P=uEye+dir*(-uEye.y/dir.y); vec2 g=vec2(P.x/PITCH.x+(N.x-1.)*.5,(N.y-1.)*.5-P.z/PITCH.y), id=floor(g+.5); if(id.x<0.||id.y<0.||id.x>=N.x||id.y>=N.y) return c;
  vec4 me=cell(id); vec2 l=vec2(P.x-(id.x-(N.x-1.)*.5)*PITCH.x,P.z-((N.y-1.)*.5-id.y)*PITCH.y); if(l.y<0.){ vec3 Q=uEye+dir*((-.022-uEye.y)/dir.y); l+=vec2(Q.x-P.x,Q.z-P.z); }
  vec3 w=open(texture2D(tWhite,u).rgb); float lit=smoothstep(.45,1.1,dot(w,vec3(.33)));
  bool in_=abs(l.x)<${(FW / 2).toFixed(3)}&&abs(l.y)>${(GAP / 2).toFixed(3)}&&abs(l.y)<${(FH + GAP / 2).toFixed(3)}&&id.x>=0.&&id.x<N.x;
  if(in_){ float ch=l.y>0.?me.g:me.r; float m=glyph(ch,vec2(l.x/${FW.toFixed(3)}+.5,l.y/${(2 * FH + GAP).toFixed(3)}+.5)); c=mix(c,w*ink(ch),m); c=mix(c,w*vec3(.50,.48,.45),.62*worn(vec2(l.x,abs(l.y)),mod(ch,61.)+id.x*3.+id.y*17.+step(0.,l.y)*5.)); }
  // the flap's own shade: sun first, then the little sky that is left under it
  float s1=max(stands(P,id,me.b),stands(P,id+vec2(1.,0.),cell(id+vec2(1.,0.)).b)); c*=mix(vec3(1.),vec3(.20,.24,.30),s1*lit*uSunOut);
  if(in_&&me.b>.004){ float up=step(0.,l.y), open_=up>.5?me.b:3.14159-me.b; if(open_<1.6){ float h=abs(l.y)*sin(min(open_,1.57)); c*=mix(.10,1.,1.-exp(-h*7.-open_*.25)); } }
  return c; }`;

const FLAP_VERT = /* glsl */`
attribute vec4 aCell; attribute vec2 aChar; uniform mat4 uHome; varying vec2 vQ,vF,vB; varying float vSide,vTh,vEdge; varying vec2 vChar; attribute float side;
void main(){ float th=aCell.z, v=position.y+${(GAP / 2).toFixed(3)}, t=position.z; vec3 C=vec3(aCell.x,-.004,aCell.y), d=vec3(0.,-sin(th),cos(th)), n=vec3(0.,cos(th),sin(th));
  vec3 P=C+vec3(position.x,0.,0.)+d*v-n*t; P.y-=.024*smoothstep(1.6,3.1416,th);
  vec4 a=uHome*vec4(C+vec3(position.x,0.,v),1.), b=uHome*vec4(C+vec3(position.x,-.022,-v),1.); vF=a.xy/a.w*.5+.5; vB=b.xy/b.w*.5+.5;
  vQ=vec2(position.x/${FW.toFixed(3)}+.5,v/${(2 * FH + GAP).toFixed(3)}); vSide=side; vTh=th; vChar=aChar; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
const FLAP_FRAG = /* glsl */`
uniform sampler2D tPlate,tWhite; varying vec2 vQ,vF,vB; varying float vSide,vTh; varying vec2 vChar; ${DECODE} ${NOISE} ${GLYPH} const vec3 L=vec3(${SUN.join(',')});
void main(){ float th=vTh; bool front=vSide>.5, back=vSide<-.5; vec2 u=front?vF:vB; if(!front&&!back) u=th<1.57?vF:vB; vec3 k=open(texture2D(tPlate,u).rgb), w=open(texture2D(tWhite,u).rgb); float lit=smoothstep(.45,1.1,dot(w,vec3(.33)));
  vec3 n=front?vec3(0.,-cos(th),-sin(th)):back?vec3(0.,cos(th),sin(th)):normalize(vec3(0.,-sin(th)*.9-.2,cos(th))); float s=max(dot(n,L),0.)/.6183, sky=front?1.-.62*sin(th):back?1.+.35*sin(th):1.1;
  float g=0.,id=front?vChar.x:vChar.y; if(front) g=glyph(id,vec2(vQ.x,.5+vQ.y)); else if(back) g=glyph(id,vec2(vQ.x,.5-vQ.y));
  float share=.74*lit; vec3 f=mix(vec3(.86,.95,1.10),vec3(1.),lit)*(sky*(1.-share)+s*share); vec3 c=mix(k,w*ink(id),g); if(front||back) c=mix(c,w*vec3(.50,.48,.45),.62*worn(vec2((vQ.x-.5)*${FW.toFixed(3)},vQ.y*${(2 * FH + GAP).toFixed(3)}),floor(id+.5)+vF.x*0.)); c*=f;
  vec3 H=normalize(L+vec3(-.40,-.90,-.10)); c+=vec3(1.,.86,.66)*(.20*pow(max(dot(n,H),0.),26.))*sin(th)*lit*(1.-g*.7);             // a sheen that sweeps over the plastic as it turns
  if(!front&&!back) c=w*.36*f+.01; gl_FragColor=vec4(c,1.); }`;

const CSS = `
.sf{position:relative;overflow:hidden;background:#a9a6a0 center/cover no-repeat;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.sf-hit{position:absolute;padding:0;margin:0;border:0;background:none;outline:0;cursor:pointer;color:transparent;font-size:0;touch-action:manipulation}
.sf-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:pre-line}
.sf-plain{display:none}.sf.flat .sf-plain{display:grid;place-content:center;position:absolute;inset:0;margin:auto;width:min(92%,60rem);height:fit-content;padding:1.2em .8em;border-radius:14px;background:#121213;color:#f3efe6;font:600 clamp(20px,6vw,52px)/1.35 sf-type,sans-serif;letter-spacing:.12em;text-align:center;white-space:pre-line}
.sf.flat .sf-hit{inset:0!important;width:auto!important;height:auto!important}.sf.flat .sf-hit:focus-visible{outline:3px solid #14202b;outline-offset:-10px}`;

/**
 * options: { text='', messages=[strings or { text, accent }], every=0 (seconds between messages; waits while pointed at or focused), accent=[lines of your text, from 0], align='left'|'center',
 *            layout='auto'|'wide'|'tall' (14 x 4 or 8 x 6), ink='#f4efe3', accentColor='#f4b63a', label='Show the next message', sound=false, fallback }
 */
export function mount(element, options = {}) {
  const o = { text: '', messages: null, every: 0, accent: [], align: 'left', layout: 'auto', ink: '#f4efe3', accentColor: '#f4b63a', label: 'Show the next message', sound: false, fallback: '', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), el = (t, c, p) => Object.assign(document.createElement(t), { className: c, ...p });
  const css = el('style', '', { textContent: `@font-face{font-family:sf-type;src:url("${url('hankengrotesk.woff2')}") format("woff2");font-weight:100 900}${CSS}` }), plain = el('div', 'sf-plain'), said = el('div', 'sf-sr'), btn = o.messages?.length > 1 ? el('button', 'sf-hit', { type: 'button' }) : null; plain.setAttribute('aria-hidden', 'true'); said.setAttribute('role', 'status');
  const edge = soft(element, o.edge === 'fade', { wide: true, x: .12, y: .2 }); element.classList.add('sf'); element.append(css, plain, said); if (btn) { btn.setAttribute('aria-label', o.label); element.append(btn); }
  const norm = m => (typeof m === 'string' ? { text: m, accent: [] } : { accent: [], ...m }); let index = 0, now = o.messages?.length ? norm(o.messages[0]) : { text: o.text, accent: o.accent }, board = null, dead = false, mode = '', timer = 0;
  const emit = n => element.dispatchEvent(new CustomEvent(`split-flap:${n}`, { detail: { text: now.text }, bubbles: true }));
  const speak = () => { said.textContent = now.text; plain.textContent = String(now.text).toUpperCase(); };
  function set(text, more = {}) { now = { text: String(text), accent: more.accent || [] }; speak(); emit('change'); if (board) board.show(now); else emit('settle'); }
  function next(step = 1) { if (!o.messages?.length) return; index = (index + step + o.messages.length) % o.messages.length; const m = norm(o.messages[index]); set(m.text, m); }
  const pick = () => (o.layout !== 'auto' ? o.layout : element.clientWidth / Math.max(1, element.clientHeight) < .95 ? 'tall' : 'wide');
  const flat = () => { element.classList.add('flat'); if (o.fallback) edge.picture(element); if (o.fallback) element.style.backgroundImage = `url("${o.fallback}")`; };
  const make = first => { mode = pick(); try { board = build(BOARDS[mode], mode, first); } catch (e) { console.warn('split-flap: no WebGL, showing plain text', e); board = null; flat(); } };
  const ro = new ResizeObserver(() => { if (board && pick() !== mode) { board.destroy(); make(false); } }); speak(); make(true); ro.observe(element);
  let held = false; if (btn) { on(btn, 'click', () => next()); on(btn, 'pointerenter', () => { held = true; }); on(btn, 'pointerleave', () => { held = false; }); }
  if (o.every > 0 && o.messages?.length > 1) timer = setInterval(() => { if (!held && !document.hidden && !btn.matches(':focus-visible') && !calm.matches) next(); }, o.every * 1000);
  const api = { set, next, get text() { return now.text; }, get columns() { return BOARDS[mode].cols; }, get rows() { return BOARDS[mode].rows; }, advance: s => board?.advance(s), resume: () => board?.resume(), destroy() { edge.off(); dead = true; clearInterval(timer); ac.abort(); ro.disconnect(); board?.destroy(); audio?.close(); [css, plain, said, btn].forEach(n => n?.remove()); element.classList.remove('sf', 'flat'); element.style.backgroundImage = ''; } };
  let audio = null; return api;

  /** Words into rows. Your own line breaks are kept while they fit; if not, the words flow on. Long lines wrap between words. */
  function layout(text, cols, rows) { const src = String(text).toUpperCase().split('\n'); let out, from;
    const flow = keepBreaks => { out = []; from = []; let cur = '', of = 0; const push = () => { out.push(cur); from.push(of); cur = ''; }; src.forEach((line, n) => { for (let w of line.split(/\s+/).filter(Boolean)) { while ([...w].length > cols) { if (cur) push(); of = n; cur = [...w].slice(0, cols).join(''); push(); w = [...w].slice(cols).join(''); } if (cur && [...cur].length + 1 + [...w].length > cols) push(); if (!cur) of = n; cur = cur ? `${cur} ${w}` : w; } if (keepBreaks || (n === src.length - 1 && cur)) { if (!cur) of = n; push(); } }); };
    flow(true); if (out.length > rows) flow(false);
    if (out.length > rows) console.warn(`split-flap: ${out.length} rows of text, ${rows} rows on the board`); const top = Math.max(0, Math.floor((rows - out.length) / 2)); return { top, from, lines: Array.from({ length: rows }, (_, r) => { const s = [...(out[r - top] || '')], pad = o.align === 'center' ? Math.floor((cols - s.length) / 2) : 0; return Array.from({ length: cols }, (_, c) => s[c - pad] || ' '); }) }; }

  function build(B, id, first) {
    const { cols, rows } = B, count = cols * rows, cells = new Float32Array(count * 4), tCells = new THREE.DataTexture(cells, cols, rows, THREE.RGBAFormat, THREE.FloatType);
    const uni = { tCells: { value: tCells }, tType: { value: null }, uInk: { value: new THREE.Color(o.ink) }, uAccent: { value: new THREE.Color(o.accentColor) }, uEye: { value: new THREE.Vector3(...POS) }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uSunOut: { value: 1 } };
    const view = { pos: POS, look: LOOK, fov: B.fov, aspect: B.aspect, focus: 30 };
    const st = createStage(element, { view, calm, plate: { src: url(`${id}-black.webp`), wide: url(`${id}-room.webp`), wideFov: 62, feather: .012, depth: url(`${id}-depth.webp`), near: B.depth[0], far: B.depth[1], extra: { tWhite: url(`${id}-white.webp`) }, uniforms: uni, glsl: boardGLSL(B) },
      frame: a => (id === 'wide' ? { zoom: Math.max(1.02, 1.62 / a), x: -.09, y: 0 } : { zoom: Math.max(1, .75 / a), x: -.01, y: 0 }), grade: { exposure: 1.08, bloom: .16, knee: [2.4, 6], vignette: .30, center: [.55, .55] }, step, onResize: place, onLost: flat, onReady: () => { element.classList.remove('flat'); }, onFound: () => { edge.picture(element.querySelector('canvas')); element.classList.remove('flat'); } });
    edge.picture(element.querySelector('canvas')); const { scene, keep, U, shift } = st; keep(tCells); uni.uRight.value.setFromMatrixColumn(st.cam.matrixWorld, 0); uni.uUp.value.setFromMatrixColumn(st.cam.matrixWorld, 1); uni.uFwd.value.setFromMatrixColumn(st.cam.matrixWorld, 2).negate();
    const h = .5 * Math.tan(B.fov * PI / 360); st.cam.projectionMatrix.makePerspective(-h * B.aspect, h * B.aspect, h, -h, .5, 60, st.cam.coordinateSystem); const home = st.cam.projectionMatrix.clone().multiply(st.cam.matrixWorld.clone().invert());

    /* ---- type: one atlas, filled when it is needed ---- */
    const TW = 128, TH = 206, sheet = el('canvas', '', { width: TW * AX, height: TH * AY }), g = sheet.getContext('2d'), tType = keep(new THREE.CanvasTexture(sheet)); tType.generateMipmaps = true; tType.minFilter = THREE.LinearMipmapLinearFilter; tType.anisotropy = 8; uni.tType.value = tType; const extra = []; let slot = 0;
    const stamp = (ch, i) => { const x = i % AX * TW, y = Math.floor(i / AX) * TH; g.fillStyle = '#000'; g.fillRect(x, y, TW, TH); if (ch === ' ') return; g.save(); g.beginPath(); g.rect(x + 1, y + 1, TW - 2, TH - 2); g.clip(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 186px sf-type, sans-serif'; const m = g.measureText(ch), w = Math.min(1, (TW - 16) / m.width) * .96; g.translate(x + TW / 2, y + TH / 2 + 66); g.scale(w, 1); g.fillText(ch, 0, 0); g.restore(); };
    const print = () => { g.fillStyle = '#000'; g.fillRect(0, 0, sheet.width, sheet.height); [...DRUM].forEach(stamp); extra.forEach((c, i) => stamp(c, SPARE + i)); tType.needsUpdate = true; st.wake(); };
    const code = ch => { let i = DRUM.indexOf(ch); if (i >= 0) return i; i = extra.indexOf(ch); if (i < 0) { i = slot++ % (AX * AY - SPARE); extra[i] = ch; print(); } return SPARE + i; };
    print(); document.fonts?.load('600 100px sf-type').then(() => { if (!dead) print(); }, () => {});

    /* ---- flaps in the air ---- */
    const pts = [], w = FW / 2 - .004, nw = .055, nh = .10, r = .045, hh = FH - .004; pts.push([-w + nw, 0], [w - nw, 0], [w - nw, nh], [w, nh]); for (let i = 0; i < 6; i++) { const a = PI / 2 * i / 5; pts.push([w - r + r * Math.cos(a), hh - r + r * Math.sin(a)]); } for (let i = 0; i < 6; i++) { const a = PI / 2 + PI / 2 * i / 5; pts.push([-w + r + r * Math.cos(a), hh - r + r * Math.sin(a)]); } pts.push([-w, nh], [-w + nw, nh]);
    const flat2 = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), P = [], S = [], I = [], fp = flat2.attributes.position, fi = flat2.index.array, T = .010; for (const s of [1, -1]) { const b = P.length / 3; for (let i = 0; i < fp.count; i++) { P.push(fp.getX(i), fp.getY(i), s > 0 ? T : 0); S.push(s); } for (let i = 0; i < fi.length; i += 3) I.push(b + fi[i], b + fi[i + (s > 0 ? 1 : 2)], b + fi[i + (s > 0 ? 2 : 1)]); }
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], b = P.length / 3; P.push(p[0], p[1], 0, q[0], q[1], 0, q[0], q[1], T, p[0], p[1], T); S.push(0, 0, 0, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }); flat2.dispose();
    const geo = keep(new THREE.InstancedBufferGeometry()); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('side', new THREE.Float32BufferAttribute(S, 1)); geo.setIndex(I); const aCell = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), aChar = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2); aCell.setUsage(THREE.DynamicDrawUsage); aChar.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aCell', aCell); geo.setAttribute('aChar', aChar); geo.instanceCount = 0;
    const flaps = new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: FLAP_VERT, fragmentShader: FLAP_FRAG, uniforms: { ...uni, uHome: { value: home }, tPlate: U.tPlate, tWhite: U.tWhite } }))); flaps.frustumCulled = false; scene.add(flaps);
    /* the front plate, unseen, hides whatever passes behind its bars */
    const X = c => (c - (cols - 1) / 2) * PX, Z = r_ => ((rows - 1) / 2 - r_) * PZ, bw = cols * PX / 2 + .2, bh = rows * PZ / 2 + .2, bars = [], plane = (x0, x1, z0, z1) => bars.push(x0, FACE, z0, x1, FACE, z0, x1, FACE, z1, x0, FACE, z0, x1, FACE, z1, x0, FACE, z1); for (let c = 0; c <= cols; c++) plane(c ? X(c - 1) + .5 : -bw, c < cols ? X(c) - .5 : bw, -bh, bh); for (let q = 0; q <= rows; q++) plane(-bw, bw, q < rows ? Z(q) + .81 : -bh, q ? Z(q - 1) - .81 : bh);
    const bg = keep(new THREE.BufferGeometry()); bg.setAttribute('position', new THREE.Float32BufferAttribute(bars, 3)); const bm = new THREE.Mesh(bg, keep(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }))); bm.renderOrder = -5; scene.add(bm);
    const fx = cols * PX / 2 + .42, fz = rows * PZ / 2 + .43, rr = (a, b, q) => { const s = new THREE.Shape(); s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.absarc(a - q, -b + q, q, -PI / 2, 0); s.lineTo(a, b - q); s.absarc(a - q, b - q, q, 0, PI / 2); s.lineTo(-a + q, b); s.absarc(-a + q, b - q, q, PI / 2, PI); s.lineTo(-a, -b + q); s.absarc(-a + q, -b + q, q, PI, PI * 1.5); return s; }, rs = rr(fx + .07, fz + .07, .36); rs.holes.push(rr(fx, fz, .29)); const ring = new THREE.Mesh(keep(new THREE.ShapeGeometry(rs, 16)), keep(new THREE.MeshBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0, side: THREE.DoubleSide }))); ring.rotation.x = PI / 2; ring.position.y = -.2; scene.add(ring);

    /* ---- the machine ---- */
    const Q = Array.from({ length: count }, (_, i) => ({ ch: 0, seq: [], wait: 0, th: 0, w: 0, air: false, next: 0, col: i % cols, row: Math.floor(i / cols), touch: 0 })); let busyFlaps = 0, told = true, px = 0, py = 0, t = 0, clack = 0;
    // the letter k places earlier on the drum; letters stay among letters, so a word never passes through punctuation
    const before = (end, k) => { const e = end < SPARE ? end : 20; return e > 0 && e < 27 ? (e - 1 - k % 26 + 26) % 26 + 1 : (e - k + SPARE) % SPARE; };
    function show(m, still) { const l = layout(m.text, cols, rows); told = false; Q.forEach((q, i) => { const ch = l.lines[q.row][q.col], hue = m.accent.includes(l.from[q.row - l.top]) ? 128 : 0, goal = code(ch) + (ch === ' ' ? 0 : hue), last = q.seq.length ? q.seq[q.seq.length - 1] : q.air ? q.next : q.ch; if (still || calm.matches) { q.seq = []; q.air = false; q.th = q.w = 0; q.ch = goal; return; } if (goal === last && !q.seq.length) return;
        const from = q.air ? q.next : q.ch, end = goal % 128, a = from % 128; let n = end < SPARE && a < SPARE ? (end - a + SPARE) % SPARE : 9; n = Math.max(1, Math.min(n, 5 + Math.floor(Math.random() * 7))); q.seq = Array.from({ length: n }, (_, k) => (k === n - 1 ? goal : before(end, n - 1 - k) + (goal > 127 ? 128 : 0))); q.wait = q.col * .034 + q.row * .13 + Math.random() * .05; }); if (calm.matches || still) { told = true; emit('settle'); } st.wake(); }
    const clap = v => { if (!o.sound || clack > 5) return; clack++; try { audio ||= new AudioContext(); const c = audio, n = c.createBufferSource(), b = c.createBuffer(1, 700, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 700; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 1400; const e = c.createGain(); e.gain.value = .05 * v; n.connect(f).connect(e).connect(c.destination); n.start(); } catch {} };
    function step(dt) {
      t += dt; clack = Math.max(0, clack - dt * 60); let n = 0, moving = false;
      Q.forEach((q, i) => {
        if (q.wait > 0) { q.wait -= dt; moving = true; }
        if (!q.air && q.seq.length && q.wait <= 0 && q.th < .5) { q.air = true; q.next = q.seq.shift(); q.w = Math.max(q.w, 5 + Math.random() * 2); q.rush = q.seq.length > 1; }
        let front = q.ch, back = q.next, upper = q.ch;
        if (q.air) { moving = true; upper = q.next; const fast = q.rush ? 1.7 : 1; q.w += (165 * Math.sin(q.th + .10) * fast - q.w * .9) * dt; q.th += q.w * dt;
          if (q.th >= PI) { if (q.w > 4) clap(q.rush ? .5 : 1); if (q.seq.length || q.w < 2.2) { q.ch = q.next; q.air = false; q.th = q.w = 0; upper = q.ch; } else { q.th = PI; q.w *= -.27; } } }
        else if (q.th > 0 || q.touch > 0) { // brushed by a hand: the front flap lifts and falls back, showing a sliver of the next letter
          q.w += (q.touch * 90 - 210 * q.th - 5 * q.w) * dt; q.touch = Math.max(0, q.touch - dt * 9); q.th += q.w * dt; if (q.th <= 0) { q.th = 0; q.w = q.w < -1.2 ? -q.w * .3 : 0; } moving ||= q.th > 0 || q.touch > 0; back = q.ch; upper = q.ch > 127 ? q.ch : (q.ch + 1) % SPARE; }
        const j = (rows - 1 - q.row) * 0 + i; cells[j * 4] = q.ch; cells[j * 4 + 1] = q.th > 0 ? upper : q.ch; cells[j * 4 + 2] = q.th;
        if (q.th > 0) { aCell.setXYZW(n, X(q.col), Z(q.row), Math.min(q.th, PI), 0); aChar.setXY(n, front, back); n++; } });
      geo.instanceCount = n; flaps.visible = n > 0; aCell.needsUpdate = aChar.needsUpdate = tCells.needsUpdate = true; busyFlaps = n; if (!moving && !told) { told = true; emit('settle'); }
      const f = btn?.matches(':focus-visible') ? 1 : 0; ring.material.opacity += (f - ring.material.opacity) * Math.min(1, dt * 14); const m = calm.matches ? 0 : 1, sx = px * 1.5 * m, sy = -py * .8 * m; shift.x += (sx - shift.x) * Math.min(1, dt * 3); shift.y += (sy - shift.y) * Math.min(1, dt * 3);
      return moving || Math.abs(sx - shift.x) + Math.abs(sy - shift.y) > .008 || Math.abs(f - ring.material.opacity) > .01 ? 2 : 0;
    }
    const V = new THREE.Vector3(); function place() { if (!btn) return; const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => st.project(V.set(a * fx, -.2, b * fz))), x = p.map(q => q.x), y = p.map(q => q.y); Object.assign(btn.style, { left: `${Math.min(...x)}px`, top: `${Math.min(...y)}px`, width: `${Math.max(...x) - Math.min(...x)}px`, height: `${Math.max(...y) - Math.min(...y)}px` }); }
    const kill = new AbortController(), hear = (e, f) => element.addEventListener(e, f, { signal: kill.signal }); let was = null;
    hear('pointermove', e => { const r_ = element.getBoundingClientRect(); px = (e.clientX - r_.left) / r_.width * 2 - 1; py = (e.clientY - r_.top) / r_.height * 2 - 1; st.wake(); if (calm.matches) return; const ray = st.ray(e), k = -ray.origin.y / ray.direction.y, x = ray.origin.x + ray.direction.x * k, z = ray.origin.z + ray.direction.z * k, c = Math.round(x / PX + (cols - 1) / 2), r0 = Math.round((rows - 1) / 2 - z / PZ), key = c >= 0 && c < cols && r0 >= 0 && r0 < rows ? r0 * cols + c : -1; if (key !== was) { was = key; if (key >= 0) Q[key].touch = Math.min(1, .55 + Math.hypot(e.movementX || 0, e.movementY || 0) * .02); } }); hear('pointerleave', () => { px = py = 0; was = null; st.wake(); }); btn?.addEventListener('focus', () => st.wake(), { signal: kill.signal }); btn?.addEventListener('blur', () => st.wake(), { signal: kill.signal });
    show(now, !first || calm.matches); st.begin();
    return { show, advance: s => st.advance(s), resume: () => st.resume(), destroy() { kill.abort(); st.destroy(); } };
  }
}

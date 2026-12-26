/**
 * Vinyl player: play, pause and seek by moving a real tonearm.
 *
 *   const deck = mount(element, { audio: document.querySelector('audio'), title: 'Low Tide', artist: 'The Quiet Hours' });
 *   element.addEventListener('vinyl-player:play', e => e.detail.time);     // also :pause, :seek, :time, :ended
 *   deck.play(); deck.pause(); deck.seek(42); deck.playing; deck.time; deck.destroy();
 *
 * Without audio it keeps its own clock, so it can stand in for any player: give it `duration`.
 *
 * How it works, the parts that matter:
 *  1. Deck, wood, platter and room are one photograph (see stage.js). Record, label and arm are live.
 *  2. Vinyl is a mirror ruled with rings. A groove wall tilts the mirror towards or away from the spindle,
 *     never sideways, so each point smears the room along one line. Adding up a fan of reflections along
 *     that line gives the bow-tie of light, the coloured streaks of the room, and the arm's own smear.
 *  3. The arm is a balanced beam: a finger lifts it, oil lets it down slowly, the stylus bounces once.
 *     Its angle and the time are the same number, by the cosine rule.
 *  4. Lower it on a record that is still turning up to speed and the pitch bends up to meet you.
 */
import * as THREE from '../_shared/three.module.min.js';
import { createStage, clamp, smooth, NOISE } from './stage.js';

const url = f => new URL(f, import.meta.url).href, TAU = Math.PI * 2;
/* The deck, in decimetres. z is up. */
const TOP = .62, S = new THREE.Vector3(-.42, .02, .855), PIVOT = new THREE.Vector3(1.58, 1.02, TOP + .42), LEN = 2.37, REST_POST = [1.70, -.62];
const R_OUT = 1.415, R_IN = .66, DOWN_Z = S.z - PIVOT.z;                                       // first and last groove
const D = Math.hypot(S.x - PIVOT.x, S.y - PIVOT.y), TO_S = Math.atan2(S.y - PIVOT.y, S.x - PIVOT.x);
const angleAt = r => TO_S + Math.acos(clamp((D * D + LEN * LEN - r * r) / (2 * D * LEN), -1, 1)), radiusAt = a => Math.sqrt(D * D + LEN * LEN - 2 * D * LEN * Math.cos(a - TO_S));
const BULGE = .165, REST = Math.atan2(REST_POST[1] - PIVOT.y, REST_POST[0] - PIVOT.x) - Math.asin(BULGE / Math.hypot(REST_POST[0] - PIVOT.x, REST_POST[1] - PIVOT.y));
const DEPTH = [0.04688, 0.11493];                                                         // what black and white mean in depth.webp: 1 / distance
const VIEW = { pos: [-4.0769353, -9.5015497, 4.6020474], look: [.1, -.12, .66], fov: 18.6, aspect: 1.6, focus: 10.1 };

const RECORD = /* glsl */`
uniform sampler2D tRoom; uniform vec3 uCap[6]; uniform vec2 uCapR[3]; uniform float uSpin,uTime,uFocus,uTurn,uSway; uniform vec4 uGaps[4]; varying vec3 vP; ${NOISE}
vec3 room(vec3 d,float l){ return textureLod(tRoom,vec2(.5+atan(d.x,d.y)/6.2831853+uSway,.5+asin(clamp(d.z,-1.,1.))/3.14159265),l).rgb; }
// how near a ray passes a rod: 1 blocked, 0 clear
float rod(vec3 o,vec3 d,vec3 a,vec3 b,float r,float soft){ vec3 u=b-a,w=o-a; float A=dot(u,u),B=dot(u,d),D=dot(u,w),E=dot(d,w),q=A-B*B; float s=clamp((D-B*E)/max(q,1e-4),0.,1.); float t=max(dot(a+u*s-o,d),0.); s=clamp(dot(o+d*t-a,u)/A,0.,1.); vec3 c=o+d*t-(a+u*s); return smoothstep(r+soft*t+.006,r-soft*t*.6-.006,length(c))*step(.001,t); }
void main(){
  vec2 p=vP.xy; float r=length(p), a=atan(p.y,p.x); vec3 V=normalize(cameraPosition-(vP+vec3(${S.x},${S.y},${S.z}))), O=vP+vec3(${S.x},${S.y},${S.z}), R=vec3(p/r,0.);
  float px=fwidth(r)*1.2;
  // music: loud passages cut wide grooves, quiet ones lie close. The gaps between tracks are plain.
  float cut=smoothstep(1.462,1.452,r)*smoothstep(${(R_IN - .05).toFixed(3)},${(R_IN - .04).toFixed(3)},r), gap=0.;
  for(int i=0;i<4;i++) for(int j=0;j<4;j++){ float g=uGaps[i][j]; if(g>0.) gap=max(gap,smoothstep(.0085+px,.0045,abs(r-g))); }
  gap=max(gap,smoothstep(1.425,1.440,r)*smoothstep(1.466,1.455,r)*.7); float dead=1.-cut, plain=max(dead,gap);
  float A=a-uTurn, loud=.55*n2(vec2(r*46.,1.))+.45*n2(vec2(r*170.,4.)), fine=(n2(vec2(r*620.,9.))-.5)*smoothstep(.0045,.0008,px);
  float lift=(n2(vec2(r*90.,cos(A)*2.+7.))-.5)*.05;                                             // the grooves are never quite true
  float wide=mix(mix(.42,.66,loud)+fine*.22,.030,plain);
  vec3 sum=vec3(0.); float tot=0.; float dith=(h2(gl_FragCoord.xy)-.5)*.9;
  for(int i=0;i<15;i++){ float k=(float(i)-7.+dith*(1.-plain))/7., th=k*wide*1.25+lift*(1.-plain); vec3 N=normalize(vec3(0.,0.,1.)*cos(th)+R*sin(th)); float nv=max(dot(N,V),.02); vec3 L=reflect(-V,N); if(L.z<.0) continue;
    float w=exp(-k*k*2.6), F=.045+.955*pow(1.-nv,5.); vec3 e=room(L,mix(2.4,.6,plain)); e*=mix(.42,1.75,smoothstep(.7,7.,max(e.r,e.b)));             // a lens hood on the wall, not on the window
    for(int c=0;c<3;c++) e=mix(e,vec3(.34,.29,.25)*(.5+.9*float(c==1)),rod(O,L,uCap[c*2],uCap[c*2+1],uCapR[c].x,.05)*.92);
    sum+=min(e,vec3(26.))*F*w; tot+=w; }
  vec3 c=sum/tot; c*=1.+fine*.9*(1.-plain); c*=mix(.80+.42*loud,1.10,plain);
  // the pressing: soot black, with the faintest warmth through it, and a few specks that ride round
  float sh=0.; vec3 K=normalize(vec3(-.36,.66,.62)); for(int i=0;i<3;i++) sh=max(sh,rod(O,K,uCap[i*2],uCap[i*2+1],uCapR[i].y,.16));
  c*=1.-.45*sh; c+=vec3(.0060,.0052,.0050);
  vec2 s=vec2(cos(uTurn)*p.x+sin(uTurn)*p.y,-sin(uTurn)*p.x+cos(uTurn)*p.y)*30.; vec2 id=floor(s); float d=h2(id); if(d>.972){ vec2 q=fract(s)-.5-.6*(vec2(h2(id+3.),h2(id+8.))-.5); c+=vec3(1.,.9,.8)*.10*smoothstep(.055,.0,length(q))*(1.-.8*uSpin)*h2(id+1.); }
  // rolled rim
  float rim=smoothstep(1.462,1.478,r); vec3 Nr=normalize(vec3(R.xy*mix(0.,.9,smoothstep(1.478,1.506,r)),1.)); vec3 Lr=reflect(-V,Nr); c=mix(c,room(Lr,1.2)*(.05+.95*pow(1.-max(dot(Nr,V),0.),5.))+.004,rim);
  c=mix(c,vec3(1.75,1.12,.62),uFocus*smoothstep(.010+px,.006,abs(r-1.484)));
  gl_FragColor=vec4(c,1.);
}`;

const CSS = `
.vp{position:relative;overflow:hidden;background:#b99a7c center/cover no-repeat;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.vp-play{position:absolute;padding:0;margin:0;border:0;background:none;outline:0;border-radius:50%;cursor:pointer;touch-action:none;color:transparent;font-size:0}
.vp-seek{position:absolute;left:0;bottom:0;width:100%;height:24px;margin:0;opacity:0;pointer-events:none}
.vp.arm{cursor:grab}.vp.held,.vp.held *{cursor:grabbing!important}
.vp.flat .vp-play{left:50%;bottom:28px;top:auto!important;width:auto!important;height:auto!important;transform:translateX(-50%);padding:.8em 1.6em;border-radius:3em;background:#2a1a10;color:#fff3e4;font:500 16px/1.2 vp-label,sans-serif}
.vp.flat .vp-play:focus-visible,.vp.flat .vp-seek:focus-visible{outline:3px solid #2a1a10;outline-offset:3px}.vp.flat .vp-seek{opacity:1;pointer-events:auto;left:10%;width:80%;bottom:84px;accent-color:#2a1a10}
.vp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

const said = s => { const m = Math.floor(s / 60), q = Math.floor(s % 60); return `${m ? `${m} minute${m > 1 ? 's' : ''} ` : ''}${q} second${q === 1 ? '' : 's'}`; };

/**
 * options: { audio (an <audio> element or a URL), duration=214 (seconds, when silent), title, artist, side='A',
 *            tracks=[seconds where each track starts], labelColor='#b8381b', labelInk='#fbeedd', sound=false (soft thump of the stylus),
 *            names={ play:'Play', pause:'Pause', seek:'Position' }, fallback }
 */
export function mount(element, options = {}) {
  const o = { duration: 214, title: 'Low Tide', artist: 'The Quiet Hours', side: 'A', tracks: null, labelColor: '#b8381b', labelInk: '#fff1e0', sound: false, fallback: url('rest.webp'), ...options }, names = { play: 'Play', pause: 'Pause', seek: 'Position', ...o.names };
  const own = typeof o.audio === 'string', audio = own ? Object.assign(new Audio(o.audio), { preload: 'metadata' }) : o.audio || null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const el = (t, c, p) => Object.assign(document.createElement(t), { className: c, ...p });
  const css = el('style', '', { textContent: `@font-face{font-family:vp-label;src:url("${url('familjengrotesk.woff2')}") format("woff2");font-weight:400 700}${CSS}` });
  const btn = el('button', 'vp-play', { type: 'button' }), range = el('input', 'vp-seek', { type: 'range', min: 0, step: 1 }), live = el('div', 'vp-sr'); live.setAttribute('role', 'status'); range.setAttribute('aria-label', names.seek);
  element.classList.add('vp'); element.append(css, btn, range, live);

  /* state that people care about */
  let playing = false, time = 0, dead = false, said1 = -1, sounding = false;                    // playing = asked to play; the needle may still be on its way
  const length = () => (audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : o.duration);
  const emit = (n, more) => element.dispatchEvent(new CustomEvent(`vinyl-player:${n}`, { detail: { playing, time, duration: length(), ...more }, bubbles: true }));
  const mark = () => { btn.setAttribute('aria-label', `${playing ? names.pause : names.play}: ${o.title}${o.artist ? `, ${o.artist}` : ''}`); btn.textContent = playing ? names.pause : names.play; element.dataset.playing = playing; };
  const clock = force => { const s = Math.floor(time); if (s === said1 && !force) return; said1 = s; range.max = Math.floor(length()); range.value = s; range.setAttribute('aria-valuetext', `${said(time)} of ${said(length())}`); emit('time'); };
  mark(); clock(true);
  let hand = null;                                                                               // the live deck, once built
  function play() { if (playing) return; if (time >= length() - .5) time = 0; playing = true; mark(); live.textContent = `Playing ${o.title}`; emit('play'); if (hand) hand.play(); else sound(true); }
  function pause(quiet) { if (!playing) return; playing = false; mark(); live.textContent = 'Paused'; emit('pause'); sound(false); if (!quiet) hand?.pause(); }
  function seek(t, how) { time = clamp(t, 0, length()); if (audio) try { audio.currentTime = time; } catch {} clock(true); emit('seek'); if (how !== 'arm' && hand) { sound(false); hand.seek(); } }
  function ended() { playing = false; time = length(); mark(); live.textContent = 'End of side'; clock(true); emit('ended'); sound(false); hand?.home(); }
  function sound(go) { if (!audio) return; sounding = go; if (go) { if (Math.abs(audio.currentTime - time) > .4) audio.currentTime = time; audio.play().catch(e => { if (playing && sounding && e.name !== 'AbortError') { sounding = playing = false; mark(); hand?.pause(); } }); } else { audio.pause(); audio.playbackRate = 1; } }
  if (audio) { audio.preservesPitch = false; on(audio, 'ended', ended); on(audio, 'durationchange', () => { clock(true); hand?.gaps(); }); on(audio, 'timeupdate', () => { if (!audio.paused) { time = audio.currentTime; clock(); } });
    on(audio, 'play', () => { if (!sounding) { audio.pause(); play(); } }); on(audio, 'pause', () => { if (sounding && playing && !audio.ended) pause(); }); }
  on(btn, 'click', () => (playing ? pause() : play())); on(range, 'input', () => seek(+range.value));
  on(range, 'keydown', e => { const k = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key]; if (k) { e.preventDefault(); seek(Math.round(time + k)); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); btn.click(); } });

  const api = { get playing() { return playing; }, get time() { return time; }, get duration() { return length(); }, audio, play, pause: () => pause(), toggle: () => (playing ? pause() : play()), seek: t => seek(t),
    destroy() { dead = true; ac.abort(); if (audio) { if (own) { audio.pause(); audio.removeAttribute('src'); audio.load(); } else { audio.playbackRate = 1; audio.preservesPitch = true; } } stage?.destroy(); noise?.close(); [css, btn, range, live].forEach(n => n.remove()); element.classList.remove('vp', 'flat', 'arm', 'held'); element.style.backgroundImage = ''; delete element.dataset.playing; } };
  let stage = null, noise = null; const flat = () => { element.classList.add('flat'); element.style.backgroundImage = `url("${o.fallback}")`; };
  /* no WebGL: a photograph, with the same two controls laid over it */
  let ft = 0; const flatClock = () => { if (dead) return; if (!stage && playing && !audio) { time = Math.min(length(), time + .25); clock(); if (time >= length()) ended(); } ft = setTimeout(flatClock, 250); };
  try { build(); } catch (e) { console.warn('vinyl-player: no WebGL, showing a photograph', e); stage = null; hand = null; flat(); flatClock(); on(ac.signal, 'abort', () => clearTimeout(ft)); }
  return api;

  function build() {
    const wave = { value: 0 };
    stage = createStage(element, { view: VIEW, calm, plate: { src: url('deck.webp'), wide: url('room.webp'), wideFov: 60, depth: url('depth.webp'), near: DEPTH[0], far: DEPTH[1] },
      frame: a => { const need = a > 1.25 ? 1.58 : 1.58 - .60 * smooth(1.25, .5, a); return { zoom: Math.max(.985, need / a), x: .30 * smooth(1.25, .5, a) - .02, y: -.03 }; },
      grade: { exposure: 1, bloom: .22, knee: [2.2, 6], vignette: .42, center: [.5, .58] }, step, onResize: place, onReady: () => { hand = arm; }, onLost: flat, onFound: () => { element.classList.remove('flat'); element.style.backgroundImage = ''; } });
    const { scene, keep, U, shift } = stage, light = stage.pano(url('around.webp'), 'float az=atan(d.x,d.y); c*=1.-.93*smoothstep(.55,.40,abs(abs(az)-2.45))*smoothstep(-.05,.1,d.z)*smoothstep(.95,.8,d.z)*step(max(c.r,c.b),1.5); float card=(1.-smoothstep(.75,1.0,abs(az-.55)))*smoothstep(-.02,.04,d.z)*(1.-smoothstep(.42,.60,d.z)); c*=1.-.93*card;');

    /* things in the photograph that must hide live parts and shadows behind them */
    const hide = keep(new THREE.MeshBasicMaterial({ colorWrite: false })), solid = (g, x, y, z) => { const m = new THREE.Mesh(keep(g.rotateX(Math.PI / 2)), hide); m.position.set(x, y, z); m.renderOrder = -5; scene.add(m); };
    solid(new THREE.CylinderGeometry(1.545, 1.545, .20, 96), S.x, S.y, TOP + .10); solid(new THREE.CylinderGeometry(.29, .30, .11, 48), PIVOT.x, PIVOT.y, TOP + .055); solid(new THREE.CylinderGeometry(.12, .13, .30, 32), PIVOT.x, PIVOT.y, TOP + .15); solid(new THREE.CylinderGeometry(.15, .15, .125, 32), 1.93, -1.34, TOP + .0625); solid(new THREE.CylinderGeometry(.032, .034, .34, 16), ...REST_POST, TOP + .17);

    /* strobe dots on the rim: at the right speed they stand still, as they do under mains light */
    const DOTS = { uSlip: { value: 0 }, uBlur: { value: 0 } }, rim = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.5462, 1.5462, .082, 160, 1, true).rotateX(Math.PI / 2)), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: DOTS, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uSlip,uBlur;
      float row(float n,float z,float s){ float a=atan(vP.y,vP.x)/6.2831853+uSlip; float x=(fract(a*n)-.5)/n*9.715, y=vP.z-z; float f=fwidth(y)+.0015; float d=length(vec2(max(abs(x)-uBlur*.02,0.),y)); return smoothstep(s+f,s-f,d)*(1.-.45*uBlur); }
      float lip(float n,float z,float s){ return row(n,z-.0035,s); }
      void main(){ float k=max(row(150.,.019,.0128),row(133.,-.019,.0128)), l=max(lip(150.,.019,.0128),lip(133.,-.019,.0128)); float e=clamp(l-k,0.,1.); gl_FragColor=vec4(vec3(1.3,1.1,.9)*e*.6+vec3(.012,.010,.009)*k,max(k*.93,e*.5)); }` }))); rim.position.set(S.x, S.y, TOP + .136); rim.renderOrder = -1; scene.add(rim);

    /* the record */
    const caps = Array.from({ length: 6 }, () => new THREE.Vector3()), RU = { tRoom: { value: light.room }, uCap: { value: caps }, uCapR: { value: [new THREE.Vector2(.034, .034), new THREE.Vector2(.075, .085), new THREE.Vector2(.13, .13)] }, uSpin: { value: 0 }, uTurn: { value: 0 }, uTime: U.uTime, uFocus: { value: 0 }, uSway: { value: 0 }, uGaps: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } };
    const disc = new THREE.Mesh(keep(new THREE.RingGeometry(.03, 1.506, 160, 1)), keep(new THREE.ShaderMaterial({ uniforms: RU, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: RECORD }))); disc.position.copy(S); scene.add(disc);
    const paper = label(), lab = new THREE.Mesh(keep(new THREE.CircleGeometry(.5, 96)), keep(new THREE.MeshPhysicalMaterial({ map: paper, color: 0xa8a8a8, roughness: .7, specularIntensity: .45 }))); lab.position.set(S.x, S.y, S.z + .0015); scene.add(lab);
    lab.material.onBeforeCompile = s => { s.uniforms.uCap = RU.uCap; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 uCap[6];').replace('#include <opaque_fragment>', `float lr=length(vW.xy-vec2(${S.x},${S.y})); outgoingLight*=1.-.30*smoothstep(.024,.0,abs(lr-.355))*step(.355,lr)+.35*smoothstep(.022,.0,abs(lr-.352))*step(lr,.352); outgoingLight*=1.-.55*smoothstep(.12,.03,lr);\n#include <opaque_fragment>`); };
    const metal = (c, r, more) => keep(new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, ...more })), chrome = metal(0xf2f0ea, .05), satin = metal(0xc9c6bf, .30), dark = keep(new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: .38, clearcoat: .3 })), red = keep(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.labelColor), roughness: .34, clearcoat: .6, clearcoatRoughness: .2 }));
    const mesh = (g, m, parent, p, r) => { const x = new THREE.Mesh(keep(g), m); if (p) x.position.set(...p); if (r) x.rotation.set(...r); parent.add(x); return x; }, lathe = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    mesh(lathe([[0, .075], [.012, .072], [.024, .058], [.028, .04], [.028, -.01]], 32), chrome, scene, [S.x, S.y, S.z], [Math.PI / 2, 0, 0]);

    /* the arm. x runs from the pivot to the stylus */
    const yaw = new THREE.Group(), beam = new THREE.Group(); yaw.position.copy(PIVOT); scene.add(yaw); yaw.add(beam);
    const round = (w, d, h, r, b) => { const s = new THREE.Shape(), x = w / 2 - b, y = d / 2 - b; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -h / 2 + b); };
    mesh(lathe([[0, .0], [.105, .0], [.112, -.008], [.112, -.05], [.10, -.06], [.10, -.12]], 64), satin, yaw, [0, 0, -.065], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) mesh(round(.15, .035, .20, .05, .008), satin, yaw, [0, s * .108, .0]);             // the yoke
    for (const s of [-1, 1]) mesh(lathe([[0, .012], [.026, .012], [.034, .004], [.034, -.02]], 32), chrome, yaw, [0, s * .126, .035], [s > 0 ? 0 : Math.PI, 0, 0]);
    mesh(round(.20, .13, .13, .03, .012), dark, beam, [0, 0, .0]);
    const BETA = 22 * Math.PI / 180, dir = new THREE.Vector3(Math.cos(BETA), -Math.sin(BETA), 0), tipAt = new THREE.Vector3(LEN, 0, 0), neck = tipAt.clone().addScaledVector(dir, -.44);
    const curve = new THREE.CatmullRomCurve3([[-.02, 0], [.35, 0], [.80, .004], [1.18, .050], [1.48, .142], [1.70, .185], [1.88, neck.y + .055]].map(p => new THREE.Vector3(p[0], p[1], 0)).concat(neck, neck.clone().addScaledVector(dir, .05)), false, 'centripetal');
    mesh(new THREE.TubeGeometry(curve, 160, .030, 20), chrome, beam);
    const X = [0, 0, -Math.PI / 2];
    mesh(lathe([[0, -.17], [.030, -.17], [.030, .05]], 32), chrome, beam, [-.20, 0, 0], X);
    const knurl = new THREE.CylinderGeometry(.128, .128, .10, 240, 1, true), kp = knurl.attributes.position; for (let i = 0; i < kp.count; i++) { const k = i % 3 === 0 ? .975 : 1; kp.setX(i, kp.getX(i) * k); kp.setZ(i, kp.getZ(i) * k); } knurl.computeVertexNormals();
    mesh(lathe([[0, -.155], [.10, -.155], [.122, -.150], [.128, -.140], [.128, -.055]], 96), satin, beam, [-.40, 0, 0], X); mesh(knurl, satin, beam, [-.40, 0, 0], X); mesh(lathe([[.128, .05], [.128, .085], [.122, .094], [.05, .096], [.04, .09]], 96), chrome, beam, [-.40, 0, 0], X); mesh(lathe([[.03, .10], [.098, .102], [.102, .108], [.102, .145], [.096, .150], [.03, .150]], 96), dark, beam, [-.40, 0, 0], X);
    const head = new THREE.Group(); head.position.copy(neck); head.rotation.z = -BETA; beam.add(head);
    mesh(lathe([[.028, -.07], [.040, -.066], [.043, -.058], [.043, .018], [.038, .026], [.02, .028]], 48), chrome, head, [.02, 0, 0], X); mesh(lathe([[.043, 0], [.0465, .002], [.0465, .016], [.043, .018]], 48), dark, head, [-.01, 0, 0], X);
    mesh(round(.38, .175, .026, .05, .009), satin, head, [.245, 0, -.022]);                                      // shell
    for (const s of [-1, 1]) mesh(lathe([[0, .012], [.013, .012], [.016, .008], [.016, -.004]], 20), chrome, head, [.30, s * .052, -.012], [Math.PI / 2, 0, 0]);
    mesh(round(.21, .135, .075, .018, .008), dark, head, [.30, 0, -.074]); mesh(round(.17, .110, .055, .016, .010), red, head, [.345, 0, -.120]);
    mesh(new THREE.CylinderGeometry(.0065, .0065, .13, 10), satin, head, [.415, 0, -.152], [0, 0, Math.PI / 2 - .30]).rotation.set(0, .42, Math.PI / 2, 'ZYX'); mesh(new THREE.ConeGeometry(.008, .03, 10), chrome, head, [.44, 0, DOWN_Z + .013], [-Math.PI / 2, 0, 0]);
    const lift = new THREE.CatmullRomCurve3([[.36, -.075, -.016], [.375, -.12, -.014], [.40, -.165, .004], [.45, -.185, .035], [.50, -.188, .045]].map(p => new THREE.Vector3(...p))); mesh(new THREE.TubeGeometry(lift, 32, .0085, 10), chrome, head); mesh(new THREE.SphereGeometry(.0088, 12, 8), chrome, head, [.50, -.188, .045]);
    const crad = new THREE.Mesh(keep(new THREE.TorusGeometry(.043, .0125, 12, 32, Math.PI)), dark); crad.position.set(REST_POST[0], REST_POST[1], PIVOT.z + .006); crad.rotation.x = -Math.PI / 2; scene.add(crad); mesh(new THREE.CylinderGeometry(.013, .018, .06, 16), dark, scene, [REST_POST[0], REST_POST[1], PIVOT.z - .06], [Math.PI / 2, 0, 0]);
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(.150, .163, 64)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.12, .62), transparent: true, opacity: 0, depthWrite: false }))); scene.add(ring);

    /* its shadow on the metal, from the big soft window behind */
    const shade = new THREE.Mesh(keep(new THREE.PlaneGeometry(4.5, 3.42)), keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uCap: RU.uCap }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `varying vec3 vW; uniform vec3 uCap[6];
      float rod(vec3 o,vec3 d,vec3 a,vec3 b,float r,float soft){ vec3 u=b-a,w=o-a; float A=dot(u,u),B=dot(u,d),D=dot(u,w),E=dot(d,w),q=A-B*B; float s=clamp((D-B*E)/max(q,1e-4),0.,1.); float t=max(dot(a+u*s-o,d),0.); s=clamp(dot(o+d*t-a,u)/A,0.,1.); vec3 c=o+d*t-(a+u*s); float e=soft*t+.01; return smoothstep(r+e,-e,length(c))*min(1.,r/e*1.5)*step(.001,t); }
      void main(){ vec3 K=normalize(vec3(-.36,.66,.62)); float s=0.; s=max(s,rod(vW,K,uCap[0],uCap[1],.034,.22)); s=max(s,rod(vW,K,uCap[2],uCap[3],.09,.22)); s=max(s,rod(vW,K,uCap[4],uCap[5],.13,.22)); gl_FragColor=vec4(.02,.012,.008,s*.62); }` }))); shade.position.set(0, 0, TOP + .001); shade.renderOrder = -3; scene.add(shade);

    /* ---- movement ---- */
    let a = REST, av = 0, h = 0, hv = 0, speed = 0, turn = 0, on_ = false, plan = null, held = null, px = 0, py = 0, sway = 0, slip = 0, over = false;
    const UP = .075, REST_H = Math.asin(0) + .012;                                                // the beam's tilt: 0 is on the record
    const timeAngle = t => angleAt(R_OUT + (R_IN - R_OUT) * clamp(t / length(), 0, 1)), angleTime = x => clamp((R_OUT - radiusAt(x)) / (R_OUT - R_IN), 0, 1) * length(), overDisc = x => radiusAt(x) < 1.50;
    const arm = { play() { plan = plan?.kind === 'drop' ? plan : { kind: 'go' }; stage.wake(); }, pause() { on_ = false; plan = { kind: 'cue' }; stage.wake(); }, home() { on_ = false; plan = { kind: 'home' }; stage.wake(); }, seek() { on_ = false; plan = { kind: playing ? 'go' : 'cue' }; stage.wake(); }, gaps };
    function gaps() { const list = (o.tracks || [.27, .52, .78].map(k => k * length())).filter(t => t > 0).slice(0, 16); RU.uGaps.value.forEach((g, i) => g.set(...[0, 1, 2, 3].map(j => { const t = list[i * 4 + j]; return t ? R_OUT + (R_IN - R_OUT) * t / length() : 0; }))); }
    gaps(); const V3 = new THREE.Vector3();

    function step(dt) {
      const spin = playing || (held && overDisc(a)); speed += clamp((spin ? 1 : 0) - speed, -dt * (calm.matches ? 9 : .85), dt * (calm.matches ? 9 : 1.25)); if (!calm.matches) turn = (turn + speed * dt * 3.49) % TAU; slip += (speed > .001 && speed < .999 ? (1 - speed) * dt * .16 : 0);
      // where should the arm be?
      let wantA = a, wantH = h, stiff = 34, drop = false;
      if (held) { wantA = held.a; wantH = UP; stiff = 170; }
      else if (plan?.kind === 'go') { wantA = timeAngle(time); wantH = UP; if (Math.abs(a - wantA) < .004 && Math.abs(av) < .05) { plan = { kind: 'drop' }; } }
      else if (plan?.kind === 'cue') { wantA = overDisc(timeAngle(time)) && (a < REST - .16 || time > 0) ? timeAngle(time) : REST; wantH = UP; }
      else if (plan?.kind === 'home') { wantA = REST; wantH = UP; if (Math.abs(a - REST) < .006 && Math.abs(av) < .04) plan = { kind: 'sit' }; }
      if (plan?.kind === 'drop' && !held) { wantA = timeAngle(time); drop = true; }
      if (plan?.kind === 'sit' && !held) { wantA = REST; wantH = REST_H; }
      if (!plan && !held) { if (on_) wantA = timeAngle(time); else { wantA = REST; wantH = REST_H; } }
      if (on_) { a = wantA; av = 0; } else if ((plan?.kind === 'go' || plan?.kind === 'home' || plan?.kind === 'cue') && h < UP * .45 && Math.abs(wantA - a) > .01) { av *= Math.exp(-dt * 20); } else { const lim = held ? 9 : 1.5; av += (stiff * (wantA - a) - 2 * Math.sqrt(stiff) * (held ? .8 : .95) * av) * dt; av = clamp(av, -lim, lim); a += av * dt; }
      a = clamp(a, angleAt(R_IN) - .02, REST + .05);
      if (on_) { h = overDisc(a) ? .0011 * Math.sin(turn + .6) * speed : 0; hv = 0; } else if (drop) { // oil lets it down, then the stylus finds the groove
        hv += (-1.1 - 11 * hv) * dt; h += hv * dt; if (h <= 0) { h = 0; if (hv < -.03 && !calm.matches) { thump(1); hv = -hv * .34; } else { hv = 0; plan = null; on_ = true; thump(.4); if (playing) sound(true); } } }
      else { const k = 260; hv += (k * (wantH - h) - 2 * Math.sqrt(k) * (held ? .52 : .7) * hv) * dt; h = Math.max(-.001, h + hv * dt); if (plan?.kind === 'sit' && Math.abs(h - REST_H) < .001 && Math.abs(hv) < .01) plan = null; }
      if (calm.matches && !held && plan) { if (plan.kind === 'go' || plan.kind === 'drop') { a = timeAngle(time); h = 0; plan = null; on_ = true; if (playing) sound(true); } else { a = wantA; h = wantH; if (plan.kind !== 'cue') plan = null; } av = hv = 0; }
      if (on_ && playing) { const rate = clamp(speed, .1, 1); if (audio) { if (audio.playbackRate !== rate) audio.playbackRate = rate; time = audio.currentTime || time; } else { time += dt * speed; if (time >= length()) ended(); } clock(); }

      yaw.rotation.z = a; beam.rotation.y = -(h) - 0; lab.rotation.z = -turn; RU.uTurn.value = -turn; RU.uSpin.value = speed; DOTS.uSlip.value = slip; DOTS.uBlur.value = speed * (1 - speed) * 2.2;
      yaw.updateMatrixWorld(true); caps[0].set(0, 0, 0); beam.localToWorld(caps[0]); caps[1].set(1.9, .14, 0); beam.localToWorld(caps[1]); caps[2].set(.10, 0, -.05); head.localToWorld(caps[2]); caps[3].set(.40, 0, -.08); head.localToWorld(caps[3]); caps[4].set(-.52, 0, 0); beam.localToWorld(caps[4]); caps[5].set(-.32, 0, 0); beam.localToWorld(caps[5]);
      const f1 = btn.matches(':focus-visible') ? 1 : 0, f2 = range.matches(':focus-visible') ? 1 : 0; RU.uFocus.value += (f1 - RU.uFocus.value) * Math.min(1, dt * 14); ring.material.opacity += (f2 - ring.material.opacity) * Math.min(1, dt * 14); V3.set(.42, 0, 0); head.localToWorld(V3); ring.position.set(V3.x, V3.y, overDisc(a) ? S.z + .004 : TOP + .004);
      const m = calm.matches ? 0 : 1, tx = px * .32 * m, ty = -py * .16 * m; shift.x += (tx - shift.x) * Math.min(1, dt * 3.2); shift.y += (ty - shift.y) * Math.min(1, dt * 3.2); sway += dt * m; RU.uSway.value = .006 * Math.sin(sway * .43) + .004 * Math.sin(sway * .71 + 1);
      const moving = speed > 0 || held || plan && !(plan.kind === 'cue' && Math.abs(av) + Math.abs(hv) < 1e-3) || Math.abs(tx - shift.x) + Math.abs(ty - shift.y) > .002 || Math.abs(f1 - RU.uFocus.value) + Math.abs(f2 - ring.material.opacity) > .01; return moving ? 2 : m ? 1 : 0;
    }

    function place() { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 24; i++) { const p = stage.project(V3.set(S.x + Math.cos(i / 24 * TAU) * 1.5, S.y + Math.sin(i / 24 * TAU) * 1.5, S.z)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }); }
    stage.cam.updateMatrixWorld();

    /* ---- hands: the arm wins over the record under it ---- */
    const nearArm = e => { const r = element.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, reach = e.pointerType === 'mouse' ? 20 : 34; let best = 1e9; const pts = [[.9, 0], [1.3, .08], [1.7, .17], [1.98, .13], [2.16, .07], [2.37, 0], [2.42, -.16]].map(q => { V3.set(q[0], q[1], 0); beam.localToWorld(V3); return stage.project(V3); });
      for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], dx = B.x - A.x, dy = B.y - A.y, t = clamp(((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(x - A.x - dx * t, y - A.y - dy * t) - (i > 3 ? 12 : 0); best = Math.min(best, d); } return best < reach; };
    const angleOf = e => { const ray = stage.ray(e), z = PIVOT.z, t = (z - ray.origin.z) / ray.direction.z; V3.copy(ray.direction).multiplyScalar(t).add(ray.origin); let q = Math.atan2(V3.y - PIVOT.y, V3.x - PIVOT.x); if (q > .8) q -= TAU; return q; };
    const onStart = e => { const p = stage.project(V3.set(-1.92, -1.34, TOP + .03)), r = element.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y) < 34; };
    on(element, 'pointerdown', e => { if (e.button || !hand) return; if (!nearArm(e)) { if (onStart(e) && e.target !== btn) btn.click(); return; } e.preventDefault(); e.stopPropagation(); range.focus({ preventScroll: true, focusVisible: false });
      held = { id: e.pointerId, off: a - angleOf(e), a, was: playing, time, moved: false, t: performance.now() }; swallow = true; if (on_) { on_ = false; if (playing) sound(false); } plan = null; av = 0; element.classList.add('held'); try { element.setPointerCapture(e.pointerId); } catch {} stage.wake(); }, { capture: true });
    let swallow = false; on(element, 'click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true });
    on(element, 'touchstart', e => { const t = e.touches[0]; if (hand && nearArm({ clientX: t.clientX, clientY: t.clientY })) e.preventDefault(); }, { passive: false, capture: true });
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; stage.wake();
      if (held && e.pointerId === held.id) { const n = clamp(angleOf(e) + held.off, angleAt(R_IN), REST + .03); if (Math.abs(n - held.a) > .002) held.moved = true; held.a = n; if (overDisc(n) && held.moved) { time = angleTime(n); clock(); } } else if (!held && hand) { const n = nearArm(e); if (n !== over) { over = n; element.classList.toggle('arm', n); btn.style.cursor = n ? 'grab' : ''; } } });
    const letGo = e => { if (!held || (e && e.pointerId !== held.id)) return; const g = held; held = null; element.classList.remove('held'); setTimeout(() => { swallow = false; }, 80); stage.wake();
      if (!g.moved) { time = g.time; if (performance.now() - g.t < 300) { if (g.was) { pause(true); plan = { kind: 'cue' }; } else play(); return; } if (g.was) plan = { kind: 'go' }; else plan = { kind: overDisc(a) ? 'cue' : 'home' }; return; }
      if (overDisc(g.a)) { time = angleTime(g.a); seek(time, 'arm'); if (!playing) { playing = true; mark(); live.textContent = `Playing from ${said(time)}`; emit('play'); } plan = { kind: 'go' }; } else { if (playing) pause(true); seek(0, 'arm'); plan = { kind: 'home' }; } };
    on(element, 'pointerup', letGo); on(element, 'pointercancel', letGo); on(element, 'lostpointercapture', letGo); on(element, 'pointerleave', () => { px = py = 0; stage.wake(); });
    on(btn, 'focus', () => stage.wake()); on(btn, 'blur', () => stage.wake()); on(range, 'focus', () => stage.wake()); on(range, 'blur', () => stage.wake());
    function thump(k) { if (!o.sound) return; try { noise ||= new AudioContext(); const t = noise.currentTime, s = noise.createOscillator(), g = noise.createGain(); s.frequency.setValueAtTime(120, t); s.frequency.exponentialRampToValueAtTime(48, t + .09); g.gain.setValueAtTime(.16 * k, t); g.gain.exponentialRampToValueAtTime(.0004, t + .14); s.connect(g).connect(noise.destination); s.start(t); s.stop(t + .16); } catch {} }

    /* the paper label, drawn once */
    function label() { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const draw = () => { if (dead) return; g.save(); g.translate(512, 512); g.fillStyle = o.labelColor; g.fillRect(-512, -512, 1024, 1024); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${i & 1 ? '255,235,210' : '60,10,0'},${.035 * Math.random()})`; g.fillRect(Math.random() * 1024 - 512, Math.random() * 1024 - 512, 2 + Math.random() * 5, 1.5); }
        g.fillStyle = g.strokeStyle = o.labelInk; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 484, 0, TAU); g.stroke(); g.textAlign = 'center'; const fit = (s, y, size, w, weight) => { do { g.font = `${weight} ${size}px vp-label, sans-serif`; size -= 3; } while (g.measureText(s).width > w && size > 20); g.fillText(s, 0, y); };
        fit(o.title, -196, 126, 700, 700); fit(o.artist, -122, 54, 640, 500); g.font = '700 120px vp-label, sans-serif'; g.textAlign = 'left'; g.fillText(o.side, 236, 42); g.textAlign = 'right'; g.font = '500 50px vp-label, sans-serif'; g.fillText('33', -236, 0); g.fillText('⅓', -236, 52); g.textAlign = 'center';
        g.lineWidth = 3; for (let i = 0; i < 15; i++) { const y = 176 + i * 16, w = Math.sqrt(452 * 452 - y * y) * .82; g.beginPath(); for (let x = -w; x <= w; x += 6) { const q = 5 * Math.sin(x * .021 + i * .55) * Math.sin(i * .5 + x * .006); g.lineTo(x, y + q); } g.stroke(); }
        g.restore(); t.needsUpdate = true; stage?.wake(); };
      draw(); document.fonts?.load('700 100px vp-label').then(draw, () => {}); return t; }
    /** Step by hand, for tests and recording. */
    Object.assign(api, { advance: s => stage.advance(s), resume: () => stage.resume() });
    stage.begin();
  }
}

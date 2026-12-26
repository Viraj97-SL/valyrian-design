/**
 * Dragon egg: overlapping iridescent scales, dark until a hand comes near.
 * Warmth wakes a glow between them. Press and hold: it cracks with light,
 * trembles, and something inside opens an eye. Let go early and it calms.
 *
 *   const egg = mount(element, { holdSeconds: 2.4 });
 *   element.addEventListener('progress', e => e.detail.value); // 0..1 while held or calming
 *   element.addEventListener('hatch', () => {});
 *   egg.press(); egg.release(); egg.destroy();
 */
import * as THREE from '../_shared/three.module.min.js';

const TAU = Math.PI * 2, COUNT = 430, TALL = 1.5, WIDE = 1.12;
const GW = 48, GH = 24; // the heat map: a small grid wrapped round the egg
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
// The egg's outline: a sphere, stretched, heavier below.
const outline = p => { const c = Math.cos(p), s = Math.sin(p); return [WIDE * s * (1 - .15 * c - .05 * c * c), TALL * c]; };
const NUMS = `float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17;}
  vec3 ember(float t){t=max(t,0.);t=min(t,1.7);return vec3(1.,.13,.012)*smoothstep(0.,.5,t)*t*1.1+vec3(1.,.4,.05)*pow(max(t-.45,0.),1.5)*1.7+vec3(1.,.8,.45)*pow(max(t-1.05,0.),1.6)*4.;}
  uniform sampler2D uHeat;uniform float uTime,uCrack,uFlash;uniform vec3 uHit;
  float heatAt(vec3 p){vec3 d=normalize(p/vec3(1.12,1.5,1.12));return texture2D(uHeat,vec2(atan(d.z,d.x)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.1415927)).r;}
  // Fissures: the borders between cells, opening outwards from where the hand is.
  float crackAt(vec3 p){if(uCrack<=0.001)return 0.;
    vec3 q=p*2.7+.35*vec3(vn(p*5.),vn(p*5.+9.),vn(p*5.+21.)),b=floor(q),f=fract(q);float a=9.,c=9.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec3 g=vec3(i,j,k),o=vec3(h1(b+g),h1(b+g+31.7),h1(b+g+57.3))*.9;float d=length(g+o-f);if(d<a){c=a;a=d;}else if(d<c)c=d;}
    float far=distance(p,uHit),open=clamp(uCrack*3.4-far,0.,1.);
    float w=.012+.075*open*uCrack;return (smoothstep(w,w*.25,c-a)*1.25+exp(-(c-a)*17.)*.34)*open;}`;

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
  const hold = options.holdSeconds || 2.4, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = []; const on = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

  // ---- the real control: a button the shape of the egg ----
  const button = document.createElement('button'), live = document.createElement('span'), hint = document.createElement('span');
  button.type = 'button'; button.setAttribute('aria-label', options.label || 'Dragon egg');
  hint.id = 'egg-' + Math.random().toString(36).slice(2, 8); hint.textContent = 'Press and hold to wake it. Let go to calm it.'; button.setAttribute('aria-describedby', hint.id);
  live.setAttribute('role', 'status');
  for (const s of [live, hint]) s.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  button.style.cssText = 'position:absolute;left:50%;top:50%;width:200px;height:260px;transform:translate(-50%,-50%);border:0;padding:0;background:none;border-radius:50%/56% 56% 44% 44%;cursor:pointer;outline:none;touch-action:pan-y;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none';
  const say = t => { live.textContent = t; };

  // ---- state shared by the picture and its fallback ----
  let held = false, progress = 0, opened = -1, told = -1, focus = 0;
  const press = () => { if (opened >= 0) return; held = true; say('Waking'); wake(); };
  const release = () => { if (!held) return; held = false; if (opened < 0 && progress > .02) say('Calming'); wake(); };
  on(button, 'pointerdown', e => { if (!e.button) { try { button.setPointerCapture(e.pointerId); } catch {} press(); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(button, n, release);
  on(button, 'keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) { byKey = true; press(); } } });
  on(button, 'keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } });
  on(button, 'blur', () => { focus = 0; release(); }); on(button, 'focus', () => { focus = button.matches(':focus-visible') ? 1 : 0; wake(); });
  on(button, 'contextmenu', e => e.preventDefault());
  let byKey = false;
  function advance(dt) { // progress climbs while held, falls twice as fast when let go
    if (opened >= 0) { opened += dt; if (opened > 3.6) { opened = -1; held = false; say('The egg is still again'); } return progress = opened < 0 ? 0 : clamp(1 - (opened - 2.6) / 1, 0, 1); }
    progress = clamp(progress + (held ? dt / hold : -dt / (hold * .5)), 0, 1);
    const p = Math.round(progress * 100) / 100; if (p !== told) { told = p; emit('progress', { value: p, held }); }
    if (progress >= 1) { opened = 0; told = 0; emit('hatch', {}); say('An eye opens inside the egg and looks at you'); }
    return progress;
  }

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch { renderer = null; }
  if (!renderer) { // no WebGL: the photograph warms up instead
    const img = new Image(); img.alt = ''; img.src = new URL('./still.webp', import.meta.url).href;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'; element.append(img, button, hint, live);
    button.style.outline = ''; button.style.height = '70%'; button.style.width = 'min(52%,70vh)'; let r = 0, t0 = 0;
    var wake = () => { if (!r) { t0 = performance.now(); r = requestAnimationFrame(step); } };
    const step = t => { r = 0; const dt = Math.min(.05, (t - t0) / 1000); t0 = t; advance(dt); img.style.filter = `brightness(${.75 + progress * .7})`; if (held || progress > 0 || opened >= 0) r = requestAnimationFrame(step); };
    img.style.filter = 'brightness(.75)';
    return { press, release, get progress() { return progress; }, destroy() { cancelAnimationFrame(r); off.forEach(f => f()); for (const n of [img, button, hint, live]) n.remove(); } };
  }

  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'display:block;width:100%;height:100%';
  element.append(canvas, button, hint, live);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 60);
  const lens = new Lens(renderer, { range: 4.5, blur: 7, bloom: .4, threshold: 1.3, vignette: .6, grain: .028 });
  const bin = [], keep = x => (bin.push(x), x);

  // ---- light: a big soft window above left, two thin rims behind, almost nothing in front ----
  let env; const light = () => studio(renderer, [
    { at: [-5, 7, 4], size: [6, 4], color: [.95, .97, 1], power: 6 },
    { at: [7, 2.5, -3.5], size: [1, 8], color: [1, .86, .74], power: 14 },
    { at: [-7.5, 1.5, -3], size: [.8, 7], color: [.66, .8, 1], power: 12 },
    { at: [4, 1, 7], size: [3, 5], color: [.9, .85, 1], power: .7 },
  ], 0x07070b);
  env = light(); scene.environment = env.texture;
  const key = new THREE.SpotLight(0xf3ecff, 260, 0, .32, .9, 2); key.position.set(-4.6, 8.2, 4.4); key.target.position.set(.1, 1, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 5; key.shadow.camera.far = 16; key.shadow.radius = 6; key.shadow.bias = -.0005; key.shadow.normalBias = .02;
  const wall = new THREE.SpotLight(0xb09ad0, 330, 0, .9, 1, 2); wall.position.set(1, 6.5, -1); wall.target.position.set(.3, 1.8, -8);
  const belly = new THREE.PointLight(0xff7a2c, 0, 9, 1.7), spill = new THREE.PointLight(0xff7a2c, 0, 6, 2); // the fire's light on the ash
  scene.add(key, key.target, wall, wall.target, belly, spill);

  // ---- the ash bed ----
  const ash = grit(keep);
  const ground = new THREE.Mesh(keep(bed()), keep(new THREE.MeshStandardMaterial({ color: 0x5c5266, roughness: .95, envMapIntensity: .3, ...ash, normalScale: new THREE.Vector2(.6, .6) })));
  ground.receiveShadow = true; scene.add(ground);

  // ---- heat ----
  const heat = new Float32Array(GW * GH), next = new Float32Array(GW * GH), bytes = new Uint8Array(GW * GH * 4);
  const heatT = keep(new THREE.DataTexture(bytes, GW, GH)); heatT.wrapS = THREE.RepeatWrapping; heatT.magFilter = heatT.minFilter = THREE.LinearFilter;
  const cell = Array.from({ length: GW * GH }, (_, i) => { const a = ((i % GW + .5) / GW - .5) * TAU, p = ((i / GW | 0) + .5) / GH * Math.PI; return [Math.cos(a) * Math.sin(p), Math.cos(p), Math.sin(a) * Math.sin(p)]; });
  const U = { uHeat: { value: heatT }, uTime: { value: 0 }, uCrack: { value: 0 }, uFlash: { value: 0 }, uHit: { value: new THREE.Vector3(0, .2, 1.1) }, uEyeDir: { value: new THREE.Vector3(.02, .22, 1).normalize() }, uLid: { value: 0 } };

  // ---- the egg ----
  const egg = new THREE.Group(); egg.position.y = 1.3; scene.add(egg);
  const core = new THREE.Mesh(keep(shell(.925)), keep(new THREE.MeshStandardMaterial({ color: 0x050304, roughness: .8, envMapIntensity: .1 })));
  core.castShadow = true;
  core.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform vec3 uEyeDir;uniform float uLid;' + NUMS)
      .replace('#include <emissivemap_fragment>', `float H=heatAt(vP);float n=fb(vP*4.+vec3(0.,-uTime*.35,0.)+fb(vP*3.+uTime*.1)*1.5);
        float sock=smoothstep(.91,.78,dot(normalize(vP/vec3(1.12,1.5,1.12)),uEyeDir));sock=mix(1.,sock,uLid);
        totalEmissiveRadiance+=ember((H*(.2+n*1.25)+uFlash*.5)*sock);`);
  };
  egg.add(core);
  const scaleM = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: .82, roughness: 1, iridescence: 1, iridescenceIOR: 1.75, clearcoat: .55, clearcoatRoughness: .22, side: THREE.DoubleSide, ...hornTexture(keep), normalScale: new THREE.Vector2(.55, .55) }));
  scaleM.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float under;attribute float seed;varying float vU,vS;varying vec3 vP;varying vec2 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=under;vS=seed;vQ=uv;vP=(instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vU,vS;varying vec3 vP;varying vec2 vQ;uniform float uLid;' + NUMS)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.iridescenceThickness=215.+vS*70.+120.*vQ.y+60.*fb(vP*3.);`) // a film of uneven thickness: colour shifts along every scale
      .replace('#include <emissivemap_fragment>', `float H=heatAt(vP)*(1.75-1.15*uLid);float edge=abs(vQ.x*2.-1.);
        float leak=smoothstep(.70,.22,vQ.y+.10*(1.-edge))*1.15+pow(edge,6.)*.5*(1.-vQ.y*.6);              // light that escapes from under the neighbours
        float thin=pow(vQ.y,5.)*.16;                                               // and through the thin tip
        float n=.55+.75*fb(vP*6.+vec3(0.,-uTime*.5,0.));
        float C=crackAt(vP);
        totalEmissiveRadiance+=ember(H*n*mix(leak+thin,.95,vU))+ember(C*(.6+uCrack*.55)+C*uFlash*.5)*1.2;
        diffuseColor.rgb*=1.-.75*vU;`);
  };
  const horn = keep(scale()), scales = new THREE.InstancedMesh(horn, scaleM, COUNT); scales.castShadow = scales.receiveShadow = true; scales.frustumCulled = false; egg.add(scales);
  const seeds = new Float32Array(COUNT), tint = new THREE.Color(), EYE = U.uEyeDir.value;
  const items = place().map((s, i) => { seeds[i] = s.seed; tint.setHSL([.52, .60, .72, .82][s.seed * 4 | 0] + s.seed * .03, .62, .12 + .10 * s.shade); scales.setColorAt(i, tint); return { ...s, lift: 0, v: 0 }; });
  horn.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));

  // ---- the eye that waits inside ----
  const eyeball = new THREE.Mesh(keep(new THREE.SphereGeometry(.6, 64, 48)), keep(new THREE.MeshPhysicalMaterial({ color: 0x1a0803, roughness: .35, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1 })));
  const EU = { uPupil: { value: .1 }, uAwake: { value: 0 } };
  eyeball.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, EU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position/.6;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform float uPupil,uAwake;' + NUMS)
      .replace('#include <emissivemap_fragment>', `vec2 e=vP.xy;float r=length(e),a=atan(e.y,e.x);
        float pupil=smoothstep(-.012,.03,abs(e.x)-uPupil*pow(max(0.,1.-pow(abs(e.y)/.56,2.)),.8));
        float fib=vn(vec3(cos(a)*13.,sin(a)*13.,r*2.6))*.6+vn(vec3(cos(a)*34.,sin(a)*34.,r*5.))*.4;
        float ring=smoothstep(.68,.50,r);float inner=exp(-abs(abs(e.x)-uPupil)*9.);
        fib=smoothstep(.2,.85,fib);vec3 iris=mix(vec3(.16,.012,.002),vec3(.95,.30,.015),fib)*(1.-.55*smoothstep(.2,.6,r))+vec3(1.,.62,.12)*inner*.6*(.3+fib)+vec3(.02,.30,.14)*smoothstep(.3,.55,r)*fib*.5;
        diffuseColor.rgb=mix(vec3(.004),iris*.5,pupil*ring);
        totalEmissiveRadiance+=iris*pupil*ring*(.3+.75*uAwake)*uAwake;`);
  };
  eyeball.position.copy(onEggAt(EYE)).addScaledVector(EYE, -.565); eyeball.visible = false; egg.add(eyeball);

  // ---- embers ----
  const E = 160, ep = new Float32Array(E * 3), ea = new Float32Array(E), ev = Array.from({ length: E }, () => ({ v: new THREE.Vector3(), life: 0, max: 1 })); let en = 0, owed = 0;
  const eg = keep(new THREE.BufferGeometry()); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('glow', new THREE.BufferAttribute(ea, 1));
  const em = keep(new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, uniforms: { px: { value: 10 } },
    vertexShader: 'attribute float glow;uniform float px;varying float g;void main(){g=glow;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=glow>0.?max(1.5,px*(.5+.7*glow)/-m.z):0.;}',
    fragmentShader: 'varying float g;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>.9)discard;float a=exp(-d*d*5.);gl_FragColor=vec4(mix(vec3(1.,.12,.01),vec3(1.,.55,.16),g)*a*g*5.,1.);}' }));
  const sparks = new THREE.Points(eg, em); sparks.frustumCulled = false; scene.add(sparks);
  function spark(dir, power) {
    const i = en++ % E, o = ev[i], p = Math.acos(clamp(dir.y, -1, 1)), [r, y] = outline(p), a = Math.atan2(dir.z, dir.x);
    ep.set([Math.cos(a) * r * 1.04, y + egg.position.y, Math.sin(a) * r * 1.04], i * 3);
    o.v.copy(dir).multiplyScalar(power * (.4 + Math.random())).add({ x: 0, y: .3 + Math.random() * .5 * power, z: 0 }); o.life = o.max = .7 + Math.random() * 1.5;
  }

  // ---- pointer ----
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), touch = new THREE.Vector3(), look = new THREE.Vector2(); let over = false, onEgg = false, aimed = -1e4;
  const aim = e => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); over = true; byKey = false; aimed = performance.now(); wake(); };
  on(element, 'pointermove', aim); on(element, 'pointerdown', aim); on(element, 'pointerleave', () => { over = false; }); on(element, 'pointerup', e => { if (e.pointerType !== 'mouse') over = false; });
  const norm = p => new THREE.Vector3(p.x / WIDE, p.y / TALL, p.z / WIDE).normalize();

  let warmth = 0, raf = 0, before = 0, clock = 0, visible = true, shook = 0;
  function warm(dt) {
    onEgg = false; ray.setFromCamera(ptr, camera); const h = over ? ray.intersectObject(core)[0] : null;
    let d = null, rate = 0;
    if (h) { onEgg = true; const p = egg.worldToLocal(h.point.clone()); if (!held && progress < .02) U.uHit.value.copy(p).multiplyScalar(1.06); d = norm(p); rate = 2.4; }
    if (held || opened >= 0) { d = norm(U.uHit.value); rate = 2.6; }
    if ((focus || byKey) && !h) { if (!held && progress < .02) U.uHit.value.set(.1, .15, 1.12); d = norm(U.uHit.value); rate = Math.max(rate, 1.7); }
    const tight = held ? 9 - 7.4 * progress : opened >= 0 ? 1.2 : 11; let sum = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { // conduction, cooling, and the hand
      const i = y * GW + x, c = heat[i], l = heat[y * GW + (x + GW - 1) % GW], r = heat[y * GW + (x + 1) % GW], u = heat[Math.max(0, y - 1) * GW + x], b = heat[Math.min(GH - 1, y + 1) * GW + x];
      let v = c + (l + r + u + b - 4 * c) * Math.min(.22, dt * 3.4) - c * dt * (opened >= 0 ? .3 : .62);
      if (d) { const q = cell[i], near = Math.exp(-(1 - (q[0] * d.x + q[1] * d.y + q[2] * d.z)) * tight); v += near * rate * dt * Math.max(0, 1.05 + progress * .35 - c); }
      next[i] = v; sum += v; bytes[i * 4] = clamp(v * 190, 0, 255);
    }
    heat.set(next); heatT.needsUpdate = true; warmth = sum / heat.length; return d;
  }
  const heatOf = n => { const a = (Math.atan2(n.z, n.x) / TAU + .5) * GW | 0, p = Math.acos(clamp(n.y, -1, 1)) / Math.PI * GH | 0; return heat[Math.min(GH - 1, p) * GW + a % GW]; };

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), R = new THREE.Quaternion();
  function dress(dt, eyeOpen) { // every scale is a small hinged plate on its own spring
    const still = calm.matches ? 0 : 1, breath = Math.sin(clock * 1.15) * .5 + .5;
    items.forEach((s, i) => {
      const h = heatOf(s.n), d = Math.acos(clamp(s.n.dot(EYE), -1, 1));
      const shiver = still * progress * progress * .09 * Math.sin(clock * 47 + i * 2.4);
      const wave = opened >= 0 ? Math.exp(-(((opened * 3.4 - s.n.angleTo(touch)) / .5) ** 2)) * .75 * still : 0; // the shock runs over the egg once
      const want = .02 + breath * .014 * still + h * .27 + progress * .14 + wave + eyeOpen * Math.exp(-(((d - .42) / .3) ** 2)) * .2;
      if (still) { s.v += ((want - s.lift) * 190 - s.v * 15) * dt; s.lift += s.v * dt; } else s.lift += (want - s.lift) * Math.min(1, dt * 5);
      let n = s.n, from = s.p, q = s.q;
      if (eyeOpen > .001 && d < 1.6) { // the plates slide aside like an iris
        T.copy(s.n).addScaledVector(EYE, -Math.cos(d)).normalize(); if (d < .02) T.set(0, 1, 0);
        const push = eyeOpen * .39 * (.6 + .4 * Math.abs(T.x)) * Math.exp(-d * d * 1.25) , to = d + push;
        n = P.copy(EYE).multiplyScalar(Math.cos(to)).addScaledVector(T, Math.sin(to)).clone();
        R.setFromUnitVectors(s.n, n); q = R.clone().multiply(s.q); from = onEggAt(n);
      }
      Q.setFromAxisAngle(X, s.lift + shiver).premultiply(q); S.setScalar(s.size); M.compose(from, Q, S); scales.setMatrixAt(i, M);
    });
    scales.instanceMatrix.needsUpdate = true;
  }

  const pace = pacer(); let gone = false; const lively = now => held || progress > 0 || opened >= 0 || now - aimed < 700;
  function frame(now) {
    raf = 0; const go = lively(now); if (!go && !pace.due(now)) { wake(); return; }
    const raw = Math.max(.001, (now - before) / 1000), dt = Math.min(1 / 30, raw); before = now; if (pace.tick(raw, go)) resize(); clock += dt;
    const was = opened; advance(dt); if (was < 0 && opened >= 0) { touch.copy(norm(U.uHit.value)); if (!calm.matches) for (let i = 0; i < 110; i++) spark(P.randomDirection().lerp(EYE, .35).normalize().clone(), 2.2); }
    warm(dt);
    // the eye: opens after the flash, blinks once, closes
    let eye = 0; if (opened >= 0) { eye = smooth(opened, .25, .85) * (1 - smooth(opened, 2.75, 3.25)); if (!calm.matches) eye *= 1 - .92 * Math.exp(-(((opened - 1.75) / .085) ** 2)); }
    eyeball.visible = eye > .01; EU.uAwake.value = eye; EU.uPupil.value += ((opened > .9 ? .1 : .3) - EU.uPupil.value) * Math.min(1, dt * 5);
    look.lerp(T.set(over ? ptr.x : 0, over ? ptr.y : 0, 0), Math.min(1, dt * 7)); eyeball.rotation.set(-look.y * .4 - .1, look.x * .55, 0);
    const flash = opened >= 0 ? Math.exp(-opened * 3.6) : 0, p = progress;
    U.uTime.value = clock; U.uCrack.value = opened >= 0 ? p * (.55 + .3 * Math.exp(-opened * 1.6)) : p * p * .35 + p * .65; U.uLid.value = eye; U.uFlash.value = flash * (calm.matches ? .3 : 1);
    dress(dt, eye);
    // trembling: faster and wider as it wakes, rocking on its heavy end
    shook += dt * (9 + p * 26); const k = calm.matches || opened > .4 ? 0 : p * p;
    egg.rotation.set(.1 + Math.sin(shook * 1.31) * .02 * k, 0, -.09 + Math.sin(shook) * .032 * k + Math.sin(clock * .6) * .004); egg.position.x = Math.sin(shook * 1.7) * .012 * k; egg.position.y = 1.3 + Math.abs(Math.sin(shook * .9)) * .014 * k;
    const flick = 1 + .12 * Math.sin(clock * 17) * Math.sin(clock * 6.3), H = norm(U.uHit.value);
    belly.position.set(H.x * .5, .55, .2 + H.z * .5); belly.intensity = (warmth * 13 + p * 7 + flash * 40) * flick;
    spill.position.set(H.x * 1.9, 1.1 + H.y, .6 + H.z * 1.6); spill.intensity = (p * p * 4 + flash * 14) * flick;
    if (!calm.matches) { owed += dt * (warmth * 9 + p * p * 60); while (owed > 1) { owed--; spark(P.randomDirection().lerp(H, held ? .6 : .85).normalize().clone(), .25 + p * .9); } }
    ev.forEach((o, i) => { if (o.life <= 0) { ea[i] = 0; return; } o.life -= dt; o.v.multiplyScalar(1 - dt * 1.1); o.v.y += dt * .35; o.v.x += Math.sin(clock * 3 + i) * dt * .5; ep[i * 3] += o.v.x * dt; ep[i * 3 + 1] += o.v.y * dt; ep[i * 3 + 2] += o.v.z * dt; ea[i] = Math.max(0, o.life / o.max); });
    eg.attributes.position.needsUpdate = eg.attributes.glow.needsUpdate = true;
    lens.look.bloom = .4 + p * .1 + flash * .5;
    lens.render(scene, camera, calm.matches ? 0 : clock); wake();
  }
  function wake() { if (!raf && visible && !gone && !document.hidden) raf = requestAnimationFrame(frame); }
  function resize() {
    const w = element.clientWidth || 1, h = element.clientHeight || 1;
    renderer.setPixelRatio(pace.ratio(w, h)); renderer.setSize(w, h, false);
    const b = renderer.getDrawingBufferSize(new THREE.Vector2()); lens.resize(b.x, b.y); camera.aspect = w / h;
    const dist = Math.max(10.4, 3.1 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    camera.position.set(0, 1.25 + dist * .25, dist * .968); camera.lookAt(0, 1.27, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    lens.look.focus = camera.position.distanceTo(egg.position) - .9; em.uniforms.px.value = b.y * .055;
    const c = egg.position.clone().project(camera), t = new THREE.Vector3(0, 2.85, 0).project(camera), u = (t.y - c.y) * h; // fit the button to the egg
    button.style.top = (1 - c.y) * 50 + '%'; button.style.height = u + 'px'; button.style.width = u * .78 + 'px'; wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(element); resize();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; before = performance.now(); if (!visible) release(); wake(); }); io.observe(element);
  on(document, 'visibilitychange', () => { before = performance.now(); release(); wake(); });
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; canvas.style.visibility = 'hidden'; element.style.background = `center/cover url("${new URL('./still.webp', import.meta.url)}")`; });
  on(canvas, 'webglcontextrestored', () => { gone = false; env = light(); scene.environment = env.texture; canvas.style.visibility = ''; element.style.background = ''; before = performance.now(); wake(); });
  before = performance.now(); wake();
  return {
    press, release, get progress() { return progress; },
    destroy() { cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); off.forEach(f => f()); scales.dispose(); bin.forEach(b => b.dispose()); env.dispose(); lens.dispose(); renderer.dispose(); for (const n of [canvas, button, hint, live]) n.remove(); },
  };
}

/* ---- shapes ---- */
function onEggAt(n) { // point on the shell in the direction n (n lives on the unit sphere)
  const [r, y] = outline(Math.acos(clamp(n.y, -1, 1))), l = Math.hypot(n.x, n.z) || 1e-6; return new THREE.Vector3(n.x / l * r, y, n.z / l * r);
}
function shell(k) {
  const g = new THREE.SphereGeometry(1, 72, 48), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = onEggAt(v); p.setXYZ(i, q.x * k, q.y * k, q.z * k); } g.computeVertexNormals(); return g;
}
/* A golden-angle spiral, spaced by true area, gives a pinecone order with no seam. */
function place() {
  const N = 400, area = [0]; for (let i = 1; i <= N; i++) { const a = outline((i - 1) / N * Math.PI), b = outline(i / N * Math.PI); area.push(area[i - 1] + (a[0] + b[0]) / 2 * Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const out = []; let j = 1; const rnd = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < COUNT; i++) {
    const want = (i + .5) / COUNT * area[N]; while (area[j] < want) j++; const phi = (j - 1 + (want - area[j - 1]) / (area[j] - area[j - 1])) / N * Math.PI, a = i * 2.399963;
    const n = new THREE.Vector3(Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a)), p = onEggAt(n);
    const e = .002, [r0, y0] = outline(Math.max(0, phi - e)), [r1, y1] = outline(phi + e), l = Math.hypot(r1 - r0, y1 - y0);
    const up = new THREE.Vector3((r0 - r1) / l * Math.cos(a), (y0 - y1) / l, (r0 - r1) / l * Math.sin(a)), side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).negate(), nrm = side.clone().cross(up);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, nrm)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (rnd(i) - .5) * .12));
    out.push({ n, p, q, seed: rnd(i + 77), shade: rnd(i + 311), size: (.72 + .28 * Math.sin(phi) ** .7) * (.95 + rnd(i + 9) * .1) });
  }
  return out;
}
/* One scale: a keeled, slightly cupped plate with a rounded rim and a thin tip. Hinge at the origin, tip along +y. */
function scale() {
  const A = 12, B = 18, L = .47, W = .168, pos = [], uv = [], under = [], ix = [];
  const at = (u, v, s) => {
    const w = W * (v < .42 ? .62 + .38 * Math.sin(v / .42 * Math.PI / 2) : Math.pow(Math.max(0, 1 - Math.pow((v - .42) / .58, 1.9)), .8)), rim = Math.sqrt(Math.max(0, 1 - u ** 6)) * Math.min(1, (1 - v) * 7 + .06);
    const y = (v - .3) * L, bow = -.05 * u * u - y * y * .30 + .042 * v, keel = .026 * Math.exp(-Math.abs(u) * 5.5) * Math.sin(Math.min(1, v * 1.1) * Math.PI) ** .6;
    return [u * w, y, bow + (s ? -.016 : .016 + keel) * rim];
  };
  for (const s of [0, 1]) { const o = pos.length / 3; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const u = Math.sin((i / A - .5) * Math.PI), v = 1 - (1 - j / B) ** 1.25; pos.push(...at(u, v, s)); uv.push(u * .5 + .5, v); under.push(s); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = o + j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1; s ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('under', new THREE.Float32BufferAttribute(under, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function bed() { // ash, heaped where the egg pressed into it, running up into the wall
  const g = new THREE.PlaneGeometry(1, 1, 150, 150), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) * 2, t = p.getY(i) + .5, x = Math.sign(s) * Math.abs(s) ** 1.7 * 15, l = 8 - t * 24; let z = l, y = 0;
    if (l < -4) { const a = Math.min((-4 - l) / 4.5, Math.PI / 2); z = -4 - Math.sin(a) * 4.5; y = 4.5 - Math.cos(a) * 4.5 + Math.max(0, -4 - l - 4.5 * Math.PI / 2); }
    const r = Math.hypot(x, z), a = Math.atan2(z, x), f = Math.exp(-((r / 5) ** 4));
    y += (.13 * Math.exp(-(((r - 1.02) / .3) ** 2)) * (1 + .4 * Math.sin(a * 3 + 1) + .22 * Math.sin(a * 7)) - .1 * Math.exp(-((r / .7) ** 4)) + (NOISE(x * 1.6 + 20, z * 1.6 + 20) - .5) * .09 + (NOISE(x * 5 + 60, z * 5 + 60) - .5) * .028) * f;
    p.setXYZ(i, x, y, z); uv.setXY(i, x / 1.7, l / 1.7);
  }
  g.computeVertexNormals(); return g;
}
/* ---- textures ---- */
const NOISE = (() => { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, n = new Float32Array(65536).map(r);
  return (x, y, w = 256) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (p, q) => n[((q % w & 255) << 8) | (p % w & 255)]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; })();
function relief(N, height, strength, colour, rough, keep) { // height function -> colour, roughness and normal maps
  const h = new Float32Array(N * N), a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), c = new Uint8Array(N * N * 4);
  for (let i = 0; i < h.length; i++) h[i] = height(i % N, i / N | 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * strength, dy = (h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x]) * strength, n = 127.5 / Math.hypot(dx, dy, 1), v = colour(h[i], x, y) * 255, r = rough(h[i], x, y) * 255;
    a.set([v, v, v, 255], i * 4); b.set([r, r, r, 255], i * 4); c.set([127.5 - dx * n, 127.5 - dy * n, 127.5 + n, 255], i * 4);
  }
  const t = (d, s) => { const m = keep(new THREE.DataTexture(d, N, N)); m.wrapS = m.wrapT = THREE.RepeatWrapping; m.magFilter = THREE.LinearFilter; m.minFilter = THREE.LinearMipmapLinearFilter; m.generateMipmaps = true; m.anisotropy = 4; if (s) m.colorSpace = THREE.SRGBColorSpace; m.needsUpdate = true; return m; };
  return { map: t(a, 1), roughnessMap: t(b), normalMap: t(c) };
}
const hornTexture = keep => relief(256, (x, y) => { // growth rings, fine rays running to the tip, pits
  const u = x / 128 - 1, v = y / 256, d = Math.hypot(u * .55, v - .02), ring = Math.sin((d + NOISE(x / 30, y / 30) * .05) * 62); return ring * .32 + NOISE(x / 3.2, y / 26) * .9 + NOISE(x / 2, y / 2) * .25 - Math.max(0, NOISE(x / 7, y / 7) - .78) * 5;
}, .55, (h, x, y) => .82 + .13 * NOISE(x / 18, y / 18) + h * .05, (h, x, y) => clamp(.25 + .2 * NOISE(x / 22, y / 22) + .05 * h, .12, .8), keep);
const grit = keep => relief(512, (x, y) => // w is the period, so the tile has no seam
  NOISE(x / 2, y / 2, 256) * .9 + NOISE(x / 4, y / 4, 128) * .8 + NOISE(x / 16, y / 16, 32) * .9 + Math.max(0, NOISE(x / 8, y / 8, 64) - .8) * 7,
.55, h => .72 + h * .08, h => clamp(1 - Math.max(0, h - 2) * .5, .4, 1), keep);

/* ------------------------------------------------------------------ *
 * The camera's lens. The scene is drawn once in linear light with real
 * depth; this pass adds depth of field, bloom from truly bright pixels,
 * vignette, film tone and grain.
 * ------------------------------------------------------------------ */
class Lens {
  constructor(renderer, look = {}) {
    this.r = renderer;
    this.look = { focus: 8, range: 3, blur: 5, bloom: .5, threshold: 1.6, vignette: .5, grain: .035, ...look };
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.chain = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, half));
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.down = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float th;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(24.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.6,l);}return c;}
      void main(){gl_FragColor=vec4((s(vec2(0))*4.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))/8.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,u+vec2(x,y)*px).rgb;}
      void main(){gl_FragColor=vec4((s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.)+2.*(s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.)))/12.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.out = mk(`varying vec2 u;uniform sampler2D t,d,b;uniform vec2 px;uniform float focus,range,blur,bloom,vig,grain,time,near,far;
      float depth(vec2 p){float z=texture2D(d,p).r*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
      float coc(vec2 p){return clamp((abs(depth(p)-focus)-range*.35)/range,0.,1.);}
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 c=texture2D(t,u).rgb;float r0=coc(u);
        float z0=depth(u),a=hash(gl_FragCoord.xy)*6.2831,w=1.;vec3 sum=min(c,vec3(12.));
        if(blur>0.)for(int i=1;i<22;i++){float r=sqrt(float(i)/22.);a+=2.39996;vec2 q=u+vec2(cos(a),sin(a))*r*blur*px;
          float k=coc(q);if(depth(q)>z0-.15)k=min(k,r0);float m=smoothstep(r-.28,r+.05,k);sum+=min(texture2D(t,q).rgb,vec3(12.))*m;w+=m;}
        c=mix(c,sum/w,step(1.001,w));
        c+=texture2D(b,u).rgb*bloom;
        vec2 v=(u-.5)*vec2(1.,.92);c*=1.-vig*smoothstep(.12,.72,length(v));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float l=dot(gl_FragColor.rgb,vec3(.333));
        gl_FragColor.rgb+=(hash(gl_FragCoord.xy+time*61.)-.5)*grain*(1.-.6*l);
      }`, { t: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, b: { value: this.chain[0].texture }, px: { value: new THREE.Vector2() },
      focus: { value: 0 }, range: { value: 0 }, blur: { value: 0 }, bloom: { value: 0 }, vig: { value: 0 }, grain: { value: 0 }, time: { value: 0 }, near: { value: 0 }, far: { value: 0 } }, { toneMapped: true });
  }
  resize(w, h) {
    this.rt.setSize(w, h); this.w = w; this.h = h;
    this.chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, time) {
    const { r, look, down, up, out, chain } = this, auto = r.autoClear;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    let src = this.rt;
    chain.forEach((c, i) => {
      down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.th.value = i ? 0 : look.threshold;
      this.pass(down, c); src = c;
    });
    r.autoClear = false;
    for (let i = chain.length - 1; i > 0; i--) {
      up.uniforms.t.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height);
      this.pass(up, chain[i - 1]);
    }
    r.autoClear = auto;
    const o = out.uniforms;
    o.px.value.set(1 / this.w, 1 / this.h); o.focus.value = look.focus; o.range.value = look.range; o.blur.value = look.blur * this.h / 640;
    o.bloom.value = look.bloom * .2; o.vig.value = look.vignette; o.grain.value = look.grain; o.time.value = time % 10; o.near.value = camera.near; o.far.value = camera.far;
    this.pass(out, null);
  }
  dispose() { this.rt.depthTexture.dispose(); this.rt.dispose(); this.chain.forEach(c => c.dispose()); this.down.dispose(); this.up.dispose(); this.out.dispose(); this.quad.geometry.dispose(); }
}

/* A dark studio, lit only by the panels you list. Reflections make the material.
 * `also` may photograph the same studio in another way before it is taken down. */
function studio(renderer, panels, ambient = 0x050607, also) {
  const s = new THREE.Scene(); s.background = new THREE.Color(ambient);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < 16384; i++) { // a softbox is brighter in the middle and has a soft lip
    const x = Math.abs((i % 128) / 63.5 - 1), y = Math.abs((i >> 7) / 63.5 - 1);
    const lip = Math.min(1, (1 - Math.max(x, y)) * 9), v = 255 * lip * (1 - .42 * Math.min(1, Math.hypot(x, y)));
    im.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(im, 0, 0);
  const soft = new THREE.CanvasTexture(c); const bin = [soft];
  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(...p.color).multiplyScalar(p.power), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), m);
    q.position.set(...p.at); q.lookAt(...(p.to || [0, 0, 0])); if (p.roll) q.rotateZ(p.roll);
    s.add(q); bin.push(m, q.geometry);
  }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, .012, .1, 100, { size: 512 });
  if (also) also(s);
  pm.dispose(); bin.forEach(b => b.dispose());
  return rt;
}
